// js/services/notifications.js
// Notificações administrativas via Static Forms.
// Endpoint configurado para msstore.msi19@gmail.com no painel do Static Forms.

const STATIC_FORMS_ENDPOINT = 'https://api.staticforms.dev/submit';
const STATIC_FORMS_API_KEY = 'sf_bfefb8c8b163999cf38bce31';

async function post(subject, payload) {
  try {
    const fields = {
      apiKey: STATIC_FORMS_API_KEY,
      _subject: subject,
      ...Object.fromEntries(
        Object.entries(payload).map(([k, v]) => [k, v == null ? '' : String(v)])
      ),
    };
    const res = await fetch(STATIC_FORMS_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(fields).toString(),
    });
    return res.ok;
  } catch (e) {
    console.warn('[notifications]', e);
    return false;
  }
}

export async function notifyNewSignup({ name, email, phone, salonName, city, state, planId, cycle }) {
  return post('Emerald Salon — Novo cadastro', {
    email, name, phone, salonName, city, state,
    planId: planId || '—', cycle: cycle || '—',
    status: 'pagamento pendente',
    createdAt: new Date().toISOString(),
  });
}

export async function notifySubscriptionPaid({ name, email, phone, salonName, planName, cycle, amount, subscriptionId }) {
  return post(`Emerald Salon — Pagamento confirmado — ${planName}`, {
    email, name, phone, salonName,
    planName, cycle, amount, subscriptionId,
    paidAt: new Date().toISOString(),
  });
}

export async function notifySupportRequest({
  protocol, tenantName, userName, userEmail, subject, category, module, priority, description, contactExtra,
}) {
  const message = [
    `Protocolo: ${protocol || '—'}`,
    `Estabelecimento: ${tenantName || '—'}`,
    `Usuário: ${userName || '—'} (${userEmail || '—'})`,
    `Assunto: ${subject || '—'}`,
    `Categoria: ${category || '—'}`,
    `Módulo: ${module || '—'}`,
    `Urgência: ${priority || '—'}`,
    `Descrição: ${description || '—'}`,
    contactExtra ? `Contato adicional: ${contactExtra}` : '',
  ].filter(Boolean).join('\n');

  return post(`[Suporte] ${protocol || 'sem protocolo'} — ${subject || 'novo chamado'}`, {
    email: userEmail || 'no-reply@emeraldsalon.app',
    name: userName || tenantName || 'Emerald Salon',
    message,
    protocol, tenantName, subject, category, module, priority, description,
    contactExtra: contactExtra || '',
    _replyto: userEmail || '',
  });
}