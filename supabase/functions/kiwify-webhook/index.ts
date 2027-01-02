// supabase/functions/kiwify-webhook/index.ts
// Recebe, valida, registra e processa webhooks da Kiwify.
// Idempotente. Falha fechada em validação de assinatura.
//
// CONTRATO ASSUMIDO (verificar em docs.kiwify.com.br):
//   - POST com JSON no body.
//   - Assinatura em `?signature=` (query) OU header `X-Kiwify-Signature`.
//   - HMAC-SHA1(body_raw, KIWIFY_WEBHOOK_TOKEN) em hex.
// Se a Kiwify usar outro mecanismo, ajuste `extractSignature()` e `verifySignature()`.
// O código loga o que recebeu para diagnóstico nos primeiros envios.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'METHOD_NOT_ALLOWED' }, 405);

  try {
    const rawBody = await req.text();
    const url = new URL(req.url);

    // ============== Validação de assinatura ==============
    const token = Deno.env.get('KIWIFY_WEBHOOK_TOKEN') || '';
    if (!token) {
      console.error('[kiwify-webhook] KIWIFY_WEBHOOK_TOKEN não configurado');
      return json({ error: 'WEBHOOK_NOT_CONFIGURED' }, 500);
    }

    const signature = extractSignature(req, url);
    if (!signature) {
      console.warn('[kiwify-webhook] Sem assinatura no request.', {
        queryKeys: [...url.searchParams.keys()],
        headerKeys: [...req.headers.keys()].filter(k => k.includes('sign')),
      });
      return json({ error: 'MISSING_SIGNATURE' }, 401);
    }

    const ok = await verifySignature(rawBody, signature, token);
    if (!ok) {
      console.warn('[kiwify-webhook] Assinatura inválida');
      return json({ error: 'INVALID_SIGNATURE' }, 401);
    }

    // ============== Parse ==============
    let payload: any;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return json({ error: 'INVALID_JSON' }, 400);
    }

    // Extrai campos comuns (múltiplas convenções possíveis)
    const eventType = String(
      payload?.event || payload?.webhook_event_type || payload?.type || ''
    ).trim();
    const orderId = String(
      payload?.order_id || payload?.Order?.id || payload?.order?.id || ''
    ).trim() || null;
    const subscriptionId = String(
      payload?.subscription_id || payload?.Subscription?.id || payload?.subscription?.id || ''
    ).trim() || null;
    const customerEmail = String(
      payload?.Customer?.email || payload?.customer?.email || payload?.email ||
      payload?.buyer?.email || ''
    ).trim().toLowerCase() || null;
    const sck = String(
      payload?.sck || payload?.Tracking?.sck || payload?.tracking?.sck ||
      payload?.src || ''
    ).trim() || null;

    // ============== Dedup ==============
    const eventSig = buildEventSignature({
      eventType, orderId, subscriptionId, customerEmail, sck, payload,
    });

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseService = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const admin = createClient(supabaseUrl, supabaseService);

    const { data: eventRow, error: insertErr } = await admin
      .from('kiwify_webhook_events')
      .insert({
        event_signature: eventSig,
        event_type: eventType || null,
        order_id: orderId,
        subscription_id: subscriptionId,
        payload,
        status: 'received',
      })
      .select()
      .single();

    if (insertErr) {
      if (String(insertErr.message || '').toLowerCase().includes('duplicate key')) {
        console.log('[kiwify-webhook] Evento duplicado, ignorado:', eventSig);
        return json({ ok: true, duplicate: true }, 200);
      }
      console.error('[kiwify-webhook] Insert error:', insertErr);
      return json({ error: 'DB_ERROR', detail: insertErr.message }, 500);
    }

    // ============== Processamento ==============
    try {
      await processEvent(admin, eventRow, payload, {
        eventType, orderId, subscriptionId, customerEmail, sck,
      });
      await admin.from('kiwify_webhook_events').update({
        status: 'processed',
        processed_at: new Date().toISOString(),
      }).eq('id', eventRow.id);
    } catch (procErr) {
      console.error('[kiwify-webhook] Process error:', procErr);
      await admin.from('kiwify_webhook_events').update({
        status: 'failed',
        error_message: String((procErr as Error)?.message || procErr).slice(0, 1000),
      }).eq('id', eventRow.id);
      return json({ error: 'PROCESSING_FAILED', detail: String((procErr as Error)?.message || procErr) }, 500);
    }

    return json({ ok: true, event_id: eventRow.id });
  } catch (err) {
    console.error('[kiwify-webhook] Unexpected:', err);
    return json({ error: 'INTERNAL_ERROR', detail: String((err as Error)?.message || err) }, 500);
  }
});

