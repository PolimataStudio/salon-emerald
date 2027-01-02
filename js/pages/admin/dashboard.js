import { h, mount } from '../../utils/dom.js';
import { getSupabase } from '../../core/supabase.js';
import { currency, phoneE164BR } from '../../utils/format.js';
import { emptyState } from '../../components/empty.js';
import { appShell } from './_shell.js';
import { toastSuccess, toastError } from '../../components/toast.js';
import { publicBookingUrl } from '../../utils/url.js';
import { loadPlanContext, canAccessFeature } from '../../core/plan-guard.js';

export async function renderDashboard(root, { user }) {
  const app = root || document.getElementById('app');
  const sb = getSupabase();

  const { data: tenants } = await sb.from('tenants').select();
  const tenant = tenants?.[0];
  if (!tenant) { location.hash = '#/app/onboarding'; return; }

  const planCtx = await loadPlanContext(user);
  const canOperational = canAccessFeature(planCtx, 'operational');
    // Banner: usuário tem um plano escolhido mas ainda não pagou
  let intentBanner = null;
  try {
    const intentPlan = localStorage.getItem('emerald.intent.plan');
    const intentCycle = localStorage.getItem('emerald.intent.cycle') || 'monthly';
    if (intentPlan && tenant.subscription_status !== 'active') {
      intentBanner = h('div', {
        class: 'trial-banner trial-banner--active',
        style: { borderColor: 'var(--salon-emerald)' }
      },
        h('div', {},
          h('strong', {}, `Você escolheu o plano ${intentPlan} (${intentCycle})`),
          h('p', {}, 'Conclua a contratação para ativar sua assinatura e liberar todos os recursos do plano.')
        ),
        h('div', { style: { display: 'flex', gap: 'var(--s-2)', flexWrap: 'wrap' } },
          h('a', { class: 'btn btn--primary btn--sm', href: `#/checkout?plano=${intentPlan}&ciclo=${intentCycle}` }, 'Concluir contratação'),
          h('button', {
            class: 'btn btn--tertiary btn--sm',
            onClick: () => {
              try {
                localStorage.removeItem('emerald.intent.plan');
                localStorage.removeItem('emerald.intent.cycle');
              } catch (_) {}
              renderDashboard(root, { user });
            }
          }, 'Agora não')
        )
      );
    }
  } catch (_) {}

  const [{ data: bookings }, { data: orders }] = await Promise.all([
    sb.from('bookings').select().limit(100),
    sb.from('orders').select().limit(100),
  ]);

  // Aniversariantes (best-effort)
  let birthdays = [];
  try {
    const { data: bd } = await sb.rpc('get_birthdays_today');
    if (bd && Array.isArray(bd.birthdays)) birthdays = bd.birthdays;
  } catch (_) { /* silencioso */ }

  const today = new Date().toISOString().slice(0, 10);
  const todayBookings = (bookings || []).filter(b => (b.starts_at || '').startsWith(today));
  const revenue = (orders || []).filter(o => o.status === 'closed').reduce((s, o) => s + Number(o.total || 0), 0);
  const ticket = (orders || []).length ? revenue / orders.length : 0;

  const bookingUrl = publicBookingUrl(tenant.slug);

  const linkCard = h('div', { class: 'card', style: { marginBottom: 'var(--s-5)' } },
    h('div', { style: { fontSize: 'var(--fs-sm)', fontWeight: 600, color: 'var(--salon-muted)', marginBottom: 'var(--s-2)' } }, 'SEU LINK PÚBLICO DE AGENDAMENTO'),
    h('div', { style: { display: 'flex', gap: 'var(--s-2)', alignItems: 'center', flexWrap: 'wrap' } },
            h('code', { style: { background: 'var(--surface-secondary)', color: 'var(--salon-ink)', padding: 'var(--s-2) var(--s-3)', borderRadius: 'var(--r-md)', fontSize: '13px', wordBreak: 'break-all', flex: '1 1 320px' } }, bookingUrl),
      h('button', {
        class: 'btn btn--secondary btn--sm', onClick: async () => {
          try { await navigator.clipboard.writeText(bookingUrl); toastSuccess('Link copiado.'); }
          catch { toastError('Não foi possível copiar.'); }
        }
      }, 'Copiar'),
      h('a', { class: 'btn btn--primary btn--sm', href: `#/agendar/${tenant.slug}`, target: '_blank' }, 'Abrir')
    )
  );

  const kpis = h('div', { class: 'grid grid--kpi' },
    kpi('Faturamento do dia', currency(revenue), `${todayBookings.length} agendamentos hoje`),
    kpi('Atendimentos', String((orders || []).length), 'comandas registradas'),
    kpi('Ticket médio', currency(ticket), 'por comanda'),
    kpi('Ocupação', '—', 'disponível após configurar escalas'),
  );

  const opCard = h('div', {
    class: 'card',
    style: { marginBottom: 'var(--s-5)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--s-4)', flexWrap: 'wrap' }
  },
    h('div', {},
      h('h3', { style: { marginBottom: 'var(--s-1)' } }, 'Modo Operacional'),
      h('p', { style: { margin: 0, fontSize: 'var(--fs-sm)', color: 'var(--salon-muted)' } },
        'Exiba a agenda do dia em uma tela compartilhada, sem valores financeiros.')
    ),
    h('a', { class: 'btn btn--primary', href: '#/app/operacional' }, 'Abrir tela operacional')
  );

  if (!canOperational) opCard.style.display = 'none';

  const birthdaysCard = birthdays.length
    ? h('div', { class: 'card card--birthdays', style: { marginBottom: 'var(--s-5)' } },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 'var(--s-2)', marginBottom: 'var(--s-3)' } },
          h('span', { style: { fontSize: '22px' } }, '🎂'),
          h('h3', { style: { margin: 0 } }, 'Aniversariantes de hoje'),
          h('span', { class: 'badge badge--confirmed', style: { marginLeft: 'auto' } },
            `${birthdays.length} cliente${birthdays.length > 1 ? 's' : ''}`)
        ),
        h('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--s-2)' } },
          birthdays.map(c => {
            const e164 = c.phone ? phoneE164BR(c.phone) : '';
            const waHref = e164
              ? `https://wa.me/${e164}?text=${encodeURIComponent(`Olá, ${c.name}! Feliz aniversário! 🎉`)}`
              : null;
            return h('div', { class: 'birthday-row' },
              h('div', { class: 'birthday-row__info' },
                h('strong', {}, c.name),
                c.marketing_consent
                  ? h('span', { class: 'badge badge--confirmed', style: { marginLeft: 'var(--s-2)' } }, 'Aceita contato')
                  : null
              ),
              h('div', { class: 'birthday-row__actions' },
                (waHref && c.marketing_consent)
                  ? h('a', { class: 'btn btn--secondary btn--sm', href: waHref, target: '_blank' }, 'Enviar parabéns')
                  : null,
                h('a', { class: 'btn btn--tertiary btn--sm', href: '#/app/clientes' }, 'Ver clientes')
              )
            );
          })
        )
      )
    : null;

  if (!canOperational && birthdaysCard) birthdaysCard.style.display = 'none';

  const content = (bookings && bookings.length)
    ? h('div', { class: 'card' }, h('h3', {}, 'Agenda do dia'), h('p', {}, `${todayBookings.length} agendamentos para hoje.`))
    : emptyState({
        title: 'Sem agendamentos ainda.',
        text: 'Compartilhe seu link público para que clientes reservem sozinhos, ou crie um agendamento manual.',
        ctaLabel: 'Ir para agenda', onCta: () => location.hash = '#/app/agenda',
      });

    mount(app, appShell({
    active: 'dashboard', user, title: 'Painel',
    content: h('div', {}, intentBanner, birthdaysCard, linkCard, kpis, opCard, h('div', { style: { marginTop: 'var(--s-5)' } }, content)),
  }));
}

function kpi(label, value, meta) {
  return h('div', { class: 'card card--kpi' },
    h('div', { class: 'card__label' }, label),
    h('div', { class: 'card__value' }, value),
    h('div', { class: 'card__meta' }, meta)
  );
}