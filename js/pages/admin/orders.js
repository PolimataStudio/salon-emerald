import { h, mount } from '../../utils/dom.js';
import { getSupabase } from '../../core/supabase.js';
import { appShell } from './_shell.js';
import { toastSuccess, toastError } from '../../components/toast.js';
import { openModal } from '../../components/modal.js';
import { emptyState } from '../../components/empty.js';
import { currency } from '../../utils/format.js';
import { formatDateBR, formatTimeBR } from '../../utils/date.js';

export async function renderOrders(root, { user }) {
  const app = root || document.getElementById('app');
  const sb = getSupabase();
  const [{ data: orders }, { data: items }, { data: services }, { data: professionals }, { data: tenants }] = await Promise.all([
    sb.from('orders').select(),
    sb.from('order_items').select(),
    sb.from('services').select(),
    sb.from('professionals').select(),
    sb.from('tenants').select(),
  ]);
  const tenant = tenants?.[0];
  const tenantId = tenant?.id;
  const defaultCommission = Number((tenant?.settings && tenant.settings.default_commission_pct) || 40);

  const itemsByOrder = new Map();
  (items || []).forEach(i => {
    if (!itemsByOrder.has(i.order_id)) itemsByOrder.set(i.order_id, []);
    itemsByOrder.get(i.order_id).push(i);
  });

  const sorted = (orders || []).sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));

  const newBtn = h('button', { class: 'btn btn--primary btn--sm', onClick: () => openNewOrder({ tenantId, onSaved: () => renderOrders(root, { user }) }) }, 'Nova comanda');

  const body = sorted.length
    ? h('div', { class: 'table-wrap' },
        h('table', { class: 'table' },
          h('thead', {}, h('tr', {}, h('th', {}, 'Quando'), h('th', {}, 'Cliente'), h('th', {}, 'Itens'), h('th', {}, 'Total'), h('th', {}, 'Status'), h('th', {}, ''))),
          h('tbody', {}, sorted.map(o => {
            const oi = itemsByOrder.get(o.id) || [];
            return h('tr', {},
              h('td', {}, (o.created_at ? formatDateBR(o.created_at, { day: '2-digit', month: '2-digit' }) + ' ' + formatTimeBR(o.created_at) : '—')),
              h('td', {}, o.client_name || '—'),
              h('td', {}, oi.length ? oi.map(i => i.name).join(', ') : '—'),
              h('td', { style: { fontWeight: 700 } }, currency(o.total || 0)),
              h('td', {}, h('span', { class: `badge badge--${o.status === 'closed' ? 'completed' : 'pending'}` }, o.status === 'closed' ? 'Fechada' : 'Aberta')),
              h('td', { class: 'col-actions' }, h('button', { class: 'btn btn--tertiary btn--sm', onClick: () => openOrderDetail({ order: o, items: oi, services: services || [], professionals: professionals || [], tenantId, defaultCommission, onSaved: () => renderOrders(root, { user }) }) }, o.status === 'open' ? 'Abrir' : 'Ver'))
            );
          }))
        )
      )
    : emptyState({
        title: 'Nenhuma comanda registrada.',
        text: 'Crie uma nova comanda para iniciar um atendimento.',
        ctaLabel: 'Nova comanda',
        onCta: () => openNewOrder({ tenantId, onSaved: () => renderOrders(root, { user }) }),
      });

  mount(app, appShell({ active: 'orders', user, title: 'Atendimentos', actions: newBtn, content: body }));
}

function openNewOrder({ tenantId, onSaved }) {
  const sb = getSupabase();
  const form = h('form', { class: 'form' },
    h('div', { class: 'field' },
      h('label', { class: 'field__label' }, 'Cliente'),
      h('input', { class: 'input', name: 'client_name', placeholder: 'Nome do cliente', required: true })
    )
  );
  const modal = openModal({
    title: 'Nova comanda', body: form,
    actions: [
      { label: 'Cancelar', className: 'btn--secondary', onClick: () => modal.close() },
      {
        label: 'Criar', className: 'btn--primary', onClick: async () => {
          if (!form.reportValidity()) return;
          const fd = new FormData(form);
          try {
            const payload = {
              client_name: fd.get('client_name'),
              status: 'open', subtotal: 0, discount: 0, total: 0,
            };
            if (tenantId) payload.tenant_id = tenantId;
            const { error } = await sb.from('orders').insert(payload);
            if (error) throw new Error(error.message || 'Falha ao criar.');
            toastSuccess('Comanda criada.');
            modal.close(); onSaved?.();
          } catch (e) { toastError(e.message || 'Falha ao criar.'); }
        }
      }
    ]
  });
}

