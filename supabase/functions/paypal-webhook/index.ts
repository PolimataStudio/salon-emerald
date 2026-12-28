// Webhook PayPal → Supabase. Idempotente.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const env = Deno.env.get('PAYPAL_ENV') || 'live';
const apiBase = env === 'sandbox' ? 'https://api-m.sandbox.paypal.com' : 'https://api-m.paypal.com';
const CLIENT_ID = Deno.env.get('PAYPAL_CLIENT_ID')!;
const CLIENT_SECRET = Deno.env.get('PAYPAL_CLIENT_SECRET')!;
const WEBHOOK_ID = Deno.env.get('PAYPAL_WEBHOOK_ID')!;
const SUPPORT_EMAIL = Deno.env.get('SUPPORT_NOTIFICATION_EMAIL') || 'msstore.msi19@gmail.com';
const STATIC_FORMS_API_KEY = Deno.env.get('STATIC_FORMS_API_KEY') || 'sf_bfefb8c8b163999cf38bce31';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

async function getAccessToken(): Promise<string> {
  const r = await fetch(`${apiBase}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      'Authorization': 'Basic ' + btoa(`${CLIENT_ID}:${CLIENT_SECRET}`),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });
  const j = await r.json();
  if (!j.access_token) throw new Error('PayPal token failed: ' + JSON.stringify(j));
  return j.access_token;
}

async function verifySignature(req: Request, rawBody: string): Promise<boolean> {
  const headers = {
    auth_algo: req.headers.get('paypal-auth-algo') || '',
    cert_url: req.headers.get('paypal-cert-url') || '',
    transmission_id: req.headers.get('paypal-transmission-id') || '',
    transmission_sig: req.headers.get('paypal-transmission-sig') || '',
    transmission_time: req.headers.get('paypal-transmission-time') || '',
  };
  const token = await getAccessToken();
  const r = await fetch(`${apiBase}/v1/notifications/verify-webhook-signature`, {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...headers,
      webhook_id: WEBHOOK_ID,
      webhook_event: JSON.parse(rawBody),
    }),
  });
  const j = await r.json();
  return j.verification_status === 'SUCCESS';
}

async function notifySupport(subject: string, message: string): Promise<void> {
  try {
    await fetch('https://api.staticforms.dev/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        apiKey: STATIC_FORMS_API_KEY,
        _subject: subject,
        _replyto: SUPPORT_EMAIL,
        email: SUPPORT_EMAIL,
        message,
      }).toString(),
    });
  } catch (e) { console.error('[staticforms]', e); }
}

async function handleActivated(resource: any): Promise<void> {
  const subId = resource.id;
  const planId = resource.plan_id;
  const tenant = await sb.from('tenants').select('id, name').eq('paypal_subscription_id', subId).maybeSingle();
  if (!tenant.data) {
    // primeira vez: tenta casar por subscriber (email) ou por custom_id
    const email = resource.subscriber?.email_address;
    if (email) {
      const { data: userRes } = await sb.auth.admin.listUsers();
      const user = userRes.users.find(u => u.email === email);
      if (user) {
        const { data: t } = await sb.from('tenants').select('id, name').eq('owner_id', user.id).maybeSingle();
        if (t) {
          await sb.from('tenants').update({
            subscription_status: 'active',
            paypal_subscription_id: subId,
            paypal_plan_id: planId,
            subscription_started_at: resource.start_time || new Date().toISOString(),
          }).eq('id', t.id);
          return;
        }
      }
    }
    return;
  }
  await sb.from('tenants').update({
    subscription_status: 'active',
    paypal_plan_id: planId,
    subscription_started_at: resource.start_time || new Date().toISOString(),
  }).eq('id', tenant.data.id);
  await sb.from('subscriptions').update({ status: 'active', started_at: resource.start_time || new Date().toISOString() }).eq('paypal_subscription_id', subId);
  await notifySupport('Emerald Salon — Assinatura ativada', `Assinatura ${subId} ativada. Tenant: ${tenant.data.name}`);
}

async function handleCancelled(resource: any): Promise<void> {
  const subId = resource.id;
  const endsAt = resource.billing_info?.next_billing_time || new Date().toISOString();
  const { data: tenant } = await sb.from('tenants').select('id, name').eq('paypal_subscription_id', subId).maybeSingle();
  if (tenant) {
    await sb.from('tenants').update({
      subscription_status: 'cancelled',
      subscription_ends_at: endsAt,
    }).eq('id', tenant.id);
    await notifySupport('Emerald Salon — Assinatura cancelada', `Assinatura ${subId} cancelada. Tenant: ${tenant.name}. Fim do período: ${endsAt}`);
  }
  await sb.from('subscriptions').update({ status: 'cancelled', ends_at: endsAt }).eq('paypal_subscription_id', subId);
}

async function handleSuspended(resource: any): Promise<void> {
  const subId = resource.id;
  const { data: tenant } = await sb.from('tenants').select('id').eq('paypal_subscription_id', subId).maybeSingle();
  if (tenant) await sb.from('tenants').update({ subscription_status: 'suspended' }).eq('id', tenant.id);
  await sb.from('subscriptions').update({ status: 'suspended' }).eq('paypal_subscription_id', subId);
}

async function handleExpired(resource: any): Promise<void> {
  const subId = resource.id;
  const { data: tenant } = await sb.from('tenants').select('id').eq('paypal_subscription_id', subId).maybeSingle();
  if (tenant) await sb.from('tenants').update({ subscription_status: 'expired' }).eq('id', tenant.id);
  await sb.from('subscriptions').update({ status: 'expired' }).eq('paypal_subscription_id', subId);
}

async function handlePaymentCompleted(resource: any): Promise<void> {
  const subId = resource.billing_agreement_id || resource.subscription_id;
  if (!subId) return;
  const { data: tenant } = await sb.from('tenants').select('id').eq('paypal_subscription_id', subId).maybeSingle();
  if (!tenant) return;
  await sb.from('payments').insert({
    tenant_id: tenant.id,
    method: 'paypal',
    amount: Number(resource.amount?.total || 0),
    status: 'paid',
    reference: resource.id,
    notes: `PayPal SALE ${resource.id}`,
  });
}

async function handlePaymentFailed(resource: any): Promise<void> {
  const subId = resource.billing_agreement_id || resource.id;
  if (!subId) return;
  const { data: tenant } = await sb.from('tenants').select('id').eq('paypal_subscription_id', subId).maybeSingle();
  if (tenant) await sb.from('tenants').update({ subscription_status: 'past_due' }).eq('id', tenant.id);
  await sb.from('subscriptions').update({ status: 'past_due' }).eq('paypal_subscription_id', subId);
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const raw = await req.text();

  try {
    const sigOk = await verifySignature(req, raw);
    if (!sigOk) return new Response('Invalid signature', { status: 401 });

    const event = JSON.parse(raw);
    const eventId = event.id;
    const eventType = event.event_type;
    const resource = event.resource || {};

    // Idempotência
    const exists = await sb.from('paypal_events').select('id').eq('event_id', eventId).maybeSingle();
    if (exists.data) return new Response('duplicate', { status: 200 });

    await sb.from('paypal_events').insert({
      event_id: eventId, event_type: eventType,
      resource_id: resource.id || null, payload: event,
    });

    switch (eventType) {
      case 'BILLING.SUBSCRIPTION.ACTIVATED': await handleActivated(resource); break;
      case 'BILLING.SUBSCRIPTION.CANCELLED': await handleCancelled(resource); break;
      case 'BILLING.SUBSCRIPTION.SUSPENDED': await handleSuspended(resource); break;
      case 'BILLING.SUBSCRIPTION.EXPIRED':   await handleExpired(resource); break;
      case 'PAYMENT.SALE.COMPLETED':         await handlePaymentCompleted(resource); break;
      case 'BILLING.SUBSCRIPTION.PAYMENT.FAILED': await handlePaymentFailed(resource); break;
    }

    await sb.from('paypal_events').update({ processed_at: new Date().toISOString() }).eq('event_id', eventId);
    return new Response('ok', { status: 200 });
  } catch (e) {
    console.error('[webhook]', e);
    return new Response('error', { status: 500 });
  }
});