-- 019_trial_limit_enforce.sql
-- Corrige a ordem dos triggers: o limite precisa resolver tenant_id antes de contar.
-- Reforça effective_subscription_status e recria os triggers de limite.

create or replace function public.effective_subscription_status(p_tenant_id uuid) returns text
language sql stable security definer set search_path = public as $$
  select case
    when t.subscription_status = 'trial'
      and t.trial_ends_at is not null
      and t.trial_ends_at <= now()
      then 'expired'
    else t.subscription_status
  end
  from public.tenants t where t.id = p_tenant_id
$$;

create or replace function public.enforce_professional_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_count int;
  v_status text;
  v_tenant uuid;
begin
  v_tenant := new.tenant_id;
  if v_tenant is null then
    v_tenant := public.current_tenant_id();
    new.tenant_id := v_tenant;
  end if;
  if v_tenant is null then
    return new;
  end if;

  select public.effective_subscription_status(v_tenant) into v_status;

  if v_status = 'trial' then
    select count(*) into v_count
      from public.professionals
     where tenant_id = v_tenant
       and coalesce(status, 'active') = 'active';
    if v_count >= 1 then
      raise exception 'TRIAL_LIMIT_PROFESSIONALS: o plano de teste permite até 1 profissional. Faça upgrade em Planos para adicionar mais.'
        using errcode = 'P0001';
    end if;
  elsif v_status in ('expired','cancelled','past_due') then
    raise exception 'SUBSCRIPTION_INACTIVE: assinatura inativa. Faça upgrade em Planos para continuar.'
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_professional_limit on public.professionals;
create trigger trg_enforce_professional_limit
  before insert on public.professionals
  for each row execute function public.enforce_professional_limit();

-- Limite de clientes (5) com a mesma correção de tenant_id
create or replace function public.enforce_client_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_count int;
  v_status text;
  v_tenant uuid;
begin
  v_tenant := new.tenant_id;
  if v_tenant is null then
    v_tenant := public.current_tenant_id();
    new.tenant_id := v_tenant;
  end if;
  if v_tenant is null then
    return new;
  end if;

  select public.effective_subscription_status(v_tenant) into v_status;

  if v_status = 'trial' then
    select count(*) into v_count
      from public.clients
     where tenant_id = v_tenant and deleted_at is null;
    if v_count >= 5 then
      raise exception 'TRIAL_LIMIT_CLIENTS: o plano de teste permite até 5 clientes. Faça upgrade em Planos para adicionar mais.'
        using errcode = 'P0001';
    end if;
  elsif v_status in ('expired','cancelled','past_due') then
    raise exception 'SUBSCRIPTION_INACTIVE: assinatura inativa. Faça upgrade em Planos para continuar.'
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_client_limit on public.clients;
create trigger trg_enforce_client_limit
  before insert on public.clients
  for each row execute function public.enforce_client_limit();

notify pgrst, 'reload schema';