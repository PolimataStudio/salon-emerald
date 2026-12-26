import { h, mount } from '../../utils/dom.js';
import { getSupabase } from '../../core/supabase.js';
import { toastError } from '../../components/toast.js';
import { formatTimeBR, formatDateBR } from '../../utils/date.js';

let _cleanup = null;
let _pollTimer = null;
let _clockTimer = null;
let _channel = null;

function clearTimers() {
  if (_pollTimer) { clearInterval(_pollTimer); _pollTimer = null; }
  if (_clockTimer) { clearInterval(_clockTimer); _clockTimer = null; }
  if (_channel) { try { _channel.unsubscribe?.(); } catch (_) {} _channel = null; }
  if (_cleanup) { try { _cleanup(); } catch (_) {} _cleanup = null; }
}

export async function renderOperational(root, { user }) {
  const app = root || document.getElementById('app');
  clearTimers();

  const state = {
    loading: true,
    error: null,
    data: null,
    online: navigator.onLine,
  };

  const container = h('div', { class: 'op-shell' });
  mount(app, container);

  function classify(b, now) {
    const start = new Date(b.starts_at);
    const end = new Date(b.ends_at);
    const status = b.status || 'pending';

    if (status === 'in_progress') return { key: 'in_progress', label: 'Em atendimento', priority: 1 };
    if (status === 'completed') return { key: 'completed', label: 'Concluído', priority: 5 };
    if (status === 'cancelled') return { key: 'cancelled', label: 'Cancelado', priority: 6 };
    if (status === 'no_show') return { key: 'no_show', label: 'Não compareceu', priority: 6 };
    if (status === 'expired') return { key: 'expired', label: 'Expirado', priority: 6 };
    if (status === 'requested' || status === 'pending_payment') {
      if (b.expires_at && new Date(b.expires_at) < now) return { key: 'expired', label: 'Expirado', priority: 6 };
      return { key: 'pending', label: 'Aguardando confirmação', priority: 0 };
    }
    if (status === 'confirmed') {
      if (end <= now) return { key: 'late', label: 'Horário passou', priority: 4 };
      if (start <= now && end > now) return { key: 'in_progress', label: 'Em atendimento', priority: 1 };
      return { key: 'confirmed', label: 'Confirmado', priority: 2 };
    }
    return { key: 'other', label: status, priority: 7 };
  }

  async function fetchAgenda() {
    const sb = getSupabase();
    try {
      const { data, error } = await sb.rpc('get_operational_agenda', { p_date: null });
      if (error) throw new Error(error.message);
      if (!data) throw new Error('Sem dados.');
      if (data.error === 'UNAUTHENTICATED') throw new Error('Sessão expirada. Faça login novamente.');
      if (data.error === 'FORBIDDEN') throw new Error('Seu perfil não tem acesso ao Modo Operacional.');
      if (data.error) throw new Error(data.error);
      state.data = data;
      state.error = null;
    } catch (e) {
      state.error = e.message || 'Falha ao carregar agenda.';
    } finally {
      state.loading = false;
    }
    draw();
  }

  function draw() {
    container.innerHTML = '';

    if (state.loading) {
      container.appendChild(h('div', { class: 'op-loading' }, 'Carregando agenda…'));
      return;
    }

    if (state.error) {
      container.appendChild(h('div', { class: 'op-error' },
        h('h2', {}, 'Modo Operacional'),
        h('p', {}, state.error),
        h('div', { style: { display: 'flex', gap: 'var(--s-2)', justifyContent: 'center', flexWrap: 'wrap' } },
          h('button', { class: 'btn', onClick: () => fetchAgenda() }, 'Tentar novamente'),
          h('a', { class: 'btn', href: '#/app/dashboard' }, 'Voltar ao painel')
        )
      ));
      return;
    }

    const data = state.data || {};
    const bookings = data.bookings || [];
    const now = new Date();
    const dateObj = data.date ? new Date(`${data.date}T12:00:00`) : now;

    const classified = bookings.map(b => ({ ...b, cls: classify(b, now) }));
    classified.sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));

    const header = h('header', { class: 'op-header' },
      h('div', { class: 'op-header__left' },
        h('div', { class: 'op-establishment' }, data.tenant_name || 'Estabelecimento'),
        h('div', { class: 'op-date' },
          new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' }).format(dateObj)
        )
      ),
      h('div', { class: 'op-header__right' },
        h('div', { class: 'op-clock', id: 'op-clock' }, '--:--'),
        h('div', { class: 'op-conn' },
          h('span', { class: `op-conn__dot ${state.online ? 'is-online' : 'is-offline'}` }),
          h('span', {}, state.online ? 'Online' : 'Offline')
        )
      )
    );

    const actions = h('div', { class: 'op-actions' },
      h('button', { class: 'btn', onClick: toggleFullscreen }, 'Tela cheia'),
      h('button', { class: 'btn', onClick: () => fetchAgenda() }, 'Atualizar'),
      h('a', { class: 'btn', href: '#/app/dashboard' }, 'Voltar ao painel')
    );

    let body;
    if (!bookings.length) {
      body = h('div', { class: 'op-empty' },
        h('div', { class: 'op-empty__icon' }, '📅'),
        h('h2', {}, 'Sem agendamentos para hoje'),
        h('p', {}, 'A agenda aparecerá aqui automaticamente quando houver marcações.')
      );
    } else {
      const active = classified.filter(x => x.cls.priority <= 2);
      const past = classified.filter(x => x.cls.priority > 2);
      body = h('div', { class: 'op-body' },
        active.length ? h('section', { class: 'op-section' },
          h('h2', { class: 'op-section__title' }, 'Agora e próximos'),
          h('div', { class: 'op-grid' }, active.map(bookingCard))
        ) : null,
        past.length ? h('section', { class: 'op-section op-section--past' },
          h('h2', { class: 'op-section__title' }, 'Anteriores e concluídos'),
          h('div', { class: 'op-grid op-grid--compact' }, past.map(bookingCard))
        ) : null
      );
    }

    container.appendChild(h('div', { class: 'op-wrap' }, header, actions, body));

    // Relógio ao vivo
    updateClock();
    if (_clockTimer) clearInterval(_clockTimer);
    _clockTimer = setInterval(updateClock, 1000);
  }

  function bookingCard(b) {
    return h('article', { class: `op-card op-card--${b.cls.key}` },
      h('div', { class: 'op-card__time' },
        h('div', { class: 'op-card__time-start' }, formatTimeBR(b.starts_at)),
        h('div', { class: 'op-card__time-end' }, 'até ' + formatTimeBR(b.ends_at))
      ),
      h('div', { class: 'op-card__body' },
        h('div', { class: 'op-card__client' }, b.client_label || 'Cliente'),
        h('div', { class: 'op-card__service' }, b.service_name || '—'),
        h('div', { class: 'op-card__pro' }, b.professional_name || '—')
      ),
      h('div', { class: `op-card__status op-card__status--${b.cls.key}` }, b.cls.label)
    );
  }

  function updateClock() {
    const el = document.getElementById('op-clock');
    if (!el) return;
    el.textContent = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }

  function toggleFullscreen() {
    const el = document.documentElement;
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    } else {
      const req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (req) {
        const r = req.call(el);
        if (r && r.catch) r.catch(() => toastError('Não foi possível entrar em tela cheia. Tente F11.'));
      } else {
        toastError('Tela cheia não suportada neste navegador. Use F11.');
      }
    }
  }

  // Eventos de rede
  const onOnline = () => { state.online = true; fetchAgenda(); };
  const onOffline = () => { state.online = false; draw(); };
  window.addEventListener('online', onOnline);
  window.addEventListener('offline', onOffline);

  // Pausa polling quando aba oculta
  const onVisibility = () => {
    if (document.hidden) {
      if (_pollTimer) { clearInterval(_pollTimer); _pollTimer = null; }
    } else {
      fetchAgenda();
      if (!_pollTimer) _pollTimer = setInterval(fetchAgenda, 30000);
    }
  };
  document.addEventListener('visibilitychange', onVisibility);

  // Realtime (best-effort)
  try {
    const sb = getSupabase();
    if (sb && typeof sb.channel === 'function') {
      _channel = sb.channel('op-mode-bookings')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => fetchAgenda())
        .subscribe();
    }
  } catch (_) { /* realtime opcional */ }

  // Polling fallback
  _pollTimer = setInterval(fetchAgenda, 30000);

  _cleanup = () => {
    window.removeEventListener('online', onOnline);
    window.removeEventListener('offline', onOffline);
    document.removeEventListener('visibilitychange', onVisibility);
  };

  // Carga inicial
  fetchAgenda();

  // Retorna cleanup para o router chamar na próxima navegação
  return function opCleanup() {
    clearTimers();
  };
}