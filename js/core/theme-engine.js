// js/core/theme-engine.js
// Motor central do Emerald Studio.
// Responsável por carregar a aparência do tenant autenticado, aplicar/remover
// CSS custom properties no documentElement, carregar fontes alternativas e limpar
// no logout / ao sair das rotas admin.
//
// Regra de escopo: o tema do tenant só se aplica em rotas #/app/*.
// Páginas públicas (home, planos, checkout, agendamento, legal) permanecem
// sempre com o tema do produto Emerald Salon.

import { getSupabase } from './supabase.js';
import { authStore } from './auth.js';
import { THEMES, FONTS, getThemeById } from '../config/themes.js';

// ==================== Estado em memória ====================
let _current = null;           // aparência atualmente aplicada (normalizada)
let _currentTenantId = null;
let _applied = false;
let _lastFontsUrl = null;
let _lastUserId = null;
let _hashListenerInstalled = false;

// ==================== Helpers de cor ====================
function hexToRgb(hex) {
  const h = String(hex).replace('#', '');
  if (h.length !== 6) return { r: 0, g: 0, b: 0 };
  const n = parseInt(h, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}
function rgbToHex(r, g, b) {
  const toHex = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return '#' + toHex(r) + toHex(g) + toHex(b);
}
function mixHex(hex, target, weight) {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return hex;
  const c = hexToRgb(hex);
  const t = target === 'light' ? { r: 255, g: 255, b: 255 } : { r: 0, g: 0, b: 0 };
  return rgbToHex(
    c.r + (t.r - c.r) * weight,
    c.g + (t.g - c.g) * weight,
    c.b + (t.b - c.b) * weight
  );
}

// ==================== Validação ====================
function isHex(s) { return typeof s === 'string' && /^#[0-9a-fA-F]{6}$/.test(s); }

function sanitizeColors(colors) {
  const out = {};
  if (!colors || typeof colors !== 'object') return out;
  for (const k of ['primary','secondary','accent','background','surface','text','border']) {
    if (isHex(colors[k])) out[k] = colors[k];
  }
  return out;
}

function normalizeAppearance(input) {
  if (!input || typeof input !== 'object') return null;
  const presetId = typeof input.preset === 'string' ? input.preset : 'emerald-original';
  const isCustom = presetId === 'custom';
  const preset = isCustom ? null : getThemeById(presetId);
  const baseColors = isCustom ? THEMES[0].colors : preset.colors;
  const colors = { ...baseColors, ...sanitizeColors(input.colors) };

  const typography = input.typography && typeof input.typography === 'object'
    ? {
        sans: FONTS[input.typography.sans] ? input.typography.sans : 'plus-jakarta-sans',
        display: FONTS[input.typography.display] ? input.typography.display : 'fraunces',
      }
    : { sans: 'plus-jakarta-sans', display: 'fraunces' };

  return {
    preset: presetId,
    colors,
    typography,
    textures: input.textures || {},
    branding: input.branding || {},
    operational: input.operational || {},
  };
}

// ==================== Aplicação CSS ====================
function applyColors(colors, mode) {
  const el = document.documentElement;
  const primary = colors.primary || '#286354';
  const primary2 = mixHex(primary, 'light', 0.15);
  const primaryDeep = mixHex(primary, 'dark', 0.15);

  el.style.setProperty('--tenant-primary', primary);
  el.style.setProperty('--tenant-primary-2', primary2);
  el.style.setProperty('--tenant-primary-deep', primaryDeep);
  el.style.setProperty('--tenant-secondary', colors.secondary || '#A9BDAF');
  el.style.setProperty('--tenant-accent', colors.accent || '#C9AE8B');
  el.style.setProperty('--tenant-background', colors.background || '#F8F5F0');
  el.style.setProperty('--tenant-surface', colors.surface || '#FFFFFF');
  el.style.setProperty('--tenant-text', colors.text || '#333632');
  el.style.setProperty('--tenant-border', colors.border || '#E6DFD5');

  if (mode === 'dark') {
    el.style.setProperty('--surface-glass', 'rgba(26, 46, 38, .72)');
    el.style.setProperty('--surface-glass-strong', 'rgba(26, 46, 38, .86)');
    el.style.setProperty('--surface-border', 'rgba(255,255,255,.14)');
    el.style.setProperty('--surface-soft', '#1F332B');
    el.style.setProperty('--n-50', '#1F332B');
    el.style.setProperty('--n-100', '#243C32');
  } else {
    el.style.removeProperty('--surface-glass');
    el.style.removeProperty('--surface-glass-strong');
    el.style.removeProperty('--surface-border');
    el.style.removeProperty('--surface-soft');
    el.style.removeProperty('--n-50');
    el.style.removeProperty('--n-100');
  }
}

function applyFonts(typography) {
  const el = document.documentElement;
  const sans = FONTS[typography.sans] || FONTS['plus-jakarta-sans'];
  const display = FONTS[typography.display] || FONTS['fraunces'];
  el.style.setProperty('--font-sans', sans.family);
  el.style.setProperty('--font-display', display.family);

  const needs = [];
  if (typography.sans === 'manrope') needs.push('Manrope:wght@400;500;600;700;800');
  if (typography.display === 'instrument-serif') needs.push('Instrument+Serif:ital@0;1');

  if (needs.length) {
    const url = `https://fonts.googleapis.com/css2?family=${needs.join('&family=')}&display=swap`;
    if (_lastFontsUrl !== url) {
      document.querySelectorAll('link[data-tenant-fonts]').forEach(n => n.remove());
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = url;
      link.dataset.tenantFonts = 'true';
      document.head.appendChild(link);
      _lastFontsUrl = url;
    }
  } else if (_lastFontsUrl) {
    document.querySelectorAll('link[data-tenant-fonts]').forEach(n => n.remove());
    _lastFontsUrl = null;
  }
}

function applyAppearance(appearance) {
  if (!appearance) { clearAppearance(); return; }
  const normalized = normalizeAppearance(appearance);
  if (!normalized) { clearAppearance(); return; }

  const preset = getThemeById(normalized.preset);
  applyColors(normalized.colors, preset.mode || 'light');
  applyFonts(normalized.typography);

  _current = normalized;
  _applied = true;
  window.dispatchEvent(new CustomEvent('emerald:appearance-applied', { detail: normalized }));
}

function clearAppearance() {
  const el = document.documentElement;
  [
    '--tenant-primary','--tenant-primary-2','--tenant-primary-deep',
    '--tenant-secondary','--tenant-accent','--tenant-background',
    '--tenant-surface','--tenant-text','--tenant-border',
    '--surface-glass','--surface-glass-strong','--surface-border',
    '--surface-soft','--n-50','--n-100',
    '--font-sans','--font-display',
  ].forEach(v => el.style.removeProperty(v));

  document.querySelectorAll('link[data-tenant-fonts]').forEach(n => n.remove());
  _lastFontsUrl = null;
  _current = null;
  _applied = false;
  window.dispatchEvent(new CustomEvent('emerald:appearance-cleared'));
}

// ==================== Carregamento ====================
async function fetchAppearanceForUser(userId) {
  const sb = getSupabase();
  const { data, error } = await sb.from('tenants')
    .select('id, settings')
    .eq('owner_id', userId)
    .limit(1);
  if (error) return null;
  const tenant = data?.[0];
  if (!tenant) return null;
  return { tenantId: tenant.id, appearance: tenant.settings?.appearance || null };
}

async function loadAndApply(userId) {
  try {
    const res = await fetchAppearanceForUser(userId);
    if (!res || !res.appearance) { clearAppearance(); return; }
    _currentTenantId = res.tenantId;
    applyAppearance(res.appearance);
  } catch (e) {
    console.warn('[theme-engine] falha ao carregar aparência:', e);
    clearAppearance();
  }
}

// ==================== Sincronização rota × tema ====================
function isAdminRoute() {
  return location.hash.startsWith('#/app/');
}

function syncWithRoute() {
  const u = authStore.get()?.user;
  if (!u) { clearAppearance(); return; }
  if (isAdminRoute()) {
    if (!_applied || _lastUserId !== u.id) {
      _lastUserId = u.id;
      loadAndApply(u.id);
    }
  } else {
    clearAppearance();
  }
}

// ==================== API pública ====================
export function getCurrentAppearance() { return _current; }
export function getCurrentTenantId() { return _currentTenantId; }
export function isApplied() { return _applied; }
export function applyAppearanceNow(appearance) { applyAppearance(appearance); }
export function clearAppearanceNow() { clearAppearance(); }

export function initThemeEngine() {
  if (_hashListenerInstalled) return;
  _hashListenerInstalled = true;

  window.addEventListener('hashchange', syncWithRoute);

  authStore.subscribe((state) => {
    const userId = state?.user?.id || null;
    if (!userId) {
      _lastUserId = null;
      clearAppearance();
    } else if (userId !== _lastUserId) {
      _lastUserId = userId;
      syncWithRoute();
    }
  });

  syncWithRoute();
}