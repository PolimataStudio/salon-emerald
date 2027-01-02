// js/config/kiwify-plans.js
// Mapeamento dos 12 planos Kiwify. Fonte única de verdade para os links reais.
// Não expõe segredos. Apenas URLs públicas de checkout.

export const KIWIFY_PRODUCT = {
  name: 'Emerald Salon — Plataforma de Gestão para Salões de Beleza',
  currency: 'BRL',
  type: 'subscription',
};

// ID interno do plano (mesma convenção usada em tenants.plan_id e plan-guard.js)
export const KIWIFY_PLANS = {
  essencial: {
    monthly: {
      name: 'Emerald Salon — Essencial Mensal',
      amount: 29.90,
      currency: 'BRL',
      cycle: 'monthly',
      checkoutUrl: 'https://pay.kiwify.com.br/PgARhmx',
    },
    quarterly: {
      name: 'Emerald Salon — Essencial Trimestral',
      amount: 84.90,
      currency: 'BRL',
      cycle: 'quarterly',
      checkoutUrl: 'https://pay.kiwify.com.br/piZfBKA',
    },
    semiannual: {
      name: 'Emerald Salon — Essencial Semestral',
      amount: 164.90,
      currency: 'BRL',
      cycle: 'semiannual',
      checkoutUrl: 'https://pay.kiwify.com.br/jHMDz0O',
    },
    yearly: {
      name: 'Emerald Salon — Essencial Anual',
      amount: 315.90,
      currency: 'BRL',
      cycle: 'yearly',
      checkoutUrl: 'https://pay.kiwify.com.br/GLBBY30',
    },
  },
  profissional: {
    monthly: {
      name: 'Emerald Salon — Profissional Mensal',
      amount: 59.90,
      currency: 'BRL',
      cycle: 'monthly',
      checkoutUrl: 'https://pay.kiwify.com.br/VZhajRS',
    },
    quarterly: {
      name: 'Emerald Salon — Profissional Trimestral',
      amount: 169.90,
      currency: 'BRL',
      cycle: 'quarterly',
      checkoutUrl: 'https://pay.kiwify.com.br/OedV3iS',
    },
    semiannual: {
      name: 'Emerald Salon — Profissional Semestral',
      amount: 329.90,
      currency: 'BRL',
      cycle: 'semiannual',
      checkoutUrl: 'https://pay.kiwify.com.br/IaYHCEV',
    },
    yearly: {
      name: 'Emerald Salon — Profissional Anual',
      amount: 629.90,
      currency: 'BRL',
      cycle: 'yearly',
      checkoutUrl: 'https://pay.kiwify.com.br/J1gxfXI',
    },
  },
  gestao: {
    monthly: {
      name: 'Emerald Salon — Gestão Mensal',
      amount: 79.90,
      currency: 'BRL',
      cycle: 'monthly',
      checkoutUrl: 'https://pay.kiwify.com.br/D70ugyB',
    },
    quarterly: {
      name: 'Emerald Salon — Gestão Trimestral',
      amount: 224.90,
      currency: 'BRL',
      cycle: 'quarterly',
      checkoutUrl: 'https://pay.kiwify.com.br/DiofK0c',
    },
    semiannual: {
      name: 'Emerald Salon — Gestão Semestral',
      amount: 439.90,
      currency: 'BRL',
      cycle: 'semiannual',
      checkoutUrl: 'https://pay.kiwify.com.br/E3gxgM3',
    },
    yearly: {
      name: 'Emerald Salon — Gestão Anual',
      amount: 839.90,
      currency: 'BRL',
      cycle: 'yearly',
      checkoutUrl: 'https://pay.kiwify.com.br/o05GZmr',
    },
  },
};

export const PLAN_ORDER = ['essencial', 'profissional', 'gestao'];
export const CYCLE_ORDER = ['monthly', 'quarterly', 'semiannual', 'yearly'];

// Normaliza aliases em inglês para os IDs em português usados pelo app.
export function normalizePlanId(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'essential') return 'essencial';
  if (s === 'professional') return 'profissional';
  if (s === 'gestão' || s === 'gestao') return 'gestao';
  return s;
}

export function normalizeCycleId(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'mensal') return 'monthly';
  if (s === 'trimestral') return 'quarterly';
  if (s === 'semestral') return 'semiannual';
  if (s === 'anual') return 'yearly';
  return s;
}

export function getKiwifyPlan(planIdRaw, cycleRaw) {
  const planId = normalizePlanId(planIdRaw);
  const cycle = normalizeCycleId(cycleRaw);
  const plan = KIWIFY_PLANS[planId];
  if (!plan) return null;
  const cfg = plan[cycle];
  if (!cfg || !cfg.checkoutUrl || !cfg.checkoutUrl.startsWith('https://')) return null;
  return { planId, cycle, ...cfg };
}

export function isKiwifyPlanConfigured(planId, cycle) {
  return Boolean(getKiwifyPlan(planId, cycle));
}

export function listAllKiwifyPlans() {
  const out = [];
  PLAN_ORDER.forEach(planId => {
    CYCLE_ORDER.forEach(cycle => {
      const cfg = KIWIFY_PLANS[planId]?.[cycle];
      if (cfg) out.push({ planId, cycle, ...cfg });
    });
  });
  return out;
}