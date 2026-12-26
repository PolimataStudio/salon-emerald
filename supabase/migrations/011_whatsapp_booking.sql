-- 011_whatsapp_booking.sql
-- Confirmação via WhatsApp: TTL de solicitações pendentes, WhatsApp do
-- estabelecimento em tenants.settings, e retorno REQUESTED na reserva pública.
-- Nenhum dado histórico é apagado; expiração altera apenas o status.

-- 1) Campo expires_at em bookings (nullable: reservas admin não expiram)
alter table public.bookings
  add column if not exists expires_at timestamptz;

create index if not exists idx_bookings_requested_expires
  on public.bookings(expires_at)
  where status = 'requested';

-- 2) Expira solicitações pendentes vencidas (SECURITY DEFINER, chamável por anon)
create or replace function public.expire_pending_bookings(p_tenant_id uuid default null)
returns int
language plpgsql security definer set search_path = public as $$
declare v_count int;
begin
  update public.bookings
     set status = 'expired'
   where status = 'requested'
     and expires_at is not null
     and expires_at < now()
     and (p_tenant_id is null or tenant_id = p_tenant_id);
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

grant execute on function public.expire_pending_bookings(uuid) to anon, authenticated;

-- 3) get_public_business: expõe whatsapp e settings mínimos
create or replace function public.get_public_business(slug text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_tenant public.tenants;
  v_result jsonb;
begin
  select * into v_tenant from public.tenants where slug = $1 and status = 'active';
  if not found then
    return jsonb_build_object('error', 'NOT_FOUND');
  end if;

  perform public.expire_pending_bookings(v_tenant.id);

  select jsonb_build_object(
    'id', v_tenant.id,
    'name', v_tenant.name,
    'slug', v_tenant.slug,
    'whatsapp', coalesce(v_tenant.settings->>'whatsapp', ''),
    'settings', jsonb_build_object(
      'open', coalesce(v_tenant.settings->>'open', '09:00'),
      'close', coalesce(v_tenant.settings->>'close', '19:00'),
      'slot_interval', coalesce((v_tenant.settings->>'slot_interval')::int, 30),
      'timezone', coalesce(v_tenant.settings->>'timezone', 'America/Sao_Paulo'),
      'pending_ttl_minutes', coalesce((v_tenant.settings->>'pending_ttl_minutes')::int, 15)
    ),
    'services', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id, 'name', s.name, 'duration_minutes', s.duration_minutes,
        'price', s.price, 'description', s.description
      ) order by s.name)
      from public.services s where s.tenant_id = v_tenant.id and s.active = true
    ), '[]'::jsonb),
    'professionals', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'name', p.name, 'specialties', p.specialties, 'color', p.color
      ) order by p.name)
      from public.professionals p where p.tenant_id = v_tenant.id and p.status = 'active'
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

grant execute on function public.get_public_business(text) to anon, authenticated;