// ============================================================
// Assinatura
// ============================================================
function extractSignature(req: Request, url: URL): string | null {
  return url.searchParams.get('signature')
    || req.headers.get('x-kiwify-signature')
    || req.headers.get('kiwify-signature')
    || url.searchParams.get('token')
    || null;
}

async function verifySignature(rawBody: string, received: string, secret: string): Promise<boolean> {
  // Tenta SHA-1 e SHA-256 (cobre variações de versão do webhook)
  const sha1 = await hmacHex(rawBody, secret, 'SHA-1');
  if (timingSafeEqual(sha1, received)) return true;
  const sha256 = await hmacHex(rawBody, secret, 'SHA-256');
  if (timingSafeEqual(sha256, received)) return true;
  return false;
}

async function hmacHex(message: string, secret: string, alg: 'SHA-1' | 'SHA-256'): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw', enc.encode(secret),
    { name: 'HMAC', hash: alg },
    false, ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

function timingSafeEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return result === 0;
}

// ============================================================
// Idempotência / assinatura do evento
// ============================================================
function buildEventSignature(fields: {
  eventType: string; orderId: string | null; subscriptionId: string | null;
  customerEmail: string | null; sck: string | null; payload: any;
}): string {
  const explicitId = String(
    fields.payload?.event_id || fields.payload?.id || fields.payload?.webhook_id || ''
  ).trim();
  if (explicitId) return `evt:${explicitId}`;

  // Sem event_id explícito: usa hash estável dos campos relevantes
  const parts = [
    fields.eventType || '',
    fields.orderId || '',
    fields.subscriptionId || '',
    fields.customerEmail || '',
    fields.sck || '',
  ];
  return `sig:${parts.join('|')}`;
}

// ============================================================
// Correlação intent ↔ evento
// ============================================================
async function findIntent(admin: any, meta: {
  sck: string | null; orderId: string | null; customerEmail: string | null;
}) {
  // 1) por sck (correlation_id)
  if (meta.sck) {
    const { data } = await admin
      .from('kiwify_checkout_intents')
      .select('*').eq('correlation_id', meta.sck).limit(1).maybeSingle();
    if (data) return data;
  }
  // 2) por order_id já conhecido
  if (meta.orderId) {
    const { data } = await admin
      .from('kiwify_checkout_intents')
      .select('*').eq('kiwify_order_id', meta.orderId).limit(1).maybeSingle();
    if (data) return data;
  }
  // 3) por email (últimas 5 intents não pagas em 2h)
  if (meta.customerEmail) {
    const since = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
    const { data } = await admin
      .from('kiwify_checkout_intents')
      .select('*')
      .ilike('user_email', meta.customerEmail)
      .neq('status', 'paid')
      .gte('created_at', since)
      .order('created_at', { ascending: false })
      .limit(5);
    if (data && data.length === 1) return data[0];
    if (data && data.length > 1) {
      // Múltiplas intenções do mesmo email: sinaliza para análise
      throw new Error(`Múltiplas intenções recentes para ${meta.customerEmail}. Resolva manualmente.`);
    }
  }
  return null;
}

// ============================================================
// Processamento por tipo de evento
// ============================================================
async function processEvent(admin: any, eventRow: any, payload: any, meta: {
  eventType: string; orderId: string | null; subscriptionId: string | null;
  customerEmail: string | null; sck: string | null;
}) {
  const intent = await findIntent(admin, {
    sck: meta.sck, orderId: meta.orderId, customerEmail: meta.customerEmail,
  });
  if (!intent) {
    throw new Error(`Intent não encontrada. sck=${meta.sck} order=${meta.orderId} email=${meta.customerEmail}`);
  }

  const t = (meta.eventType || '').toLowerCase();

  const isPaid     = t.includes('paid') || t.includes('approved') || t.includes('compra_aprovada') || t.includes('payment_success');
  const isRenewed  = t.includes('renew');
  const isRefunded = t.includes('refund') || t.includes('reembolso');
  const isChargeback = t.includes('chargeback');
  const isCancel   = t.includes('cancel');
  const isPending  = t.includes('pending') || t.includes('waiting') || t.includes('aguardando');
  const isFailed   = t.includes('failed') || t.includes('recusad') || t.includes('refused');

  if (isPaid || isRenewed)      return handlePaid(admin, intent, payload, meta);
  if (isPending)                return handlePending(admin, intent, payload, meta);
  if (isFailed)                 return handleFailed(admin, intent, payload, meta);
  if (isCancel)                 return handleCancel(admin, intent, payload, meta);
  if (isRefunded)               return handleRefund(admin, intent, payload, meta);
  if (isChargeback)             return handleChargeback(admin, intent, payload, meta);

  // Evento desconhecido: registra e ignora (não falha)
  console.warn('[kiwify-webhook] Evento não classificado:', meta.eventType);
}

