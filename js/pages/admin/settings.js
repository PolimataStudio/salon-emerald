import { h, mount } from '../../utils/dom.js';
import { getSupabase } from '../../core/supabase.js';
import { appShell } from './_shell.js';
import { toastSuccess, toastError } from '../../components/toast.js';
import { slugify } from '../../utils/validation.js';
import { publicBookingUrl } from '../../utils/url.js';

export async function renderSettings(root, { user }) {
  const app = root || document.getElementById('app');
  const sb = getSupabase();
  const { data: tenants } = await sb.from('tenants').select();
  const tenant = tenants?.[0];
  if (!tenant) { location.hash = '#/app/onboarding'; return; }

  const settings = tenant.settings || {};
  const bookingUrl = publicBookingUrl(tenant.slug);

  const form = h('form', { class: 'form' },
    h('div', { class: 'field' },
      h('label', { class: 'field__label' }, 'Nome do salão'),
      h('input', { class: 'input', name: 'name', value: tenant.name, required: true })
    ),
    h('div', { class: 'field' },
      h('label', { class: 'field__label' }, 'Link público (slug)'),
      h('input', { class: 'input', name: 'slug', value: tenant.slug, required: true })
    ),
    h('div', { class: 'field' },
      h('label', { class: 'field__label' }, 'WhatsApp para confirmações de agendamento'),
      h('input', {
        class: 'input', name: 'whatsapp', type: 'tel',
        value: settings.whatsapp || '',
        placeholder: 'Ex.: 5584999999999 ou (84) 99999-9999',
      }),
      h('div', { class: 'field__help' }, 'Recebe as mensagens dos clientes ao confirmarem no link público. Informe DDD + número.')
    ),
    h('div', { class: 'grid grid--2' },
      h('div', { class: 'field' },
        h('label', { class: 'field__label' }, 'Abre'),
        h('input', { class: 'input', name: 'open', type: 'time', value: settings.open || '09:00' })
      ),
      h('div', { class: 'field' },
        h('label', { class: 'field__label' }, 'Fecha'),
        h('input', { class: 'input', name: 'close', type: 'time', value: settings.close || '19:00' })
      ),
    ),
    h('div', { class: 'grid grid--2' },
      h('div', { class: 'field' },
        h('label', { class: 'field__label' }, 'Intervalo entre horários (min)'),
        h('select', { class: 'select', name: 'slot_interval' },
          [10, 15, 20, 30, 60].map(v =>
            h('option', { value: v, selected: (settings.slot_interval || 30) === v }, `${v} min`)
          )
        )
      ),
      h('div', { class: 'field' },
        h('label', { class: 'field__label' }, 'Comissão padrão (%)'),
        h('input', {
          class: 'input', name: 'default_commission_pct', type: 'number',
          min: 0, max: 100, step: '1', value: settings.default_commission_pct || 40
        })
      ),
    ),
    h('div', { class: 'grid grid--2' },
      h('div', { class: 'field' },
        h('label', { class: 'field__label' }, 'Retenção de solicitações pendentes (min)'),
        h('input', {
          class: 'input', name: 'pending_ttl_minutes', type: 'number',
          min: 5, max: 120, step: 5, value: settings.pending_ttl_minutes || 15
        }),
        h('div', { class: 'field__help' }, 'Tempo que uma solicitação aguardando confirmação ocupa o horário antes de expirar.')
      ),
    ),
    h('div', { style: { display: 'flex', gap: 'var(--s-2)', marginTop: 'var(--s-3)' } },
      h('button', { class: 'btn btn--primary', type: 'submit' }, 'Salvar configurações')
    )
  );

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const waRaw = String(fd.get('whatsapp') || '').trim();
    const waDigits = waRaw.replace(/\D/g, '');
    if (waRaw && waDigits.length < 10) {
      toastError('WhatsApp inválido. Informe DDD + número (mín. 10 dígitos).');
      return;
    }
    try {
      const { error } = await sb.from('tenants').update({
        name: fd.get('name'),
        slug: slugify(fd.get('slug')),
        settings: {
          ...settings,
          whatsapp: waDigits,
          open: fd.get('open'),
          close: fd.get('close'),
          slot_interval: Number(fd.get('slot_interval')),
          default_commission_pct: Number(fd.get('default_commission_pct')),
          pending_ttl_minutes: Number(fd.get('pending_ttl_minutes') || 15),
        },
      }).eq('id', tenant.id);
      if (error) throw new Error(error.message || 'Falha ao salvar.');
      toastSuccess('Configurações salvas.');
      renderSettings(root, { user });
    } catch (err) {
      toastError(err.message || 'Falha ao salvar.');
    }
  });

  const content = h('div', {},
    trialCard(tenant),
    h('div', { class: 'card', style: { marginBottom: 'var(--s-5)' } },
      h('h3', {}, 'Link público de agendamento'),
      h('div', { style: { display: 'flex', gap: 'var(--s-2)', alignItems: 'center', flexWrap: 'wrap', marginTop: 'var(--s-3)' } },
        h('code', {
          style: {
            background: 'var(--n-100)', padding: 'var(--s-2) var(--s-3)',
            borderRadius: 'var(--r-md)', fontSize: '13px', wordBreak: 'break-all', flex: '1 1 320px'
          }
        }, bookingUrl),
        h('button', {
          class: 'btn btn--secondary btn--sm', type: 'button',
          onClick: async () => {
            try { await navigator.clipboard.writeText(bookingUrl); toastSuccess('Link copiado.'); }
            catch { toastError('Não foi possível copiar.'); }
          }
        }, 'Copiar'),
        h('a', { class: 'btn btn--primary btn--sm', href: `#/agendar/${tenant.slug}`, target: '_blank' }, 'Abrir')
      )
    ),
    h('div', { class: 'card', style: { marginBottom: 'var(--s-5)' } },
      h('h3', {}, 'Negócio e horários'),
      h('div', { style: { marginTop: 'var(--s-3)' } }, form)
    ),
    h('div', { class: 'card' },
      h('h3', {}, 'Outros cadastros'),
      h('p', { style: { fontSize: '13px', color: 'var(--salon-muted)' } }, 'Edite serviços, profissionais e clientes pelas abas dedicadas.'),
      h('div', { style: { display: 'flex', gap: 'var(--s-2)', marginTop: 'var(--s-3)', flexWrap: 'wrap' } },
        h('a', { class: 'btn btn--secondary btn--sm', href: '#/app/servicos' }, 'Serviços'),
        h('a', { class: 'btn btn--secondary btn--sm', href: '#/app/profissionais' }, 'Profissionais'),
        h('a', { class: 'btn btn--secondary btn--sm', href: '#/app/clientes' }, 'Clientes'),
      )
    )
  );

  mount(app, appShell({ active: 'settings', user, title: 'Configurações', content }));
}

