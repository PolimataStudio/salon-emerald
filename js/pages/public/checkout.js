import { h, mount } from '../../utils/dom.js';
import { getSupabase } from '../../core/supabase.js';
import { authStore } from '../../core/auth.js';
import { toastSuccess, toastError } from '../../components/toast.js';
import { currency } from '../../utils/format.js';
import { openModal } from '../../components/modal.js';
import { renderPublicFooter } from '../../components/footer.js';
import {
  PLANS, CYCLES, PAYPAL_CLIENT_ID,
  getPlanById, getCycleById, getTotal, getPaypalPlanId,
} from '../../config/plans.js';

let _sdkLoaded = false;

function loadPayPalSdk() {
  if (_sdkLoaded || window.paypal) { _sdkLoaded = true; return Promise.resolve(window.paypal); }
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = `https://www.paypal.com/sdk/js?client-id=${PAYPAL_CLIENT_ID}&vault=true&intent=subscription`;
    s.setAttribute('data-sdk-integration-source', 'button-factory');
    s.onload = () => { _sdkLoaded = true; resolve(window.paypal); };
    s.onerror = () => reject(new Error('Falha ao carregar PayPal SDK.'));
    document.head.appendChild(s);
  });
}

export function renderCheckout(root, { params } = {}) {
  const app = root || document.getElementById('app');
  const sb = getSupabase();

  const plan = getPlanById(params?.plano || 'essencial');
  const cycle = getCycleById(params?.ciclo || 'monthly');
  const planId = getPaypalPlanId(plan.id, cycle.id);
  const total = getTotal(plan, cycle);

    // Guarda a intenção para login/onboarding saberem para onde voltar
  try {
    localStorage.setItem('emerald.intent.plan', plan.id);
    localStorage.setItem('emerald.intent.cycle', cycle.id);
  } catch (_) {}

  if (!planId) {
    mount(app, h('div', { class: 'checkout-page' },
      h('div', { class: 'card', style: { maxWidth: 480, margin: '80px auto' } },
        h('h2', {}, 'Plano indisponível'),
        h('p', {}, 'Este plano ainda não está disponível para contratação.'),
        h('a', { class: 'btn btn--secondary', href: '#/planos' }, 'Voltar aos planos')
      )
    ));
    return;
  }

  const header = h('header', { class: 'pub-header' },
    h('a', { class: 'pub-header__brand', href: '#/' },
      h('img', { src: './assets/logo/salon-emerald.svg', alt: '' }),
      h('strong', {}, 'Emerald Salon')
    ),
    h('nav', { class: 'pub-nav' },
      h('a', { href: '#/planos' }, 'Planos'),
      h('a', { href: '#/entrar' }, 'Entrar')
    )
  );

  const container = h('div', { class: 'checkout-page' });
  mount(app, header, container, renderPublicFooter());

  async function draw() {
    container.innerHTML = '';
    const state = authStore.get();

        if (!state.session) {
      container.appendChild(h('div', { class: 'card', style: { maxWidth: 480, margin: '60px auto', textAlign: 'center' } },
        h('h2', {}, 'Crie sua conta para continuar'),
        h('p', { style: { color: 'var(--salon-muted)' } },
          `Você precisa estar logado para contratar o plano ${plan.name} ${cycle.label}. Sua conta começa com 72 horas gratuitas.`),
        h('a', { class: 'btn btn--primary btn--block', href: `#/criar-conta?plano=${plan.id}&ciclo=${cycle.id}` }, 'Criar conta'),
        h('p', { style: { marginTop: 'var(--s-3)', fontSize: '13px' } },
          'Já tem conta? ', h('a', { href: '#/entrar' }, 'Entrar'),
          ' — depois do login você volta automaticamente para esta tela.')
      ));
      return;
    }

    // Guard: já tem assinatura ativa?
    const { data: tenantsCheck } = await sb.from('tenants').select('subscription_status, plan_id, plan_cycle').eq('owner_id', state.user.id).limit(1);
    const tCheck = tenantsCheck?.[0];
    if (tCheck && tCheck.subscription_status === 'active') {
      container.appendChild(h('div', { class: 'card', style: { maxWidth: 480, margin: '60px auto', textAlign: 'center' } },
        h('h2', {}, 'Você já tem uma assinatura ativa'),
        h('p', { style: { color: 'var(--salon-muted)' } },
          `Plano atual: ${tCheck.plan_id} · ${tCheck.plan_cycle}. Para alterar, use "Minha assinatura".`),
        h('a', { class: 'btn btn--primary btn--block', href: '#/app/assinatura' }, 'Ver minha assinatura'),
        h('a', { class: 'btn btn--secondary btn--block', href: '#/app/dashboard', style: { marginTop: 'var(--s-2)' } }, 'Ir para o painel')
      ));
      return;
    }

    const { data: tenants } = await sb.from('tenants').select().eq('owner_id', state.user.id).limit(1);
    const tenant = tenants?.[0];
    if (!tenant) {
      container.appendChild(h('div', { class: 'card', style: { maxWidth: 480, margin: '60px auto', textAlign: 'center' } },
        h('h2', {}, 'Configure seu salão primeiro'),
        h('p', { style: { color: 'var(--salon-muted)' } }, 'Antes de contratar, complete o cadastro do seu salão.'),
        h('a', { class: 'btn btn--primary', href: '#/app/onboarding' }, 'Configurar salão')
      ));
      return;
    }

    container.appendChild(h('div', { class: 'checkout-grid' },
      h('div', { class: 'checkout-summary' },
        h('div', { class: 'card' },
          h('h3', {}, 'Resumo da contratação'),
          h('div', { class: 'checkout-row' }, h('span', {}, 'Plano'), h('strong', {}, plan.name)),
          h('div', { class: 'checkout-row' }, h('span', {}, 'Periodicidade'), h('strong', {}, cycle.label)),
          h('div', { class: 'checkout-row' }, h('span', {}, 'Cobrança'), h('strong', {}, `${currency(total)} / ${cycle.period}`)),
          h('div', { class: 'checkout-row checkout-row--total' },
            h('span', {}, 'Total hoje'), h('strong', {}, currency(total))),
          h('p', { style: { fontSize: '12px', color: 'var(--salon-muted)', marginTop: 'var(--s-3)' } },
            'Renovação automática ao final de cada ciclo. Cancele quando quiser em "Minha assinatura".'),
          h('p', { style: { fontSize: '12px' } },
            'Ao continuar, você concorda com os ',
            h('a', { href: '#/termos' }, 'Termos'), ' e a ',
            h('a', { href: '#/privacidade' }, 'Política de Privacidade'), '.')
        )
      ),
      h('div', { class: 'checkout-payment' },
        h('div', { class: 'card' },
          h('h3', {}, 'Pagamento seguro via PayPal'),
          h('p', { style: { fontSize: '13px', color: 'var(--salon-muted)' } },
            'Você será direcionado ao PayPal para autorizar a assinatura. O Emerald Salon não armazena dados do seu cartão.'),
          h('div', { id: 'paypal-button-container', style: { marginTop: 'var(--s-3)' } }),
          h('div', { id: 'checkout-status', style: { marginTop: 'var(--s-3)' } })
        )
      )
    ));

    // Carrega SDK e monta botão
    try {
      const paypal = await loadPayPalSdk();
      const container2 = document.getElementById('paypal-button-container');
      const statusEl = document.getElementById('checkout-status');

      paypal.Buttons({
        style: { shape: 'rect', color: 'gold', layout: 'vertical', label: 'subscribe' },
        createSubscription: (_data, actions) => actions.subscription.create({
        plan_id: planId,
        quantity: 1,
        application_context: {
        shipping_preference: 'NO_SHIPPING',
        user_action: 'SUBSCRIBE_NOW'
      }
      }),
        onApprove: async (data) => {
          statusEl.innerHTML = '<div class="checkout-pending">Validando sua assinatura com o PayPal…</div>';
          try {
            const res = await fetch(`${window.__EMERALD_ENV__?.SUPABASE_URL}/functions/v1/paypal-verify-subscription`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${state.session.access_token}`,
                'apikey': window.__EMERALD_ENV__?.SUPABASE_ANON_KEY,
              },
              body: JSON.stringify({ subscriptionID: data.subscriptionID }),
            });
            const json = await res.json();
            if (!res.ok || !json.ok) throw new Error(json.error || 'Falha ao validar assinatura.');
            toastSuccess(`Assinatura ativada: ${plan.name} ${cycle.label}.`);
            statusEl.innerHTML = `<div class="checkout-ok">✓ Assinatura ativa. Redirecionando para o painel…</div>`;
                        try {
              localStorage.removeItem('emerald.intent.plan');
              localStorage.removeItem('emerald.intent.cycle');
            } catch (_) {}
            setTimeout(() => { location.hash = '#/app/dashboard'; }, 1500);
          } catch (e) {
            statusEl.innerHTML = `<div class="checkout-err">Não foi possível confirmar agora. Se o pagamento foi aprovado, aguarde alguns minutos — a confirmação chega por webhook e sua conta será ativada automaticamente. (${e.message})</div>`;
          }
        },
        onCancel: () => {
          statusEl.innerHTML = '<div class="checkout-info">Pagamento cancelado. Você pode tentar novamente quando quiser.</div>';
        },
        onError: (err) => {
          console.error('[PayPal]', err);
          statusEl.innerHTML = `<div class="checkout-err">Não foi possível processar o pagamento. ${err?.message || ''}</div>`;
        },
      }).render('#paypal-button-container');
    } catch (e) {
      toastError(e.message || 'Falha ao carregar PayPal.');
    }
  }

  draw();
}