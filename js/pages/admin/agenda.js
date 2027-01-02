import { h, mount } from '../../utils/dom.js';
import { getSupabase } from '../../core/supabase.js';
import { formatDateBR, formatTimeBR, todayISO, addDaysISO, toLocalISO, tenantLocalToUTC } from '../../utils/date.js';
import { emptyState } from '../../components/empty.js';
import { appShell } from './_shell.js';
import { toastSuccess, toastError } from '../../components/toast.js';
import { openModal } from '../../components/modal.js';
import { currency } from '../../utils/format.js';

const pageState = { selectionMode: false, selectedIds: new Set(), expandedBookings: new Set() };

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

  const dayBookings = (bookings || []).filter(b => b.starts_at && toLocalISO(b.starts_at).slice(0, 10) === date);
  const validIds = new Set(dayBookings.map(b => b.id));
  Array.from(pageState.selectedIds).forEach(id => { if (!validIds.has(id)) pageState.selectedIds.delete(id); });

  function exitSelection() {
    pageState.selectionMode = false; pageState.selectedIds.clear();
    renderAgenda(root, { user, params });
  }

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
      toastSuccess(data.idempotent ? 'Comanda já existente.' : `Confirmado. Comanda criada com ${data.items_created} item(ns).`);
      renderAgenda(root, { user, params });
    } catch (e) { toastError(e.message || 'Falha ao confirmar.'); }
  }

  function reagendarBooking(b) {
    const local = toLocalISO(b.starts_at || new Date().toISOString());
    const dateStr = local.slice(0, 10);
    const timeStr = local.slice(11, 16);
    const svcs = (b.services && Array.isArray(b.services) && b.services.length)
      ? b.services
      : (b.service_id ? [{
          id: b.service_id,
          name: (activeServices || []).find(s => s.id === b.service_id)?.name || '—',
          duration_minutes: (activeServices || []).find(s => s.id === b.service_id)?.duration_minutes || 30,
          price: (activeServices || []).find(s => s.id === b.service_id)?.price || 0,
        }] : []);
    openNewBooking({
      services: activeServices, professionals: activeProfessionals, date: dateStr, tenant,
      prefill: { client_name: b.client_name || '', client_phone: b.client_phone || '',
        professional_id: b.professional_id || '', services: svcs,
        date: dateStr, time: timeStr, rebooked_from: b.id },
      onCreated: () => renderAgenda(root, { user, params }),
    });
  }

  async function handleBatchRemove() {
    if (!pageState.selectionMode) {
      pageState.selectionMode = true; pageState.selectedIds.clear();
      renderAgenda(root, { user, params });
      return;
    }
    const ids = Array.from(pageState.selectedIds);
    if (!ids.length) { toastError('Selecione ao menos um agendamento.'); return; }
    const modal = openModal({
      title: 'Remover agendamentos',
      body: h('div', {}, h('p', {}, `Confirma a remoção de ${ids.length} agendamento${ids.length > 1 ? 's' : ''}?`),
        h('p', { style: { fontSize: '13px', color: 'var(--salon-muted)' } },
          'Solicitações pendentes serão excluídas; confirmados ou em andamento serão cancelados; concluídos serão preservados.')),
      actions: [
        { label: 'Cancelar', className: 'btn--secondary', onClick: () => modal.close() },
        { label: `Remover ${ids.length}`, className: 'btn--danger', onClick: async () => {
            try {
              const { data, error } = await sb.rpc('batch_remove_entities', { p_entity: 'bookings', p_ids: ids, p_reason: 'Remoção em lote via Agenda' });
              if (error) throw new Error(error.message);
              if (data?.error) throw new Error(data.error);
              const r = data?.result || {};
              toastSuccess(`Removidos: ${r.deleted ?? 0} · Cancelados: ${r.cancelled ?? 0}${r.preserved ? ` · Preservados: ${r.preserved}` : ''}`);
              modal.close(); exitSelection();
            } catch (e) { toastError(e.message || 'Falha ao remover.'); }
          } }
      ]
    });
  }

  const goToDate = (iso) => { pageState.selectionMode = false; pageState.selectedIds.clear(); location.hash = `#/app/agenda?date=${iso}`; };

  const headerActions = h('div', { class: 'batch-toolbar' },
    pageState.selectionMode ? h('button', { class: 'btn btn--secondary btn--sm', onClick: exitSelection }, 'Cancelar') : null,
    h('button', { class: 'btn btn--secondary btn--sm', onClick: () => goToDate(addDaysISO(date, -1)) }, '← Anterior'),
    h('button', { class: 'btn btn--secondary btn--sm', onClick: () => goToDate(todayISO()) }, 'Hoje'),
    h('button', { class: 'btn btn--secondary btn--sm', onClick: () => goToDate(addDaysISO(date, 1)) }, 'Próximo →'),
    h('button', { class: 'btn btn--danger btn--sm', disabled: pageState.selectionMode && pageState.selectedIds.size === 0, onClick: handleBatchRemove },
      pageState.selectionMode ? (pageState.selectedIds.size ? `Remover (${pageState.selectedIds.size})` : 'Remover') : 'Remover'),
    h('button', { class: 'btn btn--primary btn--sm', disabled: pageState.selectionMode,
      onClick: () => openNewBooking({ services: activeServices, professionals: activeProfessionals, date, tenant, onCreated: () => renderAgenda(root, { user, params }) }) }, 'Novo'),
  );

  const nowMs = Date.now();
  const rows = [];
  dayBookings.sort((a, b) => (a.starts_at || '').localeCompare(b.starts_at || '')).forEach(b => {
    const isRequested = b.status === 'requested';
    const isExpired = b.status === 'expired' || (isRequested && b.expires_at && new Date(b.expires_at).getTime() < nowMs);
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
      pageState.selectionMode ? h('td', { class: 'checkbox-cell' }, h('input', { type: 'checkbox', checked, onChange: (e) => {
        if (e.target.checked) pageState.selectedIds.add(b.id); else pageState.selectedIds.delete(b.id);
        renderAgenda(root, { user, params });
      } })) : null,
      h('td', {}, formatTimeBR(b.starts_at)),
      h('td', {}, b.client_name || b.client_id || '—'),
      h('td', {}, h('span', {}, primary?.name || '—'),
        extraCount > 0 ? h('button', { class: 'btn btn--tertiary btn--sm', style: { marginLeft: '4px', padding: '2px 6px', fontSize: '11px' },
          onClick: () => { if (isExpanded) pageState.expandedBookings.delete(b.id); else pageState.expandedBookings.add(b.id); renderAgenda(root, { user, params }); } }, `+${extraCount}`) : null),
      h('td', {}, (professionals || []).find(p => p.id === b.professional_id)?.name || '—'),
      h('td', {}, h('span', { class: `badge badge--${badgeClass}` }, badgeLabel)),
      h('td', { class: 'col-actions' }, pageState.selectionMode ? null :
        isExpired ? h('button', { class: 'btn btn--primary btn--sm', onClick: () => reagendarBooking(b) }, 'Reagendar')
        : (isRequested && !isExpired ? h('button', { class: 'btn btn--primary btn--sm', onClick: () => confirmBooking(b) }, 'Confirmar')
        : (hasOrder ? h('a', { class: 'btn btn--tertiary btn--sm', href: '#/app/atendimentos' }, 'Ver comanda') : null)))
    ));

    if (isExpanded && servicesList.length) {
      rows.push(h('tr', { class: 'agenda-expand-row' }, h('td', { colspan: pageState.selectionMode ? 7 : 6 },
        h('div', { class: 'agenda-expand' },
          h('div', { class: 'agenda-expand__title' }, `Serviços do agendamento — ${servicesList.length} item(ns)`),
          h('table', { class: 'table', style: { marginTop: '6px' } },
            h('thead', {}, h('tr', {}, h('th', {}, 'Serviço'), h('th', {}, 'Duração'), h('th', {}, 'Profissional'))),
            h('tbody', {}, servicesList.map(s => h('tr', {},
              h('td', {}, s.name || '—'),
              h('td', {}, s.duration_minutes ? `${s.duration_minutes} min` : '—'),
              h('td', {}, (professionals || []).find(p => p.id === (s.professional_id || b.professional_id))?.name || '—')
            )))
          )))));
    }
  });

  const body = rows.length
    ? h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
        h('thead', {}, h('tr', {},
          pageState.selectionMode ? h('th', { class: 'checkbox-cell' }, '') : null,
          h('th', {}, 'Hora'), h('th', {}, 'Cliente'), h('th', {}, 'Serviço'), h('th', {}, 'Profissional'), h('th', {}, 'Status'), h('th', { class: 'col-actions' }, ''))),
        h('tbody', {}, rows)))
    : emptyState({ title: 'Nenhum agendamento neste dia.', text: 'Crie um novo agendamento ou compartilhe o link público.',
        ctaLabel: 'Novo', onCta: () => openNewBooking({ services: activeServices, professionals: activeProfessionals, date, tenant, onCreated: () => renderAgenda(root, { user, params }) }) });

  mount(app, appShell({ active: 'agenda', user, title: `Agenda — ${formatDateBR(date)}`, actions: headerActions, content: body }));
}

