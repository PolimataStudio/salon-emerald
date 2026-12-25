-- 003_catalog.sql
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  phone text,
  email text,
  birth_date date,
  notes text,
  marketing_consent boolean not null default false,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists idx_clients_tenant on public.clients(tenant_id);
create index if not exists idx_clients_phone on public.clients(tenant_id, phone);

create table if not exists public.professionals (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  unit_id uuid references public.units(id) on delete set null,
  user_id uuid references auth.users(id) on delete set null,
  name text not null,
  display_name text,
  specialties text[] not null default '{}',
  status text not null default 'active' check (status in ('active','inactive')),
  color text,
  created_at timestamptz not null default now()
);
create index if not exists idx_professionals_tenant on public.professionals(tenant_id);

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  description text,
  duration_minutes int not null check (duration_minutes > 0),
  buffer_before int not null default 0,
  buffer_after int not null default 0,
  price numeric(12,2) not null default 0 check (price >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists idx_services_tenant on public.services(tenant_id);

create table if not exists public.professional_services (
  professional_id uuid not null references public.professionals(id) on delete cascade,
  service_id uuid not null references public.services(id) on delete cascade,
  primary key (professional_id, service_id)
);

create table if not exists public.schedules (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  professional_id uuid not null references public.professionals(id) on delete cascade,
  weekday int not null check (weekday between 0 and 6),
  start_time time not null,
  end_time time not null,
  break_start time,
  break_end time,
  effective_from date,
  effective_to date,
  check (end_time > start_time)
);
create index if not exists idx_schedules_prof on public.schedules(professional_id);

create table if not exists public.time_off (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  professional_id uuid not null references public.professionals(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text,
  type text not null default 'vacation' check (type in ('vacation','day_off','block','holiday','other')),
  check (ends_at > starts_at)
);