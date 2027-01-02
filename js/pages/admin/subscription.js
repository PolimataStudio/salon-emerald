import { h, mount } from '../../utils/dom.js';
import { getSupabase } from '../../core/supabase.js';
import { appShell } from './_shell.js';
import { currency } from '../../utils/format.js';
import { formatDateBR } from '../../utils/date.js';

const PLAN_NAMES = { essencial: 'Essencial', profissional: 'Profissional', gestao: 'Gestão' };
const CYCLE_NAMES = { monthly: 'Mensal', quarterly: 'Trimestral', semiannual: 'Semestral', yearly: 'Anual' };
const STATUS_MAP = {
  trial: 'Em teste gratuito',
  active: 'Assinatura ativa',
  expired: 'Assinatura expirada',
  cancelled: 'Cancelada',
  past_due: 'Pagamento pendente',
  suspended: 'Suspensa',
  pending_payment: 'Aguardando pagamento',
  refunded: 'Reembolsada',
};
const PROVIDER_NAMES = { kiwify: 'Kiwify', paypal: 'PayPal (legado)' };

export async function renderSubscription(root, { user }) {
  const app = root || document.getElementById('app');
  const sb = getSupabase();

  const [
    { data: tenants },
    { data: paypalSubs },
    { data: kiwifyPays },
    { data: kiwifyIntents },
  ] = await Promise.all([
    sb.from('tenants').select().eq('owner_id', user.id).limit(1),
    sb.from('subscriptions').select().limit(50),
    sb.from('kiwify_payments').select().limit(100),
    sb.from('kiwify_checkout_intents').select().eq('user_id', user.id).limit(100),
  ]);
  const tenant = tenants?.[0];

  // Mapa intent.id → intent (para enriquecer kiwify_payments com plano/ciclo)
  const intentMap = new Map();
  (kiwifyIntents || []).forEach(i => intentMap.set(i.id, i));

  // Histórico unificado
  const history = [];
  (paypalSubs || []).forEach(s => {
    history.push({
      provider: 'paypal',
      plan_id: s.plan_id,
      cycle: s.cycle,
      amount: s.amount,
      currency: s.currency,
      status: s.status,
      date: s.started_at || s.created_at,
    });
  });
  (kiwifyPays || []).forEach(p => {
    const intent = intentMap.get(p.subscription_id);
    history.push({
      provider: 'kiwify',
      plan_id: intent?.plan_id || null,
      cycle: intent?.plan_cycle || null,
      amount: p.amount,
      currency: p.currency,
      status: p.status,
      date: p.paid_at || p.created_at,
    });
  });
  history.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

  const isActive = tenant?.subscription_status === 'active';
  const provider = tenant?.payment_provider || null;

  const body = h('div', {},
    h('div', { class: 'card', style: { marginBottom: 'var(--s-5)' } },
      h('h3', {}, 'Situação atual'),
      h('div', { class: 'subscription-row' }, h('span', {}, 'Status'), h('strong', {}, STATUS_MAP[tenant?.subscription_status] || '—')),
      tenant?.plan_id
        ? h('div', { class: 'subscription-row' }, h('span', {}, 'Plano'), h('strong', {}, PLAN_NAMES[tenant.plan_id] || tenant.plan_id))
        : null,
      tenant?.plan_cycle
        ? h('div', { class: 'subscription-row' }, h('span', {}, 'Periodicidade'), h('strong', {}, CYCLE_NAMES[tenant.plan_cycle] || tenant.plan_cycle))
        : null,
      provider
        ? h('div', { class: 'subscription-row' }, h('span', {}, 'Provedor'), h('strong', {}, PROVIDER_NAMES[provider] || provider))
        : null,
      tenant?.subscription_started_at
        ? h('div', { class: 'subscription-row' }, h('span', {}, 'Início'), h('strong', {}, formatDateBR(tenant.subscription_started_at)))
        : null,
      tenant?.subscription_current_period_end
        ? h('div', { class: 'subscription-row' }, h('span', {}, 'Período pago até'), h('strong', {}, formatDateBR(tenant.subscription_current_period_end)))
        : null,
      tenant?.subscription_ends_at && tenant.subscription_ends_at !== tenant.subscription_current_period_end
        ? h('div', { class: 'subscription-row' }, h('span', {}, 'Encerramento'), h('strong', {}, formatDateBR(tenant.subscription_ends_at)))
        : null,
      tenant?.kiwify_subscription_id
        ? h('div', { class: 'subscription-row' }, h('span', {}, 'ID Kiwify'), h('code', { style: { fontSize: 11 } }, tenant.kiwify_subscription_id))
        : null,
      tenant?.paypal_subscription_id
        ? h('div', { class: 'subscription-row' }, h('span', {}, 'ID PayPal (legado)'), h('code', { style: { fontSize: 11 } }, tenant.paypal_subscription_id))
        : null,
      h('div', { style: { marginTop: 'var(--s-3)', display: 'flex', gap: 'var(--s-2)', flexWrap: 'wrap' } },
        h('a', { class: 'btn btn--primary btn--sm', href: '#/planos' }, isActive ? 'Alterar plano' : 'Escolher plano'),
        cancelButton(tenant)
      )
    ),
    history.length
      ? h('div', { class: 'card' },
          h('h3', {}, 'Histórico de pagamentos'),
          h('div', { class: 'table-wrap', style: { marginTop: 'var(--s-3)' } },
            h('table', { class: 'table' },
              h('thead', {}, h('tr', {},
                h('th', {}, 'Data'), h('th', {}, 'Provedor'),
                h('th', {}, 'Plano'), h('th', {}, 'Ciclo'),
                h('th', {}, 'Valor'), h('th', {}, 'Status')
              )),
              h('tbody', {}, history.slice(0, 50).map(s => h('tr', {},
                h('td', {}, s.date ? formatDateBR(s.date) : '—'),
                h('td', {}, PROVIDER_NAMES[s.provider] || s.provider),
                h('td', {}, s.plan_id ? (PLAN_NAMES[s.plan_id] || s.plan_id) : '—'),
                h('td', {}, s.cycle ? (CYCLE_NAMES[s.cycle] || s.cycle) : '—'),
                h('td', {}, currency(s.amount)),
                h('td', {}, h('span', {
                  class: `badge badge--${historyBadgeClass(s.status)}`
                }, historyStatusLabel(s.status)))
              )))
            )
          )
        )
      : null
  );

  mount(app, appShell({ active: 'subscription', user, title: 'Minha assinatura', content: body }));
}

