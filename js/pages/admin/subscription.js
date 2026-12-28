import { h, mount } from '../../utils/dom.js';
import { getSupabase } from '../../core/supabase.js';
import { appShell } from './_shell.js';
import { toastSuccess, toastError } from '../../components/toast.js';
import { currency } from '../../utils/format.js';
import { formatDateBR } from '../../utils/date.js';

export async function renderSubscription(root, { user }) {
  const app = root || document.getElementById('app');
  const sb = getSupabase();

  const [{ data: tenants }, { data: subs }] = await Promise.all([
    sb.from('tenants').select().eq('owner_id', user.id).limit(1),
    sb.from('subscriptions').select().limit(50),
  ]);
  const tenant = tenants?.[0];
  const list = (subs || []).sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
  const active = list.find(s => s.status === 'active') || list[0];

  const statusMap = {
    trial: 'Em teste gratuito',
    active: 'Assinatura ativa',
    expired: 'Assinatura expirada',
    cancelled: 'Cancelada',
    past_due: 'Pagamento pendente',
    suspended: 'Suspensa',
  };

  const body = h('div', {},
    h('div', { class: 'card', style: { marginBottom: 'var(--s-5)' } },
      h('h3', {}, 'Situação atual'),
      h('div', { class: 'subscription-row' }, h('span', {}, 'Status'), h('strong', {}, statusMap[tenant?.subscription_status] || '—')),
      tenant?.plan_id ? h('div', { class: 'subscription-row' }, h('span', {}, 'Plano'), h('strong', {}, tenant.plan_id)) : null,
      tenant?.plan_cycle ? h('div', { class: 'subscription-row' }, h('span', {}, 'Periodicidade'), h('strong', {}, tenant.plan_cycle)) : null,
      tenant?.subscription_started_at
        ? h('div', { class: 'subscription-row' }, h('span', {}, 'Início'), h('strong', {}, formatDateBR(tenant.subscription_started_at)))
        : null,
      tenant?.subscription_ends_at
        ? h('div', { class: 'subscription-row' }, h('span', {}, 'Encerramento'), h('strong', {}, formatDateBR(tenant.subscription_ends_at)))
        : null,
      active?.next_billing_at
        ? h('div', { class: 'subscription-row' }, h('span', {}, 'Próxima cobrança'), h('strong', {}, formatDateBR(active.next_billing_at)))
        : null,
      tenant?.paypal_subscription_id
        ? h('div', { class: 'subscription-row' }, h('span', {}, 'ID PayPal'), h('code', { style: { fontSize: 11 } }, tenant.paypal_subscription_id))
        : null,
      h('div', { style: { marginTop: 'var(--s-3)', display: 'flex', gap: 'var(--s-2)', flexWrap: 'wrap' } },
        h('a', { class: 'btn btn--primary btn--sm', href: '#/planos' }, tenant?.subscription_status === 'active' ? 'Alterar plano' : 'Escolher plano'),
        active?.status === 'active'
          ? h('button', {
              class: 'btn btn--danger btn--sm',
              onClick: async () => {
                if (!confirm('Cancelar a assinatura? O acesso continua até o fim do período pago.')) return;
                toastError('Cancelamento via PayPal será ativado na próxima rodada (edge function paypal-cancel-subscription).');
              }
            }, 'Cancelar assinatura')
          : null
      )
    ),
    list.length
      ? h('div', { class: 'card' },
          h('h3', {}, 'Histórico de assinaturas'),
          h('div', { class: 'table-wrap', style: { marginTop: 'var(--s-3)' } },
            h('table', { class: 'table' },
              h('thead', {}, h('tr', {},
                h('th', {}, 'Plano'), h('th', {}, 'Ciclo'),
                h('th', {}, 'Valor'), h('th', {}, 'Status'), h('th', {}, 'Início')
              )),
              h('tbody', {}, list.map(s => h('tr', {},
                h('td', {}, s.plan_id),
                h('td', {}, s.cycle),
                h('td', {}, currency(s.amount)),
                h('td', {}, h('span', { class: `badge badge--${s.status === 'active' ? 'confirmed' : 'pending'}` }, s.status)),
                h('td', {}, s.started_at ? formatDateBR(s.started_at) : '—')
              )))
            )
          )
        )
      : null
  );

  mount(app, appShell({ active: 'subscription', user, title: 'Minha assinatura', content: body }));
}