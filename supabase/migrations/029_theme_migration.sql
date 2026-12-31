-- 029_theme_migration.sql
-- Migra os IDs antigos de preset para os novos (10 temas).
-- Preserva todas as configurações de cores/texturas/branding do tenant.

update public.tenants
   set settings = jsonb_set(
         settings,
         '{appearance,preset}',
         to_jsonb(
           case settings->'appearance'->>'preset'
             when 'emerald-original' then 'emerald-signature'
             when 'blush-elegance'   then 'blush-atelier'
             when 'botanical'        then 'botanical-sage'
             when 'midnight-luxury'  then 'noir-champagne'
             else settings->'appearance'->>'preset'
           end
         )
       )
 where settings ? 'appearance'
   and settings->'appearance' ? 'preset'
   and settings->'appearance'->>'preset' in
       ('emerald-original','blush-elegance','botanical','midnight-luxury');

notify pgrst, 'reload schema';