const CYCLE_DAYS: Record<string, number> = {
  monthly: 30, quarterly: 90, semiannual: 180, yearly: 365,
};

function computePeriodEnd(cycle: string, payload: any): string {
  const fromPayload =
    payload?.Subscription?.current_period_end ||
    payload?.subscription?.current_period_end ||
    payload?.access_until ||
    payload?.next_billing_date ||
    payload?.Subscription?.next_billing_date;
  if (fromPayload) {
    const d = new Date(fromPayload);
    if (!isNaN(d.getTime())) return d.toISOString();
  }
  const days = CYCLE_DAYS[cycle] || 30;
  return new Date(Date.now() + days * 86400 * 1000).toISOString();
}

async function handlePaid(admin: any, intent: any, payload: any, meta: any) {
  const now = new Date().toISOString();
  const periodEnd = computePeriodEnd(intent.plan_cycle, payload);

  // 1) Atualiza tenant (fonte de verdade do acesso)
  const { error: tenErr } = await admin.from('tenants').update({
    plan_id: intent.plan_id,
    plan_cycle: intent.plan_cycle,
    subscription_status: 'active',
    payment_provider: 'kiwify',
    kiwify_subscription_id: meta.subscriptionId || intent.kiwify_subscription_id || null,
    kiwify_customer_id: intent.kiwify_customer_id || meta.customerEmail || null,
    kiwify_customer_email: meta.customerEmail || intent.user_email || null,
    kiwify_last_event_at: now,
    subscription_current_period_end: periodEnd,
    trial_ends_at: null,
  }).eq('id', intent.tenant_id);
  if (tenErr) throw new Error('Falha ao atualizar tenant: ' + tenErr.message);

  // 2) Registra pagamento (idempotente pela unique index)
  const { error: payErr } = await admin.from('kiwify_payments').upsert({
    tenant_id: intent.tenant_id,
    subscription_id: intent.id,
    kiwify_order_id: meta.orderId,
    kiwify_subscription_id: meta.subscriptionId,
    amount: intent.amount,
    currency: intent.currency,
    status: 'approved',
    paid_at: now,
    raw_event_id: null,
  }, { onConflict: 'kiwify_order_id,kiwify_charge_id' });
  if (payErr) console.warn('[kiwify-webhook] payment upsert:', payErr.message);

  // 3) Marca intent como paga
  await admin.from('kiwify_checkout_intents').update({
    status: 'paid',
    kiwify_order_id: meta.orderId,
    kiwify_subscription_id: meta.subscriptionId,
    updated_at: now,
  }).eq('id', intent.id);
}

async function handlePending(admin: any, intent: any, payload: any, meta: any) {
  await admin.from('kiwify_checkout_intents').update({
    status: 'payment_pending',
    kiwify_order_id: meta.orderId || intent.kiwify_order_id || null,
    kiwify_subscription_id: meta.subscriptionId || intent.kiwify_subscription_id || null,
    updated_at: new Date().toISOString(),
  }).eq('id', intent.id);
}

async function handleFailed(admin: any, intent: any, payload: any, meta: any) {
  await admin.from('kiwify_checkout_intents').update({
    status: 'rejected',
    updated_at: new Date().toISOString(),
  }).eq('id', intent.id);
}

async function handleCancel(admin: any, intent: any, payload: any, meta: any) {
  // Mantém subscription_status='active' até fim do período.
  // O webhook 'subscription.expired' (quando existir) fará a transição para 'expired'.
  await admin.from('tenants').update({
    kiwify_subscription_id: meta.subscriptionId || null,
    kiwify_last_event_at: new Date().toISOString(),
  }).eq('id', intent.tenant_id);
  await admin.from('kiwify_checkout_intents').update({
    status: 'cancelled',
    updated_at: new Date().toISOString(),
  }).eq('id', intent.id);
}

async function handleRefund(admin: any, intent: any, payload: any, meta: any) {
  await admin.from('kiwify_payments').update({
    status: 'refunded',
    refunded_at: new Date().toISOString(),
  }).eq('kiwify_order_id', meta.orderId).eq('tenant_id', intent.tenant_id);
  // Reembolso → remove acesso (regra de negócio: reembolso = fim imediato)
  await admin.from('tenants').update({
    subscription_status: 'expired',
    kiwify_last_event_at: new Date().toISOString(),
  }).eq('id', intent.tenant_id);
}

async function handleChargeback(admin: any, intent: any, payload: any, meta: any) {
  await admin.from('kiwify_payments').update({
    status: 'chargeback',
  }).eq('kiwify_order_id', meta.orderId).eq('tenant_id', intent.tenant_id);
  await admin.from('tenants').update({
    subscription_status: 'expired',
    kiwify_last_event_at: new Date().toISOString(),
  }).eq('id', intent.tenant_id);
}

function json(obj: unknown, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}