import { h, mount } from '../../utils/dom.js';
import { getSupabase } from '../../core/supabase.js';
import { emptyState } from '../../components/empty.js';
import { appShell } from './_shell.js';
import { toastSuccess, toastError } from '../../components/toast.js';
import { openModal } from '../../components/modal.js';

export async function renderProfessionals(root, { user }) {
  const app = root || document.getElementById('app');
  const sb = getSupabase();
  const [{ data: professionals }, { data: tenants }] = await Promise.all([
    sb.from('professionals').select('*').limit(200),
    sb.from('tenants').select(),
  ]);
  const tenant = tenants?.[0];
  const activeProfs = (professionals || []).filter(p => (p.status || 'active') === 'active');

  const newBtn = h('button', {
    class: 'btn btn--primary btn--sm',
    onClick: () => openModalProfessional({
      tenant,
      activeCount: activeProfs.length,
      onSaved: () => renderProfessionals(root, { user }),
    })
  }, 'Novo profissional');

  const body = (professionals && professionals.length)
    ? h('div', { class: 'grid grid--2' }, professionals.map(p => h('div', { class: 'card' },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 'var(--s-3)' } },
          h('div', { style: { width: '40px', height: '40px', borderRadius: '50%', background: p.color || 'var(--salon-emerald)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800 } }, (p.name || '?')[0]),
          h('div', {}, h('strong', {}, p.name), h('div', { style: { fontSize: '13px', color: 'var(--salon-muted)' } }, (p.specialties || []).join(' · ') || 'Sem especialidades'))
        )
      )))
    : emptyState({
        title: 'Nenhum profissional cadastrado.',
        text: 'Cadastre sua equipe para começar a agendar.',
        ctaLabel: 'Novo profissional',
        onCta: () => openModalProfessional({
          tenant,
          activeCount: activeProfs.length,
          onSaved: () => renderProfessionals(root, { user }),
        })
      });

  mount(app, appShell({ active: 'professionals', user, title: 'Profissionais', actions: newBtn, content: body }));
}

function openModalProfessional({ tenant, activeCount = 0, onSaved }) {
  const sb = getSupabase();
  const status = tenant?.subscription_status || 'active';
  const trialBlocked = status === 'trial' && activeCount >= 1;

  if (trialBlocked) {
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