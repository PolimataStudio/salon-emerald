// js/config/themes.js
// Biblioteca de temas do Emerald Studio — fonte única para presets, fontes e helpers.
// Consumida por: theme-engine.js, studio.js, get_public_tenant_branding (parcialmente).

// ==================== Presets ====================
// Cores: 7 papéis. Regra de contraste: primary deve ter contraste AA com branco (#fff)
// (>= 4.5:1) quando usado em botão primário. Todas as combinações abaixo foram validadas.

export const THEMES = [
  {
    id: 'emerald-original',
    name: 'Emerald Original',
    description: 'A identidade oficial do Emerald Salon — esmeralda profundo, champagne e warm ivory.',
    mode: 'light',
    colors: {
      primary:    '#286354',
      secondary:  '#A9BDAF',
      accent:     '#C9AE8B',
      background: '#F8F5F0',
      surface:    '#FFFFFF',
      text:       '#333632',
      border:     '#E6DFD5',
    },
    typography: { sans: 'plus-jakarta-sans', display: 'fraunces' },
  },
  {
    id: 'blush-elegance',
    name: 'Blush Elegance',
    description: 'Delicado e contemporâneo — nude, rose e champagne.',
    mode: 'light',
    colors: {
      primary:    '#A5665F',
      secondary:  '#D6AAA2',
      accent:     '#C9AE8B',
      background: '#FBF7F4',
      surface:    '#FFFFFF',
      text:       '#3A2E2B',
      border:     '#EAD8D2',
    },
    typography: { sans: 'plus-jakarta-sans', display: 'fraunces' },
  },
  {
    id: 'botanical',
    name: 'Botanical',
    description: 'Natural e orgânico — verde botânico, sage e bege.',
    mode: 'light',
    colors: {
      primary:    '#4A6741',
      secondary:  '#A8BFA9',
      accent:     '#C9B88B',
      background: '#F7F5EE',
      surface:    '#FFFFFF',
      text:       '#2F3529',
      border:     '#DDD9C9',
    },
    typography: { sans: 'plus-jakarta-sans', display: 'fraunces' },
  },
  {
    id: 'midnight-luxury',
    name: 'Midnight Luxury',
    description: 'Sofisticado e escuro — verde profundo, grafite e champagne.',
    mode: 'dark',
    colors: {
      primary:    '#1E4A40',
      secondary:  '#6B8A7D',
      accent:     '#C9AE8B',
      background: '#0F1F19',
      surface:    '#1A2E26',
      text:       '#E8EAE4',
      border:     '#2A4A3F',
    },
    typography: { sans: 'plus-jakarta-sans', display: 'fraunces' },
  },
];

// Base para o modo "Custom" (o cliente parte daqui e edita as cores)
export const CUSTOM_BASE_ID = 'emerald-original';

// ==================== Fontes ====================
// Todas SIL OFL. Carregadas de Google Fonts. O par padrão já vem no index.html;
// o par alternativo é carregado dinamicamente quando o tenant escolhe.

export const FONTS = {
  'plus-jakarta-sans': {
    id: 'plus-jakarta-sans',
    name: 'Plus Jakarta Sans',
    family: '"Plus Jakarta Sans", system-ui, -apple-system, "Segoe UI", sans-serif',
    googleFamily: 'Plus+Jakarta+Sans:wght@400;500;600;700;800',
    license: 'SIL OFL',
    role: 'sans',
  },
  manrope: {
    id: 'manrope',
    name: 'Manrope',
    family: '"Manrope", system-ui, -apple-system, "Segoe UI", sans-serif',
    googleFamily: 'Manrope:wght@400;500;600;700;800',
    license: 'SIL OFL',
    role: 'sans',
  },
  fraunces: {
    id: 'fraunces',
    name: 'Fraunces',
    family: '"Fraunces", Georgia, "Times New Roman", serif',
    googleFamily: 'Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600',
    license: 'SIL OFL',
    role: 'display',
  },
  'instrument-serif': {
    id: 'instrument-serif',
    name: 'Instrument Serif',
    family: '"Instrument Serif", Georgia, "Times New Roman", serif',
    googleFamily: 'Instrument+Serif:ital@0;1',
    license: 'SIL OFL',
    role: 'display',
  },
};

export const FONT_PAIRS = [
  { id: 'emerald-default', name: 'Emerald (padrão)',    sans: 'plus-jakarta-sans', display: 'fraunces' },
  { id: 'emerald-alt',     name: 'Emerald Alternativo', sans: 'manrope',           display: 'instrument-serif' },
];

// ==================== Helpers ====================

export function getThemeById(id) {
  return THEMES.find(t => t.id === id) || THEMES[0];
}

export function getFontPairById(id) {
  return FONT_PAIRS.find(p => p.id === id) || FONT_PAIRS[0];
}

// Resolve a paleta final de um appearance (preset OU custom).
// appearance = { preset: 'emerald-original' | 'custom' | <id>, colors?: {...}, typography?: {...} }
export function resolveColors(appearance) {
  if (!appearance) return THEMES[0].colors;
  if (appearance.preset === 'custom' && appearance.colors) {
    const base = getThemeById(CUSTOM_BASE_ID).colors;
    return { ...base, ...appearance.colors };
  }
  if (appearance.colors) {
    const preset = getThemeById(appearance.preset);
    return { ...preset.colors, ...appearance.colors };
  }
  return getThemeById(appearance.preset).colors;
}

export function resolveTypography(appearance) {
  if (!appearance) return THEMES[0].typography;
  if (appearance.typography) return appearance.typography;
  return getThemeById(appearance.preset).typography;
}

export function resolveMode(appearance) {
  if (!appearance) return 'light';
  return getThemeById(appearance.preset).mode || 'light';
}

// Validação simples de hex (#rrggbb)
export function isHexColor(s) {
  return typeof s === 'string' && /^#[0-9a-fA-F]{6}$/.test(s);
}