-- 4) get_availability: ignora solicitações expiradas no cálculo de disponibilidade
create or replace function public.get_availability(
  tenant_slug text,
  service_id uuid,
  professional_id uuid,
  date date
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_tenant public.tenants;
  v_service public.services;
  v_open time; v_close time; v_interval int; v_duration int;
  v_day_start timestamptz; v_day_end timestamptz;
  v_cursor timestamptz; v_end timestamptz;
  v_slots jsonb := '[]'::jsonb;
  v_prof record; v_has_conflict boolean;
begin
  select * into v_tenant from public.tenants where slug = tenant_slug and status = 'active';
  if not found then return jsonb_build_object('error', 'TENANT_NOT_FOUND'); end if;

  select * into v_service from public.services
    where id = service_id and tenant_id = v_tenant.id and active = true;
  if not found then return jsonb_build_object('error', 'SERVICE_NOT_FOUND'); end if;

  v_open := coalesce((v_tenant.settings->>'open')::time, '09:00');
  v_close := coalesce((v_tenant.settings->>'close')::time, '19:00');
  v_interval := coalesce((v_tenant.settings->>'slot_interval')::int, 30);
  v_duration := v_service.duration_minutes;

  v_day_start := (date::text || ' ' || v_open::text)::timestamptz;
  v_day_end := (date::text || ' ' || v_close::text)::timestamptz;

  for v_prof in
    select p.id, p.name from public.professionals p
    where p.tenant_id = v_tenant.id and p.status = 'active'
      and (professional_id is null or p.id = professional_id)
  loop
    v_cursor := v_day_start;
    while v_cursor + (v_duration || ' minutes')::interval <= v_day_end loop
      v_end := v_cursor + (v_duration || ' minutes')::interval;

      select exists (
        select 1 from public.bookings b
        where b.tenant_id = v_tenant.id
          and b.professional_id = v_prof.id
          and (
            b.status in ('pending_payment','confirmed','in_progress')
            or (b.status = 'requested' and (b.expires_at is null or b.expires_at > now()))
          )
          and b.time_range && tstzrange(v_cursor, v_end, '[)')
      ) into v_has_conflict;

      if not v_has_conflict then
        v_slots := v_slots || jsonb_build_object(
          'time', to_char(v_cursor, 'HH24:MI'),
          'professional_id', v_prof.id,
          'professional_name', v_prof.name
        );
      end if;

      v_cursor := v_cursor + (v_interval || ' minutes')::interval;
    end loop;
  end loop;

  return jsonb_build_object(
    'date', date,
    'duration_minutes', v_duration,
    'timezone', coalesce(v_tenant.settings->>'timezone', 'America/Sao_Paulo'),
    'slots', v_slots
  );
end;
$$;

grant execute on function public.get_availability(text, uuid, uuid, date) to anon, authenticated;

-- 5) create_public_booking: retorna REQUESTED (aguardando WhatsApp/salão)
create or replace function public.create_public_booking(
  tenant_slug text,
  service_id uuid,
  professional_id uuid,
  starts_at timestamptz,
  client jsonb,
  idempotency_key text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_tenant public.tenants; v_service public.services;
  v_prof_id uuid; v_prof_name text;
  v_end timestamptz; v_booking_id uuid; v_token text;
  v_conflict_id uuid; v_ttl int; v_expires_at timestamptz;
  v_existing public.bookings;
begin
  -- Idempotência
  if idempotency_key is not null then
    select * into v_existing from public.bookings where idempotency_key = idempotency_key;
    if found then
      return jsonb_build_object(
        'status', case when v_existing.status = 'requested' then 'REQUESTED'
                       when v_existing.status = 'confirmed' then 'CONFIRMED'
                       else upper(v_existing.status) end,
        'booking_id', v_existing.id,
        'confirmation_token', v_existing.confirmation_token,
        'expires_at', v_existing.expires_at
      );
    end if;
  end if;

  select * into v_tenant from public.tenants where slug = tenant_slug and status = 'active';
  if not found then return jsonb_build_object('status','INVALID_DATA','message','Estabelecimento não encontrado.'); end if;

  select * into v_service from public.services
    where id = service_id and tenant_id = v_tenant.id and active = true;
  if not found then return jsonb_build_object('status','INVALID_DATA','message','Serviço inválido.'); end if;

  -- Libera solicitações vencidas antes de verificar conflito
  perform public.expire_pending_bookings(v_tenant.id);

  v_end := starts_at + (v_service.duration_minutes || ' minutes')::interval;
  v_ttl := coalesce((v_tenant.settings->>'pending_ttl_minutes')::int, 15);
  v_expires_at := now() + (v_ttl || ' minutes')::interval;

  -- Profissional: escolha automática se não informado
  if professional_id is null then
    select p.id, p.name into v_prof_id, v_prof_name
      from public.professionals p
      where p.tenant_id = v_tenant.id and p.status = 'active'
        and not exists (
          select 1 from public.bookings b
          where b.tenant_id = v_tenant.id and b.professional_id = p.id
            and b.status in ('requested','pending_payment','confirmed','in_progress')
            and b.time_range && tstzrange(starts_at, v_end, '[)')
        )
      order by p.name limit 1;
    if v_prof_id is null then
      return jsonb_build_object('status','CONFLICT','message','Não há profissional disponível neste horário.');
    end if;
  else
    select p.id, p.name into v_prof_id, v_prof_name
      from public.professionals p
      where p.id = professional_id and p.tenant_id = v_tenant.id and p.status = 'active';
    if v_prof_id is null then
      return jsonb_build_object('status','INVALID_DATA','message','Profissional inválido.');
    end if;
  end if;

  begin
    v_token := encode(gen_random_bytes(16), 'hex');
    insert into public.bookings (
      tenant_id, client_name, client_phone,
      professional_id, service_id, starts_at, ends_at,
      status, source, idempotency_key, confirmation_token, expires_at
    ) values (
      v_tenant.id,
      client->>'name', client->>'phone',
      v_prof_id, service_id, starts_at, v_end,
      'requested', 'public', idempotency_key, v_token, v_expires_at
    ) returning id into v_booking_id;

  exception when exclusion_violation then
    -- Tenta liberar um eventual conflitante expirado e retentar
    select b.id into v_conflict_id from public.bookings b
      where b.tenant_id = v_tenant.id and b.professional_id = v_prof_id
        and b.status = 'requested' and b.expires_at is not null and b.expires_at < now()
        and b.time_range && tstzrange(starts_at, v_end, '[)')
      limit 1;
    if v_conflict_id is not null then
      update public.bookings set status = 'expired' where id = v_conflict_id;
      v_token := encode(gen_random_bytes(16), 'hex');
      insert into public.bookings (
        tenant_id, client_name, client_phone,
        professional_id, service_id, starts_at, ends_at,
        status, source, idempotency_key, confirmation_token, expires_at
      ) values (
        v_tenant.id,
        client->>'name', client->>'phone',
        v_prof_id, service_id, starts_at, v_end,
        'requested', 'public', idempotency_key, v_token, v_expires_at
      ) returning id into v_booking_id;
    else
      return jsonb_build_object('status','CONFLICT','message','Este horário acabou de ser reservado. Escolha outro.');
    end if;
  end;

  return jsonb_build_object(
    'status', 'REQUESTED',
    'booking_id', v_booking_id,
    'confirmation_token', v_token,
    'expires_at', v_expires_at,
    'professional_id', v_prof_id,
    'professional_name', v_prof_name,
    'service_name', v_service.name,
    'service_duration', v_service.duration_minutes
  );
end;
$$;

grant execute on function public.create_public_booking(text, uuid, uuid, timestamptz, jsonb, text) to anon, authenticated;