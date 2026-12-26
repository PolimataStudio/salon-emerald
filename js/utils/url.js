// js/utils/url.js
// Constrói URLs públicas de forma canônica, preservando subdiretório
// (GitHub Pages: /salon-emerald/).
//
// Prioridade:
//   1. config.PUBLIC_URL (definido em js/config.env.js ou localStorage)
//   2. Reconstrução a partir de location.pathname (remove o nome do arquivo)
import { config } from '../config.js';

function resolveBase() {
  let base = (config.PUBLIC_URL || '').trim();
  if (!base) {
    // Remove o último segmento (ex.: index.html) mantendo a pasta.
    base = location.origin + location.pathname.replace(/[^/]*$/, '');
  }
  // Normaliza: remove barras finais.
  return base.replace(/\/+$/, '');
}

export function publicBaseUrl() {
  return resolveBase();
}

export function publicBookingUrl(slug) {
  const safeSlug = encodeURIComponent(String(slug || '').trim());
  return `${resolveBase()}/#/agendar/${safeSlug}`;
}