import { h, mount } from '../../utils/dom.js';
import { getSupabase } from '../../core/supabase.js';
import { appShell } from './_shell.js';
import { toastSuccess, toastError } from '../../components/toast.js';
import { openModal } from '../../components/modal.js';
import { emptyState } from '../../components/empty.js';
import { currency } from '../../utils/format.js';
import { formatTimeBR } from '../../utils/date.js';

export async function renderCash(root, { user }) {
  const app = root || document.getElementById('app');
  const sb = getSupabase();
  const [{ data: regs }, { data: movements }, { data: tenants }] = await Promise.all([
    sb.from('cash_registers').select(),
    sb.from('cash_movements').select(),
    sb.from('tenants').select(),
  ]);
  const tenantId = tenants?.[0]?.id;

  const sorted = (regs || []).sort((a, b) => (b.opened_at || '').localeCompare(a.opened_at || ''));
  const current = sorted.find(r => r.status === 'open');

  const headerActions = h('div', { style: { display: 'flex', gap: 'var(--s-2)' } });
  if (current) {
    headerActions.appendChild(h('button', { class: 'btn btn--secondary btn--sm', onClick: () => openMovementModal({ register: current, type: 'suprimento', onSaved: () => renderCash(root, { user }) }) }, 'Suprimento'));
    headerActions.appendChild(h('button', { class: 'btn btn--secondary btn--sm', onClick: () => openMovementModal({ register: current, type: 'sangria', onSaved: () => renderCash(root, { user }) }) }, 'Sangria'));
    headerActions.appendChild(h('button', { class: 'btn btn--primary btn--sm', onClick: () => openCloseModal({ register: current, onSaved: () => renderCash(root, { user }) }) }, 'Fechar caixa'));
  } else {
    headerActions.appendChild(h('button', { class: 'btn btn--primary btn--sm', onClick: () => openOpenModal({ tenantId, onSaved: () => renderCash(root, { user }) }) }, 'Abrir caixa'));
  }

  const content = h('div', {});

  if (current) {
    const myMovs = (movements || []).filter(m => m.cash_register_id === current.id);
    const sales = myMovs.filter(m => m.type === 'sale').reduce((s, m) => s + Number(m.amount || 0), 0);
    const sangrias = myMovs.filter(m => m.type === 'sangria').reduce((s, m) => s + Number(m.amount || 0), 0);
    const suprimentos = myMovs.filter(m => m.type === 'suprimento').reduce((s, m) => s + Number(m.amount || 0), 0);
    const expected = Number(current.opening_amount || 0) + sales + suprimentos - sangrias;

    const byMethod = { pix: 0, cash: 0, credit: 0, debit: 0 };
    myMovs.filter(m => m.type === 'sale').forEach(m => {
      const k = (m.method || '').toLowerCase();
      if (byMethod[k] !== undefined) byMethod[k] += Number(m.amount || 0);
    });

    content.appendChild(h('div', { class: 'grid grid--kpi', style: { marginBottom: 'var(--s-5)' } },
      kpi('Abertura', currency(current.opening_amount || 0), `em ${formatTimeBR(current.opened_at)}`),
      kpi('Vendas', currency(sales), `${myMovs.filter(m => m.type === 'sale').length} movimentos`),
      kpi('Sangrias', currency(sangrias), 'saídas'),
      kpi('Esperado em caixa', currency(expected), 'saldo calculado'),
    ));

    content.appendChild(h('div', { class: 'card', style: { marginBottom: 'var(--s-5)' } },
      h('h3', {}, 'Por forma de pagamento'),
      h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 'var(--s-3)', marginTop: 'var(--s-3)' } },
        Object.entries(byMethod).map(([k, v]) => h('div', {},
          h('div', { style: { fontSize: '12px', textTransform: 'uppercase', color: 'var(--salon-muted)' } }, methodLabel(k)),
          h('div', { style: { fontWeight: 700, fontSize: 'var(--fs-lg)' } }, currency(v))
        ))
      )
    ));

    content.appendChild(h('div', { class: 'card' },
      h('h3', {}, 'Movimentos'),
      myMovs.length
        ? h('div', { class: 'table-wrap', style: { marginTop: 'var(--s-3)' } },
            h('table', { class: 'table' },
              h('thead', {}, h('tr', {}, h('th', {}, 'Hora'), h('th', {}, 'Tipo'), h('th', {}, 'Método'), h('th', {}, 'Valor'), h('th', {}, 'Obs.'))),
              h('tbody', {}, myMovs.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || '')).map(m => h('tr', {},
                h('td', {}, formatTimeBR(m.created_at)),
                h('td', {}, typeLabel(m.type)),
                h('td', {}, methodLabel(m.method)),
                h('td', { style: { fontWeight: 700 } }, (m.type === 'sangria' ? '-' : '+') + currency(m.amount || 0)),
                h('td', {}, m.notes || '—')
              )))
            )
          )
        : h('p', { style: { color: 'var(--salon-muted)', marginTop: 'var(--s-3)' } }, 'Nenhum movimento ainda.')
    ));
  } else {
    content.appendChild(emptyState({
      title: 'Caixa fechado',
      text: 'Abra o caixa para registrar vendas, sangrias e suprimentos do dia.',
      ctaLabel: 'Abrir caixa',
      onCta: () => openOpenModal({ tenantId, onSaved: () => renderCash(root, { user }) }),
    }));
  }

  const closed = sorted.filter(r => r.status === 'closed');
  if (closed.length) {
    content.appendChild(h('div', { class: 'card', style: { marginTop: 'var(--s-5)' } },
      h('h3', {}, 'Histórico'),
      h('div', { class: 'table-wrap', style: { marginTop: 'var(--s-3)' } },
        h('table', { class: 'table' },
          h('thead', {}, h('tr', {}, h('th', {}, 'Abertura'), h('th', {}, 'Fechamento'), h('th', {}, 'Inicial'), h('th', {}, 'Final'))),
          h('tbody', {}, closed.slice(0, 10).map(r => h('tr', {},
            h('td', {}, formatTimeBR(r.opened_at)),
            h('td', {}, r.closed_at ? formatTimeBR(r.closed_at) : '—'),
            h('td', {}, currency(r.opening_amount || 0)),
            h('td', { style: { fontWeight: 700 } }, currency(r.closing_amount || 0))
          )))
        )
      )
    ));
  }

  mount(app, appShell({ active: 'cash', user, title: 'Caixa', actions: headerActions, content }));
}

