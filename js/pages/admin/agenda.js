import { h, mount } from '../../utils/dom.js';
import { getSupabase } from '../../core/supabase.js';
import { formatDateBR, formatTimeBR, todayISO, addDaysISO, toLocalISO, tenantLocalToUTC } from '../../utils/date.js';
import { emptyState } from '../../components/empty.js';
import { appShell } from './_shell.js';
import { toastSuccess, toastError } from '../../components/toast.js';
import { openModal } from '../../components/modal.js';

const pageState = {
  selectionMode: false,
  selectedIds: new Set(),
};

export async function renderAgenda(root, { user, params }) {
  const app = root || document.getElementById('app');
  const sb = getSupabase();
  const date = params?.date || todayISO();

  const [{ data: bookings }, { data: professionals }, { data: services }, { data: tenants }] = await Promise.all([
    sb.from('bookings').select('*').limit(500),
    sb.from('professionals').select('*').limit(100),
    sb.from('services').select('*').limit(100),
    sb.from('tenants').select(),
  ]);
  const tenant = tenants?.[0];
  const activeProfessionals = (professionals || []).filter(p => (p.status || 'active') !== 'inactive');
  const activeServices = (services || []).filter(s => s.active !== false);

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

  async function handleBatchRemove() {
    if (!pageState.selectionMode) {
      pageState.selectionMode = true;
      pageState.selectedIds.clear();
      renderAgenda(root, { user, params });
      return;
    }
    const ids = Array.from(pageState.selectedIds);
    if (!ids.length) {
      toastError('Selecione ao menos um agendamento.');
      return;
    }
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
                p_entity: 'bookings',
                p_ids: ids,
                p_reason: 'Remoção em lote via Agenda',
              });
              if (error) throw new Error(error.message);
              if (data?.error) throw new Error(data.error);
              const r = data?.result || {};
              toastSuccess(`Removidos: ${r.deleted ?? 0} · Cancelados: ${r.cancelled ?? 0}${r.preserved ? ` · Preservados: ${r.preserved}` : ''}`);
              modal.close();
              exitSelection();
            } catch (e) {
              toastError(e.message || 'Falha ao remover agendamentos.');
            }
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
    pageState.selectionMode
      ? h('button', { class: 'btn btn--secondary btn--sm', onClick: exitSelection }, 'Cancelar')
      : null,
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
      onClick: () => openNewBooking({
        services: activeServices,
        professionals: activeProfessionals,
        date,
        tenant,
        onCreated: () => renderAgenda(root, { user, params }),
      })
    }, 'Novo agendamento'),
  );

  const nowMs = Date.now();
  const body = dayBookings.length
    ? h('div', { class: 'table-wrap' },
        h('table', { class: 'table' },
          h('thead', {}, h('tr', {},
            pageState.selectionMode ? h('th', { class: 'checkbox-cell' }, '') : null,
            h('th', {}, 'Hora'), h('th', {}, 'Cliente'), h('th', {}, 'Serviço'),
            h('th', {}, 'Profissional'), h('th', {}, 'Status'), h('th', { class: 'col-actions' }, '')
          )),
          h('tbody', {}, dayBookings
            .sort((a, b) => (a.starts_at || '').localeCompare(b.starts_at || ''))
            .map(b => {
              const isRequested = b.status === 'requested';
              const isExpired = isRequested && b.expires_at && new Date(b.expires_at).getTime() < nowMs;
              const badgeClass = isExpired ? 'cancelled' : (b.status || 'pending');
              const badgeLabel = isExpired ? 'expirado' : (b.status || 'pending');
              const checked = pageState.selectedIds.has(b.id);
              return h('tr', {},
                pageState.selectionMode
                  ? h('td', { class: 'checkbox-cell' },
                      h('input', {
                        type: 'checkbox',
                        checked,
                        onChange: (e) => {
                          if (e.target.checked) pageState.selectedIds.add(b.id);
                          else pageState.selectedIds.delete(b.id);
                          renderAgenda(root, { user, params });
                        }
                      })
                    )
                  : null,
                h('td', {}, formatTimeBR(b.starts_at)),
                h('td', {}, b.client_name || b.client_id || '—'),
                h('td', {}, (services || []).find(s => s.id === b.service_id)?.name || '—'),
                h('td', {}, (professionals || []).find(p => p.id === b.professional_id)?.name || '—'),
                h('td', {}, h('span', { class: `badge badge--${badgeClass}` }, badgeLabel)),
                h('td', { class: 'col-actions' },
                  !pageState.selectionMode && isRequested && !isExpired
                    ? h('button', {
                        class: 'btn btn--primary btn--sm',
                        onClick: async () => {
                          try {
                            const { error } = await sb.from('bookings').update({ status: 'confirmed' }).eq('id', b.id);
                            if (error) throw new Error(error.message);
                            toastSuccess('Agendamento confirmado.');
                            renderAgenda(root, { user, params });
                          } catch (e) { toastError(e.message || 'Falha ao confirmar.'); }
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
        onCta: () => openNewBooking({
          services: activeServices,
          professionals: activeProfessionals,
          date,
          tenant,
          onCreated: () => renderAgenda(root, { user, params }),
        })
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
      {
        label: 'Confirmar', className: 'btn--primary', onClick: async () => {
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
              client_name: fd.get('client_name'),
              client_phone: fd.get('client_phone') || null,
              service_id: serviceId,
              professional_id: fd.get('professional_id') || null,
              starts_at: startsAtISO,
              ends_at: endISO,
              status: 'confirmed',
              source: 'admin',
            });
            if (error) throw new Error(error.message || 'Falha ao agendar.');
            toastSuccess('Agendamento confirmado.');
            modal.close();
            location.hash = `#/app/agenda?date=${dateStr}`;
            onCreated?.();
          } catch (e) {
            toastError(e.message || 'Falha ao agendar.');
          }
        }
      }
    ]
  });
}