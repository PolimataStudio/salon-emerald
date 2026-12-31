import { h, mount } from '../../utils/dom.js';
import { getSupabase } from '../../core/supabase.js';
import { appShell } from './_shell.js';
import { toastSuccess, toastError } from '../../components/toast.js';
import { confirmModal } from '../../components/modal.js';
import { THEMES, FONTS, FONT_PAIRS, getThemeById } from '../../config/themes.js';
import {
  fetchAppearance, saveAppearance, resetAppearance,
  getDefaultAppearance, validateAppearance,
} from '../../services/appearance.js';
import {
  uploadLogo, uploadSymbol, uploadLogoDark, removeBrandingByUrl,
  uploadWallpaper, uploadWatermark, signBrandingPath, removeBrandingByPath,
} from '../../services/branding-upload.js';

// ==================== Constantes de UI ====================
const TEXTURES_BY_CATEGORY = {
  headings: [
    { id: '', label: 'Nenhuma' },
    { id: 'champagne-metallic', label: 'Champagne Metallic' },
    { id: 'emerald-metallic',   label: 'Emerald Metallic' },
    { id: 'soft-metallic',      label: 'Soft Metallic' },
    { id: 'subtle-grain',       label: 'Subtle Grain' },
  ],
  buttons: [
    { id: '', label: 'Nenhuma' },
    { id: 'emerald-satin', label: 'Emerald Satin' },
    { id: 'champagne',     label: 'Champagne' },
    { id: 'soft-velvet',   label: 'Soft Velvet' },
    { id: 'botanical',     label: 'Botanical' },
  ],
  surfaces: [
    { id: '', label: 'Nenhuma' },
    { id: 'soft-linen',   label: 'Soft Linen' },
    { id: 'fine-grain',   label: 'Fine Grain' },
    { id: 'matte-paper',  label: 'Matte Paper' },
    { id: 'subtle-stone', label: 'Subtle Stone' },
  ],
  background: [
    { id: '', label: 'Nenhuma (cor sólida)' },
    { id: 'botanical-pattern', label: 'Botanical Pattern' },
    { id: 'organic-waves',     label: 'Organic Waves' },
    { id: 'soft-marble',       label: 'Soft Marble' },
    { id: 'abstract-emerald',  label: 'Abstract Emerald' },
  ],
};

const COLOR_FIELDS = [
  { key: 'primary',    label: 'Primária' },
  { key: 'secondary',  label: 'Secundária' },
  { key: 'accent',     label: 'Destaque' },
  { key: 'background', label: 'Fundo' },
  { key: 'surface',    label: 'Superfície' },
  { key: 'text',       label: 'Texto' },
  { key: 'border',     label: 'Bordas' },
];

