import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
import { config, isConfigured } from '../config.js';

let _client = null;
let _usingMock = false;

export function getSupabase() {
  if (_client) return _client;
  if (!isConfigured()) {
    _usingMock = true;
    _client = createMockClient();
    return _client;
  }
  _client = createClient(config.SUPABASE_URL, config.SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    realtime: { params: { eventsPerSecond: 5 } },
  });
  return _client;
}

export function isMock() { return _usingMock || !isConfigured(); }

function createMockClient() {
  const STORAGE_KEY = 'emerald.mock.v5';

  function defaultState() {
    const today = new Date().toISOString().slice(0, 10);
    return {
      session: null,
      users: [{ id: 'demo-user', email: 'demo@emerald.local', password: 'demo12345', name: 'Demo' }],
      tenants: [{
        id: 'tenant-demo', name: 'Studio Aurora (DEMO)', slug: 'studio-aurora-demo',
        segment: 'salon', status: 'active', owner_id: 'demo-user',
        settings: { open: '09:00', close: '19:00', slot_interval: 30, timezone: 'America/Sao_Paulo', default_commission_pct: 40 },
      }],
      units: [{ id: 'unit-demo', tenant_id: 'tenant-demo', name: 'Unidade Ponta Negra', timezone: 'America/Sao_Paulo' }],
      professionals: [
        { id: 'p1', tenant_id: 'tenant-demo', name: 'Marina Lopes', specialties: ['corte','coloração'], color: '#1E8E63', active: true },
        { id: 'p2', tenant_id: 'tenant-demo', name: 'Bianca Reis', specialties: ['manicure','pedicure'], color: '#D9A7A0', active: true },
        { id: 'p3', tenant_id: 'tenant-demo', name: 'Camila Nunes', specialties: ['estética','sobrancelha'], color: '#C98A4B', active: true },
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
        { id: 'oi-demo1', order_id: 'o-demo1', service_id: 's1', name: 'Corte feminino', professional_id: 'p1', quantity: 1, unit_price: 90, total: 90, commission_pct: 40 },
      ],
      cash_registers: [
        { id: 'cr-demo1', tenant_id: 'tenant-demo', status: 'open', opening_amount: 100, opened_at: `${today}T08:00:00`, opened_by: 'demo-user' },
      ],
      cash_movements: [
        { id: 'cm-demo1', cash_register_id: 'cr-demo1', type: 'sale', amount: 90, method: 'pix', notes: 'Comanda o-demo1', tenant_id: 'tenant-demo', created_at: `${today}T11:05:00` },
      ],
      payments: [], schedules: [], time_off: [], resources: [],
      commissions: [], commission_rules: [],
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
      const keys = ['session','users','tenants','units','professionals','services','clients','bookings','orders','order_items','cash_registers','cash_movements','payments','schedules','time_off','resources','commissions','commission_rules'];
      const out = {};
      keys.forEach(k => out[k] = store[k]);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(out));
    } catch (e) {}
  }

  const store = loadState();
  const listeners = new Map();
  const TENANT_TABLES = new Set(['units','services','professionals','clients','bookings','orders','cash_registers','payments','commissions','commission_rules','schedules','time_off','resources']);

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
        const target = store[table] || (store[table] = []);
        const inserted = arr.map(x => {
          const row = { ...x };
          if (!row.id) row.id = 'id-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
          if (TENANT_TABLES.has(table) && tid && !row.tenant_id) row.tenant_id = tid;
          return row;
        });
        inserted.forEach(r => target.push(r));
        saveState(); emit(table, rows());
        return { data: inserted, error: null };
      },
      async update(patch) {
        rows().forEach(r => Object.assign(r, patch));
        saveState(); return { data: patch, error: null };
      },
      async delete() {
        const toDelete = rows();
        const all = store[table] || [];
        toDelete.forEach(d => {
          const idx = all.findIndex(r => r.id === d.id);
          if (idx >= 0) all.splice(idx, 1);
        });
        saveState(); return { data: null, error: null };
      },
      async single() { const r = rows(); return { data: r[0] || null, error: null }; },
    };
    return api;
  };

  const rpc = async (name, args) => {
    if (name === 'get_public_business') {
      const t = store.tenants.find(x => x.slug === args?.slug);
      if (!t) return { data: null, error: { message: 'Estabelecimento não encontrado.' } };
      return { data: {
        id: t.id, name: t.name, slug: t.slug,
        services: store.services.filter(s => s.tenant_id === t.id && s.active !== false),
        professionals: store.professionals.filter(p => p.tenant_id === t.id && p.active !== false),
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
    return { data: null, error: { message: 'RPC não implementada em demo: ' + name } };
  };

  const channel = () => ({ on() { return channel(); }, subscribe() { return channel(); }, unsubscribe() {} });

  function mockAvailability({ tenant_slug, service_id, professional_id, date }) {
    const tenant = store.tenants.find(t => t.slug === tenant_slug);
    if (!tenant) return { error: 'SERVICE_NOT_FOUND' };
    const service = store.services.find(s => s.id === service_id && s.tenant_id === tenant.id && s.active !== false);
    if (!service) return { error: 'SERVICE_NOT_FOUND' };

    const settings = tenant.settings || {};
    const toMin = (t) => { const [h, m] = String(t || '00:00').split(':').map(Number); return h * 60 + m; };
    const openMin = toMin(settings.open || '09:00');
    const closeMin = toMin(settings.close || '19:00');
    const interval = settings.slot_interval || 30;
    const duration = service.duration_minutes || 45;

    const allProfs = store.professionals.filter(p => p.tenant_id === tenant.id && p.active !== false);
    const targetProfs = professional_id ? allProfs.filter(p => p.id === professional_id) : allProfs;

    const bookingsOnDay = store.bookings.filter(b =>
      b.tenant_id === tenant.id &&
      String(b.starts_at || '').startsWith(date) &&
      ['requested','pending_payment','confirmed','in_progress'].includes(b.status)
    );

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
    const service = store.services.find(s => s.id === args.service_id && s.tenant_id === tenant?.id);
    if (!tenant || !service) return { status: 'INVALID_DATA', message: 'Dados inválidos.' };

    if (args.idempotency_key) {
      const existing = store.bookings.find(b => b.idempotency_key === args.idempotency_key);
      if (existing) return { status: 'CONFIRMED', booking_id: existing.id, confirmation_token: existing.confirmation_token };
    }

    const start = args.starts_at;
    const date = start.slice(0, 10);
    const time = start.slice(11, 16);
    const [hh, mm] = time.split(':').map(Number);
    const endMin = hh * 60 + mm + service.duration_minutes;
    const endISO = `${date}T${String(Math.floor(endMin / 60)).padStart(2, '0')}:${String(endMin % 60).padStart(2, '0')}:00`;

    let profId = args.professional_id;
    if (!profId) {
      const avail = mockAvailability({ tenant_slug: args.tenant_slug, service_id: args.service_id, professional_id: null, date });
      const match = (avail.slots || []).find(s => s.time === time);
      profId = match?.professional_id;
      if (!profId) return { status: 'CONFLICT', message: 'Este horário não está mais disponível.' };
    }

    const conflict = store.bookings.some(b =>
      b.tenant_id === tenant.id && b.professional_id === profId &&
      ['requested','pending_payment','confirmed','in_progress'].includes(b.status) &&
      b.starts_at < endISO && b.ends_at > start
    );
    if (conflict) return { status: 'CONFLICT', message: 'Este horário acabou de ser reservado. Escolha outro.' };

    const booking = {
      id: 'b-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      tenant_id: tenant.id,
      client_name: args.client?.name, client_phone: args.client?.phone,
      professional_id: profId, service_id: args.service_id,
      starts_at: start, ends_at: endISO,
      status: 'confirmed', source: 'public',
      idempotency_key: args.idempotency_key,
      confirmation_token: 'tok-' + Math.random().toString(36).slice(2, 12),
      created_at: new Date().toISOString(),
    };
    store.bookings.push(booking);
    saveState(); emit('bookings', store.bookings);
    return { status: 'CONFIRMED', booking_id: booking.id, confirmation_token: booking.confirmation_token };
  }

  return { auth, from, rpc, channel };
}