import { h } from '../utils/dom.js';

export function renderPublicFooter() {
  return h('footer', {
    class: 'section',
    style: {
      borderTop: '1px solid var(--salon-line)',
      paddingTop: 'var(--s-10)',
      paddingBottom: 'var(--s-8)',
      marginTop: 'var(--s-10)',
      color: 'var(--salon-muted)',
      fontSize: '13px',
    }
  },
    h('div', {
      class: 'pub-main',
      style: {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 'var(--s-5)',
        flexWrap: 'wrap',
        paddingBottom: 'var(--s-5)',
        borderBottom: '1px solid var(--salon-line)',
      }
    },
      // Marca
      h('a', {
        href: '#/',
        style: { display: 'flex', alignItems: 'center', gap: 'var(--s-3)', color: 'var(--salon-ink)' }
      },
        h('img', {
          src: './assets/logo/salon-emerald.svg',
          alt: '',
          style: { width: '36px', height: '36px', borderRadius: '8px' }
        }),
        h('div', {},
          h('strong', {
            style: {
              display: 'block',
              fontFamily: 'var(--font-display)',
              fontSize: 'var(--fs-lg)',
              fontWeight: 500,
              lineHeight: 1.1,
              color: 'var(--salon-emerald-dark)'
            }
          }, 'Emerald Salon'),
          h('span', { style: { fontSize: '11px', letterSpacing: '.08em', textTransform: 'uppercase' } },
            'Beauty Technology'
          )
        )
      ),

      // Navegação institucional
      h('nav', {
        'aria-label': 'Links institucionais',
        style: { display: 'flex', gap: 'var(--s-5)', flexWrap: 'wrap', alignItems: 'center' }
      },
        h('a', { href: '#/planos', style: { color: 'var(--salon-ink)', fontWeight: 500 } }, 'Planos'),
        h('a', { href: '#/entrar', style: { color: 'var(--salon-ink)', fontWeight: 500 } }, 'Entrar'),
        h('a', { href: '#/criar-conta', style: { color: 'var(--salon-ink)', fontWeight: 500 } }, 'Começar grátis')
      )
    ),

    // Rodapé inferior
    h('div', {
      class: 'pub-main',
      style: {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 'var(--s-4)',
        flexWrap: 'wrap',
        paddingTop: 'var(--s-4)',
        fontSize: '12px',
      }
    },
      h('p', { style: { margin: 0 } }, '© 2026 Emerald Salon — Gestão para salões de beleza.'),
      h('div', { style: { display: 'flex', gap: 'var(--s-3)', flexWrap: 'wrap' } },
        h('a', { href: '#/termos' }, 'Termos'),
        h('span', { 'aria-hidden': 'true' }, '·'),
        h('a', { href: '#/privacidade' }, 'Privacidade'),
        h('span', { 'aria-hidden': 'true' }, '·'),
        h('a', { href: '#/' }, 'Início')
      )
    )
  );
}