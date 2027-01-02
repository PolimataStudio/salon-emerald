-- 039_service_role_grants.sql
-- Concede privilégios de tabela ao service_role nas tabelas usadas pelas Edge Functions.
-- O service_role ignora RLS, mas precisa de GRANT para acessar as tabelas.

-- Tabelas principais usadas pela função kiwify-create-checkout
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tenants TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.kiwify_checkout_intents TO service_role;

-- Tabelas usadas por outras funções (webhook, status)
GRANT SELECT, INSERT, UPDATE, DELETE ON public.kiwify_payments TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.kiwify_webhook_events TO service_role;

-- Opcional: se outras Edge Functions (paypal legado, notificações) ainda existirem,
-- conceda também nas tabelas que elas usam. Exemplo:
-- GRANT SELECT, INSERT, UPDATE, DELETE ON public.subscriptions TO service_role;