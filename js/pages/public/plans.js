import { h, mount } from '../../utils/dom.js';
import { currency } from '../../utils/format.js';
import { initExitIntent } from '../../components/exitIntent.js';
import { renderPublicFooter } from '../../components/footer.js';
import { openModal } from '../../components/modal.js';
import {
  PLANS, CYCLES, FAQ,
  getCycleById, getTotal, getEquivalentMonthly, getSavings, getSavingsPct,
} from '../../config/plans.js';
import { mountWhatsAppFloat, unmountWhatsAppFloat } from '../../components/whatsapp-float.js';

const CYCLE_KEY = 'emerald.plans.cycle';
let currentCycleId = (() => {
  try { return localStorage.getItem(CYCLE_KEY) || 'monthly'; } catch (_) { return 'monthly'; }
})();

export function renderPlans(root) {
  const app = root || document.getElementById('app');

  if (!CYCLES.find(c => c.id === currentCycleId)) currentCycleId = 'monthly';

  function setCycle(id) {
    if (!CYCLES.find(c => c.id === id)) return;
    currentCycleId = id;
    try { localStorage.setItem(CYCLE_KEY, id); } catch (_) {}
    drawMain();
  }

  // ==================== Header (definido ANTES de qualquer mount) ====================
  const header = h('header', { class: 'pub-header' },
    h('a', { class: 'pub-header__brand', href: '#/' },
      h('img', { src: './assets/logo/salon-emerald.svg', alt: '' }),
      h('strong', {}, 'Emerald Salon')
    ),
    h('nav', { class: 'pub-nav', 'aria-label': 'Principal' },
      h('a', { href: '#/planos' }, 'Planos'),
      h('a', { href: '#/entrar' }, 'Entrar')
    )
  );

  // ==================== Main container + footer ====================
  const mainRoot = h('main', {});
  mount(app, header, mainRoot, renderPublicFooter());

  // ==================== Componentes internos ====================
  function drawMain() {
    mainRoot.innerHTML = '';
    const cycle = getCycleById(currentCycleId);

    mainRoot.appendChild(h('div', { class: 'plans-page' },
      h('section', { class: 'section' },
        h('div', { class: 'pub-main' },
          h('div', { style: { textAlign: 'center', marginBottom: 'var(--s-5)' } },
            h('span', { class: 'plans-page__kicker' }, 'Planos e preços'),
            h('h1', { class: 'section__title' }, 'Escolha o plano que acompanha o seu salão'),
            h('p', { class: 'section__sub' },
              'Comece gratuitamente por 72 horas. Depois, escolha a modalidade que faz mais sentido para a rotina do seu estabelecimento.'
            )
          ),

          // Seletor de periodicidade
          h('div', { class: 'plans-cycle', role: 'tablist', 'aria-label': 'Periodicidade' },
            CYCLES.map(c => h('button', {
              class: `plans-cycle__opt ${c.id === currentCycleId ? 'is-active' : ''}`,
              type: 'button',
              role: 'tab',
              'aria-selected': c.id === currentCycleId ? 'true' : 'false',
              onClick: () => setCycle(c.id)
            },
              c.label,
              c.highlight ? h('span', { class: 'plans-cycle__tag' }, c.highlight) : null
            ))
          ),

          // Cards
          h('div', { class: 'plans' }, PLANS.map(p => planCard(p, cycle))),

          // Trial band
          h('div', { class: 'plans-trial-band' },
            h('h3', {}, 'Experimente gratuitamente por 72 horas'),
            h('p', {}, 'Conheça a plataforma, cadastre seus primeiros serviços e veja como organizar a rotina do seu salão. Sem cartão de crédito.'),
            h('a', { class: 'btn', href: '#/criar-conta' }, 'Começar teste grátis')
          ),

          // Nota honesta sobre checkout
          h('p', {
            style: {
              textAlign: 'center', fontSize: '12px', color: 'var(--salon-muted)',
              marginTop: 'var(--s-4)', maxWidth: '600px', margin: 'var(--s-4) auto 0'
            }
          }, 'A cobrança recorrente está em fase final de homologação. Durante esse período você pode experimentar gratuitamente por 72 horas.'),

          // FAQ
          h('div', { class: 'plans-faq' },
            h('h2', { class: 'section__title plans-faq__title' }, 'Perguntas frequentes'),
            FAQ.map(f => faqItem(f))
          ),

          // CTA secundário
          h('div', { class: 'plans-secondary-cta' },
            h('h3', {}, 'Está em dúvida sobre qual plano escolher?'),
            h('p', {}, 'Comece pelo Essencial. Você poderá conhecer a plataforma e avaliar qual modalidade faz mais sentido para a rotina do seu salão.'),
            h('a', { class: 'btn btn--primary', href: '#/criar-conta' }, 'Começar gratuitamente')
          )
        )
      )
    ));
  }

  function planCard(plan, cycle) {
    const total = getTotal(plan, cycle);
    const equiv = getEquivalentMonthly(plan, cycle);
    const savings = getSavings(plan, cycle);
    const savePct = getSavingsPct(plan, cycle);

    return h('article', { class: `plan ${plan.featured ? 'plan--featured' : ''}` },
      plan.featured ? h('div', { class: 'plan__ribbon' }, plan.featuredLabel) : null,
      h('div', { class: 'plan__name' }, plan.name),
      h('p', { class: 'plan__tagline' }, plan.tagline),
      h('div', { class: 'plan__price-block' },
        h('div', { class: 'plan__price-main' },
          currency(total),
          h('small', {}, `/ ${cycle.period}`)
        ),
        cycle.months > 1
          ? h('div', { class: 'plan__price-equiv' }, `Equivale a ${currency(equiv)} / mês`)
          : null,
        cycle.months > 1 && savings > 0
          ? h('div', { class: 'plan__price-save' }, `Economize ${savePct}% · ${currency(savings)}`)
          : null
      ),
      h('ul', { class: 'plan__features' }, plan.features.map(f => h('li', {}, f))),
      h('div', { class: 'plan__actions' },
        h('a', { class: 'btn btn--primary btn--block', href: `#/checkout?plano=${plan.id}&ciclo=${cycle.id}` }, plan.cta),
        h('button', {
          class: 'plan__details-link', type: 'button',
          onClick: () => openPlanDetails(plan, cycle)
        }, 'Mais detalhes')
      )
    );
  }

  function faqItem(item) {
    const wrap = h('div', { class: 'faq-item' });
    const answer = h('div', { class: 'faq-a' }, item.a);
    const q = h('button', {
      class: 'faq-q', type: 'button', 'aria-expanded': 'false',
      onClick: () => {
        const isOpen = wrap.classList.toggle('is-open');
        q.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      }
    },
      h('span', {}, item.q),
      h('span', { class: 'faq-q__icon', 'aria-hidden': 'true' }, '+')
    );
    wrap.appendChild(q);
    wrap.appendChild(answer);
    return wrap;
  }

  function openPlanDetails(plan, cycle) {
    // Alinhado ao CTA do card: ambos levam ao checkout
    const href = `#/checkout?plano=${plan.id}&ciclo=${cycle.id}`;
    const total = getTotal(plan, cycle);
    const period = cycle.months === 1 ? 'mês'
                 : cycle.months === 3 ? 'trimestre'
                 : cycle.months === 6 ? 'semestre'
                 : 'ano';

    let modal;
    modal = openModal({
      title: `${plan.name} — detalhes`,
      maxWidth: '620px',
      body: h('div', { class: 'plan-modal' },
        h('div', { class: 'plan-modal__section' },
          h('h4', {}, 'Para quem é indicado'),
          h('p', {}, plan.details.forWho)
        ),
        h('div', { class: 'plan-modal__section' },
          h('h4', {}, 'O que está incluído'),
          h('ul', { class: 'plan-modal__list' }, plan.details.included.map(i => h('li', {}, i)))
        ),
        h('div', { class: 'plan-modal__section' },
          h('h4', {}, 'Limites de utilização'),
          h('p', {}, plan.details.limits)
        ),
        h('div', { class: 'plan-modal__section' },
          h('h4', {}, 'Benefícios práticos'),
          h('ul', { class: 'plan-modal__list plan-modal__list--benefits' },
            plan.details.benefits.map(b => h('li', {}, b)))
        ),
        h('div', { class: 'plan-modal__section' },
          h('h4', {}, 'Condições de contratação'),
          h('p', {}, `${plan.name} · ${cycle.label} · ${currency(total)} a cada ${period}. ${plan.details.conditions}`)
        ),
        h('div', { class: 'plan-modal__cta' },
          h('a', {
            class: 'btn btn--primary btn--block',
            href,
            onClick: () => modal.close()
          }, `Escolher ${plan.name}`),
          h('button', {
            class: 'btn btn--secondary btn--block', type: 'button',
            onClick: () => modal.close()
          }, 'Fechar')
        )
      ),
      actions: []
    });
  }

  // ==================== Render inicial ====================
  drawMain();

  // ==================== Efeitos + cleanup (retorno único) ====================
  mountWhatsAppFloat();
  const exitCleanup = initExitIntent();
  return () => {
    exitCleanup?.();
    unmountWhatsAppFloat();
  };
}