import { h, mount } from '../../utils/dom.js';
import { getSupabase } from '../../core/supabase.js';
import { appShell } from './_shell.js';
import { emptyState } from '../../components/empty.js';
import { money, eyeToggle } from '../../components/privacy.js';
import { formatDateBR, todayISO, addDaysISO, toLocalISO } from '../../utils/date.js';

let _chartLibPromise = null;
function loadChartLib() {
  if (window.Chart) return Promise.resolve(window.Chart);
  if (_chartLibPromise) return _chartLibPromise;
  _chartLibPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js';
    s.onload = () => resolve(window.Chart);
    s.onerror = () => reject(new Error('Falha ao carregar Chart.js.'));
    document.head.appendChild(s);
  });
  return _chartLibPromise;
}

const state = {
  activeTab: 'overview',
  filters: { from: addDaysISO(todayISO(), -30), to: todayISO(), professionalId: '', serviceId: '' },
  data: null, loading: true, error: null, charts: {},
};

export async function renderReports(root, { user }) {
  const app = root || document.getElementById('app');
  const sb = getSupabase();

  async function loadData() {
    state.loading = true; state.error = null;
    try {
      const [{ data: orders }, { data: items }, { data: services }, { data: professionals }, { data: bookings }, { data: clients }] = await Promise.all([
        sb.from('orders').select('*').limit(2000),
        sb.from('order_items').select('*').limit(5000),
        sb.from('services').select('*').limit(500),
        sb.from('professionals').select('*').limit(500),
        sb.from('bookings').select('*').limit(2000),
        sb.from('clients').select('*').limit(2000),
      ]);
      const from = state.filters.from, to = state.filters.to;
      const inRange = (iso) => { if (!iso) return false; const d = toLocalISO(iso).slice(0, 10); return d >= from && d <= to; };
      const ordersF = (orders || []).filter(o => inRange(o.created_at || o.closed_at));
      const closedOrders = ordersF.filter(o => o.status === 'closed');
      const closedIds = new Set(closedOrders.map(o => o.id));
      const itemsF = (items || []).filter(i => closedIds.has(i.order_id));
      const bookingsF = (bookings || []).filter(b => inRange(b.starts_at));
      const clientsF = (clients || []).filter(c => !c.deleted_at);
      state.data = { ordersF, closedOrders, itemsF, bookingsF, clientsF, services: services || [], professionals: professionals || [] };
      state.loading = false;
    } catch (e) { state.error = e.message || 'Falha ao carregar relatórios.'; state.loading = false; }
    draw();
  }

  function destroyCharts() {
    Object.values(state.charts).forEach(c => { try { c.destroy(); } catch (_) {} });
    state.charts = {};
  }

  function draw() {
    destroyCharts();
    if (state.loading) {
      mount(app, appShell({ active: 'reports', user, title: 'Relatórios', content: h('div', { class: 'card' }, 'Carregando relatórios…') }));
      return;
    }
    if (state.error) {
      mount(app, appShell({ active: 'reports', user, title: 'Relatórios', content: emptyState({ title: 'Não foi possível carregar relatórios.', text: state.error }) }));
      return;
    }
    const { closedOrders, itemsF, bookingsF, clientsF, services, professionals } = state.data;
    if (!closedOrders.length && !bookingsF.length) {
      mount(app, appShell({ active: 'reports', user, title: 'Relatórios',
        content: emptyState({ title: 'Sem dados para relatório.', text: 'Feche comandas em Atendimentos para gerar indicadores.',
          ctaLabel: 'Ir para Atendimentos', onCta: () => location.hash = '#/app/atendimentos' }) }));
      return;
    }

    const revenue = closedOrders.reduce((s, o) => s + Number(o.total || 0), 0);
    const ticket = closedOrders.length ? revenue / closedOrders.length : 0;
    const totalBookings = bookingsF.length;
    const cancelled = bookingsF.filter(b => b.status === 'cancelled').length;
    const noShow = bookingsF.filter(b => b.status === 'no_show').length;
    const completed = bookingsF.filter(b => b.status === 'completed').length;
    const attendanceRate = totalBookings ? Math.round((completed / totalBookings) * 100) : 0;

    const tabs = [
      { id: 'overview', label: 'Visão geral' },
      { id: 'movement', label: 'Movimento' },
      { id: 'services', label: 'Serviços' },
      { id: 'professionals', label: 'Profissionais' },
      { id: 'financial', label: 'Financeiro / Extrato' },
    ];

    const filtersBar = h('div', { class: 'reports-filters' },
      h('div', { class: 'field', style: { marginBottom: 0 } }, h('label', { class: 'field__label' }, 'De'),
        h('input', { class: 'input', type: 'date', value: state.filters.from, onChange: e => { state.filters.from = e.target.value; loadData(); } })),
      h('div', { class: 'field', style: { marginBottom: 0 } }, h('label', { class: 'field__label' }, 'Até'),
        h('input', { class: 'input', type: 'date', value: state.filters.to, onChange: e => { state.filters.to = e.target.value; loadData(); } })),
      h('div', { class: 'field', style: { marginBottom: 0 } }, h('label', { class: 'field__label' }, 'Profissional'),
        h('select', { class: 'select', onChange: e => { state.filters.professionalId = e.target.value; loadData(); } },
          h('option', { value: '' }, 'Todos'),
          professionals.map(p => h('option', { value: p.id, selected: state.filters.professionalId === p.id }, p.name)))),
      h('div', { class: 'field', style: { marginBottom: 0 } }, h('label', { class: 'field__label' }, 'Serviço'),
        h('select', { class: 'select', onChange: e => { state.filters.serviceId = e.target.value; loadData(); } },
          h('option', { value: '' }, 'Todos'),
          services.map(s => h('option', { value: s.id, selected: state.filters.serviceId === s.id }, s.name))))
    );

    const tabsBar = h('div', { class: 'reports-tabs' },
      tabs.map(t => h('button', { class: `reports-tab ${state.activeTab === t.id ? 'is-active' : ''}`,
        onClick: () => { state.activeTab = t.id; draw(); } }, t.label)));

    let content;
    if (state.activeTab === 'overview') content = renderOverview({ revenue, ticket, closedOrders, bookingsF, cancelled, noShow, completed, attendanceRate, clientsF });
    else if (state.activeTab === 'movement') content = renderMovement({ bookingsF });
    else if (state.activeTab === 'services') content = renderServices({ itemsF, services, closedOrders });
    else if (state.activeTab === 'professionals') content = renderProfessionals({ itemsF, professionals, closedOrders });
    else content = renderFinancial({ closedOrders, itemsF, services, professionals });

    mount(app, appShell({
      active: 'reports', user, title: 'Relatórios',
      content: h('div', {},
        h('div', { class: 'page-head' },
          h('div', {}, h('h2', { style: { margin: 0 } }, 'Relatórios e BI'),
            h('p', { style: { margin: '4px 0 0', color: 'var(--salon-muted)', fontSize: '13px' } }, 'Indicadores, gráficos e extrato financeiro.')),
          h('div', { style: { display: 'flex', gap: 'var(--s-2)', alignItems: 'center', flexWrap: 'wrap' } },
      eyeToggle(() => renderReports(root, { user })),
      h('button', { class: 'btn btn--secondary btn--sm', onClick: exportTXT }, 'Exportar TXT'),
      h('button', { class: 'btn btn--secondary btn--sm', onClick: () => window.print() }, 'Exportar PDF (imprimir)'))
        ),
        filtersBar, tabsBar, content
      ),
    }));

    if (state.activeTab === 'movement' || state.activeTab === 'financial') {
      loadChartLib().then(() => {
        if (state.activeTab === 'movement') drawMovementChart(bookingsF);
        if (state.activeTab === 'financial') drawFinancialChart(closedOrders);
      }).catch(() => {});
    }
  }

  function renderOverview({ revenue, ticket, closedOrders, bookingsF, cancelled, noShow, completed, attendanceRate, clientsF }) {
    const kpi = (label, value, meta) => h('div', { class: 'card card--kpi' },
      h('div', { class: 'card__label' }, label), h('div', { class: 'card__value' }, value), h('div', { class: 'card__meta' }, meta));
    return h('div', {},
      h('div', { class: 'grid grid--kpi', style: { marginBottom: 'var(--s-5)' } },
        kpi('Faturamento realizado', money(revenue), `${closedOrders.length} comandas fechadas`),
        kpi('Ticket médio', money(ticket), 'por comanda'),
        kpi('Atendimentos concluídos', String(completed), `${bookingsF.length} agendamentos no período`),
        kpi('Taxa de comparecimento', `${attendanceRate}%`, `Cancelados: ${cancelled} · Faltas: ${noShow}`),
        kpi('Clientes cadastrados', String(clientsF.length), 'base total do tenant')),
      h('div', { class: 'card' }, h('h3', {}, 'Resumo'),
        h('p', { style: { color: 'var(--salon-muted)' } }, `Período: ${state.filters.from} a ${state.filters.to}. Use as abas acima para gráficos, ranking e extrato financeiro.`)));
  }
  function renderMovement({ bookingsF }) {
    return h('div', { class: 'card' }, h('h3', {}, 'Movimento diário'),
      h('div', { style: { height: '320px', marginTop: 'var(--s-3)' } }, h('canvas', { id: 'chart-movement' })),
      h('p', { style: { fontSize: '12px', color: 'var(--salon-muted)', marginTop: 'var(--s-2)' } }, 'Quantidade de agendamentos por dia no período selecionado.'));
  }
  function drawMovementChart(bookingsF) {
    const canvas = document.getElementById('chart-movement');
    if (!canvas || !window.Chart) return;
    const counts = {};
    bookingsF.forEach(b => { const d = toLocalISO(b.starts_at).slice(0, 10); counts[d] = (counts[d] || 0) + 1; });
    const labels = Object.keys(counts).sort(); const data = labels.map(l => counts[l]);
    if (state.charts.movement) state.charts.movement.destroy();
    state.charts.movement = new window.Chart(canvas, {
      type: 'bar',
      data: { labels, datasets: [{ label: 'Agendamentos', data, backgroundColor: '#286354', borderRadius: 6 }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
    });
  }
  function renderServices({ itemsF, services, closedOrders }) {
    const byService = new Map();
    itemsF.forEach(i => {
      if (!i.service_id) return;
      if (!byService.has(i.service_id)) byService.set(i.service_id, { qty: 0, total: 0 });
      const s = byService.get(i.service_id); s.qty += Number(i.quantity || 1); s.total += Number(i.total || 0);
    });
    const top = Array.from(byService.entries()).map(([sid, d]) => ({ name: (services || []).find(s => s.id === sid)?.name || '—', ...d }))
      .sort((a, b) => b.total - a.total).slice(0, 10);
    return h('div', { class: 'card' }, h('h3', {}, 'Top serviços'),
      top.length ? h('div', { class: 'table-wrap', style: { marginTop: 'var(--s-3)' } },
  h('table', { class: 'table' },
    h('thead', {}, h('tr', {}, h('th', {}, 'Serviço'), h('th', {}, 'Qtd'), h('th', {}, 'Receita'))),
    h('tbody', {}, top.map(s => h('tr', {}, h('td', {}, s.name), h('td', {}, String(s.qty)), h('td', { style: { fontWeight: 700 } }, money(s.total)))))))
  : h('p', { style: { color: 'var(--salon-muted)' } }, 'Sem dados no período.'));
  }
  function renderProfessionals({ itemsF, professionals, closedOrders }) {
    const byProf = new Map();
    itemsF.forEach(i => {
      if (!i.professional_id) return;
      if (!byProf.has(i.professional_id)) byProf.set(i.professional_id, { qty: 0, total: 0 });
      const p = byProf.get(i.professional_id); p.qty += 1; p.total += Number(i.total || 0);
    });
    const top = Array.from(byProf.entries()).map(([pid, d]) => ({ name: (professionals || []).find(p => p.id === pid)?.name || '—', ...d }))
      .sort((a, b) => b.total - a.total).slice(0, 10);
    return h('div', { class: 'card' }, h('h3', {}, 'Desempenho por profissional'),
      top.length ? h('div', { class: 'table-wrap', style: { marginTop: 'var(--s-3)' } },
  h('table', { class: 'table' },
    h('thead', {}, h('tr', {}, h('th', {}, 'Profissional'), h('th', {}, 'Itens'), h('th', {}, 'Receita'))),
    h('tbody', {}, top.map(p => h('tr', {}, h('td', {}, p.name), h('td', {}, String(p.qty)), h('td', { style: { fontWeight: 700 } }, money(p.total)))))))
  : h('p', { style: { color: 'var(--salon-muted)' } }, 'Sem dados no período.'));
  }
  function renderFinancial({ closedOrders, itemsF, services, professionals }) {
    return h('div', { class: 'card' }, h('h3', {}, 'Evolução financeira'),
      h('div', { style: { height: '320px', marginTop: 'var(--s-3)' } }, h('canvas', { id: 'chart-financial' })),
      h('p', { style: { fontSize: '12px', color: 'var(--salon-muted)', marginTop: 'var(--s-2)' } }, 'Receita por dia (comandas fechadas).'));
  }
  function drawFinancialChart(closedOrders) {
    const canvas = document.getElementById('chart-financial');
    if (!canvas || !window.Chart) return;
    const byDay = {};
    closedOrders.forEach(o => { const d = toLocalISO(o.closed_at || o.created_at).slice(0, 10); byDay[d] = (byDay[d] || 0) + Number(o.total || 0); });
    const labels = Object.keys(byDay).sort(); const data = labels.map(l => byDay[l]);
    if (state.charts.financial) state.charts.financial.destroy();
    state.charts.financial = new window.Chart(canvas, {
      type: 'line',
      data: { labels, datasets: [{ label: 'Receita (R$)', data, borderColor: '#286354', backgroundColor: 'rgba(30,142,99,.12)', fill: true, tension: 0.25 }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
    });
  }
  function exportTXT() {
    const { closedOrders, itemsF } = state.data;
    const lines = ['SALÃO EMERALD — RELATÓRIO', `Período: ${state.filters.from} a ${state.filters.to}`,
      `Gerado em: ${new Date().toLocaleString('pt-BR')}`, '',
      `Comandas fechadas: ${closedOrders.length}`, `Itens vendidos: ${itemsF.length}`,
      `Faturamento: ${money(closedOrders.reduce((s, o) => s + Number(o.total || 0), 0))}`, '', 'Detalhamento:',
      ...closedOrders.map(o => `- ${o.client_name || '—'} | ${money(o.total || 0)} | ${o.payment_method || '—'} | ${formatDateBR(o.closed_at || o.created_at)}`)];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url;
    a.download = `salon-emerald-relatorio-${state.filters.from}-a-${state.filters.to}.txt`;
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  }

  loadData();
}