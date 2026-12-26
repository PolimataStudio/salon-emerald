-- 018_order_items_item_type.sql
-- Garante item_type com default e recarrega o schema cache do PostgREST.

alter table public.order_items
  add column if not exists item_type text not null default 'service';

-- Backfill defensivo (caso existam linhas antigas sem valor)
update public.order_items set item_type = 'service' where item_type is null;

notify pgrst, 'reload schema';