function openNewBooking({ services, professionals, date, tenant, onCreated, prefill }) {
  const sb = getSupabase();
  const isRebook = Boolean(prefill?.rebooked_from);
  const mergedServices = Array.isArray(services) ? services.slice() : [];
  if (prefill?.services?.length) {
    prefill.services.forEach(ps => {
      if (ps?.id && !mergedServices.find(s => s.id === ps.id)) {
        mergedServices.push({ id: ps.id, name: ps.name || '—', duration_minutes: Number(ps.duration_minutes) || 30, price: Number(ps.price) || 0 });
      }
    });
  }
  const preSelectedIds = new Set((prefill?.services || []).map(s => s.id).filter(Boolean));
  const dateValue = prefill?.date || date;
  const timeValue = prefill?.time || '';

  const form = h('form', { class: 'form' },
    h('div', { class: 'field' }, h('label', { class: 'field__label' }, 'Cliente'),
      h('input', { class: 'input', name: 'client_name', placeholder: 'Nome do cliente', value: prefill?.client_name || '', required: true })),
    h('div', { class: 'field' }, h('label', { class: 'field__label' }, 'Telefone'),
      h('input', { class: 'input', name: 'client_phone', placeholder: '(84) 99999-0000', value: prefill?.client_phone || '' })),
    h('div', { class: 'field' }, h('label', { class: 'field__label' }, 'Serviços'),
      h('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '220px', overflowY: 'auto', padding: '8px', border: '1px solid var(--salon-line)', borderRadius: 'var(--r-md)' } },
        mergedServices.length ? mergedServices.map(s => {
          const checked = preSelectedIds.has(s.id);
          return h('label', { style: { display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', cursor: 'pointer' } },
            h('input', { type: 'checkbox', name: 'service_ids', value: s.id, checked }),
            h('span', {}, `${s.name} — ${s.duration_minutes}min`),
            h('span', { style: { marginLeft: 'auto', color: 'var(--salon-muted)' } }, currency(s.price || 0)));
        }) : h('span', { style: { fontSize: '12px', color: 'var(--salon-muted)' } }, 'Nenhum serviço disponível.'))),
    h('div', { class: 'field' }, h('label', { class: 'field__label' }, 'Profissional'),
      h('select', { class: 'select', name: 'professional_id' }, h('option', { value: '' }, 'Qualquer'),
        (professionals || []).map(p => h('option', { value: p.id, selected: prefill?.professional_id === p.id }, p.name)))),
    h('div', { class: 'field' }, h('label', { class: 'field__label' }, 'Data'),
      h('input', { class: 'input', name: 'date', type: 'date', value: dateValue, required: true })),
    h('div', { class: 'field' }, h('label', { class: 'field__label' }, 'Hora'),
      h('input', { class: 'input', name: 'time', type: 'time', value: timeValue, required: true })),
    isRebook ? h('p', { style: { fontSize: '12px', color: 'var(--salon-muted)' } },
      'Ajuste a data e o horário. O agendamento existente será confirmado (sem duplicar) e a comanda será aberta.') : null
  );

  const modal = openModal({
    title: isRebook ? 'Reagendar agendamento' : 'Novo agendamento',
    body: form,
    actions: [
      { label: 'Cancelar', className: 'btn--secondary', onClick: () => modal.close() },
      { label: 'Confirmar', className: 'btn--primary', onClick: async () => {
        if (!form.reportValidity()) return;
        const fd = new FormData(form);
        const selectedIds = Array.from(form.querySelectorAll('input[name="service_ids"]:checked')).map(el => el.value);
        if (!selectedIds.length) { toastError('Selecione ao menos um serviço.'); return; }
        const selectedSvcs = mergedServices.filter(s => selectedIds.includes(s.id));
        if (!selectedSvcs.length) { toastError('Serviços inválidos.'); return; }
        const dateStr = fd.get('date'); const timeStr = fd.get('time');
        const tz = (tenant?.settings && tenant.settings.timezone) || 'America/Sao_Paulo';
        const startsAtISO = tenantLocalToUTC(dateStr, timeStr, tz);
        const totalDuration = selectedSvcs.reduce((acc, s) => acc + Number(s.duration_minutes || 0), 0);
        const endISO = new Date(new Date(startsAtISO).getTime() + Number(totalDuration || 30) * 60000).toISOString();
        const payload = {
          client_name: fd.get('client_name'), client_phone: fd.get('client_phone') || null,
          service_id: selectedSvcs[0].id,
          services: selectedSvcs.map(s => ({ id: s.id, name: s.name, duration_minutes: Number(s.duration_minutes) || 0, price: Number(s.price) || 0 })),
          professional_id: fd.get('professional_id') || null,
          starts_at: startsAtISO, ends_at: endISO,
        };
        try {
          if (isRebook) {
            // Atualiza o agendamento expirado no lugar (sem duplicar)
            const { error: updErr } = await sb.from('bookings').update({
              ...payload, status: 'confirmed', expires_at: null,
            }).eq('id', prefill.rebooked_from);
            if (updErr) throw new Error(updErr.message || 'Falha ao reagendar (conflito de horário?).');
            // Abre a comanda (idempotente)
            const { data: rpcData, error: rpcErr } = await sb.rpc('confirm_booking_and_open_order', { p_booking_id: prefill.rebooked_from });
            if (rpcErr) throw new Error(rpcErr.message);
            if (rpcData?.error) throw new Error(rpcData.error);
            toastSuccess('Agendamento reagendado e comanda aberta.');
                    } else {
            const { data: inserted, error } = await sb.from('bookings')
              .insert({ ...payload, status: 'confirmed', source: 'admin' })
              .select('id')
              .single();
            if (error) throw new Error(error.message || 'Falha ao agendar.');

            // Abre a comanda em Atendimentos (mesma rotina do reagendamento e do Confirmar)
            const { data: rpcData, error: rpcErr } = await sb.rpc('confirm_booking_and_open_order', { p_booking_id: inserted.id });
            if (rpcErr) {
              toastError('Agendamento salvo, mas a comanda não abriu. Verifique em Atendimentos.');
            } else if (rpcData?.error) {
              toastError(`Agendamento salvo. Comanda: ${rpcData.error}`);
            } else {
              toastSuccess('Agendamento confirmado e comanda aberta.');
            }
          }
          modal.close();
          location.hash = `#/app/agenda?date=${dateStr}`;
          onCreated?.();
        } catch (e) { toastError(e.message || 'Falha ao agendar.'); }
      } }
    ]
  });
}