import { h, mount } from '../../utils/dom.js';
import { getSupabase } from '../../core/supabase.js';
import { emptyState } from '../../components/empty.js';
import { appShell } from './_shell.js';
import { toastSuccess, toastError } from '../../components/toast.js';
import { openModal } from '../../components/modal.js';
import {
  normalizePhoneBR, formatPhoneDisplay,
  isContactPickerSupported, pickContactsFromDevice,
  parseVCard, parseCSV, parseManualContacts,
} from '../../utils/contacts.js';

export async function renderClients(root, { user }) {
  const app = root || document.getElementById('app');
  const sb = getSupabase();

  const { data: allClients } = await sb.from('clients').select('*').limit(1000);
  const clients = (allClients || []).filter(c => !c.deleted_at);

  const state = { selectionMode: false, selectedIds: new Set() };

  function exitSelection() {
    state.selectionMode = false;
    state.selectedIds.clear();
    renderClients(root, { user });
  }

  async function handleBatchRemove() {
    if (!state.selectionMode) {
      state.selectionMode = true;
      state.selectedIds.clear();
      renderClients(root, { user });
      return;
    }
    const ids = Array.from(state.selectedIds);
    if (!ids.length) {
      toastError('Selecione ao menos um cliente.');
      return;
    }
    const modal = openModal({
      title: 'Remover clientes',
      body: h('div', {},
        h('p', {}, `Confirma a remoção de ${ids.length} cliente${ids.length > 1 ? 's' : ''} da lista operacional?`),
        h('p', { style: { fontSize: '13px', color: 'var(--salon-muted)' } },
          'Os cadastros serão arquivados (exclusão lógica). O histórico de agendamentos, comandas e comissões será preservado.')
      ),
      actions: [
        { label: 'Cancelar', className: 'btn--secondary', onClick: () => modal.close() },
        {
          label: `Remover ${ids.length}`, className: 'btn--danger', onClick: async () => {
            try {
              const { data, error } = await sb.rpc('batch_remove_entities', {
                p_entity: 'clients',
                p_ids: ids,
                p_reason: 'Remoção em lote via painel de Clientes',
              });
              if (error) throw new Error(error.message);
              if (data?.error) throw new Error(data.error);
              toastSuccess(`${data?.result?.affected ?? ids.length} cliente(s) arquivado(s).`);
              modal.close();
              exitSelection();
            } catch (e) {
              toastError(e.message || 'Falha ao remover clientes.');
            }
          }
        }
      ]
    });
  }

  const actionsBar = h('div', { class: 'batch-toolbar' },
    state.selectionMode
      ? h('button', { class: 'btn btn--secondary btn--sm', onClick: exitSelection }, 'Cancelar')
      : h('button', {
          class: 'btn btn--secondary btn--sm',
          onClick: () => openImportModal({
            existingClients: clients,
            onImported: () => renderClients(root, { user }),
          })
        }, 'Importar contatos'),
    h('button', {
      class: 'btn btn--danger btn--sm',
      disabled: state.selectionMode && state.selectedIds.size === 0,
      onClick: handleBatchRemove
    }, state.selectionMode
        ? (state.selectedIds.size ? `Remover (${state.selectedIds.size})` : 'Remover cliente')
        : 'Remover cliente'),
    h('button', {
      class: 'btn btn--primary btn--sm',
      disabled: state.selectionMode,
      onClick: () => openClientModal({ onSaved: () => renderClients(root, { user }) })
    }, 'Novo cliente')
  );

  const body = clients.length
    ? h('div', { class: 'table-wrap' },
        h('table', { class: 'table' },
          h('thead', {}, h('tr', {},
            state.selectionMode ? h('th', { class: 'checkbox-cell' }, '') : null,
            h('th', {}, 'Nome'), h('th', {}, 'Telefone'), h('th', {}, 'E-mail'), h('th', {}, 'Origem'), h('th', {}, '')
          )),
          h('tbody', {}, clients.map(c => {
            const checked = state.selectedIds.has(c.id);
            return h('tr', {},
              state.selectionMode
                ? h('td', { class: 'checkbox-cell' },
                    h('input', {
                      type: 'checkbox',
                      checked,
                      onChange: (e) => {
                        if (e.target.checked) state.selectedIds.add(c.id);
                        else state.selectedIds.delete(c.id);
                        renderClients(root, { user });
                      }
                    })
                  )
                : null,
              h('td', {}, c.name),
              h('td', {}, c.phone ? formatPhoneDisplay(c.phone) : '—'),
              h('td', {}, c.email || '—'),
              h('td', {}, sourceLabel(c.source)),
              h('td', { class: 'col-actions' },
                state.selectionMode ? null : h('button', {
                  class: 'btn btn--tertiary btn--sm',
                  onClick: () => openClientModal({ client: c, onSaved: () => renderClients(root, { user }) })
                }, 'Editar')
              )
            );
          }))
        )
      )
    : emptyState({
        title: 'Nenhum cliente cadastrado.',
        text: 'Cadastre sua primeira cliente ou importe seus contatos.',
        ctaLabel: 'Novo cliente',
        onCta: () => openClientModal({ onSaved: () => renderClients(root, { user }) })
      });

  mount(app, appShell({ active: 'clients', user, title: 'Clientes', actions: actionsBar, content: body }));
}

