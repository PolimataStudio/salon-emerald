// supabase/functions/kiwify-subscription-status/index.ts
// Retorna o estado atual da assinatura para o usuário autenticado.
// Usado pela página "Minha Assinatura" e pela tela de retorno do checkout.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'GET' && req.method !== 'POST') return json({ error: 'METHOD_NOT_ALLOWED' }, 405);

  try {
    const authHeader = req.headers.get('Authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!token) return json({ error: 'UNAUTHENTICATED' }, 401);

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnon = Deno.env.get('SUPABASE_ANON_KEY')!;

    const userClient = createClient(supabaseUrl, supabaseAnon, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) return json({ error: 'UNAUTHENTICATED' }, 401);
    const user = userData.user;

    // Tenant do usuário (via RLS — userClient respeita policies)
    const { data: tenants } = await userClient
      .from('tenants')
      .select('id, name, plan_id, plan_cycle, subscription_status, payment_provider, subscription_current_period_end, trial_ends_at, kiwify_subscription_id')
      .eq('owner_id', user.id)
      .limit(1);

    if (!tenants?.length) return json({ has_tenant: false }, 200);
    const tenant = tenants[0];

    // Última intent (opcional, para UI de "aguardando confirmação")
    const { data: lastIntent } = await userClient
      .from('kiwify_checkout_intents')
      .select('id, plan_id, plan_cycle, amount, currency, status, created_at, correlation_id')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    return json({
      has_tenant: true,
      tenant: {
        id: tenant.id,
        name: tenant.name,
        plan_id: tenant.plan_id,
        plan_cycle: tenant.plan_cycle,
        subscription_status: tenant.subscription_status,
        payment_provider: tenant.payment_provider,
        current_period_end: tenant.subscription_current_period_end,
        trial_ends_at: tenant.trial_ends_at,
        kiwify_subscription_id: tenant.kiwify_subscription_id,
      },
      last_intent: lastIntent || null,
    });
  } catch (err) {
    console.error('[kiwify-subscription-status]', err);
    return json({ error: 'INTERNAL_ERROR', detail: String((err as Error)?.message || err) }, 500);
  }
});

function json(obj: unknown, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}