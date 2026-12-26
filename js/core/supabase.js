import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
import { config, isConfigured } from '../config.js';

let _client = null;
let _usingMock = false;

export function getSupabase() {
  if (_client) return _client;
  if (!isConfigured()) {
    _usingMock = true;
    _client = createMockClient();
    if (!_client) {
      throw new Error('[Emerald] createMockClient() retornou undefined — verifique o return { auth, from, rpc, channel } no final de createMockClient().');
    }
    return _client;
  }
  _client = createClient(config.SUPABASE_URL, config.SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    realtime: { params: { eventsPerSecond: 5 } },
  });
  if (!_client) {
    throw new Error('[Emerald] createClient() retornou undefined.');
  }
  return _client;
}

export function isMock() { return _usingMock || !isConfigured(); }

function createMockClient() {
  const STORAGE_KEY = 'emerald.mock.v6';

  function normalizePhoneBR(v = '') {
    let d = String(v || '').replace(/\D/g, '');
    if (!d) return '';
    if (d.length >= 12 && d.startsWith('55')) d = d.slice(2);
    else if (d.length >= 13 && d.startsWith('55')) d = d.slice(2);
    return d.slice(0, 11);
  }

  function defaultState() {
    const today = new Date().toISOString().slice(0, 10);
    return {
      session: null,
      users: [{ id: 'demo-user', email: 'demo@emerald.local', password: 'demo12345', name: 'Demo' }],
      tenants: [{
        id: 'tenant-demo', name: 'Studio Aurora (DEMO)', slug: 'studio-aurora-demo',
        segment: 'salon', status: 'active', owner_id: 'demo-user',
        subscription_status: 'active', plan_id: 'demo',
        trial_started_at: new Date().toISOString(),
        trial_ends_at: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
        settings: {
          open: '09:00', close: '19:00', slot_interval: 30,
          timezone: 'America/Sao_Paulo', default_commission_pct: 40,
          whatsapp: '5584999999999',
          pending_ttl_minutes: 15,
        },
      }],
      units: [{ id: 'unit-demo', tenant_id: 'tenant-demo', name: 'Unidade Ponta Negra', timezone: 'America/Sao_Paulo' }],
      professionals: [
        { id: 'p1', tenant_id: 'tenant-demo', name: 'Marina Lopes', specialties: ['corte','coloração'], color: '#1E8E63', status: 'active', active: true },
        { id: 'p2', tenant_id: 'tenant-demo', name: 'Bianca Reis', specialties: ['manicure','pedicure'], color: '#D9A7A0', status: 'active', active: true },
        { id: 'p3', tenant_id: 'tenant-demo', name: 'Camila Nunes', specialties: ['estética','sobrancelha'], color: '#C98A4B', status: 'active', active: true },
      ],
      services: [
        { id: 's1', tenant_id: 'tenant-demo', name: 'Corte feminino', duration_minutes: 60, price: 90, commission_pct: 40, active: true },
        { id: 's2', tenant_id: 'tenant-demo', name: 'Coloração', duration_minutes: 150, price: 280, commission_pct: 45, active: true },
        { id: 's3', tenant_id: 'tenant-demo', name: 'Manicure', duration_minutes: 45, price: 45, commission_pct: 50, active: true },
        { id: 's4', tenant_id: 'tenant-demo', name: 'Design de sobrancelha', duration_minutes: 30, price: 60, commission_pct: 40, active: true },
      ],
      clients: [],
      bookings: [
        { id: 'b-demo1', tenant_id: 'tenant-demo', client_name: 'Ana Clara', client_phone: '84999994444', professional_id: 'p1', service_id: 's1', starts_at: `${today}T10:00:00`, ends_at: `${today}T11:00:00`, status: 'confirmed', source: 'public' },
        { id: 'b-demo2', tenant_id: 'tenant-demo', client_name: 'Juliana Freitas', professional_id: 'p2', service_id: 's3', starts_at: `${today}T14:00:00`, ends_at: `${today}T14:45:00`, status: 'confirmed', source: 'admin' },
      ],
      orders: [
        { id: 'o-demo1', tenant_id: 'tenant-demo', client_name: 'Ana Clara', status: 'closed', subtotal: 90, discount: 0, total: 90, payment_method: 'pix', created_at: `${today}T10:50:00`, closed_at: `${today}T11:05:00` },
      ],
      order_items: [
        { id: 'oi-demo1', order_id: 'o-demo1', service_id: 's1', name: 'Corte feminino', professional_id: 'p1', quantity: 1, unit_price: 90, total: 90, commission_pct: 40, item_type: 'service', tenant_id: 'tenant-demo' },
      ],
      cash_registers: [
        { id: 'cr-demo1', tenant_id: 'tenant-demo', status: 'open', opening_amount: 100, opened_at: `${today}T08:00:00`, opened_by: 'demo-user' },
      ],
      cash_movements: [
        { id: 'cm-demo1', cash_register_id: 'cr-demo1', type: 'sale', amount: 90, method: 'pix', notes: 'Comanda o-demo1', tenant_id: 'tenant-demo', created_at: `${today}T11:05:00` },
      ],
      payments: [], schedules: [], time_off: [], resources: [],
      commissions: [], commission_rules: [],
      audit_logs: [],
      support_requests: [],
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return { ...defaultState(), ...JSON.parse(raw) };
    } catch (e) {}
    return defaultState();
  }
  function saveState() {
    try {
            const keys = ['session','users','tenants','units','professionals','services','clients','bookings','orders','order_items','cash_registers','cash_movements','payments','schedules','time_off','resources','commissions','commission_rules','audit_logs','support_requests'];
      const out = {};
      keys.forEach(k => out[k] = store[k]);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(out));
    } catch (e) {}
  }

  const store = loadState();
  const listeners = new Map();
    const TENANT_TABLES = new Set([
    'units','services','professionals','clients','bookings','orders','cash_registers',
    'payments','commissions','commission_rules','schedules','time_off','resources','audit_logs','support_requests'
  ]);

  function effectiveStatus(tenant) {
    if (!tenant) return 'active';
    if (tenant.subscription_status === 'trial' && tenant.trial_ends_at && new Date(tenant.trial_ends_at) <= new Date()) {
      return 'expired';
    }
    return tenant.subscription_status || 'active';
  }

  function currentTenantId() {
    const uid = store.session?.user?.id;
    if (!uid) return null;
    return store.tenants.find(t => t.owner_id === uid)?.id || null;
  }

  const emit = (evt, payload) => (listeners.get(evt) || []).forEach(fn => {
    try { fn(evt, payload); } catch (e) { console.error('[mock] listener:', e); }
  });

  const auth = {
    async signInWithPassword({ email, password }) {
      const u = store.users.find(x => x.email === email && x.password === password);
      if (!u) return { data: null, error: { message: 'Credenciais inválidas (modo demo).' } };
      store.session = { access_token: 'demo-token-' + u.id, user: { id: u.id, email: u.email, user_metadata: { name: u.name } } };
      saveState(); emit('auth', store.session);
      return { data: { session: store.session }, error: null };
    },
    async signUp({ email, password, options }) {
      if (!email || !password) return { data: null, error: { message: 'Dados inválidos.' } };
      if (store.users.find(x => x.email === email)) return { data: null, error: { message: 'E-mail já cadastrado (modo demo).' } };
      const u = { id: 'u-' + Date.now(), email, password, name: options?.data?.name || email };
      store.users.push(u);
      store.session = { access_token: 'demo-token-' + u.id, user: { id: u.id, email: u.email, user_metadata: { name: u.name } } };
      saveState(); emit('auth', store.session);
      return { data: { session: store.session, user: u }, error: null };
    },
    async signOut() { store.session = null; saveState(); emit('auth', null); return { error: null }; },
    async getSession() { return { data: { session: store.session } }; },
    async resetPasswordForEmail() { return { data: {}, error: null }; },
    onAuthStateChange(cb) {
      const arr = listeners.get('auth') || [];
      arr.push(cb); listeners.set('auth', arr);
      return { data: { subscription: { unsubscribe() {
        const l = listeners.get('auth') || []; const i = l.indexOf(cb); if (i >= 0) l.splice(i, 1);
      } } } };
    },
  };

  const from = (table) => {
    const eqFilters = {};
    const rows = () => {
      let all = store[table] || [];
      if (table === 'order_items') {
        const tid = currentTenantId();
        const orderIds = (store.orders || []).filter(o => o.tenant_id === tid).map(o => o.id);
        all = all.filter(i => orderIds.includes(i.order_id));
      } else if (table === 'cash_movements') {
        const tid = currentTenantId();
        const regIds = (store.cash_registers || []).filter(r => r.tenant_id === tid).map(r => r.id);
        all = all.filter(m => regIds.includes(m.cash_register_id));
      } else if (TENANT_TABLES.has(table)) {
        const tid = currentTenantId();
        if (tid) all = all.filter(r => r.tenant_id === tid);
      } else if (table === 'tenants' && store.session?.user?.id) {
        all = all.filter(t => t.owner_id === store.session.user.id);
      }
      Object.entries(eqFilters).forEach(([k, v]) => { all = all.filter(r => r[k] === v); });
      return all;
    };
    const api = {
      select() { return api; },
      eq(k, v) { eqFilters[k] = v; return api; },
      neq(k, v) { return api; },
      gte() { return api; },
      lte() { return api; },
      order() { return api; },
      limit() { return api; },
      then(resolve, reject) { try { resolve({ data: rows(), error: null }); } catch (e) { reject?.(e); } },
      async insert(v) {
        const arr = Array.isArray(v) ? v : [v];
        const tid = currentTenantId();
        if (tid && table === 'audit_logs') {
          const tenant = store.tenants.find(t => t.id === tid);
          const status = effectiveStatus(tenant);
          if (!['active','trial'].includes(status)) {
            // auditoria ainda pode registrar em expirado? permitimos para não perder log
          }
        }
        if (tid) {
          const tenant = store.tenants.find(t => t.id === tid);
          const status = effectiveStatus(tenant);
          if (status === 'trial') {
            if (table === 'professionals') {
              const n = (store.professionals || []).filter(p => p.tenant_id === tid && (p.status ? p.status === 'active' : p.active !== false)).length;
              if (n >= 1) return { data: null, error: { message: 'TRIAL_LIMIT_PROFESSIONALS: o plano de teste permite até 1 profissional. Faça upgrade em Planos para adicionar mais.' } };
            }
            if (table === 'clients') {
              const n = (store.clients || []).filter(c => c.tenant_id === tid && !c.deleted_at).length;
              if (n >= 5) return { data: null, error: { message: 'TRIAL_LIMIT_CLIENTS: o plano de teste permite até 5 clientes. Faça upgrade em Planos para adicionar mais.' } };
            }
          } else if (status === 'expired' || status === 'cancelled' || status === 'past_due') {
            if (['professionals','clients','services','bookings','orders','cash_registers','cash_movements'].includes(table)) {
              return { data: null, error: { message: 'SUBSCRIPTION_INACTIVE: assinatura inativa. Faça upgrade em Planos para continuar.' } };
            }
          }
        }
        const target = store[table] || (store[table] = []);
        const inserted = [];
        for (const x of arr) {
          const row = { ...x };
          if (!row.id) row.id = 'id-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
          if (TENANT_TABLES.has(table) && tid && !row.tenant_id) row.tenant_id = tid;
          if (table === 'clients') {
            row.deleted_at = row.deleted_at || null;
            row.source = row.source || 'manual';
            row.phone_norm = normalizePhoneBR(row.phone);
            if (row.phone_norm) {
              const dup = (store.clients || []).find(c => c.tenant_id === (row.tenant_id || tid) && !c.deleted_at && normalizePhoneBR(c.phone) === row.phone_norm);
              if (dup) {
                return { data: null, error: { message: 'duplicate key value violates unique constraint "idx_clients_tenant_phone_norm_unique"' } };
              }
            }
          }
          if (table === 'professionals') {
            if (!row.status) row.status = row.active === false ? 'inactive' : 'active';
            row.active = row.status === 'active';
          }
          if (table === 'order_items' && !row.item_type) row.item_type = 'service';
          inserted.push(row);
        }
        inserted.forEach(r => target.push(r));
        saveState(); emit(table, rows());
        return { data: inserted, error: null };
      },
      update(patch) {
        const chain = {
          eq(k, v) { eqFilters[k] = v; return chain; },
          then(resolve, reject) {
            try {
              rows().forEach(r => {
                Object.assign(r, patch);
                if (table === 'clients' && ('phone' in patch)) r.phone_norm = normalizePhoneBR(r.phone);
                if (table === 'professionals' && 'status' in patch) r.active = r.status === 'active';
              });
              saveState();
              resolve({ data: patch, error: null });
            } catch (e) { reject?.(e); }
          }
        };
        return chain;
      },
      delete() {
        const chain = {
          eq(k, v) { eqFilters[k] = v; return chain; },
          then(resolve, reject) {
            try {
              const toDelete = rows();
              const all = store[table] || [];
              toDelete.forEach(d => {
                const idx = all.findIndex(r => r.id === d.id);
                if (idx >= 0) all.splice(idx, 1);
              });
              saveState();
              resolve({ data: null, error: null });
            } catch (e) { reject?.(e); }
          }
        };
        return chain;
      },
      async single() { const r = rows(); return { data: r[0] || null, error: null }; },
    };
    return api;
  };

  const rpc = async (name, args) => {
    if (name === 'get_public_business') {
      const t = store.tenants.find(x => x.slug === args?.slug);
      if (!t) return { data: null, error: { message: 'Estabelecimento não encontrado.' } };
      expirePendingBookings(t.id);
      return { data: {
        id: t.id, name: t.name, slug: t.slug,
        whatsapp: (t.settings && t.settings.whatsapp) || '',
        settings: t.settings || {},
        services: store.services.filter(s => s.tenant_id === t.id && s.active !== false),
        professionals: store.professionals.filter(p => p.tenant_id === t.id && (p.status ? p.status === 'active' : p.active !== false)),
      }, error: null };
    }
    if (name === 'get_availability') return { data: mockAvailability(args), error: null };
    if (name === 'create_public_booking') return { data: mockCreateBooking(args), error: null };
    if (name === 'cancel_public_booking') {
      const b = store.bookings.find(x => x.confirmation_token === args?.token);
      if (!b) return { data: { status: 'TOKEN_INVALID' }, error: null };
      b.status = 'cancelled'; saveState();
      return { data: { status: 'CANCELLED', booking_id: b.id }, error: null };
    }
    if (name === 'create_tenant_for_current_user') {
      const uid = store.session?.user?.id;
      if (!uid) return { data: { error: 'UNAUTHENTICATED' }, error: null };
      const existing = store.tenants.find(t => t.owner_id === uid);
      if (existing) return { data: { error: 'ALREADY_HAS_TENANT', tenant_id: existing.id }, error: null };
      const tenant = {
        id: 'tenant-' + Date.now(), name: args.p_name, slug: args.p_slug,
        segment: 'salon', status: 'active', owner_id: uid,
        subscription_status: 'trial', plan_id: 'trial-72h',
        trial_started_at: new Date().toISOString(),
        trial_ends_at: new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString(),
        settings: {
          open: args.p_open || '09:00', close: args.p_close || '19:00',
          slot_interval: args.p_interval || 30, timezone: 'America/Sao_Paulo',
          default_commission_pct: 40,
        },
      };
      store.tenants.push(tenant);
      saveState();
      return { data: { tenant_id: tenant.id, slug: tenant.slug }, error: null };
    }
    if (name === 'batch_remove_entities') {
      const p_entity = args?.p_entity;
      const p_ids = args?.p_ids || [];
      const p_reason = args?.p_reason || null;
      const tid = currentTenantId();
      if (!tid) return { data: { error: 'UNAUTHENTICATED' }, error: null };
      if (!p_ids.length) return { data: { error: 'EMPTY_SELECTION' }, error: null };
      let result = {};
      let affected = 0;

      if (p_entity === 'clients') {
        const now = new Date().toISOString();
        (store.clients || []).forEach(c => {
          if (c.tenant_id === tid && p_ids.includes(c.id) && !c.deleted_at) {
            c.deleted_at = now; affected++;
          }
        });
        result = { action: 'archived', affected };
      } else if (p_entity === 'professionals') {
        (store.professionals || []).forEach(p => {
          if (p.tenant_id === tid && p_ids.includes(p.id) && (p.status ? p.status === 'active' : p.active !== false)) {
            p.status = 'inactive'; p.active = false; affected++;
          }
        });
        result = { action: 'deactivated', affected };
      } else if (p_entity === 'services') {
        (store.services || []).forEach(s => {
          if (s.tenant_id === tid && p_ids.includes(s.id) && s.active !== false) {
            s.active = false; affected++;
          }
        });
        result = { action: 'deactivated', affected };
      } else if (p_entity === 'bookings') {
        let deleted = 0, cancelled = 0, preserved = 0;
        const remaining = [];
        (store.bookings || []).forEach(b => {
          if (b.tenant_id !== tid || !p_ids.includes(b.id)) { remaining.push(b); return; }
          if (['requested','pending_payment','expired'].includes(b.status)) {
            deleted++;
          } else if (['confirmed','in_progress'].includes(b.status)) {
            b.status = 'cancelled'; cancelled++; remaining.push(b);
          } else {
            preserved++; remaining.push(b);
          }
        });
        store.bookings = remaining;
        affected = deleted + cancelled;
        result = { action: 'removed_or_cancelled', deleted, cancelled, preserved, affected };
      } else {
        return { data: { error: 'INVALID_ENTITY' }, error: null };
      }

      store.audit_logs = store.audit_logs || [];
      store.audit_logs.push({
        id: 'aud-' + Date.now(),
        tenant_id: tid,
        user_id: store.session?.user?.id || null,
        action: 'batch_remove',
        entity: p_entity,
        entity_ids: p_ids,
        quantity: affected,
        reason: p_reason,
        result,
        created_at: new Date().toISOString(),
      });
      saveState();
      emit(p_entity, store[p_entity]);
      return { data: { ok: true, entity: p_entity, result }, error: null };
    }
        if (name === 'get_operational_agenda') {
      const tid = currentTenantId();
      if (!tid) return { data: { error: 'UNAUTHENTICATED' }, error: null };
      const tenant = store.tenants.find(t => t.id === tid);
      if (!tenant) return { data: { error: 'UNAUTHENTICATED' }, error: null };
      expirePendingBookings(tid);
      const tz = (tenant.settings && tenant.settings.timezone) || 'America/Sao_Paulo';
      const date = args?.p_date || localDateString(new Date(), tz);
      const list = (store.bookings || [])
        .filter(b => b.tenant_id === tid && localDateString(b.starts_at, tz) === date)
        .sort((a, b) => String(a.starts_at).localeCompare(String(b.starts_at)))
        .map(b => {
          const svc = (store.services || []).find(s => s.id === b.service_id);
          const prof = (store.professionals || []).find(p => p.id === b.professional_id);
          return {
            id: b.id,
            starts_at: b.starts_at,
            ends_at: b.ends_at,
            status: b.status,
            expires_at: b.expires_at,
            client_label: minimizeClientName(b.client_name),
            service_name: svc?.name || '—',
            professional_name: prof?.name || '—',
          };
        });
      return { data: {
        date,
        tenant_name: tenant.name || 'Estabelecimento',
        timezone: tz,
        generated_at: new Date().toISOString(),
        bookings: list,
      }, error: null };
    }

    if (name === 'get_birthdays_today') {
      const tid = currentTenantId();
      if (!tid) return { data: { error: 'UNAUTHENTICATED' }, error: null };
      const tenant = store.tenants.find(t => t.id === tid);
      if (!tenant) return { data: { error: 'UNAUTHENTICATED' }, error: null };
      const tz = (tenant.settings && tenant.settings.timezone) || 'America/Sao_Paulo';
      const today = localDateString(new Date(), tz);
      const [, mm, dd] = today.split('-').map(Number);
      const birthdays = (store.clients || [])
        .filter(c => {
          if (c.tenant_id !== tid || c.deleted_at) return false;
          if (!c.birth_date) return false;
          const parts = String(c.birth_date).split('-').map(Number);
          return parts[1] === mm && parts[2] === dd;
        })
        .map(c => ({
          id: c.id,
          name: c.name,
          phone: c.phone,
          marketing_consent: !!c.marketing_consent,
        }));
      return { data: { date: today, timezone: tz, birthdays }, error: null };
    }
        if (name === 'create_support_request') {
      const tid = currentTenantId();
      if (!tid) return { data: { error: 'UNAUTHENTICATED' }, error: null };
      const subject = String(args?.p_subject || '').trim();
      const description = String(args?.p_description || '').trim();
      if (!subject) return { data: { error: 'INVALID_SUBJECT' }, error: null };
      if (!description) return { data: { error: 'INVALID_DESCRIPTION' }, error: null };

      store.support_requests = store.support_requests || [];
      const now = new Date();
      const ymd = now.toISOString().slice(0, 10).replace(/-/g, '');
      let protocol;
      do {
        protocol = `SUP-${ymd}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
      } while (store.support_requests.some(r => r.protocol === protocol));

      const row = {
        id: 'sr-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        protocol,
        tenant_id: tid,
        user_id: store.session?.user?.id || null,
        subject,
        category: String(args?.p_category || 'outro'),
        description,
        module: args?.p_module || null,
        priority: String(args?.p_priority || 'normal'),
        status: 'open',
        contact_extra: args?.p_contact_extra || null,
        created_at: now.toISOString(),
        updated_at: now.toISOString(),
      };
      store.support_requests.push(row);

      store.audit_logs = store.audit_logs || [];
      store.audit_logs.push({
        id: 'aud-' + Date.now(),
        tenant_id: tid,
        user_id: store.session?.user?.id || null,
        action: 'support_request_created',
        entity: 'support_requests',
        entity_ids: [row.id],
        quantity: 1,
        reason: subject,
        result: { protocol, category: row.category, priority: row.priority },
        created_at: row.created_at,
      });

      saveState();
      emit('support_requests', store.support_requests);
      return { data: {
        ok: true,
        id: row.id,
        protocol: row.protocol,
        status: row.status,
        created_at: row.created_at,
      }, error: null };
    }
    return { data: null, error: { message: 'RPC não implementada em demo: ' + name } };
  };

  const channel = () => ({ on() { return channel(); }, subscribe() { return channel(); }, unsubscribe() {} });

  function expirePendingBookings(tenantId) {
    const now = new Date().toISOString();
    let count = 0;
    (store.bookings || []).forEach(b => {
      if (b.tenant_id === tenantId && b.status === 'requested'
          && b.expires_at && b.expires_at < now) {
        b.status = 'expired';
        count++;
      }
    });
    if (count > 0) saveState();
    return count;
  }

  function minimizeClientName(name) {
  const n = String(name || '').trim();
  if (!n) return 'Cliente';
  const parts = n.split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return parts[0] || 'Cliente';
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
  }

  function localDateString(date, tz) {
  try {
    return new Date(date).toLocaleDateString('en-CA', { timeZone: tz || 'America/Sao_Paulo' });
  } catch (_) {
    return new Date(date).toISOString().slice(0, 10);
  }
  }

  function mockAvailability({ tenant_slug, service_ids, service_id, professional_id, date }) {
    const tenant = store.tenants.find(t => t.slug === tenant_slug);
    if (!tenant) return { error: 'TENANT_NOT_FOUND' };

    const ids = Array.isArray(service_ids) ? service_ids : (service_id ? [service_id] : []);
    if (!ids.length) return { error: 'SERVICE_NOT_FOUND' };

    const svcs = ids.map(id => store.services.find(s => s.id === id && s.tenant_id === tenant.id && s.active !== false)).filter(Boolean);
    if (!svcs.length) return { error: 'SERVICE_NOT_FOUND' };
    const duration = svcs.reduce((acc, s) => acc + Number(s.duration_minutes || 0), 0);

    const settings = tenant.settings || {};
    const toMin = (t) => { const [h, m] = String(t || '00:00').split(':').map(Number); return h * 60 + m; };
    const openMin = toMin(settings.open || '09:00');
    const closeMin = toMin(settings.close || '19:00');
    const interval = settings.slot_interval || 30;

    const allProfs = store.professionals.filter(p => p.tenant_id === tenant.id && (p.status ? p.status === 'active' : p.active !== false));
    const targetProfs = professional_id ? allProfs.filter(p => p.id === professional_id) : allProfs;

    const nowMs = Date.now();
    const bookingsOnDay = store.bookings.filter(b => {
      if (b.tenant_id !== tenant.id) return false;
      if (!String(b.starts_at || '').startsWith(date)) return false;
      if (['pending_payment','confirmed','in_progress'].includes(b.status)) return true;
      if (b.status === 'requested') {
        return !b.expires_at || new Date(b.expires_at).getTime() > nowMs;
      }
      return false;
    });

    const slots = [];
    for (let m = openMin; m + duration <= closeMin; m += interval) {
      const hh = String(Math.floor(m / 60)).padStart(2, '0');
      const mm = String(m % 60).padStart(2, '0');
      const time = `${hh}:${mm}`;
      const startISO = `${date}T${time}:00`;
      const endMin = m + duration;
      const eh = String(Math.floor(endMin / 60)).padStart(2, '0');
      const em = String(endMin % 60).padStart(2, '0');
      const endISO = `${date}T${eh}:${em}:00`;

      for (const prof of targetProfs) {
        const conflict = bookingsOnDay.some(b =>
          b.professional_id === prof.id &&
          b.starts_at < endISO && b.ends_at > startISO
        );
        if (!conflict) { slots.push({ time, professional_id: prof.id, professional_name: prof.name }); break; }
      }
    }
    return { date, duration_minutes: duration, timezone: settings.timezone || 'America/Sao_Paulo', slots };
  }

  function mockCreateBooking(args) {
    const tenant = store.tenants.find(t => t.slug === args.tenant_slug);
    if (!tenant) return { status: 'INVALID_DATA', message: 'Estabelecimento não encontrado.' };

    const ids = Array.isArray(args.service_ids) ? args.service_ids : [];
    const svcs = ids.map(id => store.services.find(s => s.id === id && s.tenant_id === tenant.id && s.active !== false)).filter(Boolean);
    if (!svcs.length) return { status: 'INVALID_DATA', message: 'Serviço inválido.' };

    if (args.idempotency_key) {
      const existing = store.bookings.find(b => b.idempotency_key === args.idempotency_key);
      if (existing) {
        const statusMap = { requested: 'REQUESTED', confirmed: 'CONFIRMED', cancelled: 'CANCELLED', expired: 'EXPIRED' };
        return {
          status: statusMap[existing.status] || String(existing.status || '').toUpperCase(),
          booking_id: existing.id,
          confirmation_token: existing.confirmation_token,
          expires_at: existing.expires_at,
        };
      }
    }

    expirePendingBookings(tenant.id);

    const totalDuration = svcs.reduce((acc, s) => acc + Number(s.duration_minutes || 0), 0);
    const start = args.starts_at;
    const date = start.slice(0, 10);
    const time = start.slice(11, 16);
    const [hh, mm] = time.split(':').map(Number);
    const endMin = hh * 60 + mm + totalDuration;
    const endISO = `${date}T${String(Math.floor(endMin / 60)).padStart(2, '0')}:${String(endMin % 60).padStart(2, '0')}:00`;

    let profId = args.professional_id;
    let profName = null;
    if (!profId) {
      const avail = mockAvailability({ tenant_slug: args.tenant_slug, service_ids: ids, professional_id: null, date });
      const match = (avail.slots || []).find(s => s.time === time);
      profId = match?.professional_id;
      profName = match?.professional_name;
      if (!profId) return { status: 'CONFLICT', message: 'Este horário não está mais disponível.' };
    } else {
      const p = (store.professionals || []).find(x => x.id === profId);
      profName = p?.name || null;
    }

    const conflict = store.bookings.some(b =>
      b.tenant_id === tenant.id && b.professional_id === profId &&
      ['requested','pending_payment','confirmed','in_progress'].includes(b.status) &&
      b.starts_at < endISO && b.ends_at > start
    );
    if (conflict) return { status: 'CONFLICT', message: 'Este horário acabou de ser reservado. Escolha outro.' };

    // Auto-cliente por telefone normalizado
    let clientId = null;
    const norm = normalizePhoneBR(args.client?.phone);
    if (norm) {
      const existingClient = (store.clients || []).find(c =>
        c.tenant_id === tenant.id && !c.deleted_at && normalizePhoneBR(c.phone) === norm
      );
      if (existingClient) clientId = existingClient.id;
    }
    if (!clientId && (args.client?.name || norm)) {
      const status = effectiveStatus(tenant);
      const count = (store.clients || []).filter(c => c.tenant_id === tenant.id && !c.deleted_at).length;
      if (!(status === 'trial' && count >= 5)) {
        const newClient = {
          id: 'c-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
          tenant_id: tenant.id,
          name: args.client?.name || 'Cliente',
          phone: args.client?.phone || null,
          phone_norm: norm,
          source: 'booking',
          deleted_at: null,
          created_at: new Date().toISOString(),
        };
        store.clients.push(newClient);
        clientId = newClient.id;
      }
    }

    const ttlMinutes = Number((tenant.settings && tenant.settings.pending_ttl_minutes) || 15);
    const booking = {
      id: 'b-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      tenant_id: tenant.id,
      client_id: clientId,
      client_name: args.client?.name, client_phone: args.client?.phone,
      professional_id: profId,
      service_id: svcs[0].id,
      services: svcs.map(s => ({ id: s.id, name: s.name, duration_minutes: s.duration_minutes, price: s.price })),
      starts_at: start, ends_at: endISO,
      status: 'requested', source: 'public',
      idempotency_key: args.idempotency_key,
      confirmation_token: 'tok-' + Math.random().toString(36).slice(2, 12),
      expires_at: new Date(Date.now() + ttlMinutes * 60 * 1000).toISOString(),
      created_at: new Date().toISOString(),
    };
    store.bookings.push(booking);
    saveState(); emit('bookings', store.bookings);
    return {
      status: 'REQUESTED',
      booking_id: booking.id,
      confirmation_token: booking.confirmation_token,
      expires_at: booking.expires_at,
      professional_id: profId,
      professional_name: profName,
      service_name: svcs[0].name,
      services: booking.services,
      service_duration: totalDuration,
    };
  }

  return { auth, from, rpc, channel };
}