// ==================== Helpers ====================
function deepClone(o) { return JSON.parse(JSON.stringify(o)); }
function isHex(s) { return typeof s === 'string' && /^#[0-9a-fA-F]{6}$/.test(s); }
function slugify(s) {
  return String(s || '').toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'emerald-salon';
}
function normalize(input) {
  if (!input) return null;
  const base = getDefaultAppearance();
  const a = input;
  const op = a.operational || {};
  return {
    preset: a.preset || 'emerald-signature',
    colors: { ...base.colors, ...(a.colors || {}) },
    typography: { ...base.typography, ...(a.typography || {}) },
    textures: { ...base.textures, ...(a.textures || {}) },
    branding: { ...base.branding, ...(a.branding || {}) },
    operational: {
      background: { ...base.operational.background, ...(op.background || {}) },
      watermark:  { ...base.operational.watermark,  ...(op.watermark  || {}) },
    },
  };
}
function stripTransient(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(stripTransient);
  const out = {};
  for (const k of Object.keys(obj)) {
    if (k.startsWith('_')) continue;          // remove _signedUrl e afins da comparação
    out[k] = stripTransient(obj[k]);
  }
  return out;
}
function mixHex(hex, delta) {
  if (!isHex(hex)) return hex;
  const n = parseInt(hex.replace('#', ''), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (delta >= 0) { r += (255 - r) * delta; g += (255 - g) * delta; b += (255 - b) * delta; }
  else { r *= (1 + delta); g *= (1 + delta); b *= (1 + delta); }
  const toH = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return '#' + toH(r) + toH(g) + toH(b);
}

// ==================== Render ====================
export async function renderStudio(root, { user }) {
  const app = root || document.getElementById('app');
  const sb = getSupabase();

  // Role check — só owner/admin editam
  const { data: profiles } = await sb.from('profiles').select('role').eq('id', user.id).limit(1);
  const role = profiles?.[0]?.role;
  if (role !== 'owner' && role !== 'admin') {
    toastError('Apenas administradores podem personalizar a aparência.');
    location.hash = '#/app/configuracoes';
    return;
  }

  const { data: tenants } = await sb.from('tenants').select().eq('owner_id', user.id).limit(1);
  const tenant = tenants?.[0];
  if (!tenant) { location.hash = '#/app/onboarding'; return; }

  // ==================== Estado ====================
  const rawPublished = await fetchAppearance(tenant.id);
  let publishedNormalized = normalize(rawPublished) || getDefaultAppearance();
  let draft = deepClone(publishedNormalized);

  // Assina URLs do que já está salvo (para o preview não mostrar quebrado)
  if (draft.operational?.background?.type === 'custom' && draft.operational.background.url) {
    draft.operational.background._signedUrl = await signBrandingPath(draft.operational.background.url);
  }
  if (draft.operational?.watermark?.url) {
    draft.operational.watermark._signedUrl = await signBrandingPath(draft.operational.watermark.url);
  }

  function hasChanges() {
    return JSON.stringify(stripTransient(draft)) !== JSON.stringify(stripTransient(publishedNormalized));
  }

  const previewRefs = { stage: null, heading: null, topbarLogo: null, topbarUrl: null, op: null };

  // ==================== Preview dashboard ====================
    function updatePreview() {
    if (!previewRefs.stage) return;
    const s = previewRefs.stage;
    // Aplica TODOS os tokens do preset selecionado (sidebar, header, surfaces, etc.)
    const preset = getThemeById(draft.preset);
    Object.entries(preset.tokens || {}).forEach(([k, v]) => s.style.setProperty('--' + k, v));
    // Sobrepor com as 7 cores editadas pelo usuário
    s.style.setProperty('--tenant-primary', draft.colors.primary);
    s.style.setProperty('--tenant-primary-2', mixHex(draft.colors.primary, 0.15));
    s.style.setProperty('--tenant-primary-deep', mixHex(draft.colors.primary, -0.15));
    s.style.setProperty('--tenant-secondary', draft.colors.secondary);
    s.style.setProperty('--tenant-accent', draft.colors.accent);
    s.style.setProperty('--tenant-background', draft.colors.background);
    s.style.setProperty('--tenant-surface', draft.colors.surface);
    s.style.setProperty('--tenant-text', draft.colors.text);
    s.style.setProperty('--tenant-border', draft.colors.border);
    s.style.setProperty('--btn-primary-bg', `linear-gradient(180deg, ${mixHex(draft.colors.primary, 0.15)} 0%, ${mixHex(draft.colors.primary, -0.15)} 100%)`);
    s.style.setProperty('--btn-primary-text', preset.tokens?.['btn-primary-text'] || '#fff');

    const sansFamily = (FONTS[draft.typography.sans] || FONTS['plus-jakarta-sans']).family;
    const displayFamily = (FONTS[draft.typography.display] || FONTS['fraunces']).family;
    s.style.setProperty('--studio-font-sans', sansFamily);
    s.style.setProperty('--studio-font-display', displayFamily);

    const headingEl = previewRefs.heading;
    if (headingEl) {
      const t = draft.textures?.headings;
      if (t && t.id) { headingEl.classList.add('has-tex'); headingEl.style.backgroundImage = `var(--tex-${t.id})`; }
      else { headingEl.classList.remove('has-tex'); headingEl.style.backgroundImage = 'none'; }
    }

    const tbtn = draft.textures?.buttons;
    if (tbtn && tbtn.id) {
      s.style.setProperty('--studio-btn-tex', `var(--tex-${tbtn.id})`);
      s.style.setProperty('--studio-btn-opacity', String(tbtn.opacity ?? 0.35));
    } else {
      s.style.setProperty('--studio-btn-tex', 'none');
      s.style.setProperty('--studio-btn-opacity', '0');
    }

    const tsurf = draft.textures?.surfaces;
    const cardEl = s.querySelector('.studio-stage__card');
    if (cardEl) cardEl.style.backgroundImage = (tsurf && tsurf.id) ? `var(--tex-${tsurf.id})` : 'none';

    const tbg = draft.textures?.background;
    if (tbg && tbg.id) {
      s.style.backgroundImage = `var(--tex-${tbg.id})`;
      s.style.backgroundSize = tbg.id === 'botanical-pattern' ? '260px 260px'
                            : tbg.id === 'organic-waves'     ? '420px 220px'
                            : 'cover';
      s.style.backgroundRepeat = (tbg.id === 'botanical-pattern' || tbg.id === 'organic-waves') ? 'repeat' : 'no-repeat';
    } else {
      s.style.backgroundImage = 'none';
    }

    if (previewRefs.topbarLogo) {
      const logoUrl = draft.branding?.logoDarkUrl || draft.branding?.logoUrl || draft.branding?.symbolUrl;
      if (logoUrl) { previewRefs.topbarLogo.src = logoUrl; previewRefs.topbarLogo.style.display = 'block'; }
      else previewRefs.topbarLogo.style.display = 'none';
    }
    if (previewRefs.topbarUrl) {
      const slug = slugify(draft.branding?.displayName || 'emerald-salon');
      previewRefs.topbarUrl.textContent = `${slug}.emerald.app`;
    }

    document.querySelectorAll('.studio-preset').forEach(el => {
      el.classList.toggle('is-active', el.dataset.preset === draft.preset);
    });
    const pairId = FONT_PAIRS.find(p =>
      p.sans === draft.typography.sans && p.display === draft.typography.display
    )?.id;
    document.querySelectorAll('.studio-font').forEach(el => {
      el.classList.toggle('is-active', el.dataset.pair === pairId);
    });

    updateOperationalPreview();
  }

  function updateOperationalPreview() {
    const op = previewRefs.op;
    if (!op) return;
    const cfg = draft.operational || {};
    const bg = cfg.background || { type: 'solid' };

    // Wallpaper
    if (bg.type === 'custom' && bg._signedUrl) {
      op.bg.style.display = 'block';
      op.bg.style.backgroundImage = `url("${bg._signedUrl}")`;
      op.bg.style.backgroundSize = 'cover';
      op.bg.style.backgroundRepeat = 'no-repeat';
      op.bg.style.backgroundPosition = 'center';
    } else if ((bg.type === 'texture' || bg.type === 'abstract') && bg.textureId) {
      const tid = bg.textureId;
      const size = (tid === 'botanical-pattern') ? '180px 180px'
                 : (tid === 'organic-waves')     ? '280px 160px'
                 : 'cover';
      const repeat = (tid === 'botanical-pattern' || tid === 'organic-waves') ? 'repeat' : 'no-repeat';
      op.bg.style.display = 'block';
      op.bg.style.backgroundImage = `var(--tex-${tid})`;
      op.bg.style.backgroundSize = size;
      op.bg.style.backgroundRepeat = repeat;
      op.bg.style.backgroundPosition = 'center';
    } else {
      op.bg.style.display = 'none';
    }

    // Overlay
    if (bg.type === 'solid') {
      op.overlay.style.background = 'transparent';
    } else {
      const a = typeof bg.overlay === 'number' ? bg.overlay : 0.35;
      op.overlay.style.background = `rgba(11,31,23,${a})`;
    }

    // Watermark
    const wm = cfg.watermark || {};
    if (wm.enabled && wm._signedUrl) {
      const pos = wm.position || 'bottom-right';
      const sizeMap = { sm: 40, md: 64, lg: 100 };
      const size = sizeMap[wm.size] || sizeMap.md;
      const posMap = {
        'top-left':     { top: '10px', left: '10px' },
        'top-right':    { top: '10px', right: '10px' },
        'bottom-left':  { bottom: '10px', left: '10px' },
        'bottom-right': { bottom: '10px', right: '10px' },
        'center':       { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' },
      };
      const p = posMap[pos] || posMap['bottom-right'];
      op.wm.style.display = 'block';
      op.wm.style.backgroundImage = `url("${wm._signedUrl}")`;
      op.wm.style.opacity = String(wm.opacity ?? 0.05);
      op.wm.style.width = size + 'px';
      op.wm.style.height = size + 'px';
      op.wm.style.top = p.top || 'auto';
      op.wm.style.left = p.left || 'auto';
      op.wm.style.right = p.right || 'auto';
      op.wm.style.bottom = p.bottom || 'auto';
      op.wm.style.transform = p.transform || 'none';
    } else {
      op.wm.style.display = 'none';
    }
  }

  // ==================== Ações ====================
  async function doApply() {
    if (!hasChanges()) { toastSuccess('Nenhuma alteração pendente.'); return; }
    try {
      const clean = validateAppearance(draft);
      const saved = await saveAppearance(tenant.id, clean);
      publishedNormalized = normalize(saved) || getDefaultAppearance();
      draft = deepClone(publishedNormalized);
      toastSuccess('Aparência aplicada.');
      rebuildControls();
      redrawActions();
      updatePreview();
    } catch (e) {
      toastError(e.message || 'Falha ao aplicar.');
    }
  }

  function doDiscard() {
    if (!hasChanges()) return;
    draft = deepClone(publishedNormalized);
    rebuildControls();
    redrawActions();
    updatePreview();
    toastSuccess('Alterações descartadas.');
  }

  function doReset() {
    confirmModal({
      title: 'Restaurar identidade padrão?',
      message: 'Todas as personalizações atuais serão removidas. O estabelecimento volta ao tema Emerald Original. Esta ação não pode ser desfeita.',
      confirmLabel: 'Restaurar padrão',
      danger: true,
      onConfirm: async () => {
        try {
          await resetAppearance(tenant.id);
          publishedNormalized = getDefaultAppearance();
          draft = deepClone(publishedNormalized);
          rebuildControls();
          redrawActions();
          updatePreview();
          toastSuccess('Identidade padrão restaurada.');
        } catch (e) {
          toastError(e.message || 'Falha ao restaurar.');
        }
      }
    });
  }

  // ==================== Editor ====================
  const panelEl = h('div', { class: 'studio-panel' });
  const actionsEl = h('div', { class: 'studio-actions' });
  const previewEl = h('div', { class: 'studio-preview' });

  function redrawActions() {
    actionsEl.innerHTML = '';
    actionsEl.appendChild(h('span', { class: 'studio-actions__hint' },
      hasChanges() ? 'Alterações não aplicadas' : 'Tudo salvo'));
    actionsEl.appendChild(h('div', { class: 'studio-actions__spacer' }));
    actionsEl.appendChild(h('button', {
      class: 'btn btn--secondary btn--sm', type: 'button', onClick: doDiscard,
      disabled: !hasChanges(),
    }, 'Descartar'));
    actionsEl.appendChild(h('button', {
      class: 'btn btn--danger btn--sm', type: 'button', onClick: doReset,
    }, 'Restaurar padrão'));
    actionsEl.appendChild(h('button', {
      class: 'btn btn--primary btn--sm', type: 'button', onClick: doApply,
      disabled: !hasChanges(),
    }, 'Aplicar'));
  }

  // ---------- Identidade ----------
  function uploaderField({ label, value, onChange, onUpload, onRemove }) {
    const wrap = h('div', { class: 'field' },
      h('label', { class: 'field__label' }, label)
    );
    const preview = h('div', { class: 'studio-uploader__preview' });
    function drawPreview() {
      preview.innerHTML = '';
      if (value) preview.appendChild(h('img', { src: value, alt: '', class: 'studio-uploader__img' }));
      else preview.appendChild(h('span', { class: 'studio-uploader__empty' }, 'Sem imagem'));
    }
    drawPreview();

    const fileInput = h('input', {
      type: 'file', accept: 'image/png,image/webp,image/jpeg', style: { display: 'none' },
      onChange: async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const res = await onUpload(file);
          onChange(res);
        } catch (err) {
          toastError(err.message || 'Falha no upload.');
        } finally { e.target.value = ''; }
      }
    });

    wrap.appendChild(h('div', { class: 'studio-uploader' },
      preview,
      h('div', { class: 'studio-uploader__actions' },
        h('button', { class: 'btn btn--secondary btn--sm', type: 'button', onClick: () => fileInput.click() },
          value ? 'Substituir' : 'Enviar imagem'),
        value ? h('button', {
          class: 'btn btn--tertiary btn--sm', type: 'button',
          onClick: async () => { try { await onRemove(); onChange(null); } catch (e) { toastError(e.message || 'Falha ao remover.'); } }
        }, 'Remover') : null,
        fileInput
      )
    ));
    return wrap;
  }

  function sectionIdentity() {
    const card = h('div', { class: 'card' },
      h('h3', {}, 'Identidade'),
      h('p', { class: 'studio-hint' }, 'Envie a logomarca do seu salão e defina o nome que aparece no painel.')
    );

    card.appendChild(h('div', { class: 'field' },
      h('label', { class: 'field__label' }, 'Nome de exibição'),
      h('input', {
        class: 'input', type: 'text',
        value: draft.branding.displayName || '',
        placeholder: 'Deixe vazio para usar o nome do salão',
        maxlength: 80,
        onInput: (e) => { draft.branding.displayName = e.target.value; updatePreview(); redrawActions(); }
      }),
      h('div', { class: 'field__help' }, 'Aparece no topo da barra lateral. Não altera o nome comercial Emerald Salon no rodapé e nas páginas públicas.')
    ));

    card.appendChild(uploaderField({
      label: 'Logomarca principal',
      value: draft.branding.logoUrl,
      onChange: (url) => { draft.branding.logoUrl = url; rebuildControls(); redrawActions(); updatePreview(); },
      onUpload: (file) => uploadLogo(tenant.id, file),
      onRemove: () => draft.branding.logoUrl ? removeBrandingByUrl(tenant.id, draft.branding.logoUrl) : Promise.resolve(),
    }));
    card.appendChild(uploaderField({
      label: 'Símbolo (ícone) — opcional',
      value: draft.branding.symbolUrl,
      onChange: (url) => { draft.branding.symbolUrl = url; rebuildControls(); redrawActions(); updatePreview(); },
      onUpload: (file) => uploadSymbol(tenant.id, file),
      onRemove: () => draft.branding.symbolUrl ? removeBrandingByUrl(tenant.id, draft.branding.symbolUrl) : Promise.resolve(),
    }));
    card.appendChild(uploaderField({
      label: 'Versão clara (para fundos escuros) — opcional',
      value: draft.branding.logoDarkUrl,
      onChange: (url) => { draft.branding.logoDarkUrl = url; rebuildControls(); redrawActions(); updatePreview(); },
      onUpload: (file) => uploadLogoDark(tenant.id, file),
      onRemove: () => draft.branding.logoDarkUrl ? removeBrandingByUrl(tenant.id, draft.branding.logoDarkUrl) : Promise.resolve(),
    }));

    return card;
  }

  // ---------- Temas ----------
  function sectionThemes() {
    return h('div', { class: 'card' },
      h('h3', {}, 'Tema base'),
      h('p', { class: 'studio-hint' }, 'Dez identidades visuais completas. Cada tema altera sidebar, header, superfícies, botões, formulários, tabelas e Tela Operacional.'),
      h('div', { class: 'studio-presets' },
        THEMES.map(t => {
          const tk = t.tokens || {};
          return h('button', {
            class: 'studio-preset', type: 'button', dataset: { preset: t.id },
            onClick: () => {
              draft.preset = t.id;
              draft.colors = { ...t.colors };
              draft.typography = { ...t.typography };
              rebuildControls(); redrawActions(); updatePreview();
            }
          },
            h('div', { class: 'theme-mini' },
              h('div', { class: 'theme-mini__sidebar', style: { background: tk['sidebar-bg'] } }),
              h('div', { class: 'theme-mini__content', style: { background: tk['tenant-background'] } },
                h('div', { class: 'theme-mini__bar', style: { background: tk['tenant-surface'], border: `1px solid ${tk['tenant-border']}` } }),
                h('div', { class: 'theme-mini__btn', style: { background: tk['tenant-primary'] } })
              )
            ),
            h('div', { class: 'studio-preset__name' },
              t.name,
              t.mode === 'dark' ? h('span', { class: 'studio-preset__mode' }, 'Dark') : null
            ),
            h('div', { class: 'studio-preset__desc' }, t.description)
          );
        })
      )
    );
  }

  // ---------- Cores ----------
  function sectionColors() {
    return h('div', { class: 'card' },
      h('h3', {}, 'Cores'),
      h('p', { class: 'studio-hint' }, 'As cores de estado (sucesso, alerta, erro) são preservadas.'),
      h('div', { class: 'studio-colors' },
        COLOR_FIELDS.map(cf => {
          const initial = draft.colors[cf.key] || '#000000';
          const picker = h('input', {
            class: 'studio-color__picker', type: 'color', value: initial,
            onInput: (e) => {
              draft.colors[cf.key] = e.target.value.toLowerCase();
              hexInput.value = e.target.value.toLowerCase();
              updatePreview(); redrawActions();
            }
          });
          const hexInput = h('input', {
            class: 'studio-color__hex', type: 'text', value: initial, maxlength: 7,
            onInput: (e) => {
              const v = e.target.value.trim();
              if (isHex(v)) {
                draft.colors[cf.key] = v.toLowerCase();
                picker.value = v.toLowerCase();
                updatePreview(); redrawActions();
              }
            },
            onBlur: (e) => { if (!isHex(e.target.value)) e.target.value = draft.colors[cf.key]; }
          });
          return h('div', { class: 'studio-color' }, h('label', {}, cf.label), picker, hexInput);
        })
      )
    );
  }

  // ---------- Tipografia ----------
  function sectionFonts() {
    return h('div', { class: 'card' },
      h('h3', {}, 'Tipografia'),
      h('p', { class: 'studio-hint' }, 'Todas as combinações são gratuitas (SIL OFL) e funcionam em qualquer dispositivo.'),
      h('div', { class: 'studio-fonts' },
        FONT_PAIRS.map(p => {
          const sans = FONTS[p.sans], display = FONTS[p.display];
          return h('button', {
            class: 'studio-font', type: 'button', dataset: { pair: p.id },
            onClick: () => { draft.typography = { sans: p.sans, display: p.display }; updatePreview(); redrawActions(); }
          },
            h('div', { class: 'studio-font__sample', style: { fontFamily: display.family } }, 'Aa'),
            h('div', { class: 'studio-font__name' }, p.name),
            h('div', { class: 'studio-font__pair' }, `${sans.name} · ${display.name}`)
          );
        })
      )
    );
  }

  // ---------- Texturas ----------
  function defaultOpacity(cat) {
    if (cat === 'buttons') return 0.35;
    if (cat === 'surfaces') return 0.5;
    if (cat === 'background') return 0.45;
    return 0.8;
  }
  function sectionTextures() {
    return h('div', { class: 'card' },
      h('h3', {}, 'Texturas'),
      h('p', { class: 'studio-hint' }, 'Aplique texturas discretas em títulos, botões, superfícies ou no fundo.'),
      h('div', { class: 'studio-textures' },
        ['headings','buttons','surfaces','background'].map(cat => {
          const opts = TEXTURES_BY_CATEGORY[cat];
          const cur = draft.textures?.[cat]?.id || '';
          const catLabel = { headings: 'Títulos', buttons: 'Botões', surfaces: 'Superfícies', background: 'Fundo' }[cat];
          const swatch = h('div', {
            class: 'studio-texture__swatch',
            style: { backgroundImage: cur ? `var(--tex-${cur})` : 'none' }
          });
          const sel = h('select', {
            class: 'select',
            onChange: (e) => {
              const id = e.target.value;
              draft.textures[cat] = id ? { id, opacity: draft.textures?.[cat]?.opacity ?? defaultOpacity(cat) } : null;
              swatch.style.backgroundImage = id ? `var(--tex-${id})` : 'none';
              updatePreview(); redrawActions();
            }
          }, opts.map(o => h('option', { value: o.id, selected: o.id === cur }, o.label)));
          return h('div', { class: 'studio-texture' }, h('label', {}, catLabel), sel, swatch);
        })
      )
    );
  }

  // ---------- Tela Operacional ----------
  function sectionOperational() {
    const op = draft.operational;
    const card = h('div', { class: 'card' },
      h('h3', {}, 'Tela Operacional'),
      h('p', { class: 'studio-hint' }, 'Personalize o fundo e a marca-d\'água exibidos no Modo Operacional. Os dados financeiros permanecem ocultos por padrão.')
    );

    // --- Fundo ---
    const bgTypes = [
      { v: 'solid',   l: 'Esmeralda sólido' },
      { v: 'texture', l: 'Textura' },
      { v: 'custom',  l: 'Imagem própria' },
    ];
    card.appendChild(h('div', { class: 'field' },
      h('label', { class: 'field__label' }, 'Fundo'),
      h('div', { class: 'studio-op-opts' },
        bgTypes.map(bt => h('button', {
          class: `studio-op-opt ${op.background.type === bt.v ? 'is-active' : ''}`,
          type: 'button',
          onClick: () => {
            draft.operational.background.type = bt.v;
            if (bt.v === 'texture' && !draft.operational.background.textureId) {
              draft.operational.background.textureId = 'botanical-pattern';
            }
            rebuildControls(); updatePreview(); redrawActions();
          }
        }, bt.l))
      )
    ));

    if (op.background.type === 'texture' || op.background.type === 'abstract') {
      card.appendChild(h('div', { class: 'field' },
        h('label', { class: 'field__label' }, 'Textura'),
        h('select', {
          class: 'select',
          onChange: (e) => { draft.operational.background.textureId = e.target.value || null; updatePreview(); redrawActions(); }
        },
          h('option', { value: '' }, 'Escolha uma textura…'),
          h('option', { value: 'botanical-pattern', selected: op.background.textureId === 'botanical-pattern' }, 'Botanical Pattern'),
          h('option', { value: 'organic-waves',     selected: op.background.textureId === 'organic-waves' },     'Organic Waves'),
          h('option', { value: 'soft-marble',       selected: op.background.textureId === 'soft-marble' },       'Soft Marble'),
          h('option', { value: 'abstract-emerald',  selected: op.background.textureId === 'abstract-emerald' },  'Abstract Emerald'),
        )
      ));
    }

    if (op.background.type === 'custom') {
      card.appendChild(uploaderField({
        label: 'Imagem de fundo (PNG/WebP/JPEG, até 4 MB)',
        value: op.background._signedUrl,
        onChange: (res) => {
          if (res && typeof res === 'object') {
            draft.operational.background.url = res.path;
            draft.operational.background._signedUrl = res.signedUrl;
          } else {
            draft.operational.background.url = null;
            draft.operational.background._signedUrl = null;
          }
          rebuildControls(); updatePreview(); redrawActions();
        },
        onUpload: (file) => uploadWallpaper(tenant.id, file),
        onRemove: () => op.background.url ? removeBrandingByPath(tenant.id, op.background.url) : Promise.resolve(),
      }));
    }

    if (op.background.type !== 'solid') {
      const overlayVal = op.background.overlay ?? 0.35;
      const overlayLabel = h('label', { class: 'field__label' }, `Escurecimento (${Math.round(overlayVal * 100)}%)`);
      card.appendChild(h('div', { class: 'field' },
        overlayLabel,
        h('input', {
          type: 'range', min: 0, max: 0.8, step: 0.05, value: overlayVal, style: { width: '100%' },
          onInput: (e) => {
            draft.operational.background.overlay = Number(e.target.value);
            overlayLabel.textContent = `Escurecimento (${Math.round(draft.operational.background.overlay * 100)}%)`;
            updatePreview(); redrawActions();
          }
        })
      ));
    }

    // --- Marca-d'água ---
    card.appendChild(h('div', { style: { borderTop: '1px solid var(--salon-line)', paddingTop: 'var(--s-4)', marginTop: 'var(--s-4)' } },
      h('label', {
        class: 'field__label',
        style: { display: 'flex', alignItems: 'center', gap: 'var(--s-2)', cursor: 'pointer' }
      },
        h('input', {
          type: 'checkbox',
          checked: !!op.watermark.enabled,
          onChange: (e) => {
            draft.operational.watermark.enabled = e.target.checked;
            rebuildControls(); updatePreview(); redrawActions();
          }
        }),
        'Mostrar marca-d\'água do estabelecimento'
      )
    ));

    if (op.watermark.enabled) {
      card.appendChild(uploaderField({
        label: 'Imagem da marca-d\'água (idealmente o símbolo)',
        value: op.watermark._signedUrl,
        onChange: (res) => {
          if (res && typeof res === 'object') {
            draft.operational.watermark.url = res.path;
            draft.operational.watermark._signedUrl = res.signedUrl;
          } else {
            draft.operational.watermark.url = null;
            draft.operational.watermark._signedUrl = null;
          }
          rebuildControls(); updatePreview(); redrawActions();
        },
        onUpload: (file) => uploadWatermark(tenant.id, file),
        onRemove: () => op.watermark.url ? removeBrandingByPath(tenant.id, op.watermark.url) : Promise.resolve(),
      }));

      const wmOpacity = op.watermark.opacity ?? 0.05;
      const wmOpacityLabel = h('label', { class: 'field__label' }, `Opacidade (${Math.round(wmOpacity * 100)}%)`);
      card.appendChild(h('div', { class: 'field' },
        wmOpacityLabel,
        h('input', {
          type: 'range', min: 0.02, max: 0.15, step: 0.01, value: wmOpacity, style: { width: '100%' },
          onInput: (e) => {
            draft.operational.watermark.opacity = Number(e.target.value);
            wmOpacityLabel.textContent = `Opacidade (${Math.round(draft.operational.watermark.opacity * 100)}%)`;
            updatePreview(); redrawActions();
          }
        })
      ));

      card.appendChild(h('div', { class: 'grid grid--2' },
        h('div', { class: 'field' },
          h('label', { class: 'field__label' }, 'Tamanho'),
          h('select', {
            class: 'select',
            onChange: (e) => { draft.operational.watermark.size = e.target.value; updatePreview(); redrawActions(); }
          },
            h('option', { value: 'sm', selected: op.watermark.size === 'sm' }, 'Pequena'),
            h('option', { value: 'md', selected: op.watermark.size === 'md' }, 'Média'),
            h('option', { value: 'lg', selected: op.watermark.size === 'lg' }, 'Grande'),
          )
        ),
        h('div', { class: 'field' },
          h('label', { class: 'field__label' }, 'Posição'),
          h('select', {
            class: 'select',
            onChange: (e) => { draft.operational.watermark.position = e.target.value; updatePreview(); redrawActions(); }
          },
            h('option', { value: 'top-left',     selected: op.watermark.position === 'top-left' },     'Superior esquerdo'),
            h('option', { value: 'top-right',    selected: op.watermark.position === 'top-right' },    'Superior direito'),
            h('option', { value: 'bottom-left',  selected: op.watermark.position === 'bottom-left' },  'Inferior esquerdo'),
            h('option', { value: 'bottom-right', selected: op.watermark.position === 'bottom-right' }, 'Inferior direito'),
            h('option', { value: 'center',       selected: op.watermark.position === 'center' },       'Centralizado'),
          )
        )
      ));
    }

    // --- Preview ao vivo do operacional ---
    const opBg = h('div', { class: 'studio-op-bg', style: { display: 'none' } });
    const opOverlay = h('div', { class: 'studio-op-overlay' });
    const opWm = h('div', { class: 'studio-op-wm', style: { display: 'none' } });
    const opStage = h('div', { class: 'studio-op-stage' },
      opBg, opOverlay, opWm,
      h('div', { class: 'studio-op-content' },
        h('div', { class: 'studio-op-header' },
          h('div', { class: 'studio-op-date' }, 'Quarta-feira, 30 de dezembro'),
          h('div', { class: 'studio-op-clock' }, '14:32')
        ),
        h('div', { class: 'studio-op-grid' },
          h('div', { class: 'studio-op-col' },
            h('div', { class: 'studio-op-col-title' }, 'Em atendimento'),
            h('div', { class: 'studio-op-card' },
              h('div', { class: 'studio-op-card-time' }, '14:00'),
              h('div', { class: 'studio-op-card-body' },
                h('div', { class: 'studio-op-card-client' }, 'Ana C.'),
                h('div', { class: 'studio-op-card-service' }, 'Corte feminino')
              )
            )
          ),
          h('div', { class: 'studio-op-col' },
            h('div', { class: 'studio-op-col-title' }, 'Próximos'),
            h('div', { class: 'studio-op-card' },
              h('div', { class: 'studio-op-card-time' }, '15:30'),
              h('div', { class: 'studio-op-card-body' },
                h('div', { class: 'studio-op-card-client' }, 'Juliana F.'),
                h('div', { class: 'studio-op-card-service' }, 'Coloração')
              )
            )
          )
        )
      )
    );

    previewRefs.op = { bg: opBg, overlay: opOverlay, wm: opWm, stage: opStage };

    card.appendChild(h('div', { style: { marginTop: 'var(--s-4)' } },
      h('div', { class: 'studio-preview__label', style: { marginBottom: 'var(--s-2)' } },
        h('span', { class: 'studio-preview__label-dot' }),
        h('span', {}, 'Prévia da Tela Operacional'),
        h('span', { class: 'studio-preview__note' }, 'Dados ilustrativos')
      ),
      opStage
    ));

    return card;
  }

  function rebuildControls() {
    panelEl.innerHTML = '';
    panelEl.appendChild(sectionIdentity());
    panelEl.appendChild(sectionThemes());
    panelEl.appendChild(sectionColors());
    panelEl.appendChild(sectionFonts());
    panelEl.appendChild(sectionTextures());
    panelEl.appendChild(sectionOperational());
  }

  // ==================== Preview dashboard (stage principal) ====================
  function buildPreview() {
    previewEl.innerHTML = '';
    const label = h('div', { class: 'studio-preview__label' },
      h('span', { class: 'studio-preview__label-dot' }),
      h('span', {}, 'Prévia'),
      h('span', { class: 'studio-preview__note' }, 'Dados ilustrativos')
    );

    const headingEl = h('h2', { class: 'studio-stage__heading' }, 'Bem-vindo de volta');
    previewRefs.heading = headingEl;

    const topbarLogo = h('img', { class: 'studio-stage__logo', src: '', alt: '', style: { display: 'none' } });
    const topbarUrl = h('div', { class: 'studio-stage__url' }, 'emerald-salon.emerald.app');
    previewRefs.topbarLogo = topbarLogo;
    previewRefs.topbarUrl = topbarUrl;

        const stage = h('div', { class: 'studio-stage' },
      h('div', { class: 'studio-stage__sidebar' },
        h('div', { class: 'studio-stage__nav-dot' }),
        h('div', { class: 'studio-stage__nav-dot studio-stage__nav-dot--active' }),
        h('div', { class: 'studio-stage__nav-dot' }),
        h('div', { class: 'studio-stage__nav-dot' }),
        h('div', { class: 'studio-stage__nav-dot' })
      ),
      h('div', { class: 'studio-stage__main' },
      h('div', { class: 'studio-stage__topbar' },
        h('span', { class: 'studio-stage__dot' }),
        h('span', { class: 'studio-stage__dot' }),
        h('span', { class: 'studio-stage__dot' }),
        topbarLogo, topbarUrl
      ),
      h('div', { class: 'studio-stage__body' },
        h('div', { class: 'studio-stage__accent' }),
        headingEl,
        h('p', { class: 'studio-stage__sub' }, 'Você tem 3 atendimentos hoje.'),
        h('div', { class: 'studio-stage__row' },
          h('button', { class: 'studio-stage__btn', type: 'button' }, h('span', {}, 'Novo agendamento')),
          h('button', { class: 'studio-stage__btn studio-stage__btn--secondary', type: 'button' }, h('span', {}, 'Ver agenda'))
        ),
        h('div', { class: 'studio-stage__card' },
          h('div', { class: 'studio-stage__card-head' },
            h('span', {}, 'Faturamento do dia'),
            h('span', { class: 'studio-stage__badge' }, 'Confirmado')
          ),
          h('div', { class: 'studio-stage__card-value' }, 'R$ 1.240,00')
        )
      ),
      h('div', { class: 'studio-stage__foot' },
        h('span', {}, 'Emerald Studio'),
        h('span', {}, 'Prévia ao vivo')
      )
    ));
    previewRefs.stage = stage;

    previewEl.appendChild(label);
    previewEl.appendChild(stage);
  }

  // ==================== Mount ====================
  const layout = h('div', { class: 'studio-layout' },
    h('div', {}, panelEl, actionsEl),
    previewEl
  );

  rebuildControls();
  buildPreview();
  redrawActions();
  updatePreview();

  mount(app, appShell({
    active: 'settings',
    user,
    title: 'Emerald Studio',
    actions: h('a', { class: 'btn btn--secondary btn--sm', href: '#/app/configuracoes' }, '← Voltar'),
    content: h('div', {},
      h('div', { class: 'page-head' },
        h('div', {},
          h('span', { class: 'plans-page__kicker' }, 'Emerald Studio'),
          h('h2', { style: { margin: 'var(--s-2) 0 var(--s-1)' } }, 'Personalize o ambiente do seu salão'),
          h('p', { style: { color: 'var(--salon-muted)', margin: 0, fontSize: 'var(--fs-sm)' } },
            'Escolha um tema, ajuste cores, tipografia, texturas e personalize a Tela Operacional. A prévia mostra o resultado antes de aplicar.')
        )
      ),
      layout
    )
  }));
}