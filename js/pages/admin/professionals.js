import { h, mount } from '../../utils/dom.js';
import { getSupabase } from '../../core/supabase.js';
import { emptyState } from '../../components/empty.js';
import { appShell } from './_shell.js';
import { toastSuccess, toastError } from '../../components/toast.js';
import { openModal } from '../../components/modal.js';

const pageState = {
  selectionMode: false,
  selectedIds: new Set(),
};

export async function renderProfessionals(root, { user }) {
  const app = root || document.getElementById('app');
  const sb = getSupabase();
  const [{ data: allProfessionals }, { data: tenants }] = await Promise.all([
    sb.from('professionals').select('*').limit(300),
    sb.from('tenants').select(),
  ]);
  const tenant = tenants?.[0];
  const professionals = (allProfessionals || []).filter(p => (p.status || 'active') !== 'inactive');

  const validIds = new Set(professionals.map(p => p.id));
  Array.from(pageState.selectedIds).forEach(id => { if (!validIds.has(id)) pageState.selectedIds.delete(id); });

  function exitSelection() {
    pageState.selectionMode = false;
    pageState.selectedIds.clear();
    renderProfessionals(root, { user });
  }

  async function handleBatchRemove() {
    if (!pageState.selectionMode) {
      pageState.selectionMode = true;
      pageState.selectedIds.clear();
      renderProfessionals(root, { user });
      return;
    }
    const ids = Array.from(pageState.selectedIds);
    if (!ids.length) {
      toastError('Selecione ao menos um profissional.');
      return;
    }
    const modal = openModal({
      title: 'Remover profissionais',
      body: h('div', {},
        h('p', {}, `Confirma a desativação de ${ids.length} profissional${ids.length > 1 ? 'is' : ''}?`),
        h('p', { style: { fontSize: '13px', color: 'var(--salon-muted)' } },
          'Eles sairão da lista de ativos e não receberão novos agendamentos. Atendimentos anteriores, comissões e histórico serão preservados.')
      ),
      actions: [
        { label: 'Cancelar', className: 'btn--secondary', onClick: () => modal.close() },
        {
          label: `Remover ${ids.length}`, className: 'btn--danger', onClick: async () => {
            try {
              const { data, error } = await sb.rpc('batch_remove_entities', {
                p_entity: 'professionals',
                p_ids: ids,
                p_reason: 'Remoção em lote via painel de Profissionais',
              });
              if (error) throw new Error(error.message);
              if (data?.error) throw new Error(data.error);
              toastSuccess(`${data?.result?.affected ?? ids.length} profissional(is) desativado(s).`);
              modal.close();
              exitSelection();
            } catch (e) {
              toastError(e.message || 'Falha ao remover profissionais.');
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
        ? (pageState.selectedIds.size ? `Remover (${pageState.selectedIds.size})` : 'Remover profissional')
        : 'Remover profissional'),
    h('button', {
      class: 'btn btn--primary btn--sm',
      disabled: pageState.selectionMode,
      onClick: () => openModalProfessional({
        tenant,
        activeCount: professionals.length,
        onSaved: () => renderProfessionals(root, { user }),
      })
    }, 'Novo profissional')
  );

  const body = professionals.length
    ? h('div', { class: 'grid grid--2' }, professionals.map(p => {
        const checked = pageState.selectedIds.has(p.id);
        return h('div', { class: 'card' },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 'var(--s-3)' } },
            pageState.selectionMode
              ? h('input', {
                  type: 'checkbox',
                  checked,
                  onChange: (e) => {
                    if (e.target.checked) pageState.selectedIds.add(p.id);
                    else pageState.selectedIds.delete(p.id);
                    renderProfessionals(root, { user });
                  }
                })
              : null,
            h('div', { style: { width: '40px', height: '40px', borderRadius: '50%', background: p.color || 'var(--salon-emerald)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800 } }, (p.name || '?')[0]),
            h('div', {}, h('strong', {}, p.name), h('div', { style: { fontSize: '13px', color: 'var(--salon-muted)' } }, (p.specialties || []).join(' · ') || 'Sem especialidades'))
          )
        );
      }))
    : emptyState({
        title: 'Nenhum profissional ativo.',
        text: 'Cadastre sua equipe para começar a agendar.',
        ctaLabel: 'Novo profissional',
        onCta: () => openModalProfessional({
          tenant,
          activeCount: professionals.length,
          onSaved: () => renderProfessionals(root, { user }),
        })
      });

  mount(app, appShell({ active: 'professionals', user, title: 'Profissionais', actions: actionsBar, content: body }));
}

function openModalProfessional({ tenant, activeCount = 0, onSaved }) {
  const sb = getSupabase();
  const status = tenant?.subscription_status || 'active';
  if (status === 'trial' && activeCount >= 1) {
    toastError('O plano de teste permite até 1 profissional. Escolha um plano para adicionar mais.');
    return;
  }

  const form = h('form', { class: 'form' },
    h('div', { class: 'field' }, h('label', { class: 'field__label' }, 'Nome'), h('input', { class: 'input', name: 'name', required: true })),
    h('div', { class: 'field' }, h('label', { class: 'field__label' }, 'Especialidades (separadas por vírgula)'), h('input', { class: 'input', name: 'specialties', placeholder: 'corte, coloração' })),
  );
  const modal = openModal({
    title: 'Novo profissional', body: form,
    actions: [
      { label: 'Cancelar', className: 'btn--secondary', onClick: () => modal.close() },
      {
        label: 'Cadastrar', className: 'btn--primary', onClick: async () => {
          if (!form.reportValidity()) return;
          const fd = new FormData(form);
          try {
            const payload = {
              name: fd.get('name'),
              specialties: (fd.get('specialties') || '').split(',').map(s => s.trim()).filter(Boolean),
              status: 'active',
            };
            if (tenant?.id) payload.tenant_id = tenant.id;
            const { error } = await sb.from('professionals').insert(payload);
            if (error) throw new Error(error.message);
            toastSuccess('Profissional cadastrado.');
            modal.close(); onSaved?.();
          } catch (e) { toastError(e.message || 'Falha ao salvar.'); }
        }
      }
    ]
  });
}