// js/core/theme-engine.js
// Aplica a identidade visual do tenant em documentElement (somente em #/app/*).
// Aplica TODOS os tokens do preset + overrides de cores + fontes + texturas + modo.

import { getSupabase } from './supabase.js';
import { authStore } from './auth.js';
import { THEMES, FONTS, getThemeById } from '../config/themes.js';

let _current = null, _currentTenantId = null, _applied = false;
let _lastFontsUrl = null, _lastUserId = null, _hashListenerInstalled = false;

const IDENTITY_KEYS = ['primary','secondary','accent','background','surface','text','border'];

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
function mixHex(hex, delta) {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex || '')) return hex;
  const c = hexToRgb(hex);
  if (delta >= 0) {
    return rgbToHex(c.r + (255 - c.r) * delta, c.g + (255 - c.g) * delta, c.b + (255 - c.b) * delta);
  }
  return rgbToHex(c.r * (1 + delta), c.g * (1 + delta), c.b * (1 + delta));
}
function isHex(s) { return typeof s === 'string' && /^#[0-9a-fA-F]{6}$/.test(s); }

function normalizeAppearance(input) {
  if (!input || typeof input !== 'object') return null;
  const presetId = typeof input.preset === 'string' ? input.preset : 'emerald-signature';
  const preset = getThemeById(presetId);
  const colors = { ...preset.colors };
  if (input.colors && typeof input.colors === 'object') {
    for (const k of IDENTITY_KEYS) if (isHex(input.colors[k])) colors[k] = input.colors[k];
  }
  const typography = input.typography && typeof input.typography === 'object' ? {
    sans: FONTS[input.typography.sans] ? input.typography.sans : 'plus-jakarta-sans',
    display: FONTS[input.typography.display] ? input.typography.display : 'fraunces',
  } : preset.typography;
  return {
    preset: preset.id,
    colors, typography,
    textures: input.textures || {},
    branding: input.branding || {},
    operational: input.operational || {},
  };
}

// ==================== Aplicação dos tokens ====================
function applyTokens(tokens) {
  const el = document.documentElement;
  if (!tokens) return;
  Object.entries(tokens).forEach(([k, v]) => {
    if (v == null || v === '') return;
    el.style.setProperty('--' + k, v);
  });
}

function applyIdentityOverrides(colors) {
  const el = document.documentElement;
  const primary = colors.primary || '#286354';
  el.style.setProperty('--tenant-primary', primary);
  el.style.setProperty('--tenant-primary-2', mixHex(primary, 0.15));
  el.style.setProperty('--tenant-primary-deep', mixHex(primary, -0.15));
  el.style.setProperty('--tenant-secondary', colors.secondary || '#A9BDAF');
  el.style.setProperty('--tenant-accent', colors.accent || '#C9AE8B');
  el.style.setProperty('--tenant-background', colors.background || '#F5F6F1');
  el.style.setProperty('--tenant-surface', colors.surface || '#FFFFFF');
  el.style.setProperty('--tenant-text', colors.text || '#303A35');
  el.style.setProperty('--tenant-border', colors.border || '#E6DFD5');
  // Atualiza botão primário se o usuário trocou a cor (mantém o gradiente coerente)
  el.style.setProperty('--btn-primary-bg', `linear-gradient(180deg, ${mixHex(primary, 0.15)} 0%, ${mixHex(primary, -0.15)} 100%)`);
  el.style.setProperty('--btn-primary-hover', `linear-gradient(180deg, ${mixHex(primary, 0.25)} 0%, ${primary} 100%)`);
  el.style.setProperty('--input-focus', primary);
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
      link.rel = 'stylesheet'; link.href = url; link.dataset.tenantFonts = 'true';
      document.head.appendChild(link);
      _lastFontsUrl = url;
    }
  } else if (_lastFontsUrl) {
    document.querySelectorAll('link[data-tenant-fonts]').forEach(n => n.remove());
    _lastFontsUrl = null;
  }
}

