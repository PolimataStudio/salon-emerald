-- 023_etapa5_operational_birthdays.sql
-- Etapa 5: Modo Operacional (agenda minimizada) e Aniversariantes de hoje.

-- 1) Índice para consultas de aniversariantes
create index if not exists idx_clients_tenant_birthdate
  on public.clients(tenant_id, birth_date)
  where deleted_at is null and birth_date is not null;

-- 2) Helper: minimiza nome do cliente ("Ana Clara" -> "Ana C.")
create or replace function public.minimize_client_name(p_name text) returns text
language sql immutable as $$
  select case
    when p_name is null or btrim(p_name) = '' then 'Cliente'
    when array_length(string_to_array(btrim(p_name), ' '), 1) <= 1 then btrim(p_name)
    else
      split_part(btrim(p_name), ' ', 1) || ' ' ||
      upper(left(
        (string_to_array(btrim(p_name), ' '))[array_length(string_to_array(btrim(p_name), ' '), 1)],
        1
      )) || '.'
  end
$$;

-- 3) RPC: agenda operacional do dia (somente campos não sensíveis)
create or replace function public.get_operational_agenda(p_date date default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_tenant uuid := public.current_tenant_id();
  v_role text := public.current_role();
  v_tz text;
  v_date date;
  v_tenant_name text;
  v_bookings jsonb;
begin
  if v_uid is null or v_tenant is null then
    return jsonb_build_object('error', 'UNAUTHENTICATED');
  end if;
  if v_role not in ('owner','admin','manager','reception','professional') then
    return jsonb_build_object('error', 'FORBIDDEN');
  end if;

  select t.name, coalesce(t.settings->>'timezone', 'America/Sao_Paulo')
    into v_tenant_name, v_tz
    from public.tenants t
   where t.id = v_tenant;

  v_date := coalesce(p_date, (now() at time zone v_tz)::date);

  perform public.expire_pending_bookings(v_tenant);

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', b.id,
    'starts_at', b.starts_at,
    'ends_at', b.ends_at,
    'status', b.status,
    'expires_at', b.expires_at,
    'client_label', public.minimize_client_name(b.client_name),
    'service_name', coalesce(
      (select s.name from public.services s where s.id = b.service_id),
      (select (svc->>'name') from jsonb_array_elements(coalesce(b.services, '[]'::jsonb)) svc limit 1),
      '—'
    ),
    'professional_name', coalesce(
      (select p.name from public.professionals p where p.id = b.professional_id),
      '—'
    )
  ) order by b.starts_at), '[]'::jsonb)
  into v_bookings
  from public.bookings b
  where b.tenant_id = v_tenant
    and (b.starts_at at time zone v_tz)::date = v_date;

  return jsonb_build_object(
    'date', v_date,
    'tenant_name', coalesce(v_tenant_name, 'Estabelecimento'),
    'timezone', v_tz,
    'generated_at', now(),
    'bookings', v_bookings
  );
end;
$$;

grant execute on function public.get_operational_agenda(date) to authenticated;

-- 4) RPC: aniversariantes de hoje (timezone do tenant)
create or replace function public.get_birthdays_today()
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_tenant uuid := public.current_tenant_id();
  v_role text := public.current_role();
  v_tz text;
  v_today date;
  v_list jsonb;
begin
  if v_uid is null or v_tenant is null then
    return jsonb_build_object('error', 'UNAUTHENTICATED');
  end if;
  if v_role not in ('owner','admin','manager','reception','professional') then
    return jsonb_build_object('error', 'FORBIDDEN');
  end if;

  select coalesce(t.settings->>'timezone', 'America/Sao_Paulo')
    into v_tz
    from public.tenants t
   where t.id = v_tenant;

  v_today := (now() at time zone v_tz)::date;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id,
    'name', c.name,
    'phone', c.phone,
    'marketing_consent', coalesce(c.marketing_consent, false)
  ) order by c.name), '[]'::jsonb)
  into v_list
  from public.clients c
  where c.tenant_id = v_tenant
    and c.deleted_at is null
    and c.birth_date is not null
    and extract(month from c.birth_date) = extract(month from v_today)
    and extract(day   from c.birth_date) = extract(day   from v_today);

  return jsonb_build_object(
    'date', v_today,
    'timezone', v_tz,
    'birthdays', v_list
  );
end;
$$;

grant execute on function public.get_birthdays_today() to authenticated;

notify pgrst, 'reload schema';