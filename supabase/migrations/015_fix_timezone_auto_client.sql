-- 015_fix_timezone_auto_client.sql
-- 1. Reforça trigger de tenant_id em inserts.
-- 2. Cria cliente automaticamente ao inserir booking.
-- 3. Corrige get_availability usando o timezone do tenant.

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
    execute format('create trigger trg_set_tenant_id before insert on public.%I for each row execute function public.set_tenant_id_if_null()', t);
  end loop;
end $$;

-- Auto cliente em bookings (público e manual)
create or replace function public.ensure_booking_client() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_phone text;
  v_client uuid;
begin
  if new.tenant_id is null then
    new.tenant_id := public.current_tenant_id();
  end if;
  if new.client_id is not null then
    return new;
  end if;

  v_phone := regexp_replace(coalesce(new.client_phone, ''), '[^0-9]', '', 'g');

  select c.id into v_client
    from public.clients c
   where c.tenant_id = new.tenant_id
     and (
       (v_phone <> '' and regexp_replace(coalesce(c.phone, ''), '[^0-9]', '', 'g') = v_phone)
       or (v_phone = '' and lower(coalesce(c.name, '')) = lower(coalesce(new.client_name, '')))
     )
   limit 1;

  if v_client is null and (coalesce(new.client_name, '') <> '' or v_phone <> '') then
    insert into public.clients (tenant_id, name, phone)
    values (new.tenant_id, coalesce(nullif(new.client_name, ''), 'Cliente'), nullif(new.client_phone, ''))
    returning id into v_client;
  end if;

  new.client_id := v_client;
  return new;
end;
$$;

drop trigger if exists trg_ensure_booking_client on public.bookings;
create trigger trg_ensure_booking_client
  before insert on public.bookings
  for each row execute function public.ensure_booking_client();

-- get_availability com timezone do tenant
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
  v_tz text;
  v_open time; v_close time; v_interval int; v_duration int;
  v_day_start timestamptz; v_day_end timestamptz;
  v_cursor timestamptz; v_end timestamptz;
  v_slots jsonb := '[]'::jsonb;
  v_prof record; v_has_conflict boolean;
begin
  select * into v_tenant from public.tenants where slug = tenant_slug and status = 'active';
  if not found then return jsonb_build_object('error', 'TENANT_NOT_FOUND'); end if;

  perform public.expire_pending_bookings(v_tenant.id);

  select * into v_service from public.services
    where id = service_id and tenant_id = v_tenant.id and active = true;
  if not found then return jsonb_build_object('error', 'SERVICE_NOT_FOUND'); end if;

  v_tz := coalesce(v_tenant.settings->>'timezone', 'America/Sao_Paulo');
  v_open := coalesce((v_tenant.settings->>'open')::time, '09:00');
  v_close := coalesce((v_tenant.settings->>'close')::time, '19:00');
  v_interval := coalesce((v_tenant.settings->>'slot_interval')::int, 30);
  v_duration := v_service.duration_minutes;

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

grant execute on function public.get_availability(text, uuid, uuid, date) to anon, authenticated;