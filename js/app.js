import { isConfigured } from './config.js';
import { initAuth, requireAuth } from './core/auth.js';
import { initThemeEngine } from './core/theme-engine.js';
import { startRouter, route, navigate, refreshCurrentRoute } from './router.js';
import { loadPlanContext, canAccessFeature } from './core/plan-guard.js';
import { toastInfo } from './components/toast.js';
import { renderHome } from './pages/public/home.js';
import { renderPlans } from './pages/public/plans.js';
import { renderLogin } from './pages/public/login.js';
import { renderSignup } from './pages/public/signup.js';
import { renderRecover } from './pages/public/recover.js';
import { renderLegal } from './pages/public/legal.js';
import { renderBookingPublic } from './pages/public/booking.js';
import { renderCheckout } from './pages/public/checkout.js';
import { renderSubscription } from './pages/admin/subscription.js';
import { renderOperational } from './pages/admin/operational.js';
import { renderDashboard } from './pages/admin/dashboard.js';
import { renderAgenda } from './pages/admin/agenda.js';
import { renderClients } from './pages/admin/clients.js';
import { renderProfessionals } from './pages/admin/professionals.js';
import { renderServices } from './pages/admin/services.js';
import { renderOnboarding } from './pages/admin/onboarding.js';
import { renderOrders } from './pages/admin/orders.js';
import { renderCash } from './pages/admin/cash.js';
import { renderCommissions } from './pages/admin/commissions.js';
import { renderReports } from './pages/admin/reports.js';
import { renderSettings } from './pages/admin/settings.js';
import { renderStudio } from './pages/admin/studio.js';

async function requireFeature(feature) {
  const u = requireAuth();
  if (!u) return null;
  const ctx = await loadPlanContext(u);
  if (!canAccessFeature(ctx, feature)) {
    toastInfo('Este recurso está disponível em planos superiores.');
    location.hash = '#/app/dashboard';
    return null;
  }
  return u;
}

route('/', () => renderHome());
route('/planos', () => renderPlans());
route('/entrar', () => renderLogin());
route('/criar-conta', (params) => renderSignup(null, { params }));
route('/recuperar-senha', () => renderRecover());
route('/redefinir', () => { toastInfo('Fluxo de redefinição: configure o Supabase para ativar.'); navigate('/entrar'); });
route('/termos', () => renderLegal(null, 'termos'));
route('/privacidade', () => renderLegal(null, 'privacidade'));
route('/cookies', () => renderLegal(null, 'cookies'));
route('/agendar/:slug', ({ slug }) => renderBookingPublic(null, { slug }));
route('/checkout', (params) => renderCheckout(null, { params }));

route('/app/onboarding', () => { const u = requireAuth(); if (u) renderOnboarding(null, { user: u }); });
route('/app/dashboard', () => { const u = requireAuth(); if (u) renderDashboard(null, { user: u }); });
route('/app/operacional', async () => { const u = await requireFeature('operational'); if (!u) return; return renderOperational(null, { user: u }); });
route('/app/agenda', (params) => { const u = requireAuth(); if (u) renderAgenda(null, { user: u, params }); });
route('/app/clientes', () => { const u = requireAuth(); if (u) renderClients(null, { user: u }); });
route('/app/profissionais', () => { const u = requireAuth(); if (u) renderProfessionals(null, { user: u }); });
route('/app/servicos', () => { const u = requireAuth(); if (u) renderServices(null, { user: u }); });
route('/app/atendimentos', async () => { const u = await requireFeature('orders'); if (u) renderOrders(null, { user: u }); });
route('/app/caixa', async () => { const u = await requireFeature('cash'); if (u) renderCash(null, { user: u }); });
route('/app/comissoes', async () => { const u = await requireFeature('commissions'); if (u) renderCommissions(null, { user: u }); });
route('/app/relatorios', async () => { const u = await requireFeature('reports'); if (u) renderReports(null, { user: u }); });
route('/app/configuracoes', () => { const u = requireAuth(); if (u) renderSettings(null, { user: u }); });
route('/app/estudio', () => { const u = requireAuth(); if (u) renderStudio(null, { user: u }); });
route('/app/assinatura', () => { const u = requireAuth(); if (u) renderSubscription(null, { user: u }); });

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

(async () => {
  await initAuth();
  if (!isConfigured()) {
    console.warn('[Emerald] Supabase não configurado. Defina SUPABASE_URL e SUPABASE_ANON_KEY em js/config.env.js.');
  }
  initThemeEngine();
    startRouter();

  // Auto-refresh leve (10 min) em rotas administrativas de dados
  const AUTO_REFRESH_MS = 10 * 60 * 1000;
  const AUTO_REFRESH_ROUTES = new Set([
    '/app/dashboard',
    '/app/agenda',
    '/app/atendimentos',
    '/app/caixa',
    '/app/comissoes',
    '/app/relatorios',
    '/app/assinatura',
  ]);
  function currentPath() {
    return (location.hash.replace(/^#/, '') || '/').split('?')[0];
  }
  function isSafeToAutoRefresh() {
    if (document.hidden) return false;
    if (document.querySelector('.modal-overlay')) return false;
    if (document.querySelector('.checkbox-cell')) return false;
    const ae = document.activeElement;
    if (ae) {
      const tag = ae.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || ae.isContentEditable) return false;
    }
    return true;
  }
  setInterval(async () => {
    try {
      if (!AUTO_REFRESH_ROUTES.has(currentPath())) return;
      if (!isSafeToAutoRefresh()) return;
      await refreshCurrentRoute();
    } catch (e) { console.warn('[auto-refresh]', e); }
  }, AUTO_REFRESH_MS);
})();