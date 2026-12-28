-- 026_paypal_subscriptions.sql
-- Assinaturas PayPal, eventos para idempotência, colunas de plano em tenants.

-- 1) Colunas de assinatura em tenants
alter table public.tenants
  add column if not exists plan_cycle text
    check (plan_cycle in ('monthly','quarterly','semiannual','yearly')),
  add column if not exists paypal_subscription_id text,
  add column if not exists paypal_plan_id text,
  add column if not exists subscription_started_at timestamptz,
  add column if not exists subscription_ends_at timestamptz;

create index if not exists idx_tenants_paypal_sub
  on public.tenants(paypal_subscription_id)
  where paypal_subscription_id is not null;

-- 2) Histórico de assinaturas
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  paypal_subscription_id text not null unique,
  paypal_plan_id text not null,
  plan_id text not null check (plan_id in ('essencial','profissional','gestao')),
  cycle text not null check (cycle in ('monthly','quarterly','semiannual','yearly')),
  amount numeric(12,2) not null default 0,
  currency text not null default 'BRL',
  status text not null default 'approval_pending'
    check (status in ('approval_pending','active','cancelled','suspended','expired','past_due','refunded')),
  started_at timestamptz,
  next_billing_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_subscriptions_tenant
  on public.subscriptions(tenant_id, created_at desc);

alter table public.subscriptions enable row level security;

drop policy if exists subscriptions_tenant_select on public.subscriptions;
create policy subscriptions_tenant_select on public.subscriptions
  for select using (tenant_id = public.current_tenant_id());

grant select on public.subscriptions to authenticated;

drop trigger if exists trg_subscriptions_set_tenant on public.subscriptions;
create trigger trg_subscriptions_set_tenant
  before insert on public.subscriptions
  for each row execute function public.set_tenant_id_if_null();

create or replace function public.set_subscription_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists trg_subscriptions_updated on public.subscriptions;
create trigger trg_subscriptions_updated
  before update on public.subscriptions
  for each row execute function public.set_subscription_updated_at();

-- 3) Log idempotente de eventos PayPal
create table if not exists public.paypal_events (
  id uuid primary key default gen_random_uuid(),
  event_id text not null unique,
  event_type text not null,
  resource_id text,
  payload jsonb not null,
  processed_at timestamptz,
  error text,
  created_at timestamptz not null default now()
);

create index if not exists idx_paypal_events_type
  on public.paypal_events(event_type, created_at desc);

alter table public.paypal_events enable row level security;
-- Sem policies para authenticated: apenas service_role lê/escreve.

-- 4) effective_subscription_status atualizado (respeita período pago após cancelamento)
create or replace function public.effective_subscription_status(p_tenant_id uuid) returns text
language sql stable security definer set search_path = public as $$
  select case
    when t.subscription_status = 'trial'
      and t.trial_ends_at is not null
      and t.trial_ends_at <= now() then 'expired'
    when t.subscription_status = 'cancelled'
      and t.subscription_ends_at is not null
      and t.subscription_ends_at > now() then 'active'
    else t.subscription_status
  end
  from public.tenants t where t.id = p_tenant_id
$$;

notify pgrst, 'reload schema';