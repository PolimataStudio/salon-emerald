import { h, mount } from '../../utils/dom.js';
import { getSupabase } from '../../core/supabase.js';
import { formatDateBR, formatTimeBR, todayISO, addDaysISO, toLocalISO, tenantLocalToUTC } from '../../utils/date.js';
import { emptyState } from '../../components/empty.js';
import { appShell } from './_shell.js';
import { toastSuccess, toastError } from '../../components/toast.js';
import { openModal } from '../../components/modal.js';
import { currency } from '../../utils/format.js';

const pageState = {
  selectionMode: false,
  selectedIds: new Set(),
  expandedBookings: new Set(),
};

export async function renderAgenda(root, { user, params }) {
  const app = root || document.getElementById('app');
  const sb = getSupabase();
  const date = params?.date || todayISO();

  const [{ data: bookings }, { data: professionals }, { data: services }, { data: tenants }, { data: orders }] = await Promise.all([
    sb.from('bookings').select('*').limit(500),
    sb.from('professionals').select('*').limit(100),
    sb.from('services').select('*').limit(100),
    sb.from('tenants').select(),
    sb.from('orders').select('booking_id').limit(500),
  ]);
  const tenant = tenants?.[0];
  const activeProfessionals = (professionals || []).filter(p => (p.status || 'active') !== 'inactive');
  const activeServices = (services || []).filter(s => s.active !== false);

  const orderByBooking = new Map();
  (orders || []).forEach(o => { if (o.booking_id) orderByBooking.set(o.booking_id, o); });

  const dayBookings = (bookings || []).filter(b => {
    if (!b.starts_at) return false;
    return toLocalISO(b.starts_at).slice(0, 10) === date;
  });

  const validIds = new Set(dayBookings.map(b => b.id));
  Array.from(pageState.selectedIds).forEach(id => { if (!validIds.has(id)) pageState.selectedIds.delete(id); });

  function exitSelection() {
    pageState.selectionMode = false;
    pageState.selectedIds.clear();
    renderAgenda(root, { user, params });
  }

  // ============ CONFIRMAR — chama RPC transacional que cria a comanda ============
  async function confirmBooking(booking) {
    try {
      const { data, error } = await sb.rpc('confirm_booking_and_open_order', { p_booking_id: booking.id });
      if (error) throw new Error(error.message);
      if (data?.error === 'UNAUTHENTICATED') throw new Error('Sessão expirada.');
      if (data?.error === 'FORBIDDEN') throw new Error('Sem permissão para confirmar.');
      if (data?.error === 'BOOKING_NOT_FOUND') throw new Error('Agendamento não encontrado.');
      if (data?.error === 'INVALID_STATUS') throw new Error('Agendamento não pode ser confirmado neste estado.');
      if (data?.error === 'BOOKING_EXPIRED') throw new Error('Solicitação expirada. Crie um novo agendamento.');
      if (!data?.ok) throw new Error('Falha ao confirmar agendamento.');

      if (data.idempotent) {
        toastSuccess('Comanda já existente para este agendamento.');
      } else {
        toastSuccess(`Agendamento confirmado. Comanda criada com ${data.items_created} item(ns).`);
      }
      renderAgenda(root, { user, params });
    } catch (e) {
      toastError(e.message || 'Falha ao confirmar.');
    }
  }

  async function handleBatchRemove() {
    if (!pageState.selectionMode) {
      pageState.selectionMode = true;
      pageState.selectedIds.clear();
      renderAgenda(root, { user, params });
      return;
    }
    const ids = Array.from(pageState.selectedIds);
    if (!ids.length) { toastError('Selecione ao menos um agendamento.'); return; }
    const modal = openModal({
      title: 'Remover agendamentos',
      body: h('div', {},
        h('p', {}, `Confirma a remoção de ${ids.length} agendamento${ids.length > 1 ? 's' : ''}?`),
        h('p', { style: { fontSize: '13px', color: 'var(--salon-muted)' } },
          'Solicitações pendentes serão excluídas; agendamentos confirmados ou em andamento serão cancelados; atendimentos concluídos serão preservados.')
      ),
      actions: [
        { label: 'Cancelar', className: 'btn--secondary', onClick: () => modal.close() },
        {
          label: `Remover ${ids.length}`, className: 'btn--danger', onClick: async () => {
            try {
              const { data, error } = await sb.rpc('batch_remove_entities', {
                p_entity: 'bookings', p_ids: ids, p_reason: 'Remoção em lote via Agenda',
              });
              if (error) throw new Error(error.message);
              if (data?.error) throw new Error(data.error);
              const r = data?.result || {};
              toastSuccess(`Removidos: ${r.deleted ?? 0} · Cancelados: ${r.cancelled ?? 0}${r.preserved ? ` · Preservados: ${r.preserved}` : ''}`);
              modal.close(); exitSelection();
            } catch (e) { toastError(e.message || 'Falha ao remover agendamentos.'); }
          }
        }
      ]
    });
  }

  const goToDate = (iso) => {
    pageState.selectionMode = false;
    pageState.selectedIds.clear();
    location.hash = `#/app/agenda?date=${iso}`;
  };

  const headerActions = h('div', { class: 'batch-toolbar' },
    pageState.selectionMode ? h('button', { class: 'btn btn--secondary btn--sm', onClick: exitSelection }, 'Cancelar') : null,
    h('button', { class: 'btn btn--secondary btn--sm', onClick: () => goToDate(addDaysISO(date, -1)) }, '← Anterior'),
    h('button', { class: 'btn btn--secondary btn--sm', onClick: () => goToDate(todayISO()) }, 'Hoje'),
    h('button', { class: 'btn btn--secondary btn--sm', onClick: () => goToDate(addDaysISO(date, 1)) }, 'Próximo →'),
    h('button', {
      class: 'btn btn--danger btn--sm',
      disabled: pageState.selectionMode && pageState.selectedIds.size === 0,
      onClick: handleBatchRemove
    }, pageState.selectionMode
        ? (pageState.selectedIds.size ? `Remover (${pageState.selectedIds.size})` : 'Remover agendamento')
        : 'Remover agendamento'),
    h('button', {
      class: 'btn btn--primary btn--sm',
      disabled: pageState.selectionMode,
      onClick: () => openNewBooking({ services: activeServices, professionals: activeProfessionals, date, tenant, onCreated: () => renderAgenda(root, { user, params }) })
    }, 'Novo agendamento'),
  );

  const nowMs = Date.now();
  const rows = [];
  dayBookings
    .sort((a, b) => (a.starts_at || '').localeCompare(b.starts_at || ''))
    .forEach(b => {
      const isRequested = b.status === 'requested';
      const isExpired = isRequested && b.expires_at && new Date(b.expires_at).getTime() < nowMs;
      const badgeClass = isExpired ? 'cancelled' : (b.status || 'pending');
      const badgeLabel = isExpired ? 'expirado' : (b.status || 'pending');
      const checked = pageState.selectedIds.has(b.id);
      const servicesList = (b.services && Array.isArray(b.services) && b.services.length)
        ? b.services
        : (b.service_id ? [{ id: b.service_id, name: (services || []).find(s => s.id === b.service_id)?.name || '—', duration_minutes: (services || []).find(s => s.id === b.service_id)?.duration_minutes || 0 }] : []);
      const primary = servicesList[0];
      const extraCount = Math.max(0, servicesList.length - 1);
      const isExpanded = pageState.expandedBookings.has(b.id);
      const hasOrder = orderByBooking.has(b.id);

      rows.push(h('tr', {},
        pageState.selectionMode ? h('td', { class: 'checkbox-cell' },
          h('input', { type: 'checkbox', checked, onChange: (e) => {
            if (e.target.checked) pageState.selectedIds.add(b.id); else pageState.selectedIds.delete(b.id);
            renderAgenda(root, { user, params });
          } })
        ) : null,
        h('td', {}, formatTimeBR(b.starts_at)),
        h('td', {}, b.client_name || b.client_id || '—'),
        h('td', {},
          h('span', {}, primary?.name || '—'),
          extraCount > 0 ? h('button', {
            class: 'btn btn--tertiary btn--sm',
            style: { marginLeft: '4px', padding: '2px 6px', fontSize: '11px' },
            onClick: () => {
              if (isExpanded) pageState.expandedBookings.delete(b.id); else pageState.expandedBookings.add(b.id);
              renderAgenda(root, { user, params });
            }
          }, `+${extraCount}`) : null
        ),
        h('td', {}, (professionals || []).find(p => p.id === b.professional_id)?.name || '—'),
        h('td', {}, h('span', { class: `badge badge--${badgeClass}` }, badgeLabel)),
        h('td', { class: 'col-actions' },
          !pageState.selectionMode && isRequested && !isExpired
            ? h('button', { class: 'btn btn--primary btn--sm', onClick: () => confirmBooking(b) }, 'Confirmar')
            : (hasOrder ? h('a', { class: 'btn btn--tertiary btn--sm', href: '#/app/atendimentos' }, 'Ver comanda') : null)
        )
      ));

      if (isExpanded && servicesList.length > 0) {
        rows.push(h('tr', { class: 'agenda-expand-row' },
          h('td', { colspan: pageState.selectionMode ? 7 : 6 },
            h('div', { class: 'agenda-expand' },
              h('div', { class: 'agenda-expand__title' }, `Serviços do agendamento — ${servicesList.length} item(ns)`),
              h('table', { class: 'table', style: { marginTop: '6px' } },
                h('thead', {}, h('tr', {}, h('th', {}, 'Serviço'), h('th', {}, 'Duração'), h('th', {}, 'Profissional'))),
                h('tbody', {}, servicesList.map(s => h('tr', {},
                  h('td', {}, s.name || '—'),
                  h('td', {}, s.duration_minutes ? `${s.duration_minutes} min` : '—'),
                  h('td', {}, (professionals || []).find(p => p.id === (s.professional_id || b.professional_id))?.name || '—')
                )))
              )
            )
          )
        ));
      }
    });

  const body = rows.length
    ? h('div', { class: 'table-wrap' },
        h('table', { class: 'table' },
          h('thead', {}, h('tr', {},
            pageState.selectionMode ? h('th', { class: 'checkbox-cell' }, '') : null,
            h('th', {}, 'Hora'), h('th', {}, 'Cliente'), h('th', {}, 'Serviço'),
            h('th', {}, 'Profissional'), h('th', {}, 'Status'), h('th', { class: 'col-actions' }, '')
          )),
          h('tbody', {}, rows)
        )
      )
    : emptyState({
        title: 'Nenhum agendamento neste dia.',
        text: 'Crie um novo agendamento ou compartilhe o link público para que clientes reservem sozinhos.',
        ctaLabel: 'Novo agendamento',
        onCta: () => openNewBooking({ services: activeServices, professionals: activeProfessionals, date, tenant, onCreated: () => renderAgenda(root, { user, params }) })
      });

  mount(app, appShell({
    active: 'agenda', user,
    title: `Agenda — ${formatDateBR(date)}`,
    actions: headerActions,
    content: body,
  }));
}

