-- 020_multi_service_and_tz.sql
-- 1. Adiciona bookings.services (jsonb) para múltiplos serviços por reserva.
-- 2. Recria get_availability e create_public_booking com service_ids uuid[].
-- 3. Soma durações para calcular conflito e ends_at.

alter table public.bookings
  add column if not exists services jsonb not null default '[]'::jsonb;

-- Dropa overloads antigos das duas RPCs
do $$
declare r record;
begin
  for r in
    select pg_get_function_identity_arguments(p.oid) as args
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname = 'get_availability'
  loop
    execute format('drop function if exists public.get_availability(%s)', r.args);
  end loop;
end $$;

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

-- Nova get_availability: soma durações e considera tz do tenant
create function public.get_availability(
  tenant_slug text,
  service_ids uuid[],
  professional_id uuid,
  date date
) returns jsonb
language plpgsql security definer set search_path = public as $$
#variable_conflict use_variable
declare
  v_tenant public.tenants;
  v_tz text;
  v_open time; v_close time; v_interval int;
  v_duration int := 0;
  v_service_count int;
  v_day_start timestamptz; v_day_end timestamptz;
  v_cursor timestamptz; v_end timestamptz;
  v_slots jsonb := '[]'::jsonb;
  v_prof record; v_has_conflict boolean;
begin
  if service_ids is null or array_length(service_ids, 1) is null then
    return jsonb_build_object('error', 'SERVICE_NOT_FOUND');
  end if;

  select t.* into v_tenant from public.tenants t where t.slug = tenant_slug and t.status = 'active';
  if not found then return jsonb_build_object('error', 'TENANT_NOT_FOUND'); end if;

  perform public.expire_pending_bookings(v_tenant.id);

  select coalesce(sum(s.duration_minutes), 0), count(*)
    into v_duration, v_service_count
    from public.services s
   where s.id = any(service_ids)
     and s.tenant_id = v_tenant.id and s.active = true;

  if v_service_count = 0 or v_duration = 0 then
    return jsonb_build_object('error', 'SERVICE_NOT_FOUND');
  end if;

  v_tz := coalesce(v_tenant.settings->>'timezone', 'America/Sao_Paulo');
  v_open := coalesce((v_tenant.settings->>'open')::time, '09:00');
  v_close := coalesce((v_tenant.settings->>'close')::time, '19:00');
  v_interval := coalesce((v_tenant.settings->>'slot_interval')::int, 30);

  v_day_start := ((date::text || ' ' || v_open::text)::timestamp) at time zone v_tz;
  v_day_end := ((date::text || ' ' || v_close::text)::timestamp) at time zone v_tz;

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
          'time', to_char(v_cursor at time zone v_tz, 'HH24:MI'),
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
    'timezone', v_tz,
    'slots', v_slots
  );
end;
$$;

grant execute on function public.get_availability(text, uuid[], uuid, date) to anon, authenticated;

-- Nova create_public_booking: aceita array de serviços, soma durações
create function public.create_public_booking(
  tenant_slug text,
  service_ids uuid[],
  professional_id uuid,
  starts_at timestamptz,
  client jsonb,
  idempotency_key text
) returns jsonb
language plpgsql security definer set search_path = public as $$
#variable_conflict use_variable
declare
  v_tenant public.tenants;
  v_duration int := 0;
  v_service_count int;
  v_services jsonb := '[]'::jsonb;
  v_first_service_id uuid;
  v_first_service_name text;
  v_prof_id uuid; v_prof_name text;
  v_end timestamptz; v_booking_id uuid; v_token text;
  v_ttl int; v_expires_at timestamptz;
  v_existing public.bookings; v_conflict_id uuid;
