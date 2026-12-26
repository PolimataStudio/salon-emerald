-- 024_etapa6_support_and_exit.sql
-- Etapa 6: chamados de suporte persistidos + RPC com protocolo único.

create table if not exists public.support_requests (
  id uuid primary key default gen_random_uuid(),
  protocol text not null unique,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  subject text not null,
  category text not null default 'outro',
  description text not null,
  module text,
  priority text not null default 'normal'
    check (priority in ('low','normal','high','urgent')),
  status text not null default 'open'
    check (status in ('open','in_progress','resolved','closed')),
  contact_extra text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_support_requests_tenant_created
  on public.support_requests(tenant_id, created_at desc);

alter table public.support_requests enable row level security;

drop policy if exists support_requests_tenant_select on public.support_requests;
create policy support_requests_tenant_select on public.support_requests
  for select using (tenant_id = public.current_tenant_id());

drop policy if exists support_requests_tenant_insert on public.support_requests;
create policy support_requests_tenant_insert on public.support_requests
  for insert with check (tenant_id = public.current_tenant_id());

grant select, insert on public.support_requests to authenticated;

drop trigger if exists trg_set_tenant_id on public.support_requests;
create trigger trg_set_tenant_id
  before insert on public.support_requests
  for each row execute function public.set_tenant_id_if_null();

create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_support_requests_updated_at on public.support_requests;
create trigger trg_support_requests_updated_at
  before update on public.support_requests
  for each row execute function public.set_updated_at();

-- RPC: cria chamado com protocolo único SUP-YYYYMMDD-XXXXXX
create or replace function public.create_support_request(
  p_subject text,
  p_category text,
  p_description text,
  p_module text default null,
  p_priority text default 'normal',
  p_contact_extra text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_tenant uuid := public.current_tenant_id();
  v_subject text := btrim(coalesce(p_subject, ''));
  v_description text := btrim(coalesce(p_description, ''));
  v_category text := coalesce(nullif(btrim(coalesce(p_category, '')), ''), 'outro');
  v_module text := nullif(btrim(coalesce(p_module, '')), '');
  v_priority text := coalesce(nullif(btrim(coalesce(p_priority, '')), ''), 'normal');
  v_contact text := nullif(btrim(coalesce(p_contact_extra, '')), '');
  v_protocol text;
  v_id uuid;
  v_created_at timestamptz;
  v_try int := 0;
begin
  if v_uid is null or v_tenant is null then
    return jsonb_build_object('error', 'UNAUTHENTICATED');
  end if;
  if v_subject = '' then
    return jsonb_build_object('error', 'INVALID_SUBJECT');
  end if;
  if v_description = '' then
    return jsonb_build_object('error', 'INVALID_DESCRIPTION');
  end if;
  if v_priority not in ('low','normal','high','urgent') then
    v_priority := 'normal';
  end if;

  loop
    v_try := v_try + 1;
    v_protocol := 'SUP-' ||
      to_char(now() at time zone 'America/Sao_Paulo', 'YYYYMMDD') || '-' ||
      upper(substr(md5(random()::text || clock_timestamp()::text || v_try::text), 1, 6));
    begin
      insert into public.support_requests (
        protocol, tenant_id, user_id, subject, category, description,
        module, priority, status, contact_extra
      ) values (
        v_protocol, v_tenant, v_uid, v_subject, v_category, v_description,
        v_module, v_priority, 'open', v_contact
      )
      returning id, created_at into v_id, v_created_at;
      exit;
    exception when unique_violation then
      if v_try >= 4 then
        return jsonb_build_object('error', 'PROTOCOL_GENERATION_FAILED');
      end if;
    end;
  end loop;

  if to_regclass('public.audit_logs') is not null then
    begin
      insert into public.audit_logs (tenant_id, user_id, action, entity, entity_ids, quantity, reason, result)
      values (
        v_tenant, v_uid, 'support_request_created', 'support_requests',
        array[v_id], 1, v_subject,
        jsonb_build_object('protocol', v_protocol, 'category', v_category, 'priority', v_priority)
      );
    exception when others then
      -- auditoria não deve impedir o registro do chamado
      null;
    end;
  end if;

  return jsonb_build_object(
    'ok', true,
    'id', v_id,
    'protocol', v_protocol,
    'status', 'open',
    'created_at', v_created_at
  );
end;
$$;

grant execute on function public.create_support_request(text, text, text, text, text, text) to authenticated;

notify pgrst, 'reload schema';