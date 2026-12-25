import { h } from '../utils/dom.js';

export function toast(message, type = 'info', ms = 4000) {
  const root = document.getElementById('toasts');
  const el = h('div', { class: `toast toast--${type}`, role: 'status' }, message);
  root.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translateX(12px)'; setTimeout(() => el.remove(), 200); }, ms);
}
export const toastSuccess = (m) => toast(m, 'success');
export const toastError = (m) => toast(m, 'error', 8000);
export const toastInfo = (m) => toast(m, 'info');