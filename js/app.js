import { config, isConfigured } from './config.js';
import { initAuth, authStore, requireAuth } from './core/auth.js';
import { startRouter, route, navigate } from './router.js';
import { renderHome } from './pages/public/home.js';
import { renderPlans } from './pages/public/plans.js';
import { renderLogin } from './pages/public/login.js';
import { renderSignup } from './pages/public/signup.js';
import { renderRecover } from './pages/public/recover.js';
import { renderLegal } from './pages/public/legal.js';
import { renderBookingPublic } from './pages/public/booking.js';
import { renderDashboard } from './pages/admin/dashboard.js';
import { renderAgenda } from './pages/admin/agenda.js';
import { renderClients } from './pages/admin/clients.js';
import { renderProfessionals } from './pages/admin/professionals.js';
import { renderServices } from './pages/admin/services.js';
import { renderOnboarding } from './pages/admin/onboarding.js';
import { renderDemo } from './pages/public/demo.js';
import { renderOrders } from './pages/admin/orders.js';
import { renderCash } from './pages/admin/cash.js';
import { renderCommissions } from './pages/admin/commissions.js';
import { renderReports } from './pages/admin/reports.js';
import { renderSettings } from './pages/admin/settings.js';

// Routes: public
route('/', () => renderHome());
route('/planos', () => renderPlans());
route('/demonstracao', () => renderDemo());
route('/entrar', () => renderLogin());
route('/criar-conta', () => renderSignup());
route('/recuperar-senha', () => renderRecover());
route('/redefinir', () => { toastInfo('Fluxo de redefinição: configure o Supabase para ativar.'); navigate('/entrar'); });
route('/termos', () => renderLegal(null, 'termos'));
route('/privacidade', () => renderLegal(null, 'privacidade'));
route('/cookies', () => renderLegal(null, 'cookies'));

// Public booking
route('/agendar/:slug', ({ slug }) => renderBookingPublic(null, { slug }));

// Admin (require auth)
route('/app/onboarding', () => { const u = requireAuth(); if (u) renderOnboarding(null, { user: u }); });
route('/app/dashboard', () => { const u = requireAuth(); if (u) renderDashboard(null, { user: u }); });
route('/app/agenda', (params) => { const u = requireAuth(); if (u) renderAgenda(null, { user: u, params }); });
route('/app/clientes', () => { const u = requireAuth(); if (u) renderClients(null, { user: u }); });
route('/app/profissionais', () => { const u = requireAuth(); if (u) renderProfessionals(null, { user: u }); });
route('/app/servicos', () => { const u = requireAuth(); if (u) renderServices(null, { user: u }); });

// Placeholder routes for modules not yet implemented in this first delivery
route('/app/atendimentos', () => { const u = requireAuth(); if (u) renderOrders(null, { user: u }); });
route('/app/caixa', () => { const u = requireAuth(); if (u) renderCash(null, { user: u }); });
route('/app/comissoes', () => { const u = requireAuth(); if (u) renderCommissions(null, { user: u }); });
route('/app/relatorios', () => { const u = requireAuth(); if (u) renderReports(null, { user: u }); });
route('/app/configuracoes', () => { const u = requireAuth(); if (u) renderSettings(null, { user: u }); });

// PWA
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

// Boot
(async () => {
  await initAuth();
  if (!isConfigured()) {
    console.warn('[Emerald] Supabase não configurado. Rodando em modo demo (dados fictícios).');
    const current = authStore.get();
    if (!current.session) {
      const sb = (await import('./core/supabase.js')).getSupabase();
      const { data } = await sb.auth.signInWithPassword({ email: 'demo@emerald.local', password: 'demo12345' });
      if (data?.session) authStore.set({ session: data.session, user: data.session.user, loading: false });
    }
  }
  startRouter();
})();