function openNewBooking({ services, professionals, date, tenant, onCreated }) {
  const sb = getSupabase();
  const form = h('form', { class: 'form' },
    h('div', { class: 'field' }, h('label', { class: 'field__label' }, 'Cliente'), h('input', { class: 'input', name: 'client_name', placeholder: 'Nome do cliente', required: true })),
    h('div', { class: 'field' }, h('label', { class: 'field__label' }, 'Telefone'), h('input', { class: 'input', name: 'client_phone', placeholder: '(84) 99999-0000' })),
    h('div', { class: 'field' }, h('label', { class: 'field__label' }, 'Serviço'),
      h('select', { class: 'select', name: 'service_id', required: true },
        h('option', { value: '' }, 'Selecione...'),
        (services || []).map(s => h('option', { value: s.id }, `${s.name} — ${s.duration_minutes}min`))
      )
    ),
    h('div', { class: 'field' }, h('label', { class: 'field__label' }, 'Profissional'),
      h('select', { class: 'select', name: 'professional_id' },
        h('option', { value: '' }, 'Qualquer'),
        (professionals || []).map(p => h('option', { value: p.id }, p.name))
      )
    ),
    h('div', { class: 'field' }, h('label', { class: 'field__label' }, 'Data'), h('input', { class: 'input', name: 'date', type: 'date', value: date, required: true })),
    h('div', { class: 'field' }, h('label', { class: 'field__label' }, 'Hora'), h('input', { class: 'input', name: 'time', type: 'time', required: true })),
  );

  const modal = openModal({
    title: 'Novo agendamento', body: form,
    actions: [
      { label: 'Cancelar', className: 'btn--secondary', onClick: () => modal.close() },
      { label: 'Confirmar', className: 'btn--primary', onClick: async () => {
        if (!form.reportValidity()) return;
        const fd = new FormData(form);
        const serviceId = fd.get('service_id');
        const svc = (services || []).find(s => s.id === serviceId);
        if (!svc) { toastError('Serviço inválido.'); return; }
        const dateStr = fd.get('date');
        const timeStr = fd.get('time');
        const tz = (tenant?.settings && tenant.settings.timezone) || 'America/Sao_Paulo';
        const startsAtISO = tenantLocalToUTC(dateStr, timeStr, tz);
        const endISO = new Date(new Date(startsAtISO).getTime() + Number(svc.duration_minutes || 30) * 60000).toISOString();
        try {
          const { error } = await sb.from('bookings').insert({
            client_name: fd.get('client_name'), client_phone: fd.get('client_phone') || null,
            service_id: serviceId, professional_id: fd.get('professional_id') || null,
            starts_at: startsAtISO, ends_at: endISO, status: 'confirmed', source: 'admin',
          });
          if (error) throw new Error(error.message || 'Falha ao agendar.');
          toastSuccess('Agendamento confirmado.');
          modal.close();
          location.hash = `#/app/agenda?date=${dateStr}`;
          onCreated?.();
        } catch (e) { toastError(e.message || 'Falha ao agendar.'); }
      } }
    ]
  });
}