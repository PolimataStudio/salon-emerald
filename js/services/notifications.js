// js/services/notifications.js
// Envia notificações administrativas via Static Forms.
// Endpoint configurado para msstore.msi19@gmail.com (no painel Static Forms).

const STATIC_FORMS_ENDPOINT = 'https://api.staticforms.dev/submit';
const STATIC_FORMS_API_KEY = 'sf_bfefb8c8b163999cf38bce31';

async function post(subject, payload) {
  try {
    const body = new URLSearchParams({
      apiKey: STATIC_FORMS_API_KEY,
      _subject: subject,
      ...Object.fromEntries(
        Object.entries(payload).map(([k, v]) => [k, v == null ? '' : String(v)])
      ),
    });
    await fetch(STATIC_FORMS_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
  } catch (e) {
    console.warn('[notifications]', e);
  }
}

export async function notifyNewSignup({ name, email, phone, salonName, city, state, planId, cycle }) {
  await post('Emerald Salon — Novo cadastro', {
    name, email, phone, salonName, city, state,
    planId: planId || '—',
    cycle: cycle || '—',
    status: 'pagamento pendente',
    createdAt: new Date().toISOString(),
  });
}

export async function notifySubscriptionPaid({ name, email, phone, salonName, planName, cycle, amount, subscriptionId }) {
  await post(`Emerald Salon — Pagamento confirmado — ${planName}`, {
    name, email, phone, salonName,
    planName, cycle, amount,
    subscriptionId,
    paidAt: new Date().toISOString(),
  });
}