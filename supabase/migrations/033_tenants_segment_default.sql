-- 033_tenants_segment_default.sql
-- Adiciona DEFAULT na coluna segment (e outras eventuais NOT NULL sem default).
-- CHECK constraint em tenants.segment aceita apenas 'barber' ou 'salon'.
-- Emerald Salon usa 'salon'.

alter table public.tenants
  alter column segment set default 'salon';

-- Defensivo: outras colunas NOT NULL sem default que poderiam travar insert mínimo
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='tenants' and column_name='timezone'
      and is_nullable='NO' and column_default is null
  ) then
    execute 'alter table public.tenants alter column timezone set default ''America/Sao_Paulo''';
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='tenants' and column_name='currency'
      and is_nullable='NO' and column_default is null
  ) then
    execute 'alter table public.tenants alter column currency set default ''BRL''';
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='tenants' and column_name='locale'
      and is_nullable='NO' and column_default is null
  ) then
    execute 'alter table public.tenants alter column locale set default ''pt-BR''';
  end if;
end $$;

notify pgrst, 'reload schema';