// Hash-based router. Routes are matched in order. Each route has a render fn.
const routes = [];
let currentCleanup = null;

export function route(pattern, handler) {
  const keys = [];
  const regex = new RegExp('^' + pattern.replace(/:[^/]+/g, (m) => { keys.push(m.slice(1)); return '([^/]+)'; }) + '$');
  routes.push({ pattern, regex, keys, handler });
}

export function navigate(path, replace = false) {
  const hash = path.startsWith('#') ? path : '#' + path;
  if (replace) location.replace(hash); else location.hash = hash;
}

export function startRouter() {
  const resolve = async () => {
    const hash = location.hash.replace(/^#/, '') || '/';
    const path = hash.split('?')[0];
    for (const r of routes) {
      const m = path.match(r.regex);
      if (m) {
        const params = {};
        r.keys.forEach((k, i) => params[k] = decodeURIComponent(m[i + 1]));
        try {
          if (currentCleanup && typeof currentCleanup === 'function') currentCleanup();
          currentCleanup = await r.handler(params);
        } catch (err) {
          console.error('[router]', err);
          document.getElementById('app').innerHTML = `<div class="app-content"><div class="card"><h2>Algo deu errado</h2><p>${err.message || ''}</p></div></div>`;
        }
        return;
      }
    }
    document.getElementById('app').innerHTML = `<div class="app-content"><div class="card"><h2>Página não encontrada</h2><a class="btn btn--primary" href="#/">Voltar ao início</a></div></div>`;
  };
  window.addEventListener('hashchange', resolve);
  window.addEventListener('DOMContentLoaded', resolve);
  if (document.readyState !== 'loading') resolve();
}