-- 017_order_items_commission.sql
-- Garante colunas usadas pelo frontend em order_items/services e recarrega schema cache.

alter table public.order_items
  add column if not exists service_id uuid references public.services(id) on delete set null,
  add column if not exists name text,
  add column if not exists professional_id uuid references public.professionals(id) on delete set null,
  add column if not exists unit_price numeric(12,2) not null default 0,
  add column if not exists quantity int not null default 1,
  add column if not exists total numeric(12,2) not null default 0,
  add column if not exists commission_pct numeric(5,2) not null default 40;

alter table public.services
  add column if not exists commission_pct numeric(5,2) not null default 40;

-- Recarrega schema cache do PostgREST
notify pgrst, 'reload schema';