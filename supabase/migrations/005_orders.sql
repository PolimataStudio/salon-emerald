-- 005_orders.sql
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  unit_id uuid references public.units(id) on delete set null,
  client_id uuid references public.clients(id) on delete set null,
  booking_id uuid references public.bookings(id) on delete set null,
  status text not null default 'open' check (status in ('open','in_payment','closed','refunded')),
  subtotal numeric(12,2) not null default 0,
  discount numeric(12,2) not null default 0,
  tip numeric(12,2) not null default 0,
  total numeric(12,2) not null default 0,
  closed_at timestamptz,
  closed_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists idx_orders_tenant on public.orders(tenant_id);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  item_type text not null check (item_type in ('service','product','combo','subscription')),
  reference_id uuid,
  professional_id uuid references public.professionals(id) on delete set null,
  quantity int not null default 1 check (quantity > 0),
  unit_price numeric(12,2) not null default 0,
  discount numeric(12,2) not null default 0,
  total numeric(12,2) not null default 0
);
create index if not exists idx_order_items_order on public.order_items(order_id);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  method text not null check (method in ('cash','pix','credit','debit','transfer','other')),
  amount numeric(12,2) not null check (amount > 0),
  status text not null default 'confirmed' check (status in ('pending','confirmed','failed','refunded')),
  provider text,
  provider_payment_id text,
  paid_at timestamptz,
  idempotency_key text unique,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.commission_rules (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  scope text not null check (scope in ('service','product','combo','subscription')),
  reference_id uuid,
  professional_id uuid references public.professionals(id) on delete set null,
  percentage numeric(5,2),
  fixed_amount numeric(12,2),
  active boolean not null default true
);

create table if not exists public.commissions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  professional_id uuid not null references public.professionals(id) on delete cascade,
  order_item_id uuid references public.order_items(id) on delete set null,
  rule_id uuid references public.commission_rules(id) on delete set null,
  base_amount numeric(12,2) not null default 0,
  percentage numeric(5,2),
  amount numeric(12,2) not null default 0,
  status text not null default 'pending' check (status in ('pending','paid','cancelled')),
  period_start date,
  period_end date,
  created_at timestamptz not null default now()
);

create table if not exists public.cash_registers (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  unit_id uuid references public.units(id) on delete set null,
  opened_at timestamptz not null default now(),
  opened_by uuid references auth.users(id) on delete set null,
  opening_amount numeric(12,2) not null default 0,
  closed_at timestamptz,
  closed_by uuid references auth.users(id) on delete set null,
  closing_amount numeric(12,2),
  status text not null default 'open' check (status in ('open','closed'))
);

create table if not exists public.cash_movements (
  id uuid primary key default gen_random_uuid(),
  cash_register_id uuid not null references public.cash_registers(id) on delete cascade,
  type text not null check (type in ('sale','sangria','suprimento','expense','refund')),
  amount numeric(12,2) not null,
  method text,
  reference_id uuid,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references public.tenants(id) on delete set null,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity text,
  entity_id uuid,
  before jsonb,
  after jsonb,
  ip text,
  created_at timestamptz not null default now()
);