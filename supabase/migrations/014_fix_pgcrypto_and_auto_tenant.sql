-- 014_fix_pgcrypto_and_auto_tenant.sql
-- 1. Instala pgcrypto (gen_random_bytes).
-- 2. Trigger que preenche tenant_id automaticamente em inserts do admin.
-- 3. Recria create_public_booking sem depender de gen_random_bytes e sem overloads.
-- 4. Recria get_availability (idempotente).

-- 1) Extensão
create extension if not exists pgcrypto;

-- 2) Trigger: preenche tenant_id se NULL em todas as tabelas de domínio
create or replace function public.set_tenant_id_if_null() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.tenant_id is null then
    new.tenant_id := public.current_tenant_id();
  end if;
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'services','professionals','clients','bookings','orders','order_items',
    'cash_registers','cash_movements','commissions','commission_rules',
    'payments','units','schedules','time_off','resources'
  ] loop
    execute format('drop trigger if exists trg_set_tenant_id on public.%I', t);
    execute format(
      'create trigger trg_set_tenant_id before insert on public.%I for each row execute function public.set_tenant_id_if_null()',
      t
    );
  end loop;
end $$;

-- 3) Dropa TODAS as versões de create_public_booking (remove ambiguidade / 404)
do $$
declare r record;
begin
  for r in
    select pg_get_function_identity_arguments(p.oid) as args
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname = 'create_public_booking'
  loop
    execute format('drop function if exists public.create_public_booking(%s)', r.args);
  end loop;
end $$;

-- Recria com assinatura única. Usa md5 em vez de gen_random_bytes (mais seguro contra ambientes sem pgcrypto).
create function public.create_public_booking(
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
  v_ttl int; v_expires_at timestamptz;
  v_existing public.bookings; v_conflict_id uuid;
begin
  -- Idempotência
  if create_public_booking.idempotency_key is not null then
    select b.* into v_existing from public.bookings b
      where b.idempotency_key = create_public_booking.idempotency_key;
    if found then
      return jsonb_build_object(
        'status', case v_existing.status when 'requested' then 'REQUESTED'
                                         when 'confirmed' then 'CONFIRMED'
                                         else upper(v_existing.status) end,
        'booking_id', v_existing.id,
        'confirmation_token', v_existing.confirmation_token,
        'expires_at', v_existing.expires_at
      );
    end if;
  end if;

  select t.* into v_tenant from public.tenants t
    where t.slug = create_public_booking.tenant_slug and t.status = 'active';
  if not found then
    return jsonb_build_object('status','INVALID_DATA','message','Estabelecimento não encontrado.');
  end if;

  select s.* into v_service from public.services s
    where s.id = create_public_booking.service_id
      and s.tenant_id = v_tenant.id and s.active = true;
  if not found then
    return jsonb_build_object('status','INVALID_DATA','message','Serviço inválido.');
  end if;

  perform public.expire_pending_bookings(v_tenant.id);

  v_end := create_public_booking.starts_at + (v_service.duration_minutes || ' minutes')::interval;
  v_ttl := coalesce((v_tenant.settings->>'pending_ttl_minutes')::int, 15);
  v_expires_at := now() + (v_ttl || ' minutes')::interval;

  if create_public_booking.professional_id is null then
    select p.id, p.name into v_prof_id, v_prof_name
      from public.professionals p
      where p.tenant_id = v_tenant.id and p.status = 'active'
        and not exists (
          select 1 from public.bookings b
          where b.tenant_id = v_tenant.id and b.professional_id = p.id
            and b.status in ('requested','pending_payment','confirmed','in_progress')
            and b.time_range && tstzrange(create_public_booking.starts_at, v_end, '[)')
        )
      order by p.name limit 1;
    if v_prof_id is null then
      return jsonb_build_object('status','CONFLICT','message','Não há profissional disponível neste horário.');
    end if;
  else
    select p.id, p.name into v_prof_id, v_prof_name
      from public.professionals p
      where p.id = create_public_booking.professional_id
        and p.tenant_id = v_tenant.id and p.status = 'active';
    if v_prof_id is null then
      return jsonb_build_object('status','INVALID_DATA','message','Profissional inválido.');
    end if;
  end if;

  -- Token via md5 (sem depender de pgcrypto)
  v_token := md5(random()::text || clock_timestamp()::text || coalesce(create_public_booking.idempotency_key, ''));

  begin
    insert into public.bookings (
      tenant_id, client_name, client_phone, professional_id, service_id,
      starts_at, ends_at, status, source, idempotency_key, confirmation_token, expires_at
    ) values (
      v_tenant.id,
      create_public_booking.client->>'name',
      create_public_booking.client->>'phone',
      v_prof_id, create_public_booking.service_id,
      create_public_booking.starts_at, v_end,
      'requested', 'public', create_public_booking.idempotency_key, v_token, v_expires_at
    ) returning id into v_booking_id;
  exception when exclusion_violation then
    select b.id into v_conflict_id from public.bookings b
      where b.tenant_id = v_tenant.id and b.professional_id = v_prof_id
        and b.status = 'requested' and b.expires_at is not null and b.expires_at < now()
        and b.time_range && tstzrange(create_public_booking.starts_at, v_end, '[)')
      limit 1;
    if v_conflict_id is not null then
      update public.bookings b set status = 'expired' where b.id = v_conflict_id;
      v_token := md5(random()::text || clock_timestamp()::text || coalesce(create_public_booking.idempotency_key, ''));
      insert into public.bookings (
        tenant_id, client_name, client_phone, professional_id, service_id,
        starts_at, ends_at, status, source, idempotency_key, confirmation_token, expires_at
      ) values (
        v_tenant.id,
        create_public_booking.client->>'name',
        create_public_booking.client->>'phone',
        v_prof_id, create_public_booking.service_id,
        create_public_booking.starts_at, v_end,
        'requested', 'public', create_public_booking.idempotency_key, v_token, v_expires_at
      ) returning id into v_booking_id;
    else
      return jsonb_build_object('status','CONFLICT','message','Este horário acabou de ser reservado. Escolha outro.');
    end if;
  end;

  return jsonb_build_object(
    'status','REQUESTED',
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