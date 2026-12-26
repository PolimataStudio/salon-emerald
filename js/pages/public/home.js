import { h, mount } from '../../utils/dom.js';

const HERO_IMAGE = 'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=1200&q=70';
const SECTION_IMAGE = 'https://images.unsplash.com/photo-1521590832167-7bcbfaa6381f?auto=format&fit=crop&w=1200&q=70';

export function renderHome(root) {
  const app = root || document.getElementById('app');

  const header = h('header', { class: 'pub-header' },
    h('a', { class: 'pub-header__brand', href: '#/' },
      h('img', { src: './assets/logo/salon-emerald.svg', alt: '' }),
      h('strong', {}, 'Salão Emerald')
    ),
  h('nav', { class: 'pub-nav', 'aria-label': 'Principal' },
  h('a', { href: '#/planos' }, 'Planos'),
  h('a', { href: '#/demonstracao' }, 'Demonstração'),
  h('a', { href: '#/entrar' }, 'Entrar')
  )
  );

  const hero = h('section', { class: 'hero' },
    h('div', { class: 'hero__inner' },
      h('div', {},
        h('div', { class: 'hero__eyebrow' }, 'Gestão para salões de beleza'),
        h('h1', {}, 'Seu salão, sem planilha.'),
        h('p', {}, 'Agenda, comissão, ficha técnica e estoque em uma gestão que acompanha o ritmo do seu salão.'),
        h('div', { class: 'hero__actions' },
          h('a', { class: 'btn btn--primary', href: '#/criar-conta' }, 'Comece grátis'),
          h('a', { class: 'btn btn--secondary', href: '#/demonstracao' }, 'Ver demonstração')
        )
      ),
      h('div', { class: 'hero__media' },
        h('img', { src: HERO_IMAGE, alt: 'Profissional de salão atendendo cliente', loading: 'eager' })
      )
    )
  );

  const features = h('section', { class: 'section' },
    h('div', { class: 'pub-main' },
      h('h2', { class: 'section__title' }, 'Feito para o ritmo do salão'),
      h('p', { class: 'section__sub' }, 'Comissão sem erro, histórico que protege, estoque sob controle e agenda que respeita a técnica.'),
      h('div', { class: 'feature-grid' },
        feature('Comissão sem erro', 'Regras por serviço, produto e meta com memória de cálculo.'),
        feature('Histórico que protege', 'Fórmula, produtos e preferências da cliente registrados.'),
        feature('Estoque sob controle', 'Insumos, revenda, validade e inventário em um só lugar.'),
        feature('Agenda que respeita a técnica', 'Duração real, recursos e múltiplos profissionais.'),
      )
    )
  );

  const showSection = h('section', { class: 'section' },
    h('div', { class: 'pub-main' },
      h('h2', { class: 'section__title' }, 'Sua agenda está pronta para hoje.'),
      h('p', { class: 'section__sub' }, 'O cliente agenda sozinho pelo link público; você organiza o dia, fecha comandas e calcula comissão no mesmo lugar.'),
      h('div', { class: 'hero__media', style: { aspectRatio: '16/8', maxWidth: '820px', margin: '0 auto' } },
        h('img', { src: SECTION_IMAGE, alt: 'Cadeira de salão de beleza', loading: 'lazy' })
      )
    )
  );

  const footer = h('footer', { class: 'section', style: { borderTop: '1px solid var(--salon-line)', textAlign: 'center', color: 'var(--salon-muted)', fontSize: '13px' } },
    h('div', { class: 'pub-main' },
      h('p', {}, '© 2026 Salão Emerald — Gestão para salões de beleza.'),
      h('p', {}, h('a', { href: '#/termos' }, 'Termos'), ' · ', h('a', { href: '#/privacidade' }, 'Privacidade'))
    )
  );

  const trialSection = h('section', { class: 'section' },
  h('div', { class: 'pub-main' },
    h('div', { class: 'trial-cta' },
      h('div', { class: 'trial-cta__eyebrow' }, '72 horas grátis'),
      h('h2', { class: 'section__title' }, 'Seu salão merece uma rotina mais organizada.'),
      h('p', { class: 'section__sub' },
        'Comece gratuitamente e descubra como é administrar seus agendamentos, profissionais e clientes em um só lugar. Experimente o Salão Emerald por 72 horas e veja a diferença na prática.'
      ),
      h('div', { class: 'trial-cta__benefits' },
        benefit('Até 1 profissional', 'Comece com sua equipe atual e expanda depois.'),
        benefit('Até 5 clientes', 'Cadastre suas primeiras clientes e organize o atendimento.'),
        benefit('Serviços sem limite', 'Monte seu catálogo completo desde o primeiro dia.')
      ),
      h('div', { class: 'trial-cta__actions' },
        h('a', { class: 'btn btn--primary', href: '#/criar-conta' }, 'Começar grátis'),
        h('a', { class: 'btn btn--secondary', href: '#/planos' }, 'Ver planos')
      ),
      h('p', { class: 'trial-cta__fineprint' },
        'Sem cartão de crédito. Sem cobrança automática. Seus dados ficam preservados após o teste.'
      )
    )
  )
);

mount(app, header, h('main', {}, hero, features, showSection, trialSection), footer);

function feature(title, text) {
  return h('article', { class: 'feature' },
    h('div', { class: 'feature__icon', html: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12l4 4L19 6"/></svg>` }),
    h('h3', {}, title),
    h('p', {}, text)
  );
}

function benefit(title, text) {
  return h('div', { class: 'trial-cta__benefit' },
    h('div', { class: 'trial-cta__benefit-icon', html: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12l4 4L19 6"/></svg>` }),
    h('div', { class: 'trial-cta__benefit-text' },
      h('strong', {}, title),
      h('p', {}, text)
    )
  );
  }}