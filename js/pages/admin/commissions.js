import { h, mount } from '../../utils/dom.js';
import { getSupabase } from '../../core/supabase.js';
import { appShell } from './_shell.js';
import { emptyState } from '../../components/empty.js';
import { currency } from '../../utils/format.js';

export async function renderCommissions(root, { user }) {
  const app = root || document.getElementById('app');
  const sb = getSupabase();
  const [{ data: items, error: e1 }, { data: professionals }, { data: orders, error: e3 }] = await Promise.all([
    sb.from('order_items').select(),
    sb.from('professionals').select(),
    sb.from('orders').select(),
  ]);

  if (e1 || e3) {
    mount(app, appShell({
      active: 'commissions', user, title: 'Comissões',
      content: emptyState({
        title: 'Não foi possível carregar comissões.',
        text: (e1 || e3).message || 'Verifique suas permissões.',
      }),
    }));
    return;
  }

  const closedOrderIds = new Set((orders || []).filter(o => o.status === 'closed').map(o => o.id));
  const closedItems = (items || []).filter(i => closedOrderIds.has(i.order_id));

  const byProf = new Map();
  closedItems.forEach(i => {
    if (!i.professional_id) return;
    if (!byProf.has(i.professional_id)) byProf.set(i.professional_id, { items: [], base: 0, total: 0 });
    const p = byProf.get(i.professional_id);
    const base = Number(i.total || 0);
    const pct = Number(i.commission_pct ?? 40);
    p.items.push(i);
    p.base += base;
    p.total += base * (pct / 100);
  });

  const body = byProf.size
    ? h('div', { class: 'table-wrap' },
        h('table', { class: 'table' },
          h('thead', {}, h('tr', {}, h('th', {}, 'Profissional'), h('th', {}, 'Itens'), h('th', {}, 'Base'), h('th', {}, 'Comissão'))),
          h('tbody', {}, Array.from(byProf.entries()).map(([pid, data]) => {
            const prof = (professionals || []).find(p => p.id === pid);
            return h('tr', {},
              h('td', {}, prof?.name || '—'),
              h('td', {}, String(data.items.length)),
              h('td', {}, currency(data.base)),
              h('td', { style: { fontWeight: 700, color: 'var(--salon-emerald-dark)' } }, currency(data.total))
            );
          }))
        )
      )
    : emptyState({
        title: 'Sem comissões no período.',
        text: 'Feche comandas com itens atribuídos a profissionais para ver o cálculo aqui.',
        ctaLabel: 'Ir para Atendimentos',
        onCta: () => location.hash = '#/app/atendimentos',
      });

  mount(app, appShell({ active: 'commissions', user, title: 'Comissões', content: body }));
}