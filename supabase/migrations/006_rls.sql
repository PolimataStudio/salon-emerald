-- 006_rls.sql — Enable RLS and policies on all domain tables

alter table public.tenants enable row level security;
alter table public.units enable row level security;
alter table public.profiles enable row level security;
alter table public.clients enable row level security;
alter table public.professionals enable row level security;
alter table public.services enable row level security;
alter table public.schedules enable row level security;
alter table public.time_off enable row level security;
alter table public.resources enable row level security;
alter table public.bookings enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;
alter table public.commission_rules enable row level security;
alter table public.commissions enable row level security;
alter table public.cash_registers enable row level security;
alter table public.cash_movements enable row level security;
alter table public.audit_logs enable row level security;

-- Profiles: user sees own profile
drop policy if exists profiles_self on public.profiles;
create policy profiles_self on public.profiles for select using (id = auth.uid());

-- Tenant scoped helper policy pattern
-- (applied per table)
do $$
declare
  t text;
  tables text[] := array[
    'units','clients','professionals','services','schedules','time_off',
    'resources','bookings','orders','payments','commission_rules',
    'commissions','cash_registers','audit_logs'
  ];
begin
  foreach t in array tables loop
    execute format('drop policy if exists %I_tenant_select on public.%I', t, t);
    execute format('drop policy if exists %I_tenant_write on public.%I', t, t);
    execute format($f$
      create policy %I_tenant_select on public.%I
        for select using (tenant_id = public.current_tenant_id())
    $f$, t, t);
    execute format($f$
      create policy %I_tenant_write on public.%I
        for all using (tenant_id = public.current_tenant_id())
        with check (tenant_id = public.current_tenant_id())
    $f$, t, t);
  end loop;
end $$;

-- Special: bookings insert allowed for anonymous (public) via RPC only,
-- so we allow insert to authenticated only; public uses SECURITY DEFINER RPC.
drop policy if exists bookings_anon_insert on public.bookings;

-- orders children: access via order's tenant
drop policy if exists order_items_tenant on public.order_items;
create policy order_items_tenant on public.order_items
  for all using (
    exists (select 1 from public.orders o where o.id = order_items.order_id and o.tenant_id = public.current_tenant_id())
  ) with check (
    exists (select 1 from public.orders o where o.id = order_items.order_id and o.tenant_id = public.current_tenant_id())
  );

drop policy if exists cash_movements_tenant on public.cash_movements;
create policy cash_movements_tenant on public.cash_movements
  for all using (
    exists (select 1 from public.cash_registers c where c.id = cash_movements.cash_register_id and c.tenant_id = public.current_tenant_id())
  );

-- Tenants: user sees own tenant
drop policy if exists tenants_self on public.tenants;
create policy tenants_self on public.tenants for select
  using (id = public.current_tenant_id());