function cancelButton(tenant) {
  if (tenant?.subscription_status !== 'active') return null;

  // Kiwify — não temos API pública de cancelamento; orientar o cliente
  if (tenant.payment_provider === 'kiwify') {
    return h('button', {
      class: 'btn btn--secondary btn--sm',
      type: 'button',
      onClick: () => {
        const msg =
          'Para cancelar sua assinatura Kiwify, utilize o link de gerenciamento enviado no e-mail de confirmação da compra. ' +
          'Em caso de dúvidas, entre em contato com o suporte pelo WhatsApp ou e-mail informados em Configurações → Suporte. ' +
          'O acesso permanece ativo até o final do período já pago.';
        if (confirm(msg)) {
          location.hash = '#/app/configuracoes';
        }
      },
    }, 'Como cancelar');
  }

  // PayPal legado — manter aviso (será removido quando as assinaturas antigas expirarem)
  if (tenant.payment_provider === 'paypal') {
    return h('button', {
      class: 'btn btn--danger btn--sm',
      type: 'button',
      onClick: () => {
        alert('Assinaturas PayPal legadas ainda são gerenciadas pelo PayPal. ' +
              'Para cancelar, acesse sua conta PayPal → Pagamentos → Assinaturas.');
      },
    }, 'Cancelar (via PayPal)');
  }

  return null;
}

function historyStatusLabel(s) {
  const map = {
    approved: 'Aprovado', pending: 'Pendente', refused: 'Recusado',
    refunded: 'Reembolsado', chargeback: 'Chargeback',
    active: 'Ativa', cancelled: 'Cancelada', suspended: 'Suspensa',
    expired: 'Expirada', past_due: 'Em atraso', approval_pending: 'Aguardando aprovação',
  };
  return map[s] || s || '—';
}

function historyBadgeClass(s) {
  const map = {
    approved: 'confirmed', active: 'confirmed', refunded: 'cancelled',
    chargeback: 'cancelled', refused: 'cancelled', cancelled: 'cancelled',
    expired: 'no-show', pending: 'pending', approval_pending: 'pending',
    past_due: 'pending', suspended: 'pending',
  };
  return map[s] || 'pending';
}