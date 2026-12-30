// js/components/footer.js
// Rodapé institucional do Emerald Salon.
// Ícones sociais: SVG inline (paths adaptados de Simple Icons, CC0).
// Substitua as URLs de Instagram/TikTok/YouTube pelos perfis reais quando existirem.

import { h } from '../utils/dom.js';

const SOCIAL = {
  whatsapp:  'https://wa.me/5584988164322?text=' + encodeURIComponent('Olá! Gostaria de saber mais sobre o Emerald Salon.'),
  instagram: 'https://www.instagram.com/emeraldsalon',
  tiktok:    'https://www.tiktok.com/@emeraldsalon',
  youtube:   'https://www.youtube.com/@emeraldsalon',
};

const ICON = {
  whatsapp: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.347-.347.52-.52.174-.174.232-.298.347-.497.115-.198.058-.372-.029-.52-.086-.149-.66-1.593-.905-2.181-.238-.572-.48-.494-.66-.503-.171-.008-.369-.01-.566-.01-.197 0-.519.074-.791.372-.272.297-1.039 1.016-1.039 2.479 0 1.462 1.064 2.876 1.213 3.075.149.198 2.096 3.2 5.077 4.487.71.306 1.263.489 1.695.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.247-.694.247-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>',
  instagram: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/></svg>',
  tiktok: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-5.2 1.74 2.89 2.89 0 012.31-4.64 2.93 2.93 0 01.88.13V9.4a6.84 6.84 0 00-1-.05A6.33 6.33 0 005 20.1a6.34 6.34 0 0010.86-4.43v-7a8.16 8.16 0 004.77 1.52v-3.4a4.85 4.85 0 01-1-.1z"/></svg>',
  youtube: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M23.498 6.186a3.016 3.016 0 00-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 00.502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 002.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 002.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>',
};

function socialLink(key, label) {
  return h('a', {
    class: 'footer-social',
    href: SOCIAL[key],
    target: '_blank',
    rel: 'noopener noreferrer',
    'aria-label': label,
    title: label,
    html: ICON[key],
  });
}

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
            'Beauty Technology')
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

    // Rodapé inferior (copyright + links legais + sociais)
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
      h('div', { style: { display: 'flex', gap: 'var(--s-3)', flexWrap: 'wrap', alignItems: 'center' } },
        h('a', { href: '#/termos' }, 'Termos'),
        h('span', { 'aria-hidden': 'true' }, '·'),
        h('a', { href: '#/privacidade' }, 'Privacidade'),
        h('span', { 'aria-hidden': 'true' }, '·'),
        h('a', { href: '#/' }, 'Início')
      ),
      h('div', { class: 'footer-socials', role: 'group', 'aria-label': 'Redes sociais' },
        socialLink('whatsapp', 'Falar no WhatsApp'),
        socialLink('instagram', 'Instagram do Emerald Salon'),
        socialLink('tiktok', 'TikTok do Emerald Salon'),
        socialLink('youtube', 'YouTube do Emerald Salon')
      )
    )
  );
}