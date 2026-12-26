import { h, mount } from '../../utils/dom.js';

export function renderLegal(root, kind = 'termos') {
  const app = root || document.getElementById('app');
  const title = kind === 'privacidade' ? 'Política de privacidade' : kind === 'cookies' ? 'Política de cookies' : 'Termos de uso';
  mount(app,
    h('header', { class:'pub-header' },
      h('a', { class:'pub-header__brand', href:'#/' }, h('img', { src:'./assets/logo/salon-emerald.svg', alt:'' }), h('strong', {}, 'Salão Emerald')),
h('nav', { class:'pub-nav', 'aria-label':'Principal' },
  h('a', { href:'#/planos' }, 'Planos'),
  h('a', { href:'#/demonstracao' }, 'Demonstração'),
  h('a', { href:'#/entrar' }, 'Entrar')
),
    h('main', { class:'pub-main', style:{ padding:'var(--s-10) var(--s-6)' } },
      h('h1', {}, title),
      h('p', { style:{ color:'var(--salon-muted)' } }, 'Documento em elaboração. Versão e data serão publicadas após revisão jurídica.'),
      h('p', {}, 'Este texto é um marcador normativo. Antes do lançamento, o documento deve ser revisado por jurídico e versionado, com data e contato do encarregado de dados (LGPD).')
    )
  ));
}