-- 007_rpc.sql — Booking engine RPCs

-- Public business info
create or replace function public.get_public_business(slug text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', t.id, 'name', t.name, 'slug', t.slug,
    'services', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'duration_minutes', s.duration_minutes, 'price', s.price)) from public.services s where s.tenant_id = t.id and s.active), '[]'::jsonb),
    'professionals', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name)) from public.professionals p where p.tenant_id = t.id and p.status = 'active'), '[]'::jsonb)
  )
  from public.tenants t where t.slug = slug and t.status = 'active';
$$;
grant execute on function public.get_public_business(text) to anon, authenticated;

-- Availability
create or replace function public.get_availability(
  tenant_slug text, service_id uuid, professional_id uuid, date date
) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_tenant uuid;
  v_service public.services%rowtype;
  v_slot_interval int := 30;
  v_open time := '08:00';
  v_close time := '20:00';
  v_dur int;
  v_slots jsonb := '[]'::jsonb;
  v_cursor timestamp;
  v_cur_end timestamp;
  v_prof record;
  v_conflict boolean;
begin
  select id into v_tenant from public.tenants where slug = tenant_slug and status = 'active';
  if v_tenant is null then
    return jsonb_build_object('error', 'SERVICE_NOT_FOUND');
  end if;
  select * into v_service from public.services where id = service_id and tenant_id = v_tenant and active;
  if v_service.id is null then
    return jsonb_build_object('error', 'SERVICE_NOT_FOUND');
  end if;

  v_dur := coalesce(v_service.duration_minutes, 45) + coalesce(v_service.buffer_before,0) + coalesce(v_service.buffer_after,0);
  v_cursor := date + v_open;
  while v_cursor + make_interval(mins => v_dur) <= date + v_close loop
    for v_prof in
      select p.id, p.name from public.professionals p
      where p.tenant_id = v_tenant and p.status = 'active'
        and (professional_id is null or p.id = professional_id)
    loop
      v_cur_end := v_cursor + make_interval(mins => v_dur);
      select exists(
        select 1 from public.bookings b
        where b.tenant_id = v_tenant
          and b.professional_id = v_prof.id
          and b.status in ('requested','pending_payment','confirmed','in_progress')
          and b.time_range && tstzrange(v_cursor, v_cur_end, '[)')
      ) into v_conflict;
      if not v_conflict then
        v_slots := v_slots || jsonb_build_object(
          'time', to_char(v_cursor, 'HH24:MI'),
          'professional_id', v_prof.id,
          'professional_name', v_prof.name
        );
      end if;
    end loop;
    v_cursor := v_cursor + make_interval(mins => v_slot_interval);
  end loop;

  return jsonb_build_object(
    'date', date,
    'duration_minutes', v_dur,
    'timezone', coalesce((select timezone from public.units where tenant_id = v_tenant limit 1), 'America/Sao_Paulo'),
    'slots', v_slots
  );
end $$;
grant execute on function public.get_availability(text, uuid, uuid, date) to anon, authenticated;

-- Create public booking (atomic)
create or replace function public.create_public_booking(
  tenant_slug text, service_id uuid, professional_id uuid,
  starts_at timestamptz, client jsonb, idempotency_key text
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_tenant uuid;
  v_service public.services%rowtype;
  v_ends timestamptz;
  v_booking_id uuid;
  v_token text;
begin
  -- Idempotency
  if idempotency_key is not null then
    select id into v_booking_id from public.bookings where idempotency_key = idempotency_key;
    if v_booking_id is not null then
      return jsonb_build_object('status','CONFIRMED','booking_id', v_booking_id, 'confirmation_token', (select confirmation_token from public.bookings where id = v_booking_id));
    end if;
  end if;

  select id into v_tenant from public.tenants where slug = tenant_slug and status = 'active';
  if v_tenant is null then return jsonb_build_object('status','INVALID_DATA','message','Estabelecimento inválido.'); end if;
  select * into v_service from public.services where id = service_id and tenant_id = v_tenant and active;
  if v_service.id is null then return jsonb_build_object('status','INVALID_DATA','message','Serviço inválido.'); end if;

  v_ends := starts_at + make_interval(mins => v_service.duration_minutes + coalesce(v_service.buffer_before,0) + coalesce(v_service.buffer_after,0));
  v_token := encode(gen_random_bytes(16),'hex');

  begin
    insert into public.bookings (tenant_id, client_name, client_phone, professional_id, service_id, starts_at, ends_at, status, source, idempotency_key, confirmation_token)
    values (v_tenant, client->>'name', client->>'phone', professional_id, service_id, starts_at, v_ends, 'confirmed', 'public', idempotency_key, v_token)
    returning id into v_booking_id;
  exception when exclusion_violation then
    return jsonb_build_object('status','CONFLICT','message','Este horário acabou de ser reservado. Escolha outro.');
  when unique_violation then
    select id into v_booking_id from public.bookings where idempotency_key = idempotency_key;
    if v_booking_id is not null then
      return jsonb_build_object('status','CONFIRMED','booking_id', v_booking_id, 'confirmation_token', (select confirmation_token from public.bookings where id = v_booking_id));
    end if;
    return jsonb_build_object('status','CONFLICT','message','Não foi possível concluir.');
  end;

  return jsonb_build_object('status','CONFIRMED','booking_id', v_booking_id, 'confirmation_token', v_token);
end $$;
grant execute on function public.create_public_booking(text, uuid, uuid, timestamptz, jsonb, text) to anon, authenticated;

-- Cancel
create or replace function public.cancel_public_booking(token text, reason text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  select id into v_id from public.bookings where confirmation_token = token and status in ('confirmed','pending_payment');
  if v_id is null then return jsonb_build_object('status','TOKEN_INVALID'); end if;
  update public.bookings set status = 'cancelled', notes = coalesce(notes,'') || ' | cancel: ' || coalesce(reason,'') where id = v_id;
  return jsonb_build_object('status','CANCELLED','booking_id', v_id);
end $$;
grant execute on function public.cancel_public_booking(text, text) to anon, authenticated;