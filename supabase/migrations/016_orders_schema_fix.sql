-- 016_orders_schema_fix.sql
-- Adiciona colunas ausentes em orders usadas pelo frontend e recarrega o schema cache.

alter table public.orders add column if not exists client_name text;
alter table public.orders add column if not exists client_phone text;
alter table public.orders add column if not exists subtotal numeric(12,2) not null default 0;
alter table public.orders add column if not exists discount numeric(12,2) not null default 0;
alter table public.orders add column if not exists total numeric(12,2) not null default 0;
alter table public.orders add column if not exists payment_method text;
alter table public.orders add column if not exists closed_at timestamptz;

-- Recarrega o schema cache do PostgREST imediatamente
notify pgrst, 'reload schema';