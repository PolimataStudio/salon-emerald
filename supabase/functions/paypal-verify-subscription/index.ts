// Chamada do checkout após onApprove. Valida no PayPal e atualiza tenant.
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';

const env = Deno.env.get('PAYPAL_ENV') || 'live';
const apiBase = env === 'sandbox' ? 'https://api-m.sandbox.paypal.com' : 'https://api-m.paypal.com';
const CLIENT_ID = Deno.env.get('PAYPAL_CLIENT_ID')!;
const CLIENT_SECRET = Deno.env.get('PAYPAL_CLIENT_SECRET')!;

// Mapeamento SERVER-SIDE (não confiar no frontend)
const PLAN_MAP: Record<string, { plan_id: string; cycle: string; amount: number }> = {
  'P-1KB32723WD4417939NMZG27I': { plan_id: 'essencial',     cycle: 'monthly',    amount: 29.90 },
  'P-92T135674X165354DNMZG7DA': { plan_id: 'essencial',     cycle: 'quarterly',  amount: 84.90 },
  'P-59540115DJ447882NNMZHBCI': { plan_id: 'essencial',     cycle: 'semiannual', amount: 164.90 },
  'P-1JF202933E066800ANMZHB6Y': { plan_id: 'essencial',     cycle: 'yearly',     amount: 315.90 },
  'P-47205989EU840400XNMZHC6Y': { plan_id: 'profissional',  cycle: 'monthly',    amount: 59.90 },
  'P-6BD23352BW865704PNMZHD5Y': { plan_id: 'profissional',  cycle: 'quarterly',  amount: 169.90 },
  'P-5U270733R9292340XNMZHFAY': { plan_id: 'profissional',  cycle: 'semiannual', amount: 329.90 },
  'P-8XS0821625920653WNMZHGMI': { plan_id: 'profissional',  cycle: 'yearly',     amount: 629.90 },
  'P-1FA61602BR7611320NMZHJVA': { plan_id: 'gestao',        cycle: 'monthly',    amount: 79.90 },
  'P-70F180255U005462PNMZHKCA': { plan_id: 'gestao',        cycle: 'quarterly',  amount: 224.90 },
  'P-21833251AE3816011NMZHKSI': { plan_id: 'gestao',        cycle: 'semiannual', amount: 439.90 },
  'P-5K504932D9097613GNMZHK7I': { plan_id: 'gestao',        cycle: 'yearly',     amount: 839.90 },
};

async function getToken(): Promise<string> {
  const r = await fetch(`${apiBase}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      'Authorization': 'Basic ' + btoa(`${CLIENT_ID}:${CLIENT_SECRET}`),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });
  return (await r.json()).access_token;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'METHOD' }, 405);

  const sbUser = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: req.headers.get('Authorization') || '' } } }
  );
  const { data: { user } } = await sbUser.auth.getUser();
  if (!user) return json({ error: 'UNAUTHENTICATED' }, 401);

  const { subscriptionID } = await req.json();
  if (!subscriptionID) return json({ error: 'MISSING_SUBSCRIPTION_ID' }, 400);

  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  const { data: tenant } = await sb.from('tenants').select('id').eq('owner_id', user.id).maybeSingle();
  if (!tenant) return json({ error: 'NO_TENANT' }, 404);

  // Consulta o PayPal para ver o plano REAL
  const token = await getToken();
  const r = await fetch(`${apiBase}/v1/billing/subscriptions/${subscriptionID}`, {
    headers: { 'Authorization': 'Bearer ' + token },
  });
  if (!r.ok) return json({ error: 'PAYPAL_FETCH_FAILED', status: r.status }, 502);
  const sub = await r.json();

  const mapped = PLAN_MAP[sub.plan_id];
  if (!mapped) return json({ error: 'UNKNOWN_PLAN', paypal_plan_id: sub.plan_id }, 400);

  const upsert = await sb.from('subscriptions').upsert({
    tenant_id: tenant.id,
    user_id: user.id,
    paypal_subscription_id: subscriptionID,
    paypal_plan_id: sub.plan_id,
    plan_id: mapped.plan_id,
    cycle: mapped.cycle,
    amount: mapped.amount,
    currency: sub.billing_info?.last_payment?.amount?.currency_code || 'BRL',
    status: sub.status === 'ACTIVE' ? 'active' : 'approval_pending',
    started_at: sub.start_time || null,
    next_billing_at: sub.billing_info?.next_billing_time || null,
  }, { onConflict: 'paypal_subscription_id' }).select().single();

  if (upsert.error) return json({ error: 'DB_UPSERT_FAILED', detail: upsert.error.message }, 500);

  await sb.from('tenants').update({
    subscription_status: sub.status === 'ACTIVE' ? 'active' : 'trial',
    plan_id: mapped.plan_id,
    plan_cycle: mapped.cycle,
    paypal_subscription_id: subscriptionID,
    paypal_plan_id: sub.plan_id,
    subscription_started_at: sub.start_time || new Date().toISOString(),
  }).eq('id', tenant.id);

  return json({ ok: true, plan_id: mapped.plan_id, cycle: mapped.cycle, status: sub.status }, 200);
});

function json(obj: unknown, status = 200): Response {
  return new Response(JSON.stringify(obj), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
}