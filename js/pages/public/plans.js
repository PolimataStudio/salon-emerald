import { h, mount } from '../../utils/dom.js';
import { currency } from '../../utils/format.js';

// Plans defined in the package (data/plans.json). Prices are hypotheses;
// rendered only if provided. Never invent commercial values in production.
const PLANS = [
  { id:'essencial', name:'Essencial', price: 79.9, limit:'Até 3 profissionais', features:['Agenda','Clientes','Comanda','Caixa','Comissão básica'] },
  { id:'profissional', name:'Profissional', price: 149.9, featured:true, limit:'Até 10 profissionais', features:['Tudo do Essencial','Estoque','Ficha técnica','Pacotes','Relatórios'] },
  { id:'performance', name:'Performance', price: 249.9, limit:'Até 25 profissionais', features:['Tudo do Profissional','Metas','Multiunidades','Campanhas','API'] },
  { id:'rede', name:'Rede', price: null, limit:'Sob consulta', features:['Consolidação','SLA','Integrações'] },
];

export function renderPlans(root) {
  const app = root || document.getElementById('app');
  const header = h('header', { class: 'pub-header' },
    h('a', { class: 'pub-header__brand', href: '#/' }, h('img', { src:'./assets/logo/salon-emerald.svg', alt:'' }), h('strong', {}, 'Salão Emerald')),
    h('nav', { class:'pub-nav' }, h('a', { href:'#/entrar' }, 'Entrar'), h('a', { class:'btn btn--primary btn--sm', href:'#/criar-conta' }, 'Começar grátis'))
  );

  const plans = h('section', { class:'section' },
    h('div', { class:'pub-main' },
      h('h1', { class:'section__title' }, 'Planos'),
      h('p', { class:'section__sub' }, 'Preços de hipótese; validar antes do lançamento.'),
      h('div', { class:'plans' }, PLANS.map(planCard))
    )
  );

  mount(app, header, h('main', {}, plans));
}

function planCard(p) {
  return h('article', { class: `plan ${p.featured ? 'plan--featured' : ''}` },
    h('div', { class:'plan__name' }, p.name),
    h('div', { class:'plan__price' }, p.price == null ? 'Sob consulta' : currency(p.price), p.price != null ? h('small', {}, '/mês') : null),
    h('div', { style:{ fontSize:'13px', color:'var(--salon-muted)' } }, p.limit),
    h('ul', { class:'plan__list' }, p.features.map(f => h('li', {}, f))),
    h('a', { class:'btn btn--primary btn--block', href: `#/criar-conta?plano=${p.id}` }, p.price == null ? 'Falar com vendas' : 'Escolher plano')
  );
}