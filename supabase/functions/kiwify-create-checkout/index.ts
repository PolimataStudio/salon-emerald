// supabase/functions/kiwify-create-checkout/index.ts
// v2 — logging verboso + fallback para novos secrets + try/catch granular

// @ts-ignore Deno resolves this URL import at runtime.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';

declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (req: Request) => Response | Promise<Response>): void;
};

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const KIWIFY_PLANS: Record<string, Record<string, { amount: number; currency: string; name: string; checkoutUrl: string; }>> = {
  essencial: {
    monthly:    { amount: 29.90,  currency: 'BRL', name: 'Emerald Salon — Essencial Mensal',     checkoutUrl: 'https://pay.kiwify.com.br/PgARhmx' },
    quarterly:  { amount: 84.90,  currency: 'BRL', name: 'Emerald Salon — Essencial Trimestral', checkoutUrl: 'https://pay.kiwify.com.br/piZfBKA' },
    semiannual: { amount: 164.90, currency: 'BRL', name: 'Emerald Salon — Essencial Semestral', checkoutUrl: 'https://pay.kiwify.com.br/jHMDz0O' },
    yearly:     { amount: 315.90, currency: 'BRL', name: 'Emerald Salon — Essencial Anual',     checkoutUrl: 'https://pay.kiwify.com.br/GLBBY30' },
  },
  profissional: {
    monthly:    { amount: 59.90,  currency: 'BRL', name: 'Emerald Salon — Profissional Mensal',     checkoutUrl: 'https://pay.kiwify.com.br/VZhajRS' },
    quarterly:  { amount: 169.90, currency: 'BRL', name: 'Emerald Salon — Profissional Trimestral', checkoutUrl: 'https://pay.kiwify.com.br/OedV3iS' },
    semiannual: { amount: 329.90, currency: 'BRL', name: 'Emerald Salon — Profissional Semestral', checkoutUrl: 'https://pay.kiwify.com.br/IaYHCEV' },
    yearly:     { amount: 629.90, currency: 'BRL', name: 'Emerald Salon — Profissional Anual',     checkoutUrl: 'https://pay.kiwify.com.br/J1gxfXI' },
  },
  gestao: {
    monthly:    { amount: 79.90,  currency: 'BRL', name: 'Emerald Salon — Gestão Mensal',     checkoutUrl: 'https://pay.kiwify.com.br/D70ugyB' },
    quarterly:  { amount: 224.90, currency: 'BRL', name: 'Emerald Salon — Gestão Trimestral', checkoutUrl: 'https://pay.kiwify.com.br/DiofK0c' },
    semiannual: { amount: 439.90, currency: 'BRL', name: 'Emerald Salon — Gestão Semestral', checkoutUrl: 'https://pay.kiwify.com.br/E3gxgM3' },
    yearly:     { amount: 839.90, currency: 'BRL', name: 'Emerald Salon — Gestão Anual',     checkoutUrl: 'https://pay.kiwify.com.br/o05GZmr' },
  },
};

const ALIAS_PLAN: Record<string, string> = {
  essential: 'essencial',
  professional: 'profissional',
  'gestão': 'gestao',
};

// ---------- Fallback para novos secrets do Supabase ----------
function pickFromJsonDict(raw: string | undefined, keys: string[]): string | undefined {
  if (!raw) return undefined;
  try {
    const obj = JSON.parse(raw);
    for (const k of keys) if (obj && typeof obj[k] === 'string') return obj[k];
    // se for dicionário com "default" ou similar
    if (obj && typeof obj === 'object') {
      for (const v of Object.values(obj)) if (typeof v === 'string') return v;
    }
  } catch (_) {}
  return undefined;
}

