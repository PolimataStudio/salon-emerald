import { h } from '../../utils/dom.js';
import { signOut } from '../../core/auth.js';
import { navigate } from '../../router.js';
import { getSupabase, isMock } from '../../core/supabase.js';

const NAV = [
  { key:'dashboard', label:'Painel', href:'#/app/dashboard', icon:'grid' },
  { key:'operational', label:'Modo Operacional', href:'#/app/operacional', icon:'monitor' },
  { key:'agenda', label:'Agenda', href:'#/app/agenda', icon:'calendar' },
  { key:'clients', label:'Clientes', href:'#/app/clientes', icon:'users' },
  { key:'professionals', label:'Profissionais', href:'#/app/profissionais', icon:'scissors' },
  { key:'services', label:'Serviços', href:'#/app/servicos', icon:'tag' },
  { key:'orders', label:'Atendimentos', href:'#/app/atendimentos', icon:'receipt' },
  { key:'cash', label:'Caixa', href:'#/app/caixa', icon:'wallet' },
  { key:'commissions', label:'Comissões', href:'#/app/comissoes', icon:'percent' },
  { key:'reports', label:'Relatórios', href:'#/app/relatorios', icon:'chart' },
  { key:'settings', label:'Configurações', href:'#/app/configuracoes', icon:'settings' },
  { key:'subscription', label:'Minha assinatura', href:'#/app/assinatura', icon:'card' },
];

const ICONS = {
  grid: '<path d="M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z"/>',
  monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4L8.12 15.88M14.47 14.48L20 20M8.12 8.12L12 12"/>',
  tag: '<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><circle cx="7" cy="7" r="1.5"/>',
  receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1z"/><path d="M8 7h8M8 11h8M8 15h5"/>',
  wallet: '<path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/>',
  percent: '<path d="M19 5L5 19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
  chart: '<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
};

const BADGE_BASE = {
  marginBottom: 'var(--s-2)',
  padding: '2px 8px',
  borderRadius: 'var(--r-pill)',
  fontSize: '11px',
  fontWeight: 700,
  display: 'inline-block',
  textTransform: 'uppercase',
  letterSpacing: '.04em',
};

function badge(text, bg, color) {
  return h('div', { style: { ...BADGE_BASE, background: bg, color } }, text);
}

export function appShell({ active, user, title, content, actions }) {
  const nav = h('nav', { class:'sidebar__nav', 'aria-label':'Navegação principal' },
    NAV.map(item => h('a', {
      class: `nav-item ${item.key === active ? 'is-active' : ''}`,
      href: item.href,
    },
      h('span', { 'aria-hidden':'true', html:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[item.icon]}</svg>` }),
      h('span', {}, item.label)
    ))
  );

  // Rodapé do sidebar: criado sincronamente com email + Sair.
  // O badge é inserido na posição inicial (antes do email):
  //   - Modo demo: síncrono (isMock())
  //   - Trial/inativo em produção: assíncrono (resolveBadge())
  const foot = h('div', { class:'sidebar__foot' },
    h('div', { style:{ marginBottom:'var(--s-2)' } }, user?.email || ''),
    h('button', {
      class:'btn btn--tertiary btn--sm',
      style:{ color:'#fff', padding:0 },
      onClick: async () => { await signOut(); navigate('/'); }
    }, 'Sair')
  );

  if (isMock()) {
    foot.insertBefore(badge('Modo demo', '#FCF2DC', '#8A5A0F'), foot.firstChild);
  } else {
    resolveBadge()
      .then(b => { if (b) foot.insertBefore(b, foot.firstChild); })
      .catch(() => {});
  }

  const sidebar = h('aside', { class:'sidebar' },
    h('a', { class:'sidebar__brand', href:'#/app/dashboard' },
      h('img', { src:'./assets/logo/salon-emerald.svg', alt:'' }),
      h('strong', {}, 'Salão Emerald')
    ),
    nav,
    foot
  );

  const header = h('header', { class:'app-header' },
    h('h1', {}, title || ''),
    h('div', { style:{ display:'flex', gap:'var(--s-2)' } }, actions || null)
  );

  const main = h('main', { class:'app-content' }, content);

  const mobileNav = h('nav', { class:'mobile-nav', 'aria-label':'Navegação móvel' },
    NAV.slice(0,4).map(item => h('a', { class: item.key === active ? 'is-active' : '', href:item.href },
      h('span', { 'aria-hidden':'true', html:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[item.icon]}</svg>` }),
      h('span', {}, item.label)
    ))
  );

  return h('div', { class:'app-shell' }, sidebar, h('div', { class:'app-main' }, header, main), mobileNav);
}

async function resolveBadge() {
  try {
    const sb = getSupabase();
    const { data: tenants } = await sb.from('tenants').select();
    const tenant = tenants?.[0];
    if (!tenant) return null;
    const status = tenant.subscription_status || 'active';
    if (status === 'active') return null;
    if (status === 'trial') {
      if (!tenant.trial_ends_at) return null;
      const msLeft = new Date(tenant.trial_ends_at).getTime() - Date.now();
      if (msLeft <= 0) return badge('Teste expirado', '#FDECEA', '#B42318');
      const hrs = Math.ceil(msLeft / (60 * 60 * 1000));
      return badge(`Teste · ${hrs}h`, '#E0ECF7', '#1E4F7A');
    }
    return badge('Inativo', '#FDECEA', '#B42318');
  } catch (e) {
    return null;
  }
}