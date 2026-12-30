// js/services/branding-upload.js
// Upload, validação, assinatura e remoção de arquivos de identidade visual do tenant.
//
// Dois buckets:
//  - `tenant-logos`   (público)   → logo principal, símbolo, versão clara. URL direta.
//  - `tenant-branding` (privado)  → wallpaper e watermark. Entregues via signed URL.
//
// Path sempre começa com {tenant_id}/. RLS de storage.objects valida que o tenant
// só lê/escreve dentro da sua própria pasta (migrations 027).

import { getSupabase } from '../core/supabase.js';

const PUBLIC_BUCKET  = 'tenant-logos';
const PRIVATE_BUCKET = 'tenant-branding';

const MAX_BYTES = 2 * 1024 * 1024;               // 2 MB
const MAX_WALLPAPER_BYTES = 4 * 1024 * 1024;     // 4 MB (wallpaper pode ser maior)
const ALLOWED_MIME = ['image/png', 'image/webp', 'image/jpeg'];

const SIGNED_TTL_SECONDS = 3600; // 1h — renovado a cada render da tela

function extFromMime(mime) {
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  if (mime === 'image/jpeg') return 'jpg';
  return 'png';
}

function uuid() {
  return 'xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));
}

async function validateImage(file, { maxBytes = MAX_BYTES, maxWidth = 4096, maxHeight = 4096 } = {}) {
  if (!file) throw new Error('Arquivo vazio.');
  if (!ALLOWED_MIME.includes(file.type)) throw new Error('Formato inválido. Use PNG, WebP ou JPEG.');
  if (file.size > maxBytes) {
    const mb = (maxBytes / (1024 * 1024)).toFixed(0);
    throw new Error(`Arquivo muito grande. Máximo ${mb} MB.`);
  }
  const result = await new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      if (img.width > maxWidth || img.height > maxHeight) resolve({ ok: false, reason: `Dimensões máximas: ${maxWidth}×${maxHeight} px.` });
      else if (img.width < 32 || img.height < 32) resolve({ ok: false, reason: 'Dimensões mínimas: 32×32 px.' });
      else resolve({ ok: true });
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve({ ok: false, reason: 'Não foi possível ler a imagem.' }); };
    img.src = url;
  });
  if (!result.ok) throw new Error(result.reason);
}

// ==================== Upload em bucket PÚBLICO (logos) ====================
async function uploadPublic(tenantId, file, prefix) {
  const sb = getSupabase();
  await validateImage(file);
  const path = `${tenantId}/logo/${prefix}-${uuid()}.${extFromMime(file.type)}`;
  const { error } = await sb.storage.from(PUBLIC_BUCKET).upload(path, file, {
    cacheControl: '31536000', upsert: false, contentType: file.type,
  });
  if (error) throw new Error(error.message || 'Falha no upload da imagem.');
  const { data } = sb.storage.from(PUBLIC_BUCKET).getPublicUrl(path);
  if (!data?.publicUrl) throw new Error('Não foi possível obter a URL pública.');
  return data.publicUrl;
}

export async function uploadLogo(tenantId, file)      { return uploadPublic(tenantId, file, 'logo'); }
export async function uploadSymbol(tenantId, file)    { return uploadPublic(tenantId, file, 'symbol'); }
export async function uploadLogoDark(tenantId, file)  { return uploadPublic(tenantId, file, 'dark'); }

export async function removeBrandingByUrl(tenantId, url) {
  if (!url || typeof url !== 'string') return;
  try {
    const marker = `/${PUBLIC_BUCKET}/`;
    const idx = url.indexOf(marker);
    if (idx < 0) return;
    const path = url.slice(idx + marker.length).split('?')[0];
    if (!path.startsWith(`${tenantId}/`)) return;
    const sb = getSupabase();
    await sb.storage.from(PUBLIC_BUCKET).remove([path]);
  } catch (e) {
    console.warn('[branding-upload] falha ao remover público:', e);
  }
}

// ==================== Upload em bucket PRIVADO (wallpaper / watermark) ====================
async function uploadPrivate(tenantId, file, folder, prefix, opts = {}) {
  const sb = getSupabase();
  await validateImage(file, opts);
  const path = `${tenantId}/${folder}/${prefix}-${uuid()}.${extFromMime(file.type)}`;
  const { error } = await sb.storage.from(PRIVATE_BUCKET).upload(path, file, {
    cacheControl: '31536000', upsert: false, contentType: file.type,
  });
  if (error) throw new Error(error.message || 'Falha no upload da imagem.');
  const signedUrl = await signBrandingPath(path);
  return { path, signedUrl };
}

export async function uploadWallpaper(tenantId, file) {
  return uploadPrivate(tenantId, file, 'wallpapers', 'wallpaper', { maxBytes: MAX_WALLPAPER_BYTES, maxWidth: 4096, maxHeight: 4096 });
}

export async function uploadWatermark(tenantId, file) {
  return uploadPrivate(tenantId, file, 'watermarks', 'watermark', { maxBytes: MAX_BYTES, maxWidth: 2048, maxHeight: 2048 });
}

// Gera signed URL temporária (default 1h) para uma path do bucket privado.
// Retorna null em caso de erro — o chamador cai em fallback (sem wallpaper / sem watermark).
export async function signBrandingPath(path, expiresIn = SIGNED_TTL_SECONDS) {
  if (!path) return null;
  try {
    const sb = getSupabase();
    const { data, error } = await sb.storage.from(PRIVATE_BUCKET).createSignedUrl(path, expiresIn);
    if (error) return null;
    return data?.signedUrl || null;
  } catch (_) {
    return null;
  }
}

export async function removeBrandingByPath(tenantId, path) {
  if (!path || typeof path !== 'string') return;
  if (!path.startsWith(`${tenantId}/`)) return;
  try {
    const sb = getSupabase();
    await sb.storage.from(PRIVATE_BUCKET).remove([path]);
  } catch (e) {
    console.warn('[branding-upload] falha ao remover privado:', e);
  }
}