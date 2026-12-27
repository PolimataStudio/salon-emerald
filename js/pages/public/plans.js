import { h, mount } from '../../utils/dom.js';
import { currency } from '../../utils/format.js';
import { initExitIntent } from '../../components/exitIntent.js';
import { renderPublicFooter } from '../../components/footer.js';

const PLANS = [
  {
    id: 'trial-72h', name: 'Comece Grátis', price: 0,
    limit: '72 horas · 1 profissional · 5 clientes',
    features: ['Agenda completa', 'Até 1 profissional', 'Até 5 clientes', 'Serviços sem limite', 'Comanda e caixa'],
    cta: 'Começar agora', ctaHref: '#/criar-conta',
  },
  {
    id: 'essencial', name: 'Essencial', price: 79.9,
    limit: 'Até 3 profissionais',
    features: ['Agenda', 'Clientes', 'Comanda', 'Caixa', 'Comissão básica'],
    cta: 'Escolher plano', ctaHref: '#/criar-conta?plano=essencial',
  },
  {
    id: 'profissional', name: 'Profissional', price: 149.9, featured: true,
    limit: 'Até 10 profissionais',
    features: ['Tudo do Essencial', 'Estoque', 'Ficha técnica', 'Pacotes', 'Relatórios'],
    cta: 'Escolher plano', ctaHref: '#/criar-conta?plano=profissional',
  },
  {
    id: 'performance', name: 'Performance', price: 249.9,
    limit: 'Até 25 profissionais',
    features: ['Tudo do Profissional', 'Metas', 'Multiunidades', 'Campanhas', 'API'],
    cta: 'Escolher plano', ctaHref: '#/criar-conta?plano=performance',
  },
  {
    id: 'rede', name: 'Rede', price: null,
    limit: 'Sob consulta',
    features: ['Consolidação', 'SLA', 'Integrações'],
    cta: 'Falar com vendas', ctaHref: '#/criar-conta?plano=rede',
  },
];

export function renderPlans(root) {
  const app = root || document.getElementById('app');
  const header = h('header', { class: 'pub-header' },
    h('a', { class: 'pub-header__brand', href: '#/' },
      h('img', { src: './assets/logo/salon-emerald.svg', alt: '' }),
      h('strong', {}, 'Salão Emerald')
    ),
    h('nav', { class: 'pub-nav', 'aria-label': 'Principal' },
      h('a', { href: '#/planos' }, 'Planos'),
      h('a', { href: '#/entrar' }, 'Entrar')
    )
  );

  const plans = h('section', { class: 'section' },
    h('div', { class: 'pub-main' },
      h('h1', { class: 'section__title' }, 'Comece grátis e descubra o Salão Emerald'),
      h('p', { class: 'section__sub' },
        'Experimente por 72 horas, sem cartão de crédito. Depois, escolha o plano que acompanha o tamanho do seu salão.'
      ),
      h('div', { class: 'plans' }, PLANS.map(planCard)),
      h('p', {
        style: { textAlign: 'center', color: 'var(--salon-muted)', fontSize: '13px', marginTop: 'var(--s-6)' }
      }, 'Sem cobrança automática. Seus dados ficam preservados após o período de teste.')
    )
  );

  mount(app, header, h('main', {}, plans), renderPublicFooter());
  return initExitIntent();
}

function planCard(p) {
  const priceEl = p.price === 0
    ? h('div', { class: 'plan__price' }, 'Grátis')
    : p.price == null
      ? h('div', { class: 'plan__price' }, 'Sob consulta')
      : h('div', { class: 'plan__price' }, currency(p.price), h('small', {}, '/mês'));

  return h('article', { class: `plan ${p.featured ? 'plan--featured' : ''}` },
    h('div', { class: 'plan__name' }, p.name),
    priceEl,
    h('div', { style: { fontSize: '13px', color: 'var(--salon-muted)' } }, p.limit),
    h('ul', { class: 'plan__list' }, p.features.map(f => h('li', {}, f))),
    h('a', { class: 'btn btn--primary btn--block', href: p.ctaHref }, p.cta)
  );
}