function kpi(label, value, meta) {
  return h('div', { class: 'card card--kpi' },
    h('div', { class: 'card__label' }, label),
    h('div', { class: 'card__value' }, value),
    h('div', { class: 'card__meta' }, meta)
  );
}
function methodLabel(m) {
  const map = { cash: 'Dinheiro', pix: 'Pix', credit: 'Crédito', debit: 'Débito', other: 'Outro' };
  return map[(m || '').toLowerCase()] || '—';
}
function typeLabel(t) {
  const map = { sale: 'Venda', sangria: 'Sangria', suprimento: 'Suprimento', expense: 'Despesa', refund: 'Estorno' };
  return map[t] || t || '—';
}

function openOpenModal({ tenantId, onSaved }) {
  const sb = getSupabase();
  const form = h('form', { class: 'form' },
    h('div', { class: 'field' },
      h('label', { class: 'field__label' }, 'Valor inicial em caixa (R$)'),
      h('input', { class: 'input', name: 'opening_amount', type: 'number', min: 0, step: '0.01', value: 0, required: true })
    )
  );
  const modal = openModal({
    title: 'Abrir caixa', body: form,
    actions: [
      { label: 'Cancelar', className: 'btn--secondary', onClick: () => modal.close() },
      {
        label: 'Abrir', className: 'btn--primary', onClick: async () => {
          if (!form.reportValidity()) return;
          const fd = new FormData(form);
          try {
            const payload = {
              status: 'open',
              opening_amount: Number(fd.get('opening_amount') || 0),
            };
            if (tenantId) payload.tenant_id = tenantId;
            const { error } = await sb.from('cash_registers').insert(payload);
            if (error) throw new Error(error.message);
            toastSuccess('Caixa aberto.');
            modal.close(); onSaved?.();
          } catch (e) { toastError(e.message || 'Falha ao abrir.'); }
        }
      }
    ]
  });
}

function openMovementModal({ register, type, onSaved }) {
  const sb = getSupabase();
  const form = h('form', { class: 'form' },
    h('div', { class: 'field' }, h('label', { class: 'field__label' }, 'Valor (R$)'), h('input', { class: 'input', name: 'amount', type: 'number', min: 0, step: '0.01', required: true })),
    h('div', { class: 'field' }, h('label', { class: 'field__label' }, 'Observação'), h('input', { class: 'input', name: 'notes', placeholder: type === 'sangria' ? 'Ex.: depósito bancário' : 'Ex.: troco' }))
  );
  const modal = openModal({
    title: type === 'sangria' ? 'Sangria (saída)' : 'Suprimento (entrada)', body: form,
    actions: [
      { label: 'Cancelar', className: 'btn--secondary', onClick: () => modal.close() },
      {
        label: 'Registrar', className: 'btn--primary', onClick: async () => {
          if (!form.reportValidity()) return;
          const fd = new FormData(form);
          try {
            const payload = {
              cash_register_id: register.id, type,
              amount: Number(fd.get('amount') || 0),
              notes: fd.get('notes') || null,
            };
            if (register.tenant_id) payload.tenant_id = register.tenant_id;
            const { error } = await sb.from('cash_movements').insert(payload);
            if (error) throw new Error(error.message);
            toastSuccess('Movimento registrado.');
            modal.close(); onSaved?.();
          } catch (e) { toastError(e.message || 'Falha ao registrar.'); }
        }
      }
    ]
  });
}

function openCloseModal({ register, onSaved }) {
  const sb = getSupabase();
  const form = h('form', { class: 'form' },
    h('div', { class: 'field' }, h('label', { class: 'field__label' }, 'Valor contado em caixa (R$)'), h('input', { class: 'input', name: 'closing_amount', type: 'number', min: 0, step: '0.01', required: true })),
    h('p', { style: { fontSize: '13px', color: 'var(--salon-muted)' } }, 'Depois do fechamento, ajustes exigem reabertura auditada.')
  );
  const modal = openModal({
    title: 'Fechar caixa', body: form,
    actions: [
      { label: 'Cancelar', className: 'btn--secondary', onClick: () => modal.close() },
      {
        label: 'Fechar caixa', className: 'btn--danger', onClick: async () => {
          if (!form.reportValidity()) return;
          const fd = new FormData(form);
          try {
            const { error } = await sb.from('cash_registers').update({
              status: 'closed',
              closing_amount: Number(fd.get('closing_amount') || 0),
              closed_at: new Date().toISOString(),
            }).eq('id', register.id);
            if (error) throw new Error(error.message);
            toastSuccess('Caixa fechado.');
            modal.close(); onSaved?.();
          } catch (e) { toastError(e.message || 'Falha ao fechar.'); }
        }
      }
    ]
  });
}