function sourceLabel(src) {
  const map = {
    manual: 'Manual',
    booking: 'Agendamento',
    import_vcf: 'Importação VCF',
    import_csv: 'Importação CSV',
    contact_picker: 'Agenda do dispositivo',
  };
  return map[src || 'manual'] || 'Manual';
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
          const phoneRaw = String(fd.get('phone') || '').trim();
          const payload = {
            name: fd.get('name'),
            phone: phoneRaw || null,
            email: fd.get('email') || null,
            birth_date: fd.get('birth_date') || null,
            notes: fd.get('notes') || null,
          };
          try {
            if (isEdit) {
              const { error } = await sb.from('clients').update(payload).eq('id', client.id);
              if (error) throw new Error(error.message);
            } else {
              payload.source = 'manual';
              const { error } = await sb.from('clients').insert(payload);
              if (error) throw new Error(error.message);
            }
            toastSuccess(isEdit ? 'Cliente atualizado.' : 'Cliente cadastrado.');
            modal.close(); onSaved?.();
          } catch (e) {
            const msg = e.message || 'Falha ao salvar.';
            toastError(msg);
          }
        }
      }
    ]
  });
}

function openImportModal({ existingClients = [], onImported }) {
  const sb = getSupabase();
  const existingByPhone = new Map();
  existingClients.forEach(c => {
    const norm = normalizePhoneBR(c.phone);
    if (norm && !existingByPhone.has(norm)) existingByPhone.set(norm, c);
  });

  let parsedContacts = [];
  let importSource = 'import_csv';
  const selectedIndexes = new Set();
  const previewEl = h('div', { class: 'import-list' });
  const summaryEl = h('div', { class: 'import-summary' });

  const importBtn = h('button', {
    class: 'btn btn--primary',
    disabled: true,
    onClick: async () => {
      const toImport = Array.from(selectedIndexes)
        .map(i => parsedContacts[i])
        .filter(x => x && x.status === 'new');

      if (!toImport.length) {
        toastError('Selecione ao menos um contato novo para importar.');
        return;
      }

      importBtn.classList.add('btn--loading');
      let imported = 0;
      try {
        for (const item of toImport) {
          const { error } = await sb.from('clients').insert({
            name: item.name || 'Cliente',
            phone: item.phone || null,
            source: importSource,
          });
          if (error) {
            if (imported === 0) throw new Error(error.message);
            toastError(`Importados ${imported} contato(s). Interrompido em "${item.name || item.phone}": ${error.message}`);
            break;
          }
          imported++;
        }
        if (imported > 0) {
          try {
            await sb.from('audit_logs').insert({
              action: 'import_contacts',
              entity: 'clients',
              quantity: imported,
              reason: importSource,
              result: { imported, previewed: parsedContacts.length, source: importSource },
            });
          } catch (_) { /* auditoria não deve bloquear importação */ }
          toastSuccess(`${imported} contato(s) importado(s).`);
          modal.close();
          onImported?.();
        }
      } catch (e) {
        toastError(e.message || 'Falha ao importar contatos.');
      } finally {
        importBtn.classList.remove('btn--loading');
      }
    }
  }, 'Importar selecionados');

  function recalcSelection() {
    const selectedNew = Array.from(selectedIndexes)
      .map(i => parsedContacts[i])
      .filter(x => x && x.status === 'new');
    importBtn.disabled = selectedNew.length === 0;
    importBtn.textContent = selectedNew.length
      ? `Importar ${selectedNew.length} contato${selectedNew.length > 1 ? 's' : ''}`
      : 'Importar selecionados';
  }

  function buildPreview(rawList, source) {
    importSource = source;
    const existingByNorm = existingByPhone;
    const seenBatch = new Set();
    const list = [];
    for (const raw of rawList || []) {
      const name = String(raw.name || '').trim();
      const phone = String(raw.phone || '').trim();
      const norm = normalizePhoneBR(phone);
      if (!name && !phone) continue;
      if (norm) {
        if (seenBatch.has(norm)) continue;
        seenBatch.add(norm);
      }
      let status = 'new';
      if (norm && existingByNorm.has(norm)) status = 'exists';
      if (!name && !norm) status = 'invalid';
      list.push({
        name: name || (phone ? `Contato ${formatPhoneDisplay(phone)}` : ''),
        phone,
        phoneNorm: norm,
        status,
      });
    }
    parsedContacts = list;
    selectedIndexes.clear();
    list.forEach((c, i) => {
      if (c.status === 'new') selectedIndexes.add(i);
    });

    previewEl.innerHTML = '';
    if (!list.length) {
      previewEl.appendChild(h('p', { style: { color: 'var(--salon-muted)' } }, 'Nenhum contato válido encontrado.'));
      summaryEl.textContent = '';
      recalcSelection();
      return;
    }

    list.forEach((c, i) => {
      const isNew = c.status === 'new';
      const cb = h('input', {
        type: 'checkbox',
        checked: selectedIndexes.has(i),
        disabled: !isNew,
        onChange: (e) => {
          if (e.target.checked) selectedIndexes.add(i);
          else selectedIndexes.delete(i);
          recalcSelection();
        }
      });
      previewEl.appendChild(h('div', { class: `import-item ${isNew ? '' : 'is-exists'}` },
        cb,
        h('div', { class: 'import-item__info' },
          h('div', { class: 'import-item__name' }, c.name || '—'),
          h('div', { class: 'import-item__phone' }, c.phoneNorm ? formatPhoneDisplay(c.phoneNorm) : 'Sem telefone')
        ),
        h('span', {
          class: `badge badge--${isNew ? 'confirmed' : (c.status === 'exists' ? 'pending' : 'cancelled')}`
        }, isNew ? 'Novo' : (c.status === 'exists' ? 'Já existe' : 'Inválido'))
      ));
    });

    const newCount = list.filter(c => c.status === 'new').length;
    const existingCount = list.filter(c => c.status === 'exists').length;
    summaryEl.textContent = `${newCount} novo(s) · ${existingCount} já cadastrado(s) · ${list.length} processado(s)`;
    recalcSelection();
  }

  const fileInput = h('input', {
    type: 'file',
    accept: '.vcf,.csv,text/vcard,text/csv',
    style: { display: 'none' },
    onChange: async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const isVcf = /\.vcf$/i.test(file.name) || /BEGIN:VCARD/i.test(text);
        const raw = isVcf ? parseVCard(text) : parseCSV(text);
        buildPreview(raw, isVcf ? 'import_vcf' : 'import_csv');
      } catch (err) {
        toastError('Não foi possível ler o arquivo.');
      } finally {
        e.target.value = '';
      }
    }
  });

  const manualArea = h('textarea', {
    class: 'textarea',
    placeholder: 'Ou cole contatos (um por linha): Nome; Telefone',
    style: { minHeight: '72px' }
  });

  const sourceEl = h('div', { class: 'import-source' },
    isContactPickerSupported()
      ? h('button', {
          class: 'btn btn--secondary btn--sm', type: 'button',
          onClick: async () => {
            try {
              const picked = await pickContactsFromDevice();
              buildPreview(picked, 'contact_picker');
            } catch (e) {
              toastError(e.message || 'Não foi possível selecionar contatos.');
            }
          }
        }, 'Selecionar contatos do celular')
      : h('p', { style: { fontSize: '12px', color: 'var(--salon-muted)', margin: 0 } },
          'Seleção direta da agenda não é suportada neste navegador. Use arquivo .vcf/.csv ou cole abaixo.'),
    h('div', { style: { display: 'flex', gap: 'var(--s-2)', flexWrap: 'wrap' } },
      h('button', {
        class: 'btn btn--secondary btn--sm', type: 'button',
        onClick: () => fileInput.click()
      }, 'Escolher arquivo .vcf ou .csv'),
      fileInput
    ),
    manualArea,
    h('button', {
      class: 'btn btn--secondary btn--sm', type: 'button',
      onClick: () => {
        const raw = parseManualContacts(manualArea.value);
        buildPreview(raw, 'import_csv');
      }
    }, 'Processar contatos colados')
  );

  const modal = openModal({
    title: 'Importar contatos',
    maxWidth: '640px',
    body: h('div', {},
      h('p', { style: { fontSize: '13px', color: 'var(--salon-muted)' } },
        'Os contatos são lidos localmente no seu navegador. Nada é enviado até você confirmar a importação.'),
      sourceEl,
      previewEl,
      summaryEl
    ),
    actions: [
      { label: 'Cancelar', className: 'btn--secondary', onClick: () => modal.close() },
      { label: importBtn.textContent, className: 'btn--primary', onClick: () => importBtn.click() }
    ]
  });

  // sincroniza o botão do footer com o botão interno
  const footerBtn = modal; // apenas referência; o clique real usa importBtn
  // Garantimos que o botão do footer reflita o estado via MutationObserver simples
  const observer = new MutationObserver(() => {
    const btn = document.querySelector('.modal__footer .btn--primary');
    if (btn) {
      btn.disabled = importBtn.disabled;
      btn.textContent = importBtn.textContent;
    }
  });
  const footerNode = document.querySelector('.modal__footer');
  if (footerNode) observer.observe(footerNode, { childList: true, subtree: true, characterData: true });
  recalcSelection();
  // Atualiza imediatamente o footer após criação
  setTimeout(() => {
    const btn = document.querySelector('.modal__footer .btn--primary');
    if (btn) {
      btn.disabled = importBtn.disabled;
      btn.textContent = importBtn.textContent;
    }
  }, 0);
}

function field(name, label, value = '', required = false, type = 'text') {
  return h('div', { class: 'field' },
    h('label', { class: 'field__label', for: name }, label),
    h('input', { class: 'input', id: name, name, type, value, required })
  );
}