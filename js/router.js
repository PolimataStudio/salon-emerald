// Hash-based router. Routes are matched in order. Each route has a render fn.
// Query string (?date=...&foo=bar) é mesclada em params junto com :param.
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

let _resolve = null;

export async function refreshCurrentRoute() {
  if (!_resolve) return;
  const scrollY = window.scrollY;
  try {
    await _resolve();
    requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo(0, scrollY)));
  } catch (e) { console.warn('[router] refresh', e); }
}

export function startRouter() {
  const resolve = async () => {
    const rawHash = location.hash.replace(/^#/, '') || '/';
    const qIndex = rawHash.indexOf('?');
    const path = qIndex >= 0 ? rawHash.slice(0, qIndex) : rawHash;
    const queryString = qIndex >= 0 ? rawHash.slice(qIndex + 1) : '';
    const query = {};
    if (queryString) {
      new URLSearchParams(queryString).forEach((v, k) => { query[k] = v; });
    }

    for (const r of routes) {
      const m = path.match(r.regex);
      if (m) {
        const params = { ...query };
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
    _resolve = resolve;
  window.addEventListener('hashchange', resolve);
  window.addEventListener('DOMContentLoaded', resolve);
  if (document.readyState !== 'loading') resolve();
}