// js/core/plan-guard.js
// Resolve plano/status do tenant e quais módulos estão liberados por plano.
// Cache por usuário; limpar no logout se necessário via clearPlanContext().

import { getSupabase } from './supabase.js';

const PLAN_FEATURES = {
  trial: ['dashboard','agenda','clients','professionals','services','subscription','settings'],
  essencial: ['dashboard','agenda','clients','professionals','services','subscription','settings'],
  profissional: ['dashboard','operational','agenda','clients','professionals','services','orders','cash','commissions','reports','subscription','settings'],
  gestao: ['dashboard','operational','agenda','clients','professionals','services','orders','cash','commissions','reports','subscription','settings'],
};

let _cache = null;
let _cacheUserId = null;

export async function loadPlanContext(user) {
  if (!user) return null;
  if (_cache && _cacheUserId === user.id) return _cache;
  try {
    const sb = getSupabase();
    const { data } = await sb.from('tenants')
      .select('plan_id, subscription_status, trial_ends_at, subscription_current_period_end')
      .eq('owner_id', user.id).limit(1);
    const t = data?.[0];
    if (!t) return null;
    let status = t.subscription_status || 'active';
    const now = new Date();

    // Trial expirado
    if (status === 'trial' && t.trial_ends_at && new Date(t.trial_ends_at) <= now) {
      status = 'expired';
    }
    // Lazy-check: assinatura ativa mas período já vencido (webhook de expiração não chegou)
    if (status === 'active' && t.subscription_current_period_end &&
        new Date(t.subscription_current_period_end) <= now) {
      status = 'expired';
    }

    const plan = status === 'trial' ? 'trial' : (t.plan_id || 'essencial');
    const features = PLAN_FEATURES[plan] || PLAN_FEATURES.essencial;
    _cache = { status, plan, features };
    _cacheUserId = user.id;
    return _cache;
  } catch (e) {
    console.warn('[plan-guard]', e);
    return null;
  }
}

export function clearPlanContext() { _cache = null; _cacheUserId = null; }

export function canAccessFeature(ctx, feature) {
  if (!ctx) return true; // fail-open para não bloquear em erro transitório
  return ctx.features.includes(feature);
}