begin
  if idempotency_key is not null then
    select b.* into v_existing from public.bookings b where b.idempotency_key = idempotency_key;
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

  if service_ids is null or array_length(service_ids, 1) is null then
    return jsonb_build_object('status','INVALID_DATA','message','Serviço inválido.');
  end if;

  select t.* into v_tenant from public.tenants t where t.slug = tenant_slug and t.status = 'active';
  if not found then
    return jsonb_build_object('status','INVALID_DATA','message','Estabelecimento não encontrado.');
  end if;

  select coalesce(sum(s.duration_minutes), 0), count(*)
    into v_duration, v_service_count
    from public.services s
   where s.id = any(service_ids)
     and s.tenant_id = v_tenant.id and s.active = true;

  if v_service_count = 0 or v_duration = 0 then
    return jsonb_build_object('status','INVALID_DATA','message','Serviço inválido.');
  end if;

  -- services JSONB preservando a ordem em que o cliente escolheu
  select jsonb_agg(jsonb_build_object(
           'id', s.id, 'name', s.name,
           'duration_minutes', s.duration_minutes,
           'price', s.price
         ) order by array_position(service_ids, s.id))
    into v_services
    from public.services s
   where s.id = any(service_ids)
     and s.tenant_id = v_tenant.id and s.active = true;

  -- primeiro serviço válido (para compatibilidade com bookings.service_id)
  select (array_agg(s.id order by array_position(service_ids, s.id)))[1],
         (array_agg(s.name order by array_position(service_ids, s.id)))[1]
    into v_first_service_id, v_first_service_name
    from public.services s
   where s.id = any(service_ids)
     and s.tenant_id = v_tenant.id and s.active = true;

  perform public.expire_pending_bookings(v_tenant.id);

  v_end := starts_at + (v_duration || ' minutes')::interval;
  v_ttl := coalesce((v_tenant.settings->>'pending_ttl_minutes')::int, 15);
  v_expires_at := now() + (v_ttl || ' minutes')::interval;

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
      where p.id = professional_id
        and p.tenant_id = v_tenant.id and p.status = 'active';
    if v_prof_id is null then
      return jsonb_build_object('status','INVALID_DATA','message','Profissional inválido.');
    end if;
  end if;

  v_token := md5(random()::text || clock_timestamp()::text || coalesce(idempotency_key, ''));

  begin
    insert into public.bookings (
      tenant_id, client_name, client_phone, professional_id,
      service_id, services,
      starts_at, ends_at, status, source, idempotency_key,
      confirmation_token, expires_at
    ) values (
      v_tenant.id,
      client->>'name',
      client->>'phone',
      v_prof_id,
      v_first_service_id, v_services,
      starts_at, v_end,
      'requested', 'public', idempotency_key,
      v_token, v_expires_at
    ) returning id into v_booking_id;
  exception when exclusion_violation then
    select b.id into v_conflict_id from public.bookings b
      where b.tenant_id = v_tenant.id and b.professional_id = v_prof_id
        and b.status = 'requested' and b.expires_at is not null and b.expires_at < now()
        and b.time_range && tstzrange(starts_at, v_end, '[)')
      limit 1;
    if v_conflict_id is not null then
      update public.bookings b set status = 'expired' where b.id = v_conflict_id;
      v_token := md5(random()::text || clock_timestamp()::text || coalesce(idempotency_key, ''));
      insert into public.bookings (
        tenant_id, client_name, client_phone, professional_id,
        service_id, services,
        starts_at, ends_at, status, source, idempotency_key,
        confirmation_token, expires_at
      ) values (
        v_tenant.id,
        client->>'name',
        client->>'phone',
        v_prof_id,
        v_first_service_id, v_services,
        starts_at, v_end,
        'requested', 'public', idempotency_key,
        v_token, v_expires_at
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
    'service_name', v_first_service_name,
    'services', v_services,
    'service_duration', v_duration
  );
end;
$$;

grant execute on function public.create_public_booking(text, uuid[], uuid, timestamptz, jsonb, text) to anon, authenticated;

notify pgrst, 'reload schema';