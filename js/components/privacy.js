// js/components/privacy.js
// Helpers para exibição condicional de valores financeiros.
// Use money() em vez de currency() em todo valor financeiro exibido.
// Use eyeToggle() no header das telas para alternar a visibilidade.

import { h } from '../utils/dom.js';
import { currency } from '../utils/format.js';
import { isHidden, toggleHidden } from '../utils/privacy.js';

const EYE_OPEN = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>';
const EYE_OFF = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-7 0-10-7-10-7a21.77 21.77 0 0 1 5.06-5.94"/><path d="M9.9 4.24A10.94 10.94 0 0 1 12 4c7 0 10 7 10 7a21.77 21.77 0 0 1-3.04 4.36"/><path d="M1 1l22 22"/></svg>';

export function money(value) {
  return isHidden() ? 'R$ ••••••' : currency(value);
}

export function eyeToggle(onToggle) {
  const btn = h('button', {
    type: 'button',
    class: 'btn btn--tertiary btn--sm eye-toggle',
    title: isHidden() ? 'Mostrar valores financeiros' : 'Ocultar valores financeiros',
    'aria-label': isHidden() ? 'Mostrar valores financeiros' : 'Ocultar valores financeiros',
    'aria-pressed': isHidden() ? 'true' : 'false',
    onClick: () => {
      toggleHidden();
      onToggle?.();
    }
  });
  btn.innerHTML = isHidden() ? EYE_OPEN : EYE_OFF;
  return btn;
}