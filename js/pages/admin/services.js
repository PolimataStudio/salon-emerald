import { h, mount } from '../../utils/dom.js';
import { getSupabase } from '../../core/supabase.js';
import { emptyState } from '../../components/empty.js';
import { appShell } from './_shell.js';
import { toastSuccess, toastError } from '../../components/toast.js';
import { openModal } from '../../components/modal.js';
import { currency } from '../../utils/format.js';

export async function renderServices(root, { user }) {
  const app = root || document.getElementById('app');
  const sb = getSupabase();
  const { data: services } = await sb.from('services').select('*').limit(200);

  const newBtn = h('button', { class: 'btn btn--primary btn--sm', onClick: () => openModalService({ onSaved: () => renderServices(root, { user }) }) }, 'Novo serviço');

  const body = (services && services.length)
    ? h('div', { class: 'table-wrap' },
        h('table', { class: 'table' },
          h('thead', {}, h('tr', {}, h('th', {}, 'Serviço'), h('th', {}, 'Duração'), h('th', {}, 'Preço'), h('th', {}, 'Status'), h('th', {}, ''))),
          h('tbody', {}, services.map(s => h('tr', {},
            h('td', {}, s.name),
            h('td', {}, `${s.duration_minutes} min`),
            h('td', {}, currency(s.price)),
            h('td', {}, h('span', { class: `badge badge--${s.active ? 'confirmed' : 'cancelled'}` }, s.active ? 'Ativo' : 'Inativo')),
            h('td', { class: 'col-actions' }, h('button', { class: 'btn btn--tertiary btn--sm', onClick: () => openModalService({ service: s, onSaved: () => renderServices(root, { user }) }) }, 'Editar'))
          )))
        )
      )
    : emptyState({
        title: 'Nenhum serviço cadastrado.',
        text: 'Crie o primeiro serviço para começar a agendar.',
        ctaLabel: 'Novo serviço',
        onCta: () => openModalService({ onSaved: () => renderServices(root, { user }) })
      });

  mount(app, appShell({ active: 'services', user, title: 'Serviços', actions: newBtn, content: body }));
}

function openModalService({ service, onSaved }) {
  const sb = getSupabase();
  const isEdit = Boolean(service);
  const form = h('form', { class: 'form' },
    h('div', { class: 'field' }, h('label', { class: 'field__label' }, 'Nome'), h('input', { class: 'input', name: 'name', value: service?.name || '', required: true })),
    h('div', { class: 'grid grid--2' },
      h('div', { class: 'field' }, h('label', { class: 'field__label' }, 'Duração (min)'), h('input', { class: 'input', name: 'duration_minutes', type: 'number', min: 5, step: 5, value: service?.duration_minutes || 45, required: true })),
      h('div', { class: 'field' }, h('label', { class: 'field__label' }, 'Preço (R$)'), h('input', { class: 'input', name: 'price', type: 'number', min: 0, step: '0.01', value: service?.price ?? 0, required: true }))
    ),
    h('div', { class: 'field' }, h('label', { class: 'field__label' }, 'Descrição'), h('textarea', { class: 'textarea', name: 'description' }, service?.description || '')),
  );
  const modal = openModal({
    title: isEdit ? 'Editar serviço' : 'Novo serviço', body: form,
    actions: [
      { label: 'Cancelar', className: 'btn--secondary', onClick: () => modal.close() },
      {
        label: isEdit ? 'Salvar' : 'Cadastrar', className: 'btn--primary', onClick: async () => {
          if (!form.reportValidity()) return;
          const fd = new FormData(form);
          const payload = {
            name: fd.get('name'),
            duration_minutes: Number(fd.get('duration_minutes')),
            price: Number(fd.get('price')),
            description: fd.get('description') || null,
            active: true
          };
          try {
            if (isEdit) {
              const { error } = await sb.from('services').update(payload).eq('id', service.id);
              if (error) throw new Error(error.message);
            } else {
              const { error } = await sb.from('services').insert(payload);
              if (error) throw new Error(error.message);
            }
            toastSuccess(isEdit ? 'Serviço atualizado.' : 'Serviço cadastrado.');
            modal.close(); onSaved?.();
          } catch (e) { toastError(e.message || 'Falha ao salvar.'); }
        }
      }
    ]
  });
}