// js/services/appearance.js
// Persistência e validação da aparência do tenant.
// A aplicação visual é delegada ao theme-engine.

import { getSupabase } from '../core/supabase.js';
import { THEMES, CUSTOM_BASE_ID, getThemeById, FONTS } from '../config/themes.js';
import { applyAppearanceNow, clearAppearanceNow } from '../core/theme-engine.js';

export const DEFAULT_APPEARANCE = {
  preset: 'emerald-signature',
  colors: { ...THEMES[0].colors },
  typography: { sans: 'plus-jakarta-sans', display: 'fraunces' },
  textures: { headings: null, buttons: null, surfaces: null, background: null },
  branding: { displayName: '', logoUrl: null, symbolUrl: null, logoDarkUrl: null },
  operational: {
    background: { type: 'solid', url: null, textureId: null, overlay: 0.35 },
    watermark: { enabled: false, url: null, opacity: 0.05, size: 'md', position: 'bottom-right' },
  },
};

export function getDefaultAppearance() {
  return JSON.parse(JSON.stringify(DEFAULT_APPEARANCE));
}

function isHex(s) { return typeof s === 'string' && /^#[0-9a-fA-F]{6}$/.test(s); }

export function validateAppearance(input) {
  if (!input || typeof input !== 'object') throw new Error('Aparência inválida.');

  const mappedId = input.preset === 'custom' ? 'custom' : (THEMES.find(t => t.id === input.preset)?.id || getThemeById(input.preset).id);
  const presetId = mappedId;

  const baseColors = presetId === 'custom'
    ? getThemeById(CUSTOM_BASE_ID).colors
    : getThemeById(presetId).colors;

  const colors = { ...baseColors };
  if (input.colors && typeof input.colors === 'object') {
    for (const k of ['primary','secondary','accent','background','surface','text','border']) {
      if (isHex(input.colors[k])) colors[k] = input.colors[k];
    }
  }

  const typography = {
    sans: FONTS[input.typography?.sans] ? input.typography.sans : 'plus-jakarta-sans',
    display: FONTS[input.typography?.display] ? input.typography.display : 'fraunces',
  };

  const textures = (input.textures && typeof input.textures === 'object') ? input.textures : {};

  const branding = {
    displayName: typeof input.branding?.displayName === 'string'
      ? input.branding.displayName.trim().slice(0, 80) : '',
    logoUrl: typeof input.branding?.logoUrl === 'string' ? input.branding.logoUrl : null,
    symbolUrl: typeof input.branding?.symbolUrl === 'string' ? input.branding.symbolUrl : null,
    logoDarkUrl: typeof input.branding?.logoDarkUrl === 'string' ? input.branding.logoDarkUrl : null,
  };

  const op = input.operational || {};
  const operational = {
    background: {
      type: ['solid','texture','abstract','custom'].includes(op.background?.type)
        ? op.background.type : 'solid',
      url: typeof op.background?.url === 'string' ? op.background.url : null,
      textureId: typeof op.background?.textureId === 'string' ? op.background.textureId : null,
      overlay: typeof op.background?.overlay === 'number'
        ? Math.max(0, Math.min(1, op.background.overlay)) : 0.35,
    },
    watermark: {
      enabled: !!op.watermark?.enabled,
      url: typeof op.watermark?.url === 'string' ? op.watermark.url : null,
      opacity: typeof op.watermark?.opacity === 'number'
        ? Math.max(0.02, Math.min(0.15, op.watermark.opacity)) : 0.05,
      size: ['sm','md','lg'].includes(op.watermark?.size) ? op.watermark.size : 'md',
      position: ['top-left','top-right','bottom-left','bottom-right','center'].includes(op.watermark?.position)
        ? op.watermark.position : 'bottom-right',
    },
  };

  return { preset: presetId, colors, typography, textures, branding, operational };
}

export async function fetchAppearance(tenantId) {
  const sb = getSupabase();
  const { data, error } = await sb.from('tenants').select('settings').eq('id', tenantId).limit(1);
  if (error) throw new Error(error.message);
  return data?.[0]?.settings?.appearance || null;
}

export async function saveAppearance(tenantId, appearance) {
  const sb = getSupabase();
  const validated = validateAppearance(appearance);

  const { data, error: readErr } = await sb.from('tenants').select('settings').eq('id', tenantId).limit(1);
  if (readErr) throw new Error(readErr.message);
  const existingSettings = data?.[0]?.settings || {};

  const newSettings = { ...existingSettings, appearance: validated };
  const { error: writeErr } = await sb.from('tenants').update({ settings: newSettings }).eq('id', tenantId);
  if (writeErr) throw new Error(writeErr.message);

  applyAppearanceNow(validated);
  return validated;
}

export async function resetAppearance(tenantId) {
  const sb = getSupabase();
  const { data, error: readErr } = await sb.from('tenants').select('settings').eq('id', tenantId).limit(1);
  if (readErr) throw new Error(readErr.message);
  const existingSettings = data?.[0]?.settings || {};

  const newSettings = { ...existingSettings };
  delete newSettings.appearance;
  const { error: writeErr } = await sb.from('tenants').update({ settings: newSettings }).eq('id', tenantId);
  if (writeErr) throw new Error(writeErr.message);

  clearAppearanceNow();
}