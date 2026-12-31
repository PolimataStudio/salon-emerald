import { h } from '../../utils/dom.js';
import { signOut } from '../../core/auth.js';
import { navigate } from '../../router.js';
import { getSupabase, isMock } from '../../core/supabase.js';
import { getCurrentAppearance } from '../../core/theme-engine.js';
import { loadPlanContext } from '../../core/plan-guard.js';

const NAV = [
  { key:'dashboard',    label:'Painel',           href:'#/app/dashboard',    icon:'dashboard' },
  { key:'operational',  label:'Modo Operacional', href:'#/app/operacional',  icon:'monitor' },
  { key:'agenda',       label:'Agenda',           href:'#/app/agenda',       icon:'calendar' },
  { key:'clients',      label:'Clientes',         href:'#/app/clientes',     icon:'users' },
  { key:'professionals',label:'Profissionais',    href:'#/app/profissionais',icon:'scissors' },
  { key:'services',     label:'Serviços',         href:'#/app/servicos',     icon:'tag' },
  { key:'orders',       label:'Atendimentos',     href:'#/app/atendimentos', icon:'receipt' },
  { key:'cash',         label:'Caixa',            href:'#/app/caixa',        icon:'wallet' },
  { key:'commissions',  label:'Comissões',        href:'#/app/comissoes',    icon:'percent' },
  { key:'reports',      label:'Relatórios',       href:'#/app/relatorios',   icon:'chart' },
  { key:'subscription', label:'Minha assinatura', href:'#/app/assinatura',   icon:'card' },
  { key:'settings',     label:'Configurações',    href:'#/app/configuracoes',icon:'settings' },
];

const ICONS = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4L8.12 15.88M14.47 14.48L20 20M8.12 8.12L12 12"/>',
  tag: '<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><circle cx="7" cy="7" r="1.5"/>',
  receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1z"/><path d="M8 7h8M8 11h8M8 15h5"/>',
  wallet: '<path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/>',
  percent: '<path d="M19 5L5 19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
  chart: '<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  x: '<path d="M18 6L6 18M6 6l12 12"/>',
};

const MOBILE_KEYS = ['dashboard', 'agenda', 'orders', 'clients'];

const BADGE_STYLE = {
  marginBottom: 'var(--s-2)',
  padding: '3px 9px',
  borderRadius: 'var(--r-pill)',
  fontSize: '10px',
  fontWeight: 800,
  display: 'inline-flex',
  alignItems: 'center',
  gap: '5px',
  textTransform: 'uppercase',
  letterSpacing: '.06em',
  lineHeight: 1.4,
};

function badge(text, kind) {
  if (kind === 'trial') {
    return h('div', {
      class: 'badge badge--brand',
      style: { ...BADGE_STYLE, border: '1px solid rgba(201,174,139,.45)' }
    }, text);
  }
  if (kind === 'expired') {
    return h('div', { class: 'badge badge--cancelled', style: BADGE_STYLE }, text);
  }
  return h('div', { class: 'badge badge--pending', style: BADGE_STYLE }, text);
}

