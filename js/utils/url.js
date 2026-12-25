// js/utils/url.js
// Constrói a URL pública de agendamento corretamente.
// Prioriza PUBLIC_URL (definido em js/config.env.js); se ausente,
// reconstrói a partir do pathname atual (funciona em GH Pages subdiretório).
import { config } from '../config.js';

export function publicBookingUrl(slug) {
  let base;
  if (config.PUBLIC_URL) {
    base = config.PUBLIC_URL;
  } else {
    // Remove o nome do arquivo (ex: index.html) do pathname, mantendo a pasta
    base = location.origin + location.pathname.replace(/[^/]*$/, '');
  }
  base = base.replace(/\/$/, '');
  return `${base}/#/agendar/${slug}`;
}