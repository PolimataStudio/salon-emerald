// js/utils/privacy.js
// Preferência de ocultação de valores financeiros (persistida em localStorage).
// Usada por money() em js/components/privacy.js e por páginas que exibem R$ / indicadores.
// Não é controle de segurança — a proteção real é feita por RLS no Supabase.

const KEY = 'emerald.hideValues';

let _hidden = (() => {
  try { return localStorage.getItem(KEY) === '1'; } catch (_) { return false; }
})();

export function isHidden() { return _hidden; }

export function setHidden(v) {
  _hidden = !!v;
  try { localStorage.setItem(KEY, _hidden ? '1' : '0'); } catch (_) {}
}

export function toggleHidden() {
  setHidden(!_hidden);
  return _hidden;
}

export function moneyMasked() { return 'R$ ••••••'; }