function iconSvg(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ''}</svg>`;
}

const PRODUCT_LOGO = './assets/logo/salon-emerald.svg';
const PRODUCT_NAME = 'Emerald Salon';

export function appShell({ active, user, title, content, actions }) {
  const handleSignOut = async () => { await signOut(); navigate('/'); };

  // ==================== Brand (tenant ou produto) ====================
  const appearance = getCurrentAppearance();
  const brand = appearance?.branding || {};
  const customLogo = brand.logoDarkUrl || brand.logoUrl || brand.symbolUrl || null;
  const logoSrc = customLogo || PRODUCT_LOGO;
  const brandName = brand.displayName || PRODUCT_NAME;

  const imgAttrs = { src: logoSrc, alt: '' };
  if (customLogo) {
    imgAttrs.style = {
      height: '32px', width: 'auto', maxWidth: '120px',
      objectFit: 'contain', objectPosition: 'left center', borderRadius: '4px',
    };
    imgAttrs.onError = (e) => {
      const t = e.target;
      if (t.src && !t.src.endsWith('salon-emerald.svg')) {
        t.src = PRODUCT_LOGO;
        t.style.cssText = '';
      }
    };
  }
  const strongAttrs = {};
  if (customLogo) {
    strongAttrs.style = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '120px' };
  }

  // ==================== Sidebar ====================
  const nav = h('nav', { class:'sidebar__nav', 'aria-label':'Navegação principal' },
    NAV.map(item => h('a', {
      class: `nav-item ${item.key === active ? 'is-active' : ''}`,
      href: item.href,
      'aria-current': item.key === active ? 'page' : null,
      'data-nav-key': item.key,
    },
      h('span', { 'aria-hidden':'true', html: iconSvg(item.icon) }),
      h('span', {}, item.label)
    ))
  );

  const sidebarFoot = h('div', { class:'sidebar__foot' },
    h('div', { style:{ marginBottom:'var(--s-2)', opacity:.75, wordBreak:'break-all' } }, user?.email || ''),
    h('button', {
      class:'btn btn--tertiary btn--sm',
      style:{ color:'#fff', padding:0, height:'auto' },
      onClick: handleSignOut
    }, 'Sair')
  );

  const sidebar = h('aside', { class:'sidebar' },
    h('a', { class:'sidebar__brand', href:'#/app/dashboard' },
      h('img', imgAttrs),
      h('strong', strongAttrs, brandName)
    ),
    nav,
    sidebarFoot
  );

  // ==================== Drawer mobile ====================
  const drawerOverlay = h('div', {
    class:'mobile-drawer-overlay',
    id:'mobile-drawer-overlay',
    onClick: () => closeDrawer()
  });

  const drawerCloseBtn = h('button', {
    class:'mobile-drawer__close',
    type:'button',
    'aria-label':'Fechar menu',
    onClick: () => closeDrawer()
  }, h('span', { 'aria-hidden':'true', html: iconSvg('x') }));

  const drawerNav = h('nav', {
    class:'mobile-drawer__nav',
    'aria-label':'Menu principal'
  },
    NAV.map(item => h('a', {
      class: `mobile-drawer__item ${item.key === active ? 'is-active' : ''}`,
      href: item.href,
      'aria-current': item.key === active ? 'page' : null,
      'data-nav-key': item.key,
      onClick: () => closeDrawer()
    },
      h('span', { 'aria-hidden':'true', html: iconSvg(item.icon) }),
      h('span', {}, item.label)
    ))
  );

  const drawerFoot = h('div', { class:'mobile-drawer__foot' },
    h('div', { style:{ marginBottom:'var(--s-2)', opacity:.75, wordBreak:'break-all', fontSize:'11px' } }, user?.email || ''),
    h('button', {
      class:'btn btn--tertiary btn--sm',
      style:{ color:'#fff', padding:0, height:'auto' },
      onClick: handleSignOut
    }, 'Sair')
  );

  const drawer = h('aside', {
    class:'mobile-drawer',
    id:'mobile-drawer',
    'aria-hidden':'true',
    'aria-label':'Menu principal'
  },
    h('div', { class:'mobile-drawer__head' },
      h('a', { class:'mobile-drawer__brand', href:'#/app/dashboard', onClick: () => closeDrawer() },
        h('img', { src: logoSrc, alt: '' }),
        h('strong', {}, brandName)
      ),
      drawerCloseBtn
    ),
    drawerNav,
    drawerFoot
  );

  // ==================== Hamburger ====================
  const hamburgerBtn = h('button', {
    class:'hamburger-btn',
    type:'button',
    'aria-label':'Abrir menu',
    'aria-expanded':'false',
    'aria-controls':'mobile-drawer',
    onClick: () => openDrawer()
  }, h('span', { 'aria-hidden':'true', html: iconSvg('menu') }));

  function openDrawer() {
    drawerOverlay.classList.add('is-open');
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    hamburgerBtn.setAttribute('aria-expanded', 'true');
    document.body.classList.add('is-drawer-open');
    requestAnimationFrame(() => drawerCloseBtn.focus());
  }
  function closeDrawer() {
    if (!drawer.classList.contains('is-open')) return;
    drawerOverlay.classList.remove('is-open');
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    hamburgerBtn.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('is-drawer-open');
    if (hamburgerBtn.isConnected) hamburgerBtn.focus();
  }

  // Fecha com ESC (defensivo contra drawer desconectado após troca de rota)
  const onKeyDown = (e) => {
    if (!drawer.isConnected) return;
    if (e.key === 'Escape' && drawer.classList.contains('is-open')) closeDrawer();
  };
  document.addEventListener('keydown', onKeyDown);

  // Fecha em qualquer mudança de rota
  const onHashChange = () => {
    if (!drawer.isConnected) return;
    if (drawer.classList.contains('is-open')) closeDrawer();
  };
  window.addEventListener('hashchange', onHashChange);

  // ==================== Header + Main + Mobile nav ====================
  const header = h('header', { class:'app-header' },
    hamburgerBtn,
    h('h1', {}, title || ''),
    h('div', { style:{ display:'flex', gap:'var(--s-2)', alignItems:'center' } }, actions || null)
  );

  const main = h('main', { class:'app-content' }, content);

  const mobileNav = h('nav', { class:'mobile-nav', 'aria-label':'Navegação móvel' },
    MOBILE_KEYS.map(key => {
      const item = NAV.find(n => n.key === key);
      if (!item) return null;
      return h('a', {
        class: item.key === active ? 'is-active' : '',
        href: item.href,
        'data-nav-key': item.key
      },
        h('span', { 'aria-hidden':'true', html: iconSvg(item.icon) }),
        h('span', {}, item.label)
      );
    })
  );

  const root = h('div', { class:'app-shell' },
    sidebar,
    h('div', { class:'app-main' }, header, main),
    mobileNav,
    drawerOverlay,
    drawer
  );

  // ==================== Badge (demo / trial / expirado) em ambos os pés ====================
  if (isMock()) {
    sidebarFoot.insertBefore(badge('Modo demo', 'pending'), sidebarFoot.firstChild);
    drawerFoot.insertBefore(badge('Modo demo', 'pending'), drawerFoot.firstChild);
  } else {
    resolveBadge()
      .then(b => {
        if (!b) return;
        sidebarFoot.insertBefore(b.cloneNode(true), sidebarFoot.firstChild);
        drawerFoot.insertBefore(b.cloneNode(true), drawerFoot.firstChild);
      })
      .catch(() => {});
  }

  // ==================== Filtro de plano (cobre sidebar, mobile-nav e drawer) ====================
  loadPlanContext(user).then(ctx => {
    if (!ctx) return;
    const allowed = new Set(ctx.features);
    root.querySelectorAll('a[data-nav-key]').forEach(a => {
      const k = a.getAttribute('data-nav-key');
      if (!allowed.has(k)) a.style.display = 'none';
    });
  }).catch(() => {});

  return root;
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
      if (msLeft <= 0) return badge('Teste expirado', 'expired');
      const hrs = Math.ceil(msLeft / (60 * 60 * 1000));
      return badge(`Teste · ${hrs}h`, 'trial');
    }
    return badge('Assinatura inativa', 'expired');
  } catch (_) {
    return null;
  }
}