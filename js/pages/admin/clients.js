import { h, mount } from '../../utils/dom.js';
import { getSupabase } from '../../core/supabase.js';
import { emptyState } from '../../components/empty.js';
import { appShell } from './_shell.js';
import { toastSuccess, toastError } from '../../components/toast.js';
import { openModal } from '../../components/modal.js';

export async function renderClients(root, { user }) {
  const app = root || document.getElementById('app');
  const sb = getSupabase();
  const { data: clients } = await sb.from('clients').select('*').limit(500);

  const newBtn = h('button', { class: 'btn btn--primary btn--sm', onClick: () => openClientModal({ onSaved: () => renderClients(root, { user }) }) }, 'Novo cliente');

  const body = (clients && clients.length)
    ? h('div', { class: 'table-wrap' },
        h('table', { class: 'table' },
          h('thead', {}, h('tr', {}, h('th', {}, 'Nome'), h('th', {}, 'Telefone'), h('th', {}, 'E-mail'), h('th', {}, ''))),
          h('tbody', {}, clients.map(c => h('tr', {},
            h('td', {}, c.name),
            h('td', {}, c.phone || '—'),
            h('td', {}, c.email || '—'),
            h('td', { class: 'col-actions' }, h('button', { class: 'btn btn--tertiary btn--sm', onClick: () => openClientModal({ client: c, onSaved: () => renderClients(root, { user }) }) }, 'Editar'))
          )))
        )
      )
    : emptyState({
        title: 'Nenhum cliente cadastrado.',
        text: 'Cadastre sua primeira cliente ou importe sua lista.',
        ctaLabel: 'Novo cliente',
        onCta: () => openClientModal({ onSaved: () => renderClients(root, { user }) })
      });

  mount(app, appShell({ active: 'clients', user, title: 'Clientes', actions: newBtn, content: body }));
}

function openClientModal({ client, onSaved }) {
  const sb = getSupabase();
  const isEdit = Boolean(client);
  const form = h('form', { class: 'form' },
    field('name', 'Nome', client?.name || '', true),
    field('phone', 'Telefone', client?.phone || ''),
    field('email', 'E-mail', client?.email || '', false, 'email'),
    field('birth_date', 'Nascimento', client?.birth_date || '', false, 'date'),
    h('div', { class: 'field' },
      h('label', { class: 'field__label' }, 'Observações'),
      h('textarea', { class: 'textarea', name: 'notes' }, client?.notes || '')
    ),
  );
  const modal = openModal({
    title: isEdit ? 'Editar cliente' : 'Novo cliente',
    body: form,
    actions: [
      { label: 'Cancelar', className: 'btn--secondary', onClick: () => modal.close() },
      {
        label: isEdit ? 'Salvar' : 'Cadastrar', className: 'btn--primary', onClick: async () => {
          if (!form.reportValidity()) return;
          const fd = new FormData(form);
          const payload = {
            name: fd.get('name'), phone: fd.get('phone') || null, email: fd.get('email') || null,
            birth_date: fd.get('birth_date') || null, notes: fd.get('notes') || null,
          };
          try {
            if (isEdit) {
              const { error } = await sb.from('clients').eq('id', client.id).update(payload);
              if (error) throw new Error(error.message);
            } else {
              const { error } = await sb.from('clients').insert(payload);
              if (error) throw new Error(error.message);
            }
            toastSuccess(isEdit ? 'Cliente atualizado.' : 'Cliente cadastrado.');
            modal.close(); onSaved?.();
          } catch (e) { toastError(e.message || 'Falha ao salvar.'); }
        }
      }
    ]
  });
}

function field(name, label, value = '', required = false, type = 'text') {
  return h('div', { class: 'field' },
    h('label', { class: 'field__label', for: name }, label),
    h('input', { class: 'input', id: name, name, type, value, required })
  );
}