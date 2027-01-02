-- 032_fix_create_tenant_rpc.sql
-- Corrige a função create_tenant_for_current_user para usar auth.uid()
-- e evitar foreign key violations com auth.users.

create or replace function public.create_tenant_for_current_user(
  p_name text,
  p_slug text,
  p_open text default '09:00',
  p_close text default '19:00',
  p_interval int default 30
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_user_id uuid;
  v_tenant_id uuid;
  v_slug text;
  v_existing_id uuid;
begin
  -- 1) Usuário autenticado (fonte de verdade)
  v_user_id := auth.uid();
  if v_user_id is null then
    return jsonb_build_object('error', 'UNAUTHENTICATED');
  end if;

  -- 2) Confirmar que o usuário existe em auth.users
  if not exists (select 1 from auth.users where id = v_user_id) then
    return jsonb_build_object('error', 'USER_NOT_FOUND');
  end if;

  -- 3) Já existe tenant?
  select id into v_existing_id
    from public.tenants
   where owner_id = v_user_id
   limit 1;

  if v_existing_id is not null then
    return jsonb_build_object('error', 'ALREADY_HAS_TENANT', 'tenant_id', v_existing_id);
  end if;

  -- 4) Normalizar slug
  v_slug := lower(regexp_replace(p_slug, '[^a-z0-9-]', '', 'g'));
  if v_slug is null or length(v_slug) < 3 then
    v_slug := lower(regexp_replace(p_name, '[^a-z0-9]', '-', 'g'));
  end if;

  -- 5) Inserir tenant (sem RLS, pois security definer)
  begin
    insert into public.tenants (name, slug, owner_id, settings)
    values (
      p_name,
      v_slug,
      v_user_id,
      jsonb_build_object(
        'open', p_open,
        'close', p_close,
        'slot_interval', p_interval
      )
    )
    returning id into v_tenant_id;
  exception
    when unique_violation then
      return jsonb_build_object('error', 'SLUG_TAKEN');
    when others then
      return jsonb_build_object('error', sqlerrm);
  end;

  return jsonb_build_object(
    'ok', true,
    'tenant_id', v_tenant_id,
    'slug', v_slug
  );
end;
$$;

grant execute on function public.create_tenant_for_current_user(text, text, text, text, int) to authenticated;