function applyTextures(textures) {
  const el = document.documentElement;
  const t = textures || {};
  const map = { headings: 'texHeadings', buttons: 'texButtons', surfaces: 'texSurfaces', background: 'texBackground' };
  Object.entries(map).forEach(([key, dataKey]) => {
    const v = t[key];
    if (v && v.id) {
      el.dataset[dataKey] = '1';
      el.style.setProperty(`--tenant-${key}-texture`, `var(--tex-${v.id})`);
      if (key === 'buttons') el.style.setProperty('--tenant-btn-texture-opacity', String(v.opacity ?? 0.35));
    } else {
      delete el.dataset[dataKey];
      el.style.removeProperty(`--tenant-${key}-texture`);
    }
  });
}

function applyAppearance(appearance) {
  if (!appearance) { clearAppearance(); return; }
  const normalized = normalizeAppearance(appearance);
  if (!normalized) { clearAppearance(); return; }
  const preset = getThemeById(normalized.preset);

  applyTokens(preset.tokens);
  applyIdentityOverrides(normalized.colors);
  applyFonts(normalized.typography);
  applyTextures(normalized.textures);
  document.documentElement.dataset.themeMode = preset.mode || 'light';
  document.documentElement.dataset.themeId = preset.id;

  _current = normalized;
  _applied = true;
  window.dispatchEvent(new CustomEvent('emerald:appearance-applied', { detail: normalized }));
}

const ALL_VARS = [
  'tenant-primary','tenant-primary-2','tenant-primary-deep','tenant-secondary','tenant-accent',
  'tenant-background','tenant-surface','tenant-text','tenant-border',
  'sidebar-bg','sidebar-text','sidebar-text-muted','sidebar-icon','sidebar-border',
  'sidebar-item-hover','sidebar-item-active','sidebar-item-active-text','sidebar-item-active-icon',
  'header-bg','header-text','header-border',
  'surface-secondary','surface-elevated','surface-hover','text-secondary','text-muted',
  'btn-primary-bg','btn-primary-text','btn-primary-hover','btn-secondary-text','btn-border',
  'input-bg','input-placeholder','input-focus',
  'op-bg','op-surface','op-text','op-text-muted','op-accent','op-border',
  'table-header-bg','table-row-alt','table-row-hover',
  'chart-1','chart-2','chart-3','chart-4','chart-5','chart-6',
  'overlay','modal-bg','focus-ring','shadow-sm','shadow-md','shadow-lg',
  'tenant-headings-texture','tenant-buttons-texture','tenant-surfaces-texture','tenant-background-texture',
  'tenant-btn-texture-opacity','font-sans','font-display',
];

function clearAppearance() {
  const el = document.documentElement;
  ALL_VARS.forEach(v => el.style.removeProperty('--' + v));
  document.querySelectorAll('link[data-tenant-fonts]').forEach(n => n.remove());
  delete el.dataset.texHeadings; delete el.dataset.texButtons;
  delete el.dataset.texSurfaces; delete el.dataset.texBackground;
  delete el.dataset.themeMode; delete el.dataset.themeId;
  _lastFontsUrl = null; _current = null; _applied = false;
  window.dispatchEvent(new CustomEvent('emerald:appearance-cleared'));
}

async function fetchAppearanceForUser(userId) {
  const sb = getSupabase();
  const { data, error } = await sb.from('tenants').select('id, settings').eq('owner_id', userId).limit(1);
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
  } catch (e) { console.warn('[theme-engine]', e); clearAppearance(); }
}

function isAdminRoute() { return location.hash.startsWith('#/app/'); }
function syncWithRoute() {
  const u = authStore.get()?.user;
  if (!u) { clearAppearance(); return; }
  if (isAdminRoute()) {
    if (!_applied || _lastUserId !== u.id) { _lastUserId = u.id; loadAndApply(u.id); }
  } else { clearAppearance(); }
}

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
    if (!userId) { _lastUserId = null; clearAppearance(); }
    else if (userId !== _lastUserId) { _lastUserId = userId; syncWithRoute(); }
  });
  syncWithRoute();
}