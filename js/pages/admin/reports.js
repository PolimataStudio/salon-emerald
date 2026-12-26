import { h, mount } from '../../utils/dom.js';
import { getSupabase } from '../../core/supabase.js';
import { appShell } from './_shell.js';
import { emptyState } from '../../components/empty.js';
import { currency } from '../../utils/format.js';

export async function renderReports(root, { user }) {
  const app = root || document.getElementById('app');
  const sb = getSupabase();
  const [{ data: orders, error: e1 }, { data: items }, { data: services }, { data: professionals }] = await Promise.all([
    sb.from('orders').select(),
    sb.from('order_items').select(),
    sb.from('services').select(),
    sb.from('professionals').select(),
  ]);

  if (e1) {
    mount(app, appShell({
      active: 'reports', user, title: 'Relatórios',
      content: emptyState({
        title: 'Não foi possível carregar relatórios.',
        text: e1.message || 'Verifique suas permissões.',
      }),
    }));
    return;
  }

  const closed = (orders || []).filter(o => o.status === 'closed');
  const revenue = closed.reduce((s, o) => s + Number(o.total || 0), 0);
  const ticket = closed.length ? revenue / closed.length : 0;
  const closedIds = new Set(closed.map(o => o.id));
  const closedItems = (items || []).filter(i => closedIds.has(i.order_id));

  const byService = new Map();
  closedItems.forEach(i => {
    if (!i.service_id) return;
    if (!byService.has(i.service_id)) byService.set(i.service_id, { qty: 0, total: 0 });
    const s = byService.get(i.service_id);
    s.qty += Number(i.quantity || 1);
    s.total += Number(i.total || 0);
  });
  const topServices = Array.from(byService.entries())
    .map(([sid, d]) => ({ name: (services || []).find(s => s.id === sid)?.name || '—', ...d }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);

  const byProf = new Map();
  closedItems.forEach(i => {
    if (!i.professional_id) return;
    if (!byProf.has(i.professional_id)) byProf.set(i.professional_id, { qty: 0, total: 0 });
    const p = byProf.get(i.professional_id);
    p.qty += 1;
    p.total += Number(i.total || 0);
  });
  const topProfs = Array.from(byProf.entries())
    .map(([pid, d]) => ({ name: (professionals || []).find(p => p.id === pid)?.name || '—', ...d }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);

  if (!closed.length) {
    mount(app, appShell({
      active: 'reports', user, title: 'Relatórios',
      content: emptyState({
        title: 'Sem dados para relatório.',
        text: 'Feche comandas em Atendimentos para gerar indicadores.',
        ctaLabel: 'Ir para Atendimentos',
        onCta: () => location.hash = '#/app/atendimentos',
      }),
    }));
    return;
  }

  const content = h('div', {},
    h('div', { class: 'grid grid--kpi', style: { marginBottom: 'var(--s-5)' } },
      kpi('Faturamento total', currency(revenue), `${closed.length} comandas fechadas`),
      kpi('Ticket médio', currency(ticket), 'por comanda'),
      kpi('Itens vendidos', String(closedItems.length), 'no período'),
      kpi('Serviços ativos', String((services || []).filter(s => s.active !== false).length), 'cadastrados'),
    ),
    h('div', { class: 'grid grid--2' },
      h('div', { class: 'card' },
        h('h3', {}, 'Top serviços'),
        topServices.length ? h('table', { class: 'table', style: { marginTop: 'var(--s-3)' } },
          h('thead', {}, h('tr', {}, h('th', {}, 'Serviço'), h('th', {}, 'Qtd'), h('th', {}, 'Total'))),
          h('tbody', {}, topServices.map(s => h('tr', {}, h('td', {}, s.name), h('td', {}, String(s.qty)), h('td', { style: { fontWeight: 700 } }, currency(s.total)))))
        ) : h('p', { style: { color: 'var(--salon-muted)' } }, 'Sem dados.')
      ),
      h('div', { class: 'card' },
        h('h3', {}, 'Top profissionais'),
        topProfs.length ? h('table', { class: 'table', style: { marginTop: 'var(--s-3)' } },
          h('thead', {}, h('tr', {}, h('th', {}, 'Profissional'), h('th', {}, 'Atend.'), h('th', {}, 'Total'))),
          h('tbody', {}, topProfs.map(p => h('tr', {}, h('td', {}, p.name), h('td', {}, String(p.qty)), h('td', { style: { fontWeight: 700 } }, currency(p.total)))))
        ) : h('p', { style: { color: 'var(--salon-muted)' } }, 'Sem dados.')
      ),
    )
  );

  mount(app, appShell({ active: 'reports', user, title: 'Relatórios', content }));
}

function kpi(label, value, meta) {
  return h('div', { class: 'card card--kpi' },
    h('div', { class: 'card__label' }, label),
    h('div', { class: 'card__value' }, value),
    h('div', { class: 'card__meta' }, meta)
  );
}