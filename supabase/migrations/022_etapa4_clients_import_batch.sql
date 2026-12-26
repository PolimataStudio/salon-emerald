-- 022_etapa4_clients_import_batch.sql
-- Etapa 4: normalização de telefone, unicidade por tenant, origem do cliente,
-- auto-cliente reforçado, auditoria e RPC transacional de remoção em lote.

-- 0) Helper de tenant_id automático (idempotente)
create or replace function public.set_tenant_id_if_null() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.tenant_id is null then
    new.tenant_id := public.current_tenant_id();
  end if;
  return new;
end;
$$;

-- 1) Função canônica de normalização de telefone brasileiro
create or replace function public.normalize_phone_br(p text) returns text
language sql immutable as $$
  select case
    when d is null or d = '' then ''
    when char_length(d) >= 12 and left(d, 2) = '55' then substr(d, 3)
    else d
  end
  from (
    select regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g') as d
  ) x;
$$;

-- 2) Colunas phone_norm e source em clients
alter table public.clients
  add column if not exists phone_norm text,
  add column if not exists source text not null default 'manual';

alter table public.clients
  alter column source set default 'manual';

update public.clients
   set phone_norm = public.normalize_phone_br(phone)
 where phone_norm is distinct from public.normalize_phone_br(phone);

create or replace function public.clients_set_phone_norm() returns trigger
language plpgsql as $$
begin
  new.phone_norm := public.normalize_phone_br(new.phone);
  return new;
end;
$$;

drop trigger if exists trg_clients_set_phone_norm on public.clients;
create trigger trg_clients_set_phone_norm
  before insert or update of phone on public.clients
  for each row execute function public.clients_set_phone_norm();

-- 3) Deduplicação de clientes ativos com mesmo telefone normalizado por tenant
--    Mantém o mais antigo (created_at, id) e arquiva os duplicados,
--    reatribuindo agendamentos para o registro mantido.
do $$
declare
  r record;
  v_keeper uuid;
  v_dup uuid;
begin
  for r in
    select tenant_id, phone_norm,
           array_agg(id order by created_at asc nulls last, id) as ids
      from public.clients
     where deleted_at is null
       and phone_norm is not null
       and phone_norm <> ''
     group by tenant_id, phone_norm
    having count(*) > 1
  loop
    v_keeper := r.ids[1];
    foreach v_dup in array r.ids loop
      if v_dup = v_keeper then continue; end if;
      update public.bookings
         set client_id = v_keeper
       where tenant_id = r.tenant_id
         and client_id = v_dup;
      update public.clients
         set deleted_at = now()
       where tenant_id = r.tenant_id
         and id = v_dup;
    end loop;
  end loop;
end $$;

-- Índice único parcial por tenant (apenas clientes ativos com telefone não vazio)
create unique index if not exists idx_clients_tenant_phone_norm_unique
  on public.clients (tenant_id, phone_norm)
  where deleted_at is null and phone_norm <> '';

-- 4) ensure_booking_client reforçado
create or replace function public.ensure_booking_client() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_phone text;
  v_client uuid;
begin
  if new.tenant_id is null then
    new.tenant_id := public.current_tenant_id();
  end if;
  if new.client_id is not null then
    return new;
  end if;

  v_phone := public.normalize_phone_br(new.client_phone);

  if v_phone <> '' then
    select c.id into v_client
      from public.clients c
     where c.tenant_id = new.tenant_id
       and c.deleted_at is null
       and c.phone_norm = v_phone
     limit 1;

    if v_client is null then
      select c.id into v_client
        from public.clients c
       where c.tenant_id = new.tenant_id
         and c.deleted_at is not null
         and c.phone_norm = v_phone
       order by c.created_at desc
       limit 1;
      if v_client is not null then
        update public.clients
           set deleted_at = null,
               name = coalesce(nullif(new.client_name, ''), name)
         where id = v_client;
      end if;
    end if;
  end if;

  if v_client is null and v_phone = '' then
    select c.id into v_client
      from public.clients c
     where c.tenant_id = new.tenant_id
       and c.deleted_at is null
       and lower(coalesce(c.name, '')) = lower(coalesce(new.client_name, ''))
     limit 1;
  end if;

  if v_client is null and (coalesce(new.client_name, '') <> '' or v_phone <> '') then
    begin
      insert into public.clients (tenant_id, name, phone, source)
      values (
        new.tenant_id,
        coalesce(nullif(new.client_name, ''), 'Cliente'),
        nullif(new.client_phone, ''),
        'booking'
      )
      returning id into v_client;
    exception when others then
      if sqlerrm ilike 'TRIAL_LIMIT_CLIENTS%' then
        v_client := null;
      else
        raise;
      end if;
    end;
  end if;

  new.client_id := v_client;
  return new;
end;
$$;

drop trigger if exists trg_ensure_booking_client on public.bookings;
create trigger trg_ensure_booking_client
  before insert on public.bookings
  for each row execute function public.ensure_booking_client();

