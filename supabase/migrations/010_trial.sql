-- 010_trial.sql
-- Período de teste gratuito de 72h e status de assinatura em tenants.
-- Enforcement de limites (1 profissional, 5 clientes) durante o trial.
-- Nenhum dado histórico é apagado na expiração.

alter table public.tenants
  add column if not exists trial_started_at timestamptz,
  add column if not exists trial_ends_at timestamptz,
  add column if not exists subscription_status text not null default 'active'
    check (subscription_status in ('trial','active','expired','cancelled','past_due')),
  add column if not exists plan_id text;

-- Tenants existentes (pré-trial) permanecem ativos.
update public.tenants
  set subscription_status = 'active',
      trial_started_at = coalesce(trial_started_at, created_at),
      trial_ends_at = coalesce(trial_ends_at, created_at + interval '72 hours')
  where subscription_status = 'active' and trial_ends_at is null;

-- Helper: status efetivo (expira trial cujo prazo passou, sem depender de cron).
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

-- Enforcement de limite: profissionais (máx. 1 durante trial).
create or replace function public.enforce_professional_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_count int;
  v_status text;
begin
  select effective_subscription_status(new.tenant_id) into v_status;
  if v_status = 'trial' then
    select count(*) into v_count from public.professionals
      where tenant_id = new.tenant_id and coalesce(status, 'active') = 'active';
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

-- Enforcement de limite: clientes (máx. 5 durante trial).
create or replace function public.enforce_client_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_count int;
  v_status text;
begin
  select effective_subscription_status(new.tenant_id) into v_status;
  if v_status = 'trial' then
    select count(*) into v_count from public.clients
      where tenant_id = new.tenant_id and deleted_at is null;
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

-- RPC de onboarding: passa a criar tenant em status 'trial' (72h) e
-- vincular profiles.tenant_id (necessário para RLS nas inserções seguintes).
drop function if exists public.create_tenant_for_current_user(text, text, text, text, int);
drop function if exists public.create_tenant_for_current_user(varchar, varchar, varchar, varchar, int);

create or replace function public.create_tenant_for_current_user(
  p_name text, p_slug text,
  p_open text default '09:00', p_close text default '19:00',
  p_interval int default 30
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_tenant_id uuid;
  v_slug text := lower(regexp_replace(coalesce(p_slug, ''), '[^a-z0-9-]+', '-', 'g'));
begin
  if v_uid is null then return jsonb_build_object('error','UNAUTHENTICATED'); end if;
  if exists (select 1 from public.tenants where owner_id = v_uid) then
    return jsonb_build_object('error','ALREADY_HAS_TENANT');
  end if;
  if exists (select 1 from public.tenants where slug = v_slug) then
    return jsonb_build_object('error','SLUG_TAKEN');
  end if;

  insert into public.tenants (
    name, slug, segment, status, owner_id, settings,
    subscription_status, trial_started_at, trial_ends_at, plan_id
  ) values (
    p_name, v_slug, 'salon', 'active', v_uid,
    jsonb_build_object(
      'open', p_open, 'close', p_close,
      'slot_interval', p_interval,
      'timezone', 'America/Sao_Paulo',
      'default_commission_pct', 40
    ),
    'trial', now(), now() + interval '72 hours', 'trial-72h'
  ) returning id into v_tenant_id;

  insert into public.profiles (id, tenant_id, role, status)
    values (v_uid, v_tenant_id, 'owner', 'active')
    on conflict (id) do update
      set tenant_id = excluded.tenant_id, role = 'owner';

  return jsonb_build_object('tenant_id', v_tenant_id, 'slug', v_slug);
end;
$$;

grant execute on function public.create_tenant_for_current_user(text, text, text, text, int) to authenticated;