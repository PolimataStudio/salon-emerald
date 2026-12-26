import { h, mount } from '../../utils/dom.js';
import { getSupabase } from '../../core/supabase.js';
import { emptyState } from '../../components/empty.js';
import { appShell } from './_shell.js';
import { toastSuccess, toastError } from '../../components/toast.js';
import { openModal } from '../../components/modal.js';

export async function renderProfessionals(root, { user }) {
  const app = root || document.getElementById('app');
  const sb = getSupabase();
  const { data: professionals } = await sb.from('professionals').select('*').limit(200);

  const newBtn = h('button', { class: 'btn btn--primary btn--sm', onClick: () => openModalProfessional({ onSaved: () => renderProfessionals(root, { user }) }) }, 'Novo profissional');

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
        onCta: () => openModalProfessional({ onSaved: () => renderProfessionals(root, { user }) })
      });

  mount(app, appShell({ active: 'professionals', user, title: 'Profissionais', actions: newBtn, content: body }));
}

function openModalProfessional({ onSaved }) {
  const sb = getSupabase();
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
            const { error } = await sb.from('professionals').insert({
              name: fd.get('name'),
              specialties: (fd.get('specialties') || '').split(',').map(s => s.trim()).filter(Boolean),
              status: 'active',
            });
            if (error) throw new Error(error.message);
            toastSuccess('Profissional cadastrado.');
            modal.close(); onSaved?.();
          } catch (e) { toastError(e.message || 'Falha ao salvar.'); }
        }
      }
    ]
  });
}