function trialCard(tenant) {
  const status = tenant.subscription_status || 'active';
  const base = { marginBottom: 'var(--s-5)' };
  if (status === 'active') {
    return h('div', { class: 'card', style: base },
      h('h3', {}, 'Assinatura'),
      h('p', { style: { color: 'var(--salon-muted)', marginTop: 'var(--s-2)' } }, 'Assinatura ativa. Obrigado por confiar no Salão Emerald.'),
      h('div', { style: { display: 'flex', gap: 'var(--s-2)', marginTop: 'var(--s-3)', flexWrap: 'wrap' } },
        h('a', { class: 'btn btn--secondary btn--sm', href: '#/planos' }, 'Ver planos'),
        h('button', { class: 'btn btn--secondary btn--sm', onClick: () => exportTenantData(tenant) }, 'Exportar dados')
      )
    );
  }
  const isTrial = status === 'trial';
  const ended = isTrial && tenant.trial_ends_at && new Date(tenant.trial_ends_at) <= new Date();
  const title = isTrial && !ended ? 'Período de teste' : 'Assinatura inativa';
  let msg;
  if (isTrial && !ended) {
    const hrs = Math.ceil((new Date(tenant.trial_ends_at) - new Date()) / (60 * 60 * 1000));
    msg = `Você está no período de teste gratuito. Restam ${hrs} hora${hrs > 1 ? 's' : ''}.`;
  } else if (ended) {
    msg = 'Seu período de teste encerrou. Seus dados estão preservados. Escolha um plano para voltar a operar.';
  } else {
    msg = 'Sua assinatura está inativa. Seus dados estão preservados. Escolha um plano para voltar a operar.';
  }
  return h('div', { class: 'card', style: base },
    h('h3', {}, title),
    h('p', { style: { color: 'var(--salon-muted)', marginTop: 'var(--s-2)' } }, msg),
    h('div', { style: { display: 'flex', gap: 'var(--s-2)', marginTop: 'var(--s-3)', flexWrap: 'wrap' } },
      h('a', { class: 'btn btn--primary btn--sm', href: '#/planos' }, 'Ver planos'),
      h('button', { class: 'btn btn--secondary btn--sm', onClick: () => exportTenantData(tenant) }, 'Exportar dados')
    )
  );
}

async function exportTenantData(tenant) {
  try {
    const sb = getSupabase();
    const [clients, professionals, services, bookings, orders, order_items] = await Promise.all([
      sb.from('clients').select(),
      sb.from('professionals').select(),
      sb.from('services').select(),
      sb.from('bookings').select(),
      sb.from('orders').select(),
      sb.from('order_items').select(),
    ]);
    const payload = {
      tenant: { id: tenant.id, name: tenant.name, slug: tenant.slug, settings: tenant.settings },
      clients: clients?.data || [],
      professionals: professionals?.data || [],
      services: services?.data || [],
      bookings: bookings?.data || [],
      orders: orders?.data || [],
      order_items: order_items?.data || [],
      exported_at: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `salon-emerald-${tenant.slug}-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toastSuccess('Dados exportados.');
  } catch (e) {
    toastError(e.message || 'Falha ao exportar.');
  }
}