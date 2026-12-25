const CACHE = 'emerald-v3'; // bump: força atualização após correções da Etapa 1
const ASSETS = [
  './',
  './index.html',
  './css/tokens.css',
  './css/global.css',
  './css/components.css',
  './css/layouts.css',
  './js/app.js',
  './js/router.js',
  './js/config.js',
  './js/utils/url.js',
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.allSettled(ASSETS.map(url => c.add(url).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // Nunca intercepta APIs nem configuração de runtime.
  if (url.pathname.startsWith('/rest/') || url.pathname.startsWith('/auth/') || url.hostname.includes('supabase')) return;
  if (url.pathname.endsWith('/config.env.js')) return; // network-only: respeita rotação de credenciais públicas
  e.respondWith(
    caches.match(e.request).then(r => r || fetch(e.request).then(resp => {
      if (resp.ok && url.origin === location.origin) {
        const clone = resp.clone();
        caches.open(CACHE).then(c => c.put(e.request, clone));
      }
      return resp;
    }).catch(() => caches.match('./index.html')))
  );
});