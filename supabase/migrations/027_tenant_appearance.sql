-- 027_tenant_appearance.sql
-- Emerald Studio — base de arquitetura.
-- 1) Check constraint simples em tenants.settings.appearance (JSONB)
-- 2) Buckets no Storage: tenant-logos (público) e tenant-branding (privado)
-- 3) Policies RLS em storage.objects
-- 4) Permissão para admin (não-owner) atualizar tenants (settings) — necessária para o Studio
-- 5) RPC pública get_public_tenant_branding(slug) para o link de agendamento

-- ============================================================
-- 1) Constraint no JSONB de appearance
-- ============================================================

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'tenants_appearance_is_object'
  ) then
    alter table public.tenants
      add constraint tenants_appearance_is_object
      check (
        settings -> 'appearance' is null
        or jsonb_typeof(settings -> 'appearance') = 'object'
      );
  end if;
end $$;

-- ============================================================
-- 2) Buckets
-- ============================================================

-- tenant-logos — PÚBLICO (usado no link de agendamento sem autenticação)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'tenant-logos',
  'tenant-logos',
  true,
  2097152, -- 2MB
  array['image/png', 'image/webp', 'image/jpeg']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- tenant-branding — PRIVADO (texturas e wallpapers do estabelecimento)
-- SVG não é aceito de uploads do cliente (evita XSS); apenas PNG/WebP/JPEG.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'tenant-branding',
  'tenant-branding',
  false,
  5242880, -- 5MB
  array['image/png', 'image/webp', 'image/jpeg']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- ============================================================
-- 3) Policies em storage.objects
--    Path esperado: "{tenant_id}/logo/...", "{tenant_id}/textures/...", "{tenant_id}/wallpapers/..."
-- ============================================================

-- ---------------- tenant-logos (leitura pública via bucket public; escrita restrita) ----------------

drop policy if exists "tenant_logos_insert_own" on storage.objects;
create policy "tenant_logos_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'tenant-logos'
    and (storage.foldername(name))[1] = public.current_tenant_id()::text
    and public.current_role() in ('owner','admin')
  );

drop policy if exists "tenant_logos_update_own" on storage.objects;
create policy "tenant_logos_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'tenant-logos'
    and (storage.foldername(name))[1] = public.current_tenant_id()::text
    and public.current_role() in ('owner','admin')
  );

drop policy if exists "tenant_logos_delete_own" on storage.objects;
create policy "tenant_logos_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'tenant-logos'
    and (storage.foldername(name))[1] = public.current_tenant_id()::text
    and public.current_role() in ('owner','admin')
  );

-- ---------------- tenant-branding (privado; leitura/escrita do próprio tenant) ----------------

drop policy if exists "tenant_branding_select_own" on storage.objects;
create policy "tenant_branding_select_own"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'tenant-branding'
    and (storage.foldername(name))[1] = public.current_tenant_id()::text
  );

drop policy if exists "tenant_branding_insert_own" on storage.objects;
create policy "tenant_branding_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'tenant-branding'
    and (storage.foldername(name))[1] = public.current_tenant_id()::text
    and public.current_role() in ('owner','admin')
  );

drop policy if exists "tenant_branding_update_own" on storage.objects;
create policy "tenant_branding_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'tenant-branding'
    and (storage.foldername(name))[1] = public.current_tenant_id()::text
    and public.current_role() in ('owner','admin')
  );

drop policy if exists "tenant_branding_delete_own" on storage.objects;
create policy "tenant_branding_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'tenant-branding'
    and (storage.foldername(name))[1] = public.current_tenant_id()::text
    and public.current_role() in ('owner','admin')
  );

-- ============================================================
-- 4) Admin (não-owner) pode atualizar tenants — necessário para salvar appearance
--    (a policy tenants_self existente permite only owner no with check)
-- ============================================================

drop policy if exists "tenants_admin_update" on public.tenants;
create policy "tenants_admin_update"
  on public.tenants
  for update
  to authenticated
  using (
    id = public.current_tenant_id()
    and public.current_role() = 'admin'
  )
  with check (
    id = public.current_tenant_id()
    and public.current_role() = 'admin'
  );

-- ============================================================
-- 5) RPC pública — dados visuais do tenant no link de agendamento
-- ============================================================

create or replace function public.get_public_tenant_branding(p_slug text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_tenant public.tenants;
  v_appearance jsonb;
  v_branding jsonb;
begin
  select t.* into v_tenant
    from public.tenants t
   where t.slug = p_slug and t.status = 'active'
   limit 1;
  if not found then
    return jsonb_build_object('error','NOT_FOUND');
  end if;

  v_appearance := v_tenant.settings -> 'appearance';
  if v_appearance is null or jsonb_typeof(v_appearance) <> 'object' then
    return jsonb_build_object(
      'display_name',  v_tenant.name,
      'primary_color', null,
      'logo_url',      null
    );
  end if;

  v_branding := v_appearance -> 'branding';

  return jsonb_build_object(
    'display_name',  coalesce(nullif(v_branding ->> 'displayName',''), v_tenant.name),
    'primary_color', v_appearance -> 'colors' ->> 'primary',
    'logo_url',      v_branding ->> 'logoUrl'
  );
end;
$$;

grant execute on function public.get_public_tenant_branding(text) to anon, authenticated;

notify pgrst, 'reload schema';