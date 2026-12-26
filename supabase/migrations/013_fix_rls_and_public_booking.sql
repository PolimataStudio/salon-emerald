-- 013_fix_rls_and_public_booking.sql
-- Corrige ambiguidades em RPCs, reforça vínculo profile->tenant e políticas RLS.

-- 1) Backfill profiles.tenant_id a partir de tenants.owner_id
update public.profiles p
   set tenant_id = (
     select t.id from public.tenants t
      where t.owner_id = p.id
      order by t.created_at desc
      limit 1
   )
 where p.tenant_id is null
   and exists (select 1 from public.tenants t where t.owner_id = p.id);

-- 2) current_tenant_id com fallback para owner_id
create or replace function public.current_tenant_id() returns uuid
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select p.tenant_id from public.profiles p where p.id = auth.uid()),
    (select t.id from public.tenants t where t.owner_id = auth.uid() order by t.created_at desc limit 1)
  )
$$;

-- 3) Trigger: ao criar tenant, vincula profile do owner
create or replace function public.link_owner_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set tenant_id = new.id, role = 'owner'
   where id = new.owner_id;
  return new;
end;
$$;

drop trigger if exists trg_link_owner_profile on public.tenants;
create trigger trg_link_owner_profile
  after insert on public.tenants
  for each row execute function public.link_owner_profile();

-- 4) Grants para authenticated (RLS continua filtrando)
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;

-- 5) Policies tenant_id = current_tenant_id() nas tabelas de domínio
do $$
declare t text;
begin
  foreach t in array array[
    'services','professionals','clients','bookings','orders','order_items',
    'cash_registers','cash_movements','commissions','commission_rules',
    'payments','units','schedules','time_off','resources'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_tenant_all', t);
    execute format(
      'create policy %I on public.%I for all using (tenant_id = public.current_tenant_id()) with check (tenant_id = public.current_tenant_id())',
      t || '_tenant_all', t
    );
  end loop;
end $$;

-- 6) get_public_business sem ambiguidade de slug
create or replace function public.get_public_business(slug text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_tenant public.tenants;
  v_result jsonb;
begin
  select t.* into v_tenant from public.tenants t where t.slug = $1 and t.status = 'active';
  if not found then return jsonb_build_object('error','NOT_FOUND'); end if;

  perform public.expire_pending_bookings(v_tenant.id);

  select jsonb_build_object(
    'id', v_tenant.id, 'name', v_tenant.name, 'slug', v_tenant.slug,
    'whatsapp', coalesce(v_tenant.settings->>'whatsapp',''),
    'settings', jsonb_build_object(
      'open', coalesce(v_tenant.settings->>'open','09:00'),
      'close', coalesce(v_tenant.settings->>'close','19:00'),
      'slot_interval', coalesce((v_tenant.settings->>'slot_interval')::int,30),
      'timezone', coalesce(v_tenant.settings->>'timezone','America/Sao_Paulo'),
      'pending_ttl_minutes', coalesce((v_tenant.settings->>'pending_ttl_minutes')::int,15)
    ),
    'services', coalesce((
      select jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'duration_minutes',s.duration_minutes,'price',s.price,'description',s.description) order by s.name)
      from public.services s where s.tenant_id = v_tenant.id and s.active = true
    ),'[]'::jsonb),
    'professionals', coalesce((
      select jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'specialties',p.specialties,'color',p.color) order by p.name)
      from public.professionals p where p.tenant_id = v_tenant.id and p.status = 'active'
    ),'[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;
grant execute on function public.get_public_business(text) to anon, authenticated;

