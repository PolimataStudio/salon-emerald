-- 004_booking.sql
create table if not exists public.resources (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  unit_id uuid references public.units(id) on delete set null,
  name text not null,
  type text not null default 'chair' check (type in ('chair','cabin','washbasin','equipment','door')),
  capacity int not null default 1,
  active boolean not null default true
);

create table if not exists public.service_resources (
  service_id uuid not null references public.services(id) on delete cascade,
  resource_id uuid not null references public.resources(id) on delete cascade,
  quantity int not null default 1,
  primary key (service_id, resource_id)
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  unit_id uuid references public.units(id) on delete set null,
  client_id uuid references public.clients(id) on delete set null,
  client_name text,
  client_phone text,
  professional_id uuid references public.professionals(id) on delete set null,
  service_id uuid references public.services(id) on delete set null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  time_range tstzrange generated always as (tstzrange(starts_at, ends_at, '[)')) stored,
  status text not null default 'pending' check (status in ('requested','pending_payment','confirmed','in_progress','completed','cancelled','no_show','expired')),
  source text not null default 'public' check (source in ('public','admin','walkin')),
  idempotency_key text unique,
  notes text,
  confirmation_token text,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index if not exists idx_bookings_tenant_start on public.bookings(tenant_id, starts_at);
create index if not exists idx_bookings_prof_start on public.bookings(professional_id, starts_at);
create index if not exists idx_bookings_token on public.bookings(confirmation_token);

-- No-overlap constraint per professional, only for active statuses
alter table public.bookings
  drop constraint if exists bookings_no_overlap;
alter table public.bookings
  add constraint bookings_no_overlap
  exclude using gist (
    professional_id with =,
    time_range with &&
  )
  where (status in ('requested','pending_payment','confirmed','in_progress') and professional_id is not null);

create table if not exists public.booking_resources (
  booking_id uuid not null references public.bookings(id) on delete cascade,
  resource_id uuid not null references public.resources(id) on delete cascade,
  quantity int not null default 1,
  primary key (booking_id, resource_id)
);