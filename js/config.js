// Loaded via <script type="module">. In production, prefer injecting via a build step
// or a config.js generated from environment. Never commit real secrets.
export const config = {
  SUPABASE_URL: window.__EMERALD_ENV__?.SUPABASE_URL || localStorage.getItem('emerald.sb.url') || '',
  SUPABASE_ANON_KEY: window.__EMERALD_ENV__?.SUPABASE_ANON_KEY || localStorage.getItem('emerald.sb.key') || '',
  PUBLIC_URL: window.__EMERALD_ENV__?.PUBLIC_URL || localStorage.getItem('emerald.publicUrl') || '',
  CURRENCY: 'BRL',
  LOCALE: 'pt-BR',
  TIMEZONE_DEFAULT: 'America/Sao_Paulo',
  BOOKING_INTERVALS: [10, 15, 20, 30, 60],
  PENDING_TTL_MINUTES: 15,
  APP_VERSION: '1.0.0',
  SUPPORT_WHATSAPP: window.__EMERALD_ENV__?.SUPPORT_WHATSAPP || '',
  SUPPORT_EMAIL: window.__EMERALD_ENV__?.SUPPORT_EMAIL || '',
};

export function isConfigured() {
  return Boolean(config.SUPABASE_URL && config.SUPABASE_ANON_KEY);
}

// One-time runtime setup (only for local/dev). Not a security boundary.
export function setRuntimeCredentials(url, anonKey) {
  config.SUPABASE_URL = url;
  config.SUPABASE_ANON_KEY = anonKey;
  localStorage.setItem('emerald.sb.url', url);
  localStorage.setItem('emerald.sb.key', anonKey);
}

export function setRuntimePublicUrl(publicUrl) {
  config.PUBLIC_URL = publicUrl;
  localStorage.setItem('emerald.publicUrl', publicUrl);
}