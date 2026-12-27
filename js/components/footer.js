// js/components/footer.js
import { h } from '../utils/dom.js';

export function renderPublicFooter() {
  return h('footer', {
    class: 'section',
    style: { borderTop: '1px solid var(--salon-line)', textAlign: 'center', color: 'var(--salon-muted)', fontSize: '13px' }
  },
    h('div', { class: 'pub-main' },
      h('p', {}, '© 2026 Salão Emerald — Gestão para salões de beleza.'),
      h('p', {},
        h('a', { href: '#/termos' }, 'Termos'),
        ' · ',
        h('a', { href: '#/privacidade' }, 'Privacidade'),
        ' · ',
        h('a', { href: '#/' }, 'Início')
      )
    )
  );
}