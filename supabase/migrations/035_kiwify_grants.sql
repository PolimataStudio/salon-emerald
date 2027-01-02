-- 035_kiwify_grants.sql
-- Adiciona GRANT SELECT para authenticated nas tabelas kiwify_*.
-- Sem grant, o PostgREST retorna 403 mesmo com RLS policy válida.
-- kiwify_webhook_events NÃO recebe grant (só service_role via edge function).

grant select on public.kiwify_checkout_intents to authenticated;
grant select on public.kiwify_payments to authenticated;