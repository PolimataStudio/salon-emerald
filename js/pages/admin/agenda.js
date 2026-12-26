import { h, mount } from '../../utils/dom.js';
import { getSupabase } from '../../core/supabase.js';
import { formatDateBR, formatTimeBR, todayISO, addDaysISO } from '../../utils/date.js';
import { emptyState } from '../../components/empty.js';
import { appShell } from './_shell.js';
import { toastSuccess, toastError } from '../../components/toast.js';
import { openModal } from '../../components/modal.js';

export async function renderAgenda(root, { user, params }) {
  const app = root || document.getElementById('app');
  const sb = getSupabase();
  const date = params?.date || todayISO();

  const [{ data: bookings }, { data: professionals }, { data: services }] = await Promise.all([
    sb.from('bookings').select('*').limit(500),
    sb.from('professionals').select('*').limit(100),
    sb.from('services').select('*').limit(100),
  ]);

  const dayBookings = (bookings || []).filter(b => (b.starts_at || '').startsWith(date));

  const headerActions = h('div', { style: { display: 'flex', gap: 'var(--s-2)' } },
    h('button', { class: 'btn btn--secondary btn--sm', onClick: () => location.hash = `#/app/agenda?date=${addDaysISO(date, -1)}` }, '← Anterior'),
    h('button', { class: 'btn btn--secondary btn--sm', onClick: () => location.hash = `#/app/agenda?date=${todayISO()}` }, 'Hoje'),
    h('button', { class: 'btn btn--secondary btn--sm', onClick: () => location.hash = `#/app/agenda?date=${addDaysISO(date, 1)}` }, 'Próximo →'),
    h('button', { class: 'btn btn--primary btn--sm', onClick: () => openNewBooking({ services, professionals, date, onCreated: () => renderAgenda(root, { user, params }) }) }, 'Novo agendamento'),
  );

  const nowMs = Date.now();
  const body = dayBookings.length
    ? h('div', { class: 'table-wrap' },
        h('table', { class: 'table' },
          h('thead', {}, h('tr', {},
            h('th', {}, 'Hora'),
            h('th', {}, 'Cliente'),
            h('th', {}, 'Serviço'),
            h('th', {}, 'Profissional'),
            h('th', {}, 'Status'),
            h('th', { class: 'col-actions' }, '')
          )),
          h('tbody', {}, dayBookings
            .sort((a, b) => (a.starts_at || '').localeCompare(b.starts_at || ''))
            .map(b => {
              const isRequested = b.status === 'requested';
              const isExpired = isRequested && b.expires_at && new Date(b.expires_at).getTime() < nowMs;
              const badgeClass = isExpired ? 'cancelled' : (b.status || 'pending');
              const badgeLabel = isExpired ? 'expirado' : (b.status || 'pending');

              return h('tr', {},
                h('td', {}, formatTimeBR(b.starts_at)),
                h('td', {}, b.client_name || b.client_id || '—'),
                h('td', {}, (services || []).find(s => s.id === b.service_id)?.name || '—'),
                h('td', {}, (professionals || []).find(p => p.id === b.professional_id)?.name || '—'),
                h('td', {}, h('span', { class: `badge badge--${badgeClass}` }, badgeLabel)),
                h('td', { class: 'col-actions' },
                  isRequested && !isExpired
                    ? h('button', {
                        class: 'btn btn--primary btn--sm',
                        onClick: async () => {
                          try {
                            await sb.from('bookings').eq('id', b.id).update({ status: 'confirmed' });
                            toastSuccess('Agendamento confirmado.');
                            renderAgenda(root, { user, params });
                          } catch (e) {
                            toastError(e.message || 'Falha ao confirmar.');
                          }
                        }
                      }, 'Confirmar')
                    : null
                )
              );
            })
          )
        )
      )
    : emptyState({
        title: 'Nenhum agendamento neste dia.',
        text: 'Crie um novo agendamento ou compartilhe o link público para que clientes reservem sozinhos.',
        ctaLabel: 'Novo agendamento',
        onCta: () => openNewBooking({ services, professionals, date, onCreated: () => renderAgenda(root, { user, params }) })
      });

  mount(app, appShell({
    active: 'agenda', user,
    title: `Agenda — ${formatDateBR(date)}`,
    actions: headerActions,
    content: body,
  }));
}

function openNewBooking({ services, professionals, date, onCreated }) {
  const sb = getSupabase();
  const form = h('form', { class: 'form' },
    h('div', { class: 'field' },
      h('label', { class: 'field__label' }, 'Cliente'),
      h('input', { class: 'input', name: 'client_name', placeholder: 'Nome do cliente', required: true }),
    ),
    h('div', { class: 'field' },
      h('label', { class: 'field__label' }, 'Telefone'),
      h('input', { class: 'input', name: 'client_phone', placeholder: '(84) 99999-0000' }),
    ),
    h('div', { class: 'field' },
      h('label', { class: 'field__label' }, 'Serviço'),
      h('select', { class: 'select', name: 'service_id', required: true },
        h('option', { value: '' }, 'Selecione...'),
        (services || []).map(s => h('option', { value: s.id }, `${s.name} — ${s.duration_minutes}min`))
      ),
    ),
    h('div', { class: 'field' },
      h('label', { class: 'field__label' }, 'Profissional'),
      h('select', { class: 'select', name: 'professional_id' },
        h('option', { value: '' }, 'Qualquer'),
        (professionals || []).map(p => h('option', { value: p.id }, p.name))
      ),
    ),
    h('div', { class: 'field' },
      h('label', { class: 'field__label' }, 'Data'),
      h('input', { class: 'input', name: 'date', type: 'date', value: date, required: true }),
    ),
    h('div', { class: 'field' },
      h('label', { class: 'field__label' }, 'Hora'),
      h('input', { class: 'input', name: 'time', type: 'time', required: true }),
    ),
  );

  const modal = openModal({
    title: 'Novo agendamento',
    body: form,
    actions: [
      { label: 'Cancelar', className: 'btn--secondary', onClick: () => modal.close() },
      { label: 'Confirmar', className: 'btn--primary', onClick: async () => {
        if (!form.reportValidity()) return;
        const fd = new FormData(form);
        try {
          await sb.from('bookings').insert({
            client_name: fd.get('client_name'),
            client_phone: fd.get('client_phone'),
            service_id: fd.get('service_id'),
            professional_id: fd.get('professional_id') || null,
            starts_at: `${fd.get('date')}T${fd.get('time')}:00`,
            status: 'confirmed',
            source: 'admin',
          });
          toastSuccess('Agendamento confirmado.');
          modal.close();
          onCreated?.();
        } catch (e) { toastError(e.message || 'Falha ao agendar.'); }
      }}
    ]
  });
}