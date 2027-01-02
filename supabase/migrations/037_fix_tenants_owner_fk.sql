-- 037_fix_tenants_owner_fk.sql
-- Corrige FK de tenants.owner_id para apontar em auth.users(id),
-- consistente com subscriptions.user_id (migration 026) e com o restante do codebase.
-- Elimina o erro 23503 "not present in table users" ao criar tenant.

ALTER TABLE public.tenants DROP CONSTRAINT IF EXISTS tenants_owner_id_fkey;

ALTER TABLE public.tenants
  ADD CONSTRAINT tenants_owner_id_fkey
  FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE;

notify pgrst, 'reload schema';