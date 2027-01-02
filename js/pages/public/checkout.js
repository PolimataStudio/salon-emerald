  import { h, mount } from '../../utils/dom.js';
  import { getSupabase } from '../../core/supabase.js';
  import { authStore } from '../../core/auth.js';
  import { toastError } from '../../components/toast.js';
  import { currency } from '../../utils/format.js';
  import { renderPublicFooter } from '../../components/footer.js';
  import { getPlanById, getCycleById, getTotal } from '../../config/plans.js';
  import { isKiwifyPlanConfigured } from '../../config/kiwify-plans.js';

  const POLL_INTERVAL_MS = 5000;
  const MAX_POLL_TIME_MS = 5 * 60 * 1000;
  const SUCCESS_REDIRECT_DELAY_MS = 2000;

  const PLAN_NAMES = { essencial: 'Essencial', profissional: 'Profissional', gestao: 'Gestão' };
  const CYCLE_NAMES = { monthly: 'Mensal', quarterly: 'Trimestral', semiannual: 'Semestral', yearly: 'Anual' };

  export function renderCheckout(root, { params } = {}) {
  const app = root || document.getElementById('app');

  // Detecta retorno=1 no params OU na própria hash (o router pode não
  // repassar parâmetros desconhecidos; parse direto é mais robusto)
  const hash = (location.hash || '').split('?')[1] || '';
  const qs = new URLSearchParams(hash);
  const isReturn = Boolean(params?.retorno) || qs.get('retorno') === '1';

  if (isReturn) {
    renderReturnView(app);
    return;
  }

  // Rota normal: #/checkout?plano=X&ciclo=Y
  // Mesmo se o router não passar params, extrai da hash como fallback
  const merged = {
    ...(params || {}),
    plano: params?.plano || qs.get('plano') || undefined,
    ciclo: params?.ciclo || qs.get('ciclo') || undefined,
  };
  renderCheckoutView(app, merged);
}

  // ============================================================
  // VIEW 1 — Checkout (inicia pagamento Kiwify)
  // ============================================================
  function renderCheckoutView(app, params) {
    const sb = getSupabase();
    const plan = getPlanById(params?.plano || 'essencial');
    const cycle = getCycleById(params?.ciclo || 'monthly');
    const total = getTotal(plan, cycle);
    const configured = isKiwifyPlanConfigured(plan.id, cycle.id);

    // Guarda intenção para login/onboarding retornarem para cá
    try {
      localStorage.setItem('emerald.intent.plan', plan.id);
      localStorage.setItem('emerald.intent.cycle', cycle.id);
    } catch (_) {}

    const header = buildHeader();

    if (!configured) {
      const container = h('div', { class: 'checkout-page' },
        h('div', { class: 'card', style: { maxWidth: 480, margin: '80px auto' } },
          h('h2', {}, 'Plano indisponível'),
          h('p', {}, 'Este plano ainda não está disponível para contratação.'),
          h('a', { class: 'btn btn--secondary', href: '#/planos' }, 'Voltar aos planos')
        )
      );
      mount(app, header, container, renderPublicFooter());
      return;
    }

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

      // Já tem assinatura ativa?
      const { data: tenantsCheck } = await sb.from('tenants')
        .select('subscription_status, plan_id, plan_cycle').eq('owner_id', state.user.id).limit(1);
      const tCheck = tenantsCheck?.[0];
      if (tCheck && tCheck.subscription_status === 'active' && tCheck.plan_id) {
        container.appendChild(h('div', { class: 'card', style: { maxWidth: 480, margin: '60px auto', textAlign: 'center' } },
          h('h2', {}, 'Você já tem uma assinatura ativa'),
          h('p', { style: { color: 'var(--salon-muted)' } },
            `Plano atual: ${PLAN_NAMES[tCheck.plan_id] || tCheck.plan_id} · ${CYCLE_NAMES[tCheck.plan_cycle] || tCheck.plan_cycle}. Para alterar, use "Minha assinatura".`),
          h('a', { class: 'btn btn--primary btn--block', href: '#/app/assinatura' }, 'Ver minha assinatura'),
          h('a', { class: 'btn btn--secondary btn--block', href: '#/app/dashboard', style: { marginTop: 'var(--s-2)' } }, 'Ir para o painel')
        ));
        return;
      }

      // Tenant existe?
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

      // Botão de pagamento
      const statusEl = h('div', { id: 'checkout-status', style: { marginTop: 'var(--s-3)' } });
      const payBtn = h('button', {
        class: 'btn btn--primary btn--block',
        type: 'button',
              onClick: async () => {
          if (payBtn.disabled) return;
          payBtn.disabled = true;
          payBtn.classList.add('btn--loading');
          statusEl.innerHTML = '';
          try {
            // Garante token fresco antes de invocar a função
            const { data: sessData, error: sessErr } = await sb.auth.getSession();
            if (sessErr || !sessData?.session?.access_token) {
              throw new Error('Sessão expirada. Faça login novamente.');
            }

            const { data: json, error: invokeErr } = await sb.functions.invoke('kiwify-create-checkout', {
              body: { plan_id: plan.id, plan_cycle: cycle.id },
            });

            if (invokeErr) {
              // Erro do gateway ou da função
              const msg = invokeErr?.message || invokeErr?.context?.body || 'Não foi possível iniciar o checkout.';
              throw new Error(typeof msg === 'string' ? msg : JSON.stringify(msg));
            }
            if (!json?.ok || !json?.url) {
              throw new Error(json?.detail || json?.error || 'Não foi possível iniciar o checkout.');
            }

            try { sessionStorage.setItem('emerald.kiwify.correlation_id', json.correlation_id); } catch (_) {}
            window.location.href = json.url;
          } catch (e) {
            statusEl.innerHTML = `<div class="checkout-err">${e.message || 'Falha ao iniciar o checkout. Tente novamente.'}</div>`;
            payBtn.disabled = false;
            payBtn.classList.remove('btn--loading');
          }
        }
      }, 'Ir para o pagamento seguro');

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
            h('h3', {}, 'Pagamento seguro via Kiwify'),
            h('p', { style: { fontSize: '13px', color: 'var(--salon-muted)' } },
              'Você será direcionado ao checkout seguro da Kiwify. O Emerald Salon não armazena dados do seu cartão.'),
            h('div', { style: { marginTop: 'var(--s-4)' } }, payBtn),
            statusEl,
            h('p', { style: { fontSize: '12px', color: 'var(--salon-muted)', marginTop: 'var(--s-3)' } },
              'Aceita cartão de crédito e Pix. A liberação do acesso é automática após a confirmação do pagamento.')
          )
        )
      ));
    }

    draw();
  }

  // ============================================================
  // VIEW 2 — Retorno (polling do status)
  // ============================================================
  function renderReturnView(app) {
    const header = buildHeader();
    const container = h('div', { class: 'checkout-page' });
    mount(app, header, container, renderPublicFooter());

    const state = authStore.get();

    if (!state.session) {
      container.appendChild(h('div', { class: 'card', style: { maxWidth: 480, margin: '60px auto', textAlign: 'center' } },
        h('h2', {}, 'Faça login para ver o status'),
        h('p', { style: { color: 'var(--salon-muted)' } }, 'Entre com sua conta para acompanhar a confirmação do pagamento.'),
        h('a', { class: 'btn btn--primary', href: '#/entrar' }, 'Entrar')
      ));
      return;
    }

    let pollTimer = null;
    let successTimer = null;
    const startTime = Date.now();
    let stopped = false;

    function stopAll() {
      stopped = true;
      if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
      if (successTimer) { clearTimeout(successTimer); successTimer = null; }
    }

    async function checkStatus() {
      if (stopped) return;
      try {
        const env = window.__EMERALD_ENV__ || {};
        const res = await fetch(`${env.SUPABASE_URL}/functions/v1/kiwify-subscription-status`, {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${state.session.access_token}`,
            'apikey': env.SUPABASE_ANON_KEY,
          },
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error || 'Falha ao consultar status.');
        render(json);
      } catch (e) {
        render({ error: e.message || 'Erro ao verificar status.' });
      }
    }

    function render(payload) {
      container.innerHTML = '';
      const tenant = payload?.tenant || null;
      const intent = payload?.last_intent || null;

      if (payload?.error) {
        container.appendChild(h('div', { class: 'card', style: { maxWidth: 560, margin: '60px auto', textAlign: 'center' } },
          h('h2', {}, 'Não foi possível verificar agora'),
          h('p', { style: { color: 'var(--salon-muted)' } }, payload.error),
          h('a', { class: 'btn btn--primary', href: '#/app/dashboard', style: { marginTop: 'var(--s-3)' } }, 'Ir para o painel')
        ));
        return;
      }

      // 1) Já ativo → sucesso
      if (tenant?.subscription_status === 'active') {
        stopAll();
        const planName = PLAN_NAMES[tenant.plan_id] || tenant.plan_id;
        const cycleName = CYCLE_NAMES[tenant.plan_cycle] || tenant.plan_cycle;
        container.appendChild(h('div', { class: 'card', style: { maxWidth: 560, margin: '60px auto', textAlign: 'center' } },
          h('div', { style: { fontSize: '56px', marginBottom: 'var(--s-3)', lineHeight: 1 } }, '✓'),
          h('h2', {}, 'Pagamento confirmado'),
          h('p', { style: { color: 'var(--salon-muted)' } },
            planName && cycleName ? `Sua assinatura ${planName} ${cycleName} está ativa.` : 'Sua assinatura está ativa.'),
          h('p', { style: { fontSize: '13px', color: 'var(--salon-muted)' } },
            'Redirecionando para o painel em instantes…'),
          h('a', { class: 'btn btn--primary', href: '#/app/dashboard', style: { marginTop: 'var(--s-4)' } }, 'Ir para o painel agora')
        ));
        try { sessionStorage.removeItem('emerald.kiwify.correlation_id'); } catch (_) {}
        try {
          localStorage.removeItem('emerald.intent.plan');
          localStorage.removeItem('emerald.intent.cycle');
        } catch (_) {}
        successTimer = setTimeout(() => { location.hash = '#/app/dashboard'; }, SUCCESS_REDIRECT_DELAY_MS);
        return;
      }

      // 2) Cancelado / rejeitado
      if (intent && (intent.status === 'cancelled' || intent.status === 'rejected' || intent.status === 'expired')) {
        stopAll();
        const pId = intent.plan_id, cId = intent.plan_cycle;
        container.appendChild(h('div', { class: 'card', style: { maxWidth: 560, margin: '60px auto', textAlign: 'center' } },
          h('div', { style: { fontSize: '56px', marginBottom: 'var(--s-3)', lineHeight: 1 } }, '✕'),
          h('h2', {}, intent.status === 'cancelled' ? 'Pagamento cancelado' : 'Pagamento não aprovado'),
          h('p', { style: { color: 'var(--salon-muted)' } },
            'Nenhuma cobrança foi efetuada. Você pode tentar novamente quando quiser.'),
          pId && cId
            ? h('a', { class: 'btn btn--primary', href: `#/checkout?plano=${pId}&ciclo=${cId}`, style: { marginTop: 'var(--s-4)' } }, 'Tentar novamente')
            : null,
          h('a', { class: 'btn btn--secondary', href: '#/planos', style: { marginTop: 'var(--s-2)' } }, 'Voltar aos planos')
        ));
        return;
      }

      // 3) Pendente / em aberto → polling
      if (intent && (intent.status === 'created' || intent.status === 'checkout_opened' || intent.status === 'payment_pending')) {
        const pId = intent.plan_id, cId = intent.plan_cycle;
        const elapsed = Date.now() - startTime;
        const slow = elapsed > MAX_POLL_TIME_MS;
        container.appendChild(h('div', { class: 'card', style: { maxWidth: 560, margin: '60px auto', textAlign: 'center' } },
          h('div', {
            class: 'skeleton',
            style: { width: '64px', height: '64px', borderRadius: '50%', margin: '0 auto var(--s-3)' }
          }),
          h('h2', {}, 'Aguardando confirmação do pagamento'),
          h('p', { style: { color: 'var(--salon-muted)' } },
            pId && cId
              ? `Estamos aguardando a confirmação da Kiwify para o plano ${PLAN_NAMES[pId] || pId} ${CYCLE_NAMES[cId] || cId}.`
              : 'Estamos aguardando a confirmação da Kiwify.'),
          h('p', { style: { fontSize: '13px', color: 'var(--salon-muted)' } },
            'A confirmação pode levar alguns minutos. Esta página é atualizada automaticamente.'),
          slow
            ? h('div', { class: 'checkout-pending', style: { marginTop: 'var(--s-3)', textAlign: 'left' } },
                h('strong', {}, 'Está demorando mais que o esperado.'),
                h('p', { style: { margin: 'var(--s-2) 0 0' } },
                  'Se você já concluiu o pagamento, aguarde mais alguns minutos. Se cancelou, ',
                  h('a', { href: pId && cId ? `#/checkout?plano=${pId}&ciclo=${cId}` : '#/planos' }, 'tente novamente'), '.'))
            : null,
          h('a', { class: 'btn btn--secondary', href: '#/app/dashboard', style: { marginTop: 'var(--s-4)' } }, 'Ir para o painel (acesso liberado automaticamente)')
        ));
        return;
      }

      // 4) Sem intent recente
      container.appendChild(h('div', { class: 'card', style: { maxWidth: 560, margin: '60px auto', textAlign: 'center' } },
        h('h2', {}, 'Nenhuma contratação recente encontrada'),
        h('p', { style: { color: 'var(--salon-muted)' } },
          'Não encontramos uma contratação em andamento. Escolha um plano para começar.'),
        h('a', { class: 'btn btn--primary', href: '#/planos', style: { marginTop: 'var(--s-3)' } }, 'Ver planos')
      ));
    }

    async function tick() {
      if (stopped) return;
      await checkStatus();
    }
    tick();
    pollTimer = setInterval(tick, POLL_INTERVAL_MS);
  }

  // ============================================================
  // Helpers
  // ============================================================
  function buildHeader() {
    return h('header', { class: 'pub-header' },
      h('a', { class: 'pub-header__brand', href: '#/' },
        h('img', { src: './assets/logo/salon-emerald.svg', alt: '' }),
        h('strong', {}, 'Emerald Salon')
      ),
      h('nav', { class: 'pub-nav' },
        h('a', { href: '#/planos' }, 'Planos'),
        h('a', { href: '#/entrar' }, 'Entrar')
      )
    );
  }