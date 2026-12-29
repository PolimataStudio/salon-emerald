const CACHE = 'emerald-v7';
const CORE_ASSETS = [
  './',
  './index.html',
  './css/tokens.css',
  './css/global.css',
  './css/components.css',
  './css/layouts.css',
  './assets/logo/salon-emerald.svg',
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.allSettled(CORE_ASSETS.map(url => c.add(url).catch(() => null))))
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
  if (url.hostname.includes('supabase')) return;
  if (url.pathname.startsWith('/rest/') || url.pathname.startsWith('/auth/')) return;
  if (url.pathname.endsWith('/config.env.js')) return; // sempre rede

  const isAppAsset =
    /\.(?:js|css|html|webmanifest|svg)$/i.test(url.pathname) ||
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('/index.html');

  if (isAppAsset) {
    // Network-first: garante versão atualizada; cache como fallback offline
    e.respondWith(
      fetch(e.request).then(resp => {
        if (resp.ok && url.origin === location.origin) {
          const clone = resp.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone));
        }
        return resp;
      }).catch(() => caches.match(e.request).then(r => r || caches.match('./index.html')))
    );
    return;
  }

  // Imagens/fontes: cache-first com fallback rede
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