async function openOrderDetail({ order, items, services, professionals, tenantId, defaultCommission = 40, onSaved }) {
  const sb = getSupabase();
  const isOpen = order.status === 'open';
  let currentItems = items.map(i => ({ ...i }));
  let discount = Number(order.discount || 0);

  const itemsEl = h('div');
  const totalsEl = h('div');
  const selectorEl = h('div');

  function recalc() {
    const subtotal = currentItems.reduce((s, i) => s + Number(i?.total || 0), 0);
    return { subtotal, total: Math.max(0, subtotal - discount) };
  }
  async function saveOrderTotals() {
    const { subtotal, total } = recalc();
    const { error } = await sb.from('orders').update({ subtotal, discount, total }).eq('id', order.id);
    if (error) throw new Error(error.message);
  }
  function drawItems() {
    itemsEl.innerHTML = '';
    if (!currentItems.length) {
      itemsEl.appendChild(h('p', { style: { color: 'var(--salon-muted)', fontSize: '13px' } }, 'Nenhum item. Adicione um serviço abaixo.'));
    } else {
      currentItems.forEach(i => {
        if (!i) return;
        const profName = professionals.find(p => p.id === i.professional_id)?.name;
        itemsEl.appendChild(h('div', { class: 'choice', style: { padding: 'var(--s-3)', marginBottom: 'var(--s-2)' } },
          h('div', {},
            h('div', { class: 'choice__title' }, i.name),
            h('div', { class: 'choice__meta' }, `${currency(i.unit_price)} × ${i.quantity}${profName ? ' · ' + profName : ''}`)
          ),
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 'var(--s-2)' } },
            h('strong', {}, currency(i.total)),
            isOpen ? h('button', { class: 'btn btn--tertiary btn--sm', type: 'button', onClick: async () => {
              try {
                const { error } = await sb.from('order_items').delete().eq('id', i.id);
                if (error) throw new Error(error.message);
                currentItems = currentItems.filter(x => x && x.id !== i.id);
                await saveOrderTotals();
                drawItems(); drawTotals();
              } catch (e) { toastError(e.message || 'Falha ao remover.'); }
            } }, '×') : null
          )
        ));
      });
    }
    drawTotals();
  }
  function drawTotals() {
    const { subtotal, total } = recalc();
    totalsEl.innerHTML = '';
    totalsEl.appendChild(h('div', { style: { display: 'flex', justifyContent: 'space-between', marginBottom: 'var(--s-2)' } }, h('span', {}, 'Subtotal'), h('span', {}, currency(subtotal))));
    if (isOpen) {
      totalsEl.appendChild(h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--s-2)' } },
        h('span', {}, 'Desconto'),
        h('input', { class: 'input', type: 'number', min: 0, step: '0.01', value: discount, style: { maxWidth: '120px', height: '32px' }, onInput: (e) => { discount = Number(e.target.value) || 0; drawTotals(); } })
      ));
    } else if (discount > 0) {
      totalsEl.appendChild(h('div', { style: { display: 'flex', justifyContent: 'space-between', marginBottom: 'var(--s-2)' } }, h('span', {}, 'Desconto'), h('span', {}, '-' + currency(discount))));
    }
    totalsEl.appendChild(h('div', { style: { display: 'flex', justifyContent: 'space-between', paddingTop: 'var(--s-2)', borderTop: '1px solid var(--salon-line)', fontWeight: 700, fontSize: 'var(--fs-lg)' } }, h('span', {}, 'Total'), h('span', {}, currency(total))));
  }
  function drawSelector() {
    if (!isOpen) return;
    selectorEl.innerHTML = '';
    const svcSel = h('select', { class: 'select' }, h('option', { value: '' }, 'Escolha um serviço…'), (services || []).filter(s => s.active !== false).map(s => h('option', { value: s.id }, `${s.name} — ${currency(s.price)}`)));
    const profSel = h('select', { class: 'select' }, h('option', { value: '' }, 'Profissional (opcional)'), (professionals || []).map(p => h('option', { value: p.id }, p.name)));
    const addBtn = h('button', { class: 'btn btn--primary btn--sm', type: 'button', onClick: async () => {
      const sid = svcSel.value;
      if (!sid) { toastError('Selecione um serviço.'); return; }
      const svc = services.find(s => s.id === sid);
      if (!svc) { toastError('Serviço inválido.'); return; }
      try {
        const pct = Number(svc.commission_pct ?? defaultCommission ?? 40);
        const payload = {
          order_id: order.id,
          service_id: sid,
          item_type: 'service',
          name: svc.name,
          unit_price: Number(svc.price),
          quantity: 1,
          total: Number(svc.price),
          professional_id: profSel.value || null,
          commission_pct: pct,
        };
        if (tenantId) payload.tenant_id = tenantId;

        // .select().single() garante que o objeto inserido volte do Supabase
        const { data, error } = await sb.from('order_items').insert(payload).select().single();
        if (error) throw new Error(error.message);
        if (data) currentItems.push(data);
        await saveOrderTotals();
        drawItems(); drawTotals();
      } catch (e) { toastError(e.message || 'Falha ao adicionar.'); }
    } }, 'Adicionar');
    selectorEl.appendChild(h('div', { style: { display: 'grid', gap: 'var(--s-2)', gridTemplateColumns: '2fr 1fr auto', marginTop: 'var(--s-4)' } }, svcSel, profSel, addBtn));
  }

  drawItems(); drawSelector();

  const body = h('div', {},
    h('div', { style: { marginBottom: 'var(--s-4)' } },
      h('div', { style: { fontSize: 'var(--fs-sm)', color: 'var(--salon-muted)' } }, 'Cliente'),
      h('div', { style: { fontWeight: 700 } }, order.client_name || '—')
    ),
    itemsEl, selectorEl, h('div', { style: { marginTop: 'var(--s-4)' } }, totalsEl)
  );

  const actions = [{ label: 'Fechar', className: 'btn--secondary', onClick: () => modal.close() }];
  if (isOpen) {
    actions.push({
      label: 'Fechar comanda', className: 'btn--primary',
      onClick: async () => {
        if (!currentItems.length) { toastError('Adicione ao menos um item.'); return; }
        openPaymentModal({ onPaid: async (method) => {
          try {
            const { subtotal, total } = recalc();
            const { error: eOrd } = await sb.from('orders').update({
              status: 'closed', payment_method: method, discount, subtotal, total,
              closed_at: new Date().toISOString(),
            }).eq('id', order.id);
            if (eOrd) throw new Error(eOrd.message);
            const { data: regs } = await sb.from('cash_registers').select();
            const openReg = (regs || []).find(r => r.status === 'open');
            if (openReg) {
              const mov = {
                cash_register_id: openReg.id, type: 'sale',
                amount: total, method, notes: `Comanda ${order.id.slice(0, 8)}`,
              };
              if (tenantId || openReg.tenant_id) mov.tenant_id = tenantId || openReg.tenant_id;
              const { error: eMov } = await sb.from('cash_movements').insert(mov);
              if (eMov) throw new Error(eMov.message);
            }
            toastSuccess('Comanda fechada.');
            modal.close(); onSaved?.();
          } catch (e) { toastError(e.message || 'Falha ao fechar.'); }
        }});
      }
    });
  }

  const modal = openModal({ title: `Comanda ${isOpen ? '(aberta)' : '(fechada)'}`, body, actions, maxWidth: '680px' });
}

function openPaymentModal({ onPaid }) {
  const methods = [
    { id: 'pix', label: 'Pix' },
    { id: 'cash', label: 'Dinheiro' },
    { id: 'credit', label: 'Crédito' },
    { id: 'debit', label: 'Débito' },
  ];
  let selected = 'pix';
  const buttons = h('div', { class: 'choice-list' }, methods.map(m =>
    h('button', { class: 'choice' + (m.id === selected ? ' is-selected' : ''), type: 'button', onClick: (e) => {
      selected = m.id;
      buttons.querySelectorAll('.choice').forEach(el => el.classList.remove('is-selected'));
      e.currentTarget.classList.add('is-selected');
    } }, h('div', { class: 'choice__title' }, m.label))
  ));
  const modal = openModal({
    title: 'Forma de pagamento',
    body: h('div', {}, h('p', { style: { marginBottom: 'var(--s-3)', color: 'var(--salon-muted)' } }, 'Selecione como o cliente vai pagar.'), buttons),
    actions: [
      { label: 'Cancelar', className: 'btn--secondary', onClick: () => modal.close() },
      { label: 'Confirmar', className: 'btn--primary', onClick: async () => { modal.close(); await onPaid(selected); } },
    ]
  });
}