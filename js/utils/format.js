export function currency(value, locale = 'pt-BR', currency = 'BRL') {
  const n = Number(value ?? 0);
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(isFinite(n) ? n : 0);
}
export function percent(value, digits = 1) {
  return `${Number(value || 0).toFixed(digits)}%`;
}
export function initials(name = '') {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]?.toUpperCase() || '').join('');
}
export function phoneBR(v = '') {
  const d = String(v).replace(/\D/g, '').slice(0, 11);
  if (d.length <= 10) return d.replace(/(\d{2})(\d{4})(\d{0,4})/, '($1) $2-$3').trim();
  return d.replace(/(\d{2})(\d{5})(\d{0,4})/, '($1) $2-$3').trim();
}

export function phoneE164BR(v = '') {
  const d = String(v).replace(/\D/g, '');
  if (!d) return '';
  if (d.length <= 11) return '55' + d;
  return d;
}