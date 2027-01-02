-- ============================================================
-- 029 — Kiwify: arquitetura de assinaturas e checkout
-- ============================================================
-- Aditiva. Não apaga nem altera dados PayPal.
-- Fontes de verdade para acesso permanecem em `tenants`:
--   tenants.subscription_status, tenants.plan_id, tenants.plan_cycle,
--   tenants.trial_ends_at
-- `kiwify_*` é histórico/estado de cobrança da Kiwify.
-- ============================================================

-- ------------------------------------------------------------
-- 1) Extensão de `tenants` — rastreamento do provedor
-- ------------------------------------------------------------
alter table public.tenants
  add column if not exists payment_provider                text default 'paypal',
  add column if not exists kiwify_customer_id              text,
  add column if not exists kiwify_customer_email           text,
  add column if not exists kiwify_subscription_id          text,
  add column if not exists kiwify_last_event_at           timestamptz,
  add column if not exists subscription_current_period_end timestamptz;

create index if not exists idx_tenants_payment_provider
  on public.tenants(payment_provider);

create index if not exists idx_tenants_kiwify_sub
  on public.tenants(kiwify_subscription_id)
  where kiwify_subscription_id is not null;

-- ------------------------------------------------------------
-- 2) Intenções de contratação (antes do redirect Kiwify)
-- ------------------------------------------------------------
create table if not exists public.kiwify_checkout_intents (
  id                        uuid primary key default gen_random_uuid(),
  correlation_id            text not null unique,
  user_id                   uuid not null references auth.users(id) on delete cascade,
  user_email                text,
  tenant_id                 uuid not null references public.tenants(id) on delete cascade,
  plan_id                   text not null
                            check (plan_id in ('essencial','profissional','gestao')),
  plan_cycle                text not null
                            check (plan_cycle in ('monthly','quarterly','semiannual','yearly')),
  amount                    numeric(10,2) not null,
  currency                  text not null default 'BRL',
  checkout_url              text not null,
  status                    text not null default 'created'
                            check (status in ('created','checkout_opened','payment_pending','paid','expired','cancelled','rejected')),
  kiwify_order_id           text,
  kiwify_subscription_id    text,
  expires_at                timestamptz not null default (now() + interval '2 hours'),
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);

create index if not exists idx_kiwify_intents_user
  on public.kiwify_checkout_intents(user_id);
create index if not exists idx_kiwify_intents_tenant
  on public.kiwify_checkout_intents(tenant_id);
create index if not exists idx_kiwify_intents_status
  on public.kiwify_checkout_intents(status);
create index if not exists idx_kiwify_intents_order
  on public.kiwify_checkout_intents(kiwify_order_id)
  where kiwify_order_id is not null;
create index if not exists idx_kiwify_intents_email
  on public.kiwify_checkout_intents(lower(user_email))
  where user_email is not null;

-- ------------------------------------------------------------
-- 3) Log bruto de webhooks (idempotência)
-- ------------------------------------------------------------
create table if not exists public.kiwify_webhook_events (
  id              uuid primary key default gen_random_uuid(),
  event_signature text not null unique,
  event_type      text,
  order_id        text,
  subscription_id text,
  payload         jsonb not null,
  status          text not null default 'received'
                  check (status in ('received','processed','failed','ignored')),
  error_message   text,
  processed_at    timestamptz,
  created_at      timestamptz not null default now()
);

create index if not exists idx_kiwify_events_type
  on public.kiwify_webhook_events(event_type);
create index if not exists idx_kiwify_events_status
  on public.kiwify_webhook_events(status);
create index if not exists idx_kiwify_events_order
  on public.kiwify_webhook_events(order_id)
  where order_id is not null;

-- ------------------------------------------------------------
-- 4) Histórico de pagamentos (uma linha por cobrança)
-- ------------------------------------------------------------
create table if not exists public.kiwify_payments (
  id                      uuid primary key default gen_random_uuid(),
  tenant_id               uuid not null references public.tenants(id) on delete cascade,
  subscription_id         uuid references public.kiwify_checkout_intents(id) on delete set null,
  kiwify_order_id         text,
  kiwify_subscription_id  text,
  kiwify_charge_id        text,
  amount                  numeric(10,2) not null,
  currency                text not null default 'BRL',
  status                  text not null
                          check (status in ('pending','approved','refused','refunded','chargeback')),
  paid_at                 timestamptz,
  refunded_at             timestamptz,
  raw_event_id            uuid references public.kiwify_webhook_events(id) on delete set null,
  created_at              timestamptz not null default now()
);

create unique index if not exists idx_kiwify_payments_order_charge
  on public.kiwify_payments(kiwify_order_id, coalesce(kiwify_charge_id, ''))
  where kiwify_order_id is not null;

create index if not exists idx_kiwify_payments_tenant
  on public.kiwify_payments(tenant_id);

-- ------------------------------------------------------------
-- 5) RLS
-- ------------------------------------------------------------
alter table public.kiwify_checkout_intents enable row level security;
alter table public.kiwify_webhook_events  enable row level security;
alter table public.kiwify_payments         enable row level security;

-- Intents: usuário lê as suas
drop policy if exists "kiwify_intents_select_own" on public.kiwify_checkout_intents;
create policy "kiwify_intents_select_own"
  on public.kiwify_checkout_intents
  for select
  to authenticated
  using (user_id = auth.uid());

-- Payments: usuário lê os do seu tenant
drop policy if exists "kiwify_payments_select_own" on public.kiwify_payments;
create policy "kiwify_payments_select_own"
  on public.kiwify_payments
  for select
  to authenticated
  using (
    tenant_id in (
      select id from public.tenants where owner_id = auth.uid()
    )
  );

-- Webhook events: apenas service_role (Edge Function). Sem policy para authenticated/anon.
-- (RLS habilitado + ausência de policy = nenhum acesso por padrão.)

-- ------------------------------------------------------------
-- 6) Comentários de documentação
-- ------------------------------------------------------------
comment on column public.tenants.payment_provider is
  'Provedor ativo do tenant: paypal (legado) | kiwify (novo).';
comment on column public.tenants.subscription_current_period_end is
  'Data de término do período pago atual. Usada por rotinas de expiração/lazy-check.';
comment on table public.kiwify_checkout_intents is
  'Intenções de contratação Kiwify. Correlaciona redirect → webhook.';
comment on table public.kiwify_webhook_events is
  'Log bruto de webhooks Kiwify para idempotência e auditoria.';
comment on table public.kiwify_payments is
  'Histórico de cobranças Kiwify (compra/renovação/reembolso/chargeback).';