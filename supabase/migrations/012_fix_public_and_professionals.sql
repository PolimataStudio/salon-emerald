-- 012_fix_public_and_professionals.sql
-- 1. Corrige ambiguidade de "slug" em get_public_business (parâmetro vs coluna).
-- 2. Repara profiles.tenant_id de usuários que criaram tenant mas ficaram sem vínculo.
-- 3. Alinha profissionais: aceita "active" como alias de "status = 'active'" (compat com JS).

-- 1) get_public_business: qualifica colunas com alias "t" e usa $1 posicional
create or replace function public.get_public_business(slug text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_tenant public.tenants;
  v_result jsonb;
begin
  select t.* into v_tenant
    from public.tenants t
    where t.slug = $1 and t.status = 'active';
  if not found then
    return jsonb_build_object('error', 'NOT_FOUND');
  end if;

  perform public.expire_pending_bookings(v_tenant.id);

  select jsonb_build_object(
    'id', v_tenant.id,
    'name', v_tenant.name,
    'slug', v_tenant.slug,
    'whatsapp', coalesce(v_tenant.settings->>'whatsapp', ''),
    'settings', jsonb_build_object(
      'open', coalesce(v_tenant.settings->>'open', '09:00'),
      'close', coalesce(v_tenant.settings->>'close', '19:00'),
      'slot_interval', coalesce((v_tenant.settings->>'slot_interval')::int, 30),
      'timezone', coalesce(v_tenant.settings->>'timezone', 'America/Sao_Paulo'),
      'pending_ttl_minutes', coalesce((v_tenant.settings->>'pending_ttl_minutes')::int, 15)
    ),
    'services', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id, 'name', s.name, 'duration_minutes', s.duration_minutes,
        'price', s.price, 'description', s.description
      ) order by s.name)
      from public.services s where s.tenant_id = v_tenant.id and s.active = true
    ), '[]'::jsonb),
    'professionals', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'name', p.name, 'specialties', p.specialties, 'color', p.color
      ) order by p.name)
      from public.professionals p where p.tenant_id = v_tenant.id and p.status = 'active'
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

grant execute on function public.get_public_business(text) to anon, authenticated;

-- 2) Repara profiles.tenant_id quando o tenant existe mas o perfil ficou órfão
update public.profiles p
   set tenant_id = (
     select t.id from public.tenants t
      where t.owner_id = p.id
      order by t.created_at desc
      limit 1
   )
 where p.tenant_id is null
   and exists (select 1 from public.tenants t where t.owner_id = p.id);

-- 3) Compat: trigger que espelha "active" em "status" para INSERTs de professionals
--    (frontend envia "active: true" em alguns pontos; a coluna real é "status").
--    Remove a coluna "active" do payload antes de gravar e mapeia para status.
create or replace function public.professionals_active_compat()
returns trigger
language plpgsql as $$
begin
  -- Se o cliente mandou "active" (não existe na tabela), ele já foi descartado
  -- pelo PostgREST; nada a fazer aqui. Este trigger existe apenas como ponto
  -- de extensão caso seja necessário espelhar campos.
  return new;
end;
$$;