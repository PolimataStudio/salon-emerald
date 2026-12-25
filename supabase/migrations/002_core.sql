-- 002_core.sql
create table if not exists public.tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,60}$'),
  segment text not null check (segment in ('barber','salon')),
  status text not null default 'active' check (status in ('active','suspended','deleted')),
  created_at timestamptz not null default now()
);

create table if not exists public.units (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  address text,
  timezone text not null default 'America/Sao_Paulo',
  phone text,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_units_tenant on public.units(tenant_id);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  tenant_id uuid references public.tenants(id) on delete set null,
  unit_id uuid references public.units(id) on delete set null,
  name text,
  email text,
  role text not null default 'owner' check (role in ('owner','admin','manager','reception','professional','finance')),
  status text not null default 'active' check (status in ('active','invited','disabled')),
  created_at timestamptz not null default now()
);
create index if not exists idx_profiles_tenant on public.profiles(tenant_id);

-- Helper: current tenant_id for RLS
create or replace function public.current_tenant_id() returns uuid
language sql stable security definer set search_path = public as $$
  select tenant_id from public.profiles where id = auth.uid()
$$;

create or replace function public.current_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;