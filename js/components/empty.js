import { h } from '../utils/dom.js';

export function emptyState({ title, text, ctaLabel, onCta, icon = '✦' }) {
  return h('div', { class: 'empty' },
    h('div', { class: 'empty__icon', 'aria-hidden': 'true', html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 3v18M3 12h18"/></svg>` }),
    h('div', { class: 'empty__title' }, title || 'Nada por aqui ainda'),
    h('p', { class: 'empty__text' }, text || ''),
    ctaLabel ? h('button', { class: 'btn btn--primary', onClick: onCta }, ctaLabel) : null
  );
}

export function skeletonList(n = 5) {
  return h('div', { class: 'skeleton-list' }, Array.from({ length: n }, () =>
    h('div', { class: 'skeleton skeleton--line', style: { width: `${60 + Math.random() * 35}%`, height: '16px' } })
  ));
}