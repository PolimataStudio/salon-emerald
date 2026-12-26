import { getSupabase } from '../core/supabase.js';

export async function getAvailability({ tenantSlug, serviceIds, professionalId, date }) {
  const sb = getSupabase();
  const { data, error } = await sb.rpc('get_availability', {
    tenant_slug: tenantSlug,
    service_ids: serviceIds,
    professional_id: professionalId || null,
    date,
  });
  if (error) throw error;
  return data;
}

export async function createPublicBooking({ tenantSlug, serviceIds, professionalId, startsAt, client, idempotencyKey }) {
  const sb = getSupabase();
  const { data, error } = await sb.rpc('create_public_booking', {
    tenant_slug: tenantSlug,
    service_ids: serviceIds,
    professional_id: professionalId || null,
    starts_at: startsAt,
    client,
    idempotency_key: idempotencyKey,
  });
  if (error) throw error;
  return data;
}

export async function cancelPublicBooking({ token, reason }) {
  const sb = getSupabase();
  const { data, error } = await sb.rpc('cancel_public_booking', { token, reason });
  if (error) throw error;
  return data;
}

export async function getPublicBusiness(slug) {
  const sb = getSupabase();
  const { data, error } = await sb.rpc('get_public_business', { slug });
  if (error) throw error;
  return data;
}

export function newIdempotencyKey() {
  return 'bkg_' + Date.now() + '_' + Math.random().toString(36).slice(2, 10);
}