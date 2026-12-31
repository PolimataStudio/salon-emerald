-- 028_plan_limits.sql
-- Enforcement de limite de profissionais por plano (trial=1, essencial=2, profissional=5, gestao=10).

create or replace function public.enforce_professional_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_count int;
  v_status text;
  v_tenant uuid;
  v_plan text;
  v_limit int := 1;
begin
  v_tenant := new.tenant_id;
  if v_tenant is null then
    v_tenant := public.current_tenant_id();
    new.tenant_id := v_tenant;
  end if;
  if v_tenant is null then return new; end if;

  select public.effective_subscription_status(v_tenant) into v_status;

  if v_status = 'trial' then
    v_limit := 1;
  elsif v_status = 'active' then
    select coalesce(plan_id, 'essencial') into v_plan from public.tenants where id = v_tenant;
    if v_plan = 'essencial' then v_limit := 2;
    elsif v_plan = 'profissional' then v_limit := 5;
    elsif v_plan = 'gestao' then v_limit := 10;
    else v_limit := 2;
    end if;
  else
    raise exception 'SUBSCRIPTION_INACTIVE: assinatura inativa. Faça upgrade em Planos para continuar.'
      using errcode = 'P0001';
  end if;

  select count(*) into v_count
    from public.professionals
   where tenant_id = v_tenant
     and coalesce(status, 'active') = 'active';

  if v_count >= v_limit then
    raise exception 'PLAN_LIMIT_PROFESSIONALS: seu plano permite até % profissional(is) ativo(s). Faça upgrade em Planos para adicionar mais.', v_limit
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_professional_limit on public.professionals;
create trigger trg_enforce_professional_limit
  before insert on public.professionals
  for each row execute function public.enforce_professional_limit();

notify pgrst, 'reload schema';