-- 7) create_public_booking sem ambiguidade de idempotency_key
create or replace function public.create_public_booking(
  tenant_slug text, service_id uuid, professional_id uuid,
  starts_at timestamptz, client jsonb, idempotency_key text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_tenant public.tenants; v_service public.services;
  v_prof_id uuid; v_prof_name text;
  v_end timestamptz; v_booking_id uuid; v_token text;
  v_ttl int; v_expires_at timestamptz;
  v_existing public.bookings; v_conflict_id uuid;
begin
  if $6 is not null then
    select b.* into v_existing from public.bookings b where b.idempotency_key = $6;
    if found then
      return jsonb_build_object(
        'status', case v_existing.status when 'requested' then 'REQUESTED' when 'confirmed' then 'CONFIRMED' else upper(v_existing.status) end,
        'booking_id', v_existing.id, 'confirmation_token', v_existing.confirmation_token, 'expires_at', v_existing.expires_at
      );
    end if;
  end if;

  select t.* into v_tenant from public.tenants t where t.slug = $1 and t.status = 'active';
  if not found then return jsonb_build_object('status','INVALID_DATA','message','Estabelecimento não encontrado.'); end if;

  select s.* into v_service from public.services s where s.id = $2 and s.tenant_id = v_tenant.id and s.active = true;
  if not found then return jsonb_build_object('status','INVALID_DATA','message','Serviço inválido.'); end if;

  perform public.expire_pending_bookings(v_tenant.id);

  v_end := $4 + (v_service.duration_minutes || ' minutes')::interval;
  v_ttl := coalesce((v_tenant.settings->>'pending_ttl_minutes')::int,15);
  v_expires_at := now() + (v_ttl || ' minutes')::interval;

  if $3 is null then
    select p.id, p.name into v_prof_id, v_prof_name
      from public.professionals p
      where p.tenant_id = v_tenant.id and p.status = 'active'
        and not exists (
          select 1 from public.bookings b
          where b.tenant_id = v_tenant.id and b.professional_id = p.id
            and b.status in ('requested','pending_payment','confirmed','in_progress')
            and b.time_range && tstzrange($4, v_end, '[)')
        )
      order by p.name limit 1;
    if v_prof_id is null then return jsonb_build_object('status','CONFLICT','message','Não há profissional disponível neste horário.'); end if;
  else
    select p.id, p.name into v_prof_id, v_prof_name
      from public.professionals p
      where p.id = $3 and p.tenant_id = v_tenant.id and p.status = 'active';
    if v_prof_id is null then return jsonb_build_object('status','INVALID_DATA','message','Profissional inválido.'); end if;
  end if;

  begin
    v_token := encode(gen_random_bytes(16),'hex');
    insert into public.bookings (tenant_id, client_name, client_phone, professional_id, service_id, starts_at, ends_at, status, source, idempotency_key, confirmation_token, expires_at)
    values (v_tenant.id, $5->>'name', $5->>'phone', v_prof_id, $2, $4, v_end, 'requested', 'public', $6, v_token, v_expires_at)
    returning id into v_booking_id;
  exception when exclusion_violation then
    select b.id into v_conflict_id from public.bookings b
      where b.tenant_id = v_tenant.id and b.professional_id = v_prof_id
        and b.status = 'requested' and b.expires_at is not null and b.expires_at < now()
        and b.time_range && tstzrange($4, v_end, '[)') limit 1;
    if v_conflict_id is not null then
      update public.bookings b set status = 'expired' where b.id = v_conflict_id;
      v_token := encode(gen_random_bytes(16),'hex');
      insert into public.bookings (tenant_id, client_name, client_phone, professional_id, service_id, starts_at, ends_at, status, source, idempotency_key, confirmation_token, expires_at)
      values (v_tenant.id, $5->>'name', $5->>'phone', v_prof_id, $2, $4, v_end, 'requested', 'public', $6, v_token, v_expires_at)
      returning id into v_booking_id;
    else
      return jsonb_build_object('status','CONFLICT','message','Este horário acabou de ser reservado. Escolha outro.');
    end if;
  end;

  return jsonb_build_object('status','REQUESTED','booking_id',v_booking_id,'confirmation_token',v_token,'expires_at',v_expires_at,'professional_id',v_prof_id,'professional_name',v_prof_name,'service_name',v_service.name,'service_duration',v_service.duration_minutes);
end;
$$;
grant execute on function public.create_public_booking(text, uuid, uuid, timestamptz, jsonb, text) to anon, authenticated;