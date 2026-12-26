import { h } from '../utils/dom.js';
import { openModal } from './modal.js';
import { navigate } from '../router.js';

const SESSION_KEY = 'emerald.exitIntent.shown';
const SUPPRESS_KEY = 'emerald.exitIntent.suppressedUntil';

let modalOpen = false;

function isEligibleRoute() {
  const hash = (location.hash || '#/').replace(/^#/, '');
  const path = hash.split('?')[0];
  return path === '/' || path === '/planos';
}

function isSuppressed() {
  try {
    if (sessionStorage.getItem(SESSION_KEY) === '1') return true;
    const until = Number(localStorage.getItem(SUPPRESS_KEY) || 0);
    if (until && Date.now() < until) return true;
  } catch (_) {}
  return false;
}

function markShown() {
  try { sessionStorage.setItem(SESSION_KEY, '1'); } catch (_) {}
}

function markDismissed(hours = 24) {
  try { localStorage.setItem(SUPPRESS_KEY, String(Date.now() + hours * 3600 * 1000)); } catch (_) {}
}

function showExitModal() {
  if (modalOpen || !isEligibleRoute() || isSuppressed()) return;
  modalOpen = true;
  markShown();

  let modal;
  const closeAnd = (fn) => {
    try { fn?.(); } catch (_) {}
    modalOpen = false;
    modal?.close();
  };

  modal = openModal({
    title: 'Antes de sair…',
    maxWidth: '480px',
    onClose: () => { modalOpen = false; },
    body: h('div', { class: 'exit-intent' },
      h('div', { class: 'exit-intent__icon', 'aria-hidden': 'true' }, '🌿'),
      h('h3', { class: 'exit-intent__title' }, 'Conheça uma forma mais simples de organizar seu salão.'),
      h('p', { class: 'exit-intent__text' }, 'Experimente o Salão Emerald gratuitamente por 72 horas. Sem cartão de crédito.'),
      h('div', { class: 'exit-intent__actions' },
        h('button', {
          class: 'btn btn--primary btn--block', type: 'button',
          onClick: () => closeAnd(() => navigate('/criar-conta'))
        }, 'Começar grátis'),
        h('button', {
          class: 'btn btn--secondary btn--block', type: 'button',
          onClick: () => closeAnd(() => navigate('/planos'))
        }, 'Conhecer os planos'),
        h('button', {
          class: 'btn btn--tertiary btn--block', type: 'button',
          onClick: () => closeAnd(() => markDismissed(24))
        }, 'Agora não')
      )
    ),
    actions: []
  });
}

export function initExitIntent() {
  if (!isEligibleRoute() || isSuppressed()) {
    return () => {};
  }

  let armed = false;
  const armTimer = setTimeout(() => { armed = true; }, 5000);
  const startTime = Date.now();

  function onMouseLeave(e) {
    if (!armed) return;
    if (typeof e.clientY === 'number' && e.clientY <= 20) {
      showExitModal();
    }
  }

  function onScroll() {
    if (isSuppressed() || modalOpen) return;
    if (Date.now() - startTime < 15000) return;
    const scrolled = window.scrollY || document.documentElement.scrollTop || 0;
    const threshold = Math.max(600, window.innerHeight * 0.6);
    if (scrolled > threshold) showExitModal();
  }

  const isTouch = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || window.innerWidth <= 768;

  document.documentElement.addEventListener('mouseleave', onMouseLeave);
  if (isTouch) {
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  return function cleanup() {
    clearTimeout(armTimer);
    document.documentElement.removeEventListener('mouseleave', onMouseLeave);
    window.removeEventListener('scroll', onScroll);
  };
}