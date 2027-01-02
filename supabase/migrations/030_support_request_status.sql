-- ============================================================
-- 028 — Atualização de status do chamado de suporte pelo próprio tenant
-- ============================================================
-- Motivo: support_requests tem RLS sem policy de UPDATE para o tenant.
-- Solução: RPC SECURITY DEFINER que valida dono do chamado via tenant do
-- auth.uid() e restringe os status possíveis.
-- Uso: rpc('update_support_request_status', { p_id, p_protocol, p_status })

create or replace function public.update_support_request_status(
  p_id       uuid default null,
  p_protocol text default null,
  p_status   text default 'resolved'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid       uuid := auth.uid();
  v_tenant_id uuid;
  v_request   record;
begin
  if v_uid is null then
    return jsonb_build_object('error', 'UNAUTHENTICATED');
  end if;

  if p_status not in ('resolved', 'open', 'in_progress', 'closed') then
    return jsonb_build_object('error', 'INVALID_STATUS');
  end if;

  if p_id is null and p_protocol is null then
    return jsonb_build_object('error', 'MISSING_KEY');
  end if;

  -- Tenant do usuário (owner). Se você usa outra coluna/lógica para
  -- resolver o tenant, ajuste aqui (ex.: via profiles.tenant_id).
  select id into v_tenant_id
    from public.tenants
   where owner_id = v_uid
   limit 1;

  if v_tenant_id is null then
    return jsonb_build_object('error', 'FORBIDDEN');
  end if;

  -- Localiza o chamado
  if p_id is not null then
    select * into v_request
      from public.support_requests
     where id = p_id
     limit 1;
  else
    select * into v_request
      from public.support_requests
     where protocol = p_protocol
     limit 1;
  end if;

  if v_request.id is null then
    return jsonb_build_object('error', 'NOT_FOUND');
  end if;

  -- Confirma que o chamado pertence ao tenant do usuário.
  -- Ajuste a coluna abaixo se o nome no seu schema não for tenant_id
  -- (ex.: tenant, tenant_ref).
  if v_request.tenant_id is distinct from v_tenant_id then
    return jsonb_build_object('error', 'FORBIDDEN');
  end if;

  update public.support_requests
     set status = p_status,
         updated_at = now()
   where id = v_request.id;

  return jsonb_build_object(
    'ok',     true,
    'id',     v_request.id,
    'status', p_status
  );
end;
$$;

grant execute on function public.update_support_request_status(uuid, text, text) to authenticated;