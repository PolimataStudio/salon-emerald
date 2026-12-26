import { h, mount } from '../../utils/dom.js';
import { getSupabase } from '../../core/supabase.js';
import { emptyState } from '../../components/empty.js';
import { appShell } from './_shell.js';
import { toastSuccess, toastError } from '../../components/toast.js';
import { openModal } from '../../components/modal.js';
import { currency } from '../../utils/format.js';

const pageState = {
  selectionMode: false,
  selectedIds: new Set(),
};

export async function renderServices(root, { user }) {
  const app = root || document.getElementById('app');
  const sb = getSupabase();
  const { data: allServices } = await sb.from('services').select('*').limit(300);
  const services = (allServices || []).filter(s => s.active !== false);

  const validIds = new Set(services.map(s => s.id));
  Array.from(pageState.selectedIds).forEach(id => { if (!validIds.has(id)) pageState.selectedIds.delete(id); });

  function exitSelection() {
    pageState.selectionMode = false;
    pageState.selectedIds.clear();
    renderServices(root, { user });
  }

  async function handleBatchRemove() {
    if (!pageState.selectionMode) {
      pageState.selectionMode = true;
      pageState.selectedIds.clear();
      renderServices(root, { user });
      return;
    }
    const ids = Array.from(pageState.selectedIds);
    if (!ids.length) {
      toastError('Selecione ao menos um serviço.');
      return;
    }
    const modal = openModal({
      title: 'Remover serviços',
      body: h('div', {},
        h('p', {}, `Confirma a desativação de ${ids.length} serviço${ids.length > 1 ? 's' : ''}?`),
        h('p', { style: { fontSize: '13px', color: 'var(--salon-muted)' } },
          'Eles deixarão de aparecer no link público e não poderão ser agendados. Itens históricos de comandas serão preservados.')
      ),
      actions: [
        { label: 'Cancelar', className: 'btn--secondary', onClick: () => modal.close() },
        {
          label: `Remover ${ids.length}`, className: 'btn--danger', onClick: async () => {
            try {
              const { data, error } = await sb.rpc('batch_remove_entities', {
                p_entity: 'services',
                p_ids: ids,
                p_reason: 'Remoção em lote via painel de Serviços',
              });
              if (error) throw new Error(error.message);
              if (data?.error) throw new Error(data.error);
              toastSuccess(`${data?.result?.affected ?? ids.length} serviço(s) desativado(s).`);
              modal.close();
              exitSelection();
            } catch (e) {
              toastError(e.message || 'Falha ao remover serviços.');
            }
          }
        }
      ]
    });
  }

  const actionsBar = h('div', { class: 'batch-toolbar' },
    pageState.selectionMode
      ? h('button', { class: 'btn btn--secondary btn--sm', onClick: exitSelection }, 'Cancelar')
      : null,
    h('button', {
      class: 'btn btn--danger btn--sm',
      disabled: pageState.selectionMode && pageState.selectedIds.size === 0,
      onClick: handleBatchRemove
    }, pageState.selectionMode
        ? (pageState.selectedIds.size ? `Remover (${pageState.selectedIds.size})` : 'Remover serviço')
        : 'Remover serviço'),
    h('button', {
      class: 'btn btn--primary btn--sm',
      disabled: pageState.selectionMode,
      onClick: () => openModalService({ onSaved: () => renderServices(root, { user }) })
    }, 'Novo serviço')
  );

  const body = services.length
    ? h('div', { class: 'table-wrap' },
        h('table', { class: 'table' },
          h('thead', {}, h('tr', {},
            pageState.selectionMode ? h('th', { class: 'checkbox-cell' }, '') : null,
            h('th', {}, 'Serviço'), h('th', {}, 'Duração'), h('th', {}, 'Preço'), h('th', {}, 'Status'), h('th', {}, '')
          )),
          h('tbody', {}, services.map(s => {
            const checked = pageState.selectedIds.has(s.id);
            return h('tr', {},
              pageState.selectionMode
                ? h('td', { class: 'checkbox-cell' },
                    h('input', {
                      type: 'checkbox',
                      checked,
                      onChange: (e) => {
                        if (e.target.checked) pageState.selectedIds.add(s.id);
                        else pageState.selectedIds.delete(s.id);
                        renderServices(root, { user });
                      }
                    })
                  )
                : null,
              h('td', {}, s.name),
              h('td', {}, `${s.duration_minutes} min`),
              h('td', {}, currency(s.price)),
              h('td', {}, h('span', { class: 'badge badge--confirmed' }, 'Ativo')),
              h('td', { class: 'col-actions' },
                pageState.selectionMode ? null : h('button', {
                  class: 'btn btn--tertiary btn--sm',
                  onClick: () => openModalService({ service: s, onSaved: () => renderServices(root, { user }) })
                }, 'Editar')
              )
            );
          }))
        )
      )
    : emptyState({
        title: 'Nenhum serviço ativo.',
        text: 'Crie o primeiro serviço para começar a agendar.',
        ctaLabel: 'Novo serviço',
        onCta: () => openModalService({ onSaved: () => renderServices(root, { user }) })
      });

  mount(app, appShell({ active: 'services', user, title: 'Serviços', actions: actionsBar, content: body }));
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