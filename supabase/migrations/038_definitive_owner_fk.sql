-- 038_definitive_owner_fk.sql
-- Remove qualquer FK em tenants.owner_id e recria apontando para auth.users.
-- Verifica o resultado com SELECT ao final.

-- 1) Diagnóstico ANTES
DO $$
DECLARE
  r RECORD;
BEGIN
  RAISE NOTICE '--- FKs ANTES ---';
  FOR r IN
    SELECT tc.constraint_name, ccu.table_schema || '.' || ccu.table_name AS target
    FROM information_schema.table_constraints tc
    JOIN information_schema.constraint_column_usage ccu
      ON tc.constraint_name = ccu.constraint_name
    WHERE tc.table_schema = 'public'
      AND tc.table_name = 'tenants'
      AND tc.constraint_type = 'FOREIGN KEY'
  LOOP
    RAISE NOTICE '  % -> %', r.constraint_name, r.target;
  END LOOP;
END $$;

-- 2) Drop TODAS as FKs que envolvem owner_id
DO $$
DECLARE
  r RECORD;
  owner_attnum smallint;
BEGIN
  SELECT attnum INTO owner_attnum
  FROM pg_attribute
  WHERE attrelid = 'public.tenants'::regclass AND attname = 'owner_id';

  FOR r IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.tenants'::regclass
      AND contype = 'f'
      AND owner_attnum = ANY(conkey)
  LOOP
    EXECUTE format('ALTER TABLE public.tenants DROP CONSTRAINT %I', r.conname);
    RAISE NOTICE 'Dropped FK: %', r.conname;
  END LOOP;
END $$;

-- 3) Cria FK nova para auth.users
ALTER TABLE public.tenants
  ADD CONSTRAINT tenants_owner_id_fkey
  FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- 4) Verificação DEPOIS (o SELECT aparece no output do SQL Editor)
SELECT
  tc.constraint_name,
  ccu.table_schema || '.' || ccu.table_name AS fk_target
FROM information_schema.table_constraints tc
JOIN information_schema.constraint_column_usage ccu
  ON tc.constraint_name = ccu.constraint_name
WHERE tc.table_schema = 'public'
  AND tc.table_name = 'tenants'
  AND tc.constraint_type = 'FOREIGN KEY';