function resolveEnv() {
  const url = Deno.env.get('SUPABASE_URL') || '';
  const anon =
    Deno.env.get('SUPABASE_ANON_KEY') ||
    pickFromJsonDict(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS'), ['anon', 'default', 'publishable']) ||
    '';
  const service =
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ||
    pickFromJsonDict(Deno.env.get('SUPABASE_SECRET_KEYS'), ['service_role', 'service', 'default', 'secret']) ||
    '';
  return { url, anon, service };
}

Deno.serve(async (req) => {
  console.log('[kc] request received', req.method, req.url);

  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'METHOD_NOT_ALLOWED' }, 405);

  try {
    // 1) Sessão
    const authHeader = req.headers.get('Authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    console.log('[kc] step=1 hasToken=', Boolean(token));
    if (!token) return json({ error: 'UNAUTHENTICATED' }, 401);

    // 2) Env
    const { url: supabaseUrl, anon: supabaseAnon, service: supabaseService } = resolveEnv();
    console.log('[kc] step=2 env url=', Boolean(supabaseUrl), 'anon=', Boolean(supabaseAnon), 'service=', Boolean(supabaseService));
    if (!supabaseUrl || !supabaseAnon || !supabaseService) {
      return json({
        error: 'ENV_MISSING',
        detail: 'Supabase env vars não resolvidas',
        hasUrl: Boolean(supabaseUrl),
        hasAnon: Boolean(supabaseAnon),
        hasService: Boolean(supabaseService),
      }, 500);
    }

    // 3) Validar usuário
    const userClient = createClient(supabaseUrl, supabaseAnon, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    console.log('[kc] step=3 userErr=', userErr?.message || 'none', 'hasUser=', Boolean(userData?.user));
    if (userErr || !userData?.user) return json({ error: 'UNAUTHENTICATED', detail: userErr?.message }, 401);
    const user = userData.user;

    // 4) Body
    const body = await req.json().catch(() => null);
    console.log('[kc] step=4 body=', JSON.stringify(body));
    if (!body || typeof body !== 'object') return json({ error: 'INVALID_BODY' }, 400);

    const rawPlan = String(body.plan_id || body.plano || '').trim().toLowerCase();
    const cycle   = String(body.plan_cycle || body.ciclo || '').trim().toLowerCase();
    const plan    = ALIAS_PLAN[rawPlan] || rawPlan;
    const planCfg = KIWIFY_PLANS[plan]?.[cycle];
    console.log('[kc] step=4b plan=', plan, 'cycle=', cycle, 'found=', Boolean(planCfg));
    if (!planCfg) {
      return json({ error: 'PLAN_NOT_CONFIGURED', detail: `${plan}/${cycle} não configurado.` }, 400);
    }

    // 5) Tenant
    const admin = createClient(supabaseUrl, supabaseService);
    const { data: tenants, error: tenErr } = await admin
      .from('tenants').select('id, name, slug').eq('owner_id', user.id).limit(1);
    console.log('[kc] step=5 tenErr=', tenErr?.message || 'none', 'count=', tenants?.length || 0);
    if (tenErr) return json({ error: 'DB_ERROR', detail: tenErr.message }, 500);
    if (!tenants?.length) return json({ error: 'NO_TENANT' }, 400);
    const tenant = tenants[0];

    // 6) Criar intent
    const correlationId = generateCorrelationId();
    const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();

    const { data: intent, error: intentErr } = await admin
      .from('kiwify_checkout_intents')
      .insert({
        correlation_id: correlationId,
        user_id: user.id,
        user_email: user.email || null,
        tenant_id: tenant.id,
        plan_id: plan,
        plan_cycle: cycle,
        amount: planCfg.amount,
        currency: planCfg.currency,
        checkout_url: planCfg.checkoutUrl,
        status: 'created',
        expires_at: expiresAt,
      })
      .select()
      .single();
    console.log('[kc] step=6 intentErr=', intentErr?.message || 'none', 'intentId=', intent?.id);
    if (intentErr) return json({ error: 'INTENT_ERROR', detail: intentErr.message }, 500);

    // 7) URL
    const finalUrl = buildCheckoutUrl(planCfg.checkoutUrl, {
      sck: correlationId,
      email: user.email || undefined,
      name: (user.user_metadata as any)?.name || undefined,
    });
    console.log('[kc] step=7 finalUrl=', finalUrl);

    // 8) Marca checkout_opened
    const { error: updErr } = await admin.from('kiwify_checkout_intents')
      .update({ status: 'checkout_opened', updated_at: new Date().toISOString() })
      .eq('id', intent.id);
    if (updErr) console.warn('[kc] step=8 update warning:', updErr.message);

    console.log('[kc] step=9 returning OK');
    return json({
      ok: true,
      url: finalUrl,
      correlation_id: correlationId,
      intent_id: intent.id,
      plan, cycle,
      amount: planCfg.amount,
      currency: planCfg.currency,
    });
  } catch (err) {
    console.error('[kc] FATAL:', err);
    return json({
      error: 'INTERNAL_ERROR',
      detail: String((err as Error)?.message || err),
      stack: String((err as Error)?.stack || '').slice(0, 2000),
    }, 500);
  }
});

function json(obj: unknown, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function generateCorrelationId(): string {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  const b64 = btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return b64;
}

function buildCheckoutUrl(baseUrl: string, opts: { sck?: string; email?: string; name?: string; }) {
  const u = new URL(baseUrl);
  if (opts.sck)   u.searchParams.set('sck', opts.sck);
  if (opts.email) u.searchParams.set('email', opts.email);
  if (opts.name)  u.searchParams.set('name', opts.name);
  return u.toString();
}