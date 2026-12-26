import { h, mount } from '../../utils/dom.js';
import { getSupabase } from '../../core/supabase.js';
import { currency } from '../../utils/format.js';
import { emptyState } from '../../components/empty.js';
import { appShell } from './_shell.js';
import { toastSuccess, toastError } from '../../components/toast.js';
import { publicBookingUrl } from '../../utils/url.js';

export async function renderDashboard(root, { user }) {
  const app = root || document.getElementById('app');
  const sb = getSupabase();

  const { data: tenants } = await sb.from('tenants').select();
  const tenant = tenants?.[0];
  if (!tenant) { location.hash = '#/app/onboarding'; return; }
  const banner = trialBanner(tenant);

  const [{ data: bookings }, { data: orders }] = await Promise.all([
    sb.from('bookings').select().limit(100),
    sb.from('orders').select().limit(100),
  ]);

  const today = new Date().toISOString().slice(0,10);
  const todayBookings = (bookings || []).filter(b => (b.starts_at || '').startsWith(today));
  const revenue = (orders || []).filter(o => o.status === 'closed').reduce((s,o) => s + Number(o.total || 0), 0);
  const ticket = (orders || []).length ? revenue / orders.length : 0;

  const bookingUrl = publicBookingUrl(tenant.slug);

  const linkCard = h('div', { class:'card', style:{ marginBottom:'var(--s-5)' } },
    h('div', { style:{ fontSize:'var(--fs-sm)', fontWeight:600, color:'var(--salon-muted)', marginBottom:'var(--s-2)' } }, 'SEU LINK PÚBLICO DE AGENDAMENTO'),
    h('div', { style:{ display:'flex', gap:'var(--s-2)', alignItems:'center', flexWrap:'wrap' } },
      h('code', { style:{ background:'var(--n-100)', padding:'var(--s-2) var(--s-3)', borderRadius:'var(--r-md)', fontSize:'13px', wordBreak:'break-all', flex:'1 1 320px' } }, bookingUrl),
      h('button', { class:'btn btn--secondary btn--sm', onClick: async () => {
        try { await navigator.clipboard.writeText(bookingUrl); toastSuccess('Link copiado.'); }
        catch { toastError('Não foi possível copiar.'); }
      } }, 'Copiar'),
      h('a', { class:'btn btn--primary btn--sm', href:`#/agendar/${tenant.slug}`, target:'_blank' }, 'Abrir')
    )
  );

  const kpis = h('div', { class:'grid grid--kpi' },
    kpi('Faturamento do dia', currency(revenue), `${todayBookings.length} agendamentos hoje`),
    kpi('Atendimentos', String((orders || []).length), 'comandas registradas'),
    kpi('Ticket médio', currency(ticket), 'por comanda'),
    kpi('Ocupação', '—', 'disponível após configurar escalas'),
  );

  const content = (bookings && bookings.length)
    ? h('div', { class:'card' }, h('h3', {}, 'Agenda do dia'), h('p', {}, `${todayBookings.length} agendamentos para hoje.`))
    : emptyState({
        title:'Sem agendamentos ainda.',
        text:'Compartilhe seu link público para que clientes reservem sozinhos, ou crie um agendamento manual.',
        ctaLabel:'Ir para agenda', onCta:() => location.hash = '#/app/agenda',
      });

  mount(app, appShell({
    active:'dashboard', user, title:'Painel',
    content: h('div', {}, banner, linkCard, kpis, h('div', { style:{ marginTop:'var(--s-5)' } }, content)),
  }));
}

function kpi(label, value, meta) {
  return h('div', { class:'card card--kpi' },
    h('div', { class:'card__label' }, label),
    h('div', { class:'card__value' }, value),
    h('div', { class:'card__meta' }, meta)
  );
}

function trialBanner(tenant) {
  if (!tenant) return null;
  const status = tenant.subscription_status || 'active';
  if (status === 'active') return null;

  const now = new Date();
  if (status === 'trial') {
    const endsAt = tenant.trial_ends_at ? new Date(tenant.trial_ends_at) : null;
    if (!endsAt) return null;
    const msLeft = endsAt - now;
    if (msLeft <= 0) {
      return h('div', { class: 'trial-banner trial-banner--expired' },
        h('div', {},
          h('strong', {}, 'Período de teste encerrado'),
          h('p', {}, 'Seus dados estão preservados. Escolha um plano para voltar a registrar atendimentos, clientes e agendamentos.')
        ),
        h('div', { style: { display: 'flex', gap: 'var(--s-2)', flexWrap: 'wrap' } },
          h('a', { class: 'btn btn--primary btn--sm', href: '#/planos' }, 'Ver planos'),
          h('a', { class: 'btn btn--secondary btn--sm', href: '#/app/configuracoes' }, 'Exportar dados')
        )
      );
    }
    const hrs = Math.ceil(msLeft / (60 * 60 * 1000));
    const days = Math.floor(hrs / 24);
    const label = days >= 1 ? `${days} dia${days > 1 ? 's' : ''}` : `${hrs} hora${hrs > 1 ? 's' : ''}`;
    return h('div', { class: 'trial-banner trial-banner--active' },
      h('div', {},
        h('strong', {}, `Teste gratuito — ${label} restantes`),
        h('p', {}, 'Aproveite todos os recursos do plano de teste. Faça upgrade quando quiser.')
      ),
      h('a', { class: 'btn btn--secondary btn--sm', href: '#/planos' }, 'Ver planos')
    );
  }
  return h('div', { class: 'trial-banner trial-banner--expired' },
    h('div', {},
      h('strong', {}, 'Assinatura inativa'),
      h('p', {}, 'Seus dados estão preservados. Escolha um plano para voltar a operar.')
    ),
    h('div', { style: { display: 'flex', gap: 'var(--s-2)', flexWrap: 'wrap' } },
      h('a', { class: 'btn btn--primary btn--sm', href: '#/planos' }, 'Ver planos'),
      h('a', { class: 'btn btn--secondary btn--sm', href: '#/app/configuracoes' }, 'Exportar dados')
    )
  );
}