-- 5) Garantir estrutura de audit_logs
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  action text not null default 'unknown',
  entity text not null default 'unknown',
  entity_ids uuid[] not null default '{}',
  quantity int not null default 0,
  reason text,
  result jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.audit_logs
  add column if not exists user_id uuid references auth.users(id) on delete set null,
  add column if not exists action text not null default 'unknown',
  add column if not exists entity text not null default 'unknown',
  add column if not exists entity_ids uuid[] not null default '{}',
  add column if not exists quantity int not null default 0,
  add column if not exists reason text,
  add column if not exists result jsonb not null default '{}'::jsonb,
  add column if not exists created_at timestamptz not null default now();

create index if not exists idx_audit_logs_tenant_created
  on public.audit_logs(tenant_id, created_at desc);

alter table public.audit_logs enable row level security;

drop policy if exists audit_logs_tenant_select on public.audit_logs;
create policy audit_logs_tenant_select on public.audit_logs
  for select using (tenant_id = public.current_tenant_id());

drop policy if exists audit_logs_tenant_insert on public.audit_logs;
create policy audit_logs_tenant_insert on public.audit_logs
  for insert with check (tenant_id = public.current_tenant_id());

grant select, insert on public.audit_logs to authenticated;

drop trigger if exists trg_set_tenant_id on public.audit_logs;
create trigger trg_set_tenant_id
  before insert on public.audit_logs
  for each row execute function public.set_tenant_id_if_null();

-- 6) RPC transacional de remoção em lote
create or replace function public.batch_remove_entities(
  p_entity text,
  p_ids uuid[],
  p_reason text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_tenant uuid := public.current_tenant_id();
  v_role text := public.current_role();
  v_ids uuid[] := coalesce(p_ids, '{}'::uuid[]);
  v_affected int := 0;
  v_deleted int := 0;
  v_cancelled int := 0;
  v_preserved int := 0;
  v_result jsonb;
begin
  if v_uid is null or v_tenant is null then
    return jsonb_build_object('error','UNAUTHENTICATED');
  end if;
  if array_length(v_ids, 1) is null then
    return jsonb_build_object('error','EMPTY_SELECTION');
  end if;

  if p_entity = 'clients' then
    if v_role not in ('owner','admin','manager','reception') then
      return jsonb_build_object('error','FORBIDDEN');
    end if;

    update public.clients
       set deleted_at = now()
     where tenant_id = v_tenant
       and id = any(v_ids)
       and deleted_at is null;
    get diagnostics v_affected = row_count;
    v_result := jsonb_build_object('action','archived','affected',v_affected);

  elsif p_entity = 'professionals' then
    if v_role not in ('owner','admin','manager') then
      return jsonb_build_object('error','FORBIDDEN');
    end if;

    update public.professionals
       set status = 'inactive'
     where tenant_id = v_tenant
       and id = any(v_ids)
       and coalesce(status, 'active') = 'active';
    get diagnostics v_affected = row_count;
    v_result := jsonb_build_object('action','deactivated','affected',v_affected);

  elsif p_entity = 'services' then
    if v_role not in ('owner','admin','manager') then
      return jsonb_build_object('error','FORBIDDEN');
    end if;

    update public.services
       set active = false
     where tenant_id = v_tenant
       and id = any(v_ids)
       and active = true;
    get diagnostics v_affected = row_count;
    v_result := jsonb_build_object('action','deactivated','affected',v_affected);

  elsif p_entity = 'bookings' then
    if v_role not in ('owner','admin','manager','reception') then
      return jsonb_build_object('error','FORBIDDEN');
    end if;

    delete from public.bookings
     where tenant_id = v_tenant
       and id = any(v_ids)
       and status in ('requested','pending_payment','expired');
    get diagnostics v_deleted = row_count;

    update public.bookings
       set status = 'cancelled'
     where tenant_id = v_tenant
       and id = any(v_ids)
       and status in ('confirmed','in_progress');
    get diagnostics v_cancelled = row_count;

    select count(*) into v_preserved
      from public.bookings
     where tenant_id = v_tenant
       and id = any(v_ids)
       and status in ('completed','no_show','cancelled');

    v_affected := v_deleted + v_cancelled;
    v_result := jsonb_build_object(
      'action','removed_or_cancelled',
      'deleted', v_deleted,
      'cancelled', v_cancelled,
      'preserved', v_preserved,
      'affected', v_affected
    );

  else
    return jsonb_build_object('error','INVALID_ENTITY');
  end if;

  insert into public.audit_logs (tenant_id, user_id, action, entity, entity_ids, quantity, reason, result)
  values (v_tenant, v_uid, 'batch_remove', p_entity, v_ids, v_affected, p_reason, v_result);

  return jsonb_build_object('ok', true, 'entity', p_entity, 'result', v_result);
end;
$$;

grant execute on function public.batch_remove_entities(text, uuid[], text) to authenticated;

notify pgrst, 'reload schema';