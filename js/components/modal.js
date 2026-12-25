import { h } from '../utils/dom.js';

export function openModal({ title, body, actions = [], onClose, maxWidth = '560px' }) {
  const root = document.getElementById('modal-root');
  const overlay = h('div', { class: 'modal-overlay', role: 'dialog', 'aria-modal': 'true' });
  const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); onClose?.(); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);

  const footer = actions.length ? h('div', { class: 'modal__footer' }, actions.map(a =>
    h('button', { class: `btn ${a.className || 'btn--primary'}`, onClick: async () => { try { await a.onClick?.(); } catch (e) { console.error(e); } } }, a.label)
  )) : null;

  const box = h('div', { class: 'modal', style: { maxWidth } },
    h('div', { class: 'modal__header' },
      h('div', { class: 'modal__title' }, title || ''),
      h('button', { class: 'btn btn--tertiary btn--sm', 'aria-label': 'Fechar', onClick: close }, '✕')
    ),
    h('div', { class: 'modal__body' }, body),
    footer
  );
  overlay.appendChild(box);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  root.appendChild(overlay);
  const focusable = box.querySelector('input,select,textarea,button');
  focusable?.focus();
  return { close };
}

export function confirmModal({ title, message, confirmLabel = 'Confirmar', danger = false, onConfirm }) {
  return openModal({
    title,
    body: h('p', {}, message),
    actions: [
      { label: 'Cancelar', className: 'btn--secondary', onClick: () => document.querySelector('.modal-overlay')?.remove() },
      { label: confirmLabel, className: danger ? 'btn--danger' : 'btn--primary', onClick: async () => { await onConfirm?.(); document.querySelector('.modal-overlay')?.remove(); } },
    ],
  });
}