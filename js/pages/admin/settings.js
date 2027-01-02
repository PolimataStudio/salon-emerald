import { h, mount } from '../../utils/dom.js';
import { getSupabase } from '../../core/supabase.js';
import { appShell } from './_shell.js';
import { toastSuccess, toastError } from '../../components/toast.js';
import { openModal } from '../../components/modal.js';
import { notifySupportRequest } from '../../services/notifications.js';
import { slugify } from '../../utils/validation.js';
import { publicBookingUrl } from '../../utils/url.js';
import { config } from '../../config.js';

const SUPPORT_CATEGORIES = [
  { v: 'duvida', l: 'Dúvida' },
  { v: 'problema_tecnico', l: 'Problema técnico' },
  { v: 'assinatura', l: 'Assinatura / Cobrança' },
  { v: 'sugestao', l: 'Sugestão' },
  { v: 'outro', l: 'Outro' },
];
const SUPPORT_MODULES = [
  { v: 'agenda', l: 'Agenda' },
  { v: 'clientes', l: 'Clientes' },
  { v: 'profissionais', l: 'Profissionais' },
  { v: 'servicos', l: 'Serviços' },
  { v: 'atendimentos', l: 'Atendimentos' },
  { v: 'caixa', l: 'Caixa' },
  { v: 'comissoes', l: 'Comissões' },
  { v: 'relatorios', l: 'Relatórios' },
  { v: 'configuracoes', l: 'Configurações' },
  { v: 'agendamento_publico', l: 'Agendamento público' },
  { v: 'outro', l: 'Outro' },
];
const SUPPORT_PRIORITIES = [
  { v: 'low', l: 'Baixa' },
  { v: 'normal', l: 'Normal' },
  { v: 'high', l: 'Alta' },
  { v: 'urgent', l: 'Urgente' },
];

export async function renderSettings(root, { user }) {
  const app = root || document.getElementById('app');
  const sb = getSupabase();
  const { data: tenants } = await sb.from('tenants').select();
  const tenant = tenants?.[0];
  if (!tenant) { location.hash = '#/app/onboarding'; return; }

  let recentRequests = [];
  try {
    const { data: reqs } = await sb.from('support_requests').select().limit(10);
    recentRequests = (reqs || [])
      .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))
      .slice(0, 5);
  } catch (_) { /* tabela pode não existir antes da migration 024 */ }

  const settings = tenant.settings || {};
  const bookingUrl = publicBookingUrl(tenant.slug);

  const form = h('form', { class: 'form' },
    h('div', { class: 'field' },
      h('label', { class: 'field__label' }, 'Nome do salão'),
      h('input', { class: 'input', name: 'name', value: tenant.name, required: true })
    ),
    h('div', { class: 'field' },
      h('label', { class: 'field__label' }, 'Link público (slug)'),
      h('input', { class: 'input', name: 'slug', value: tenant.slug, required: true })
    ),
    h('div', { class: 'field' },
      h('label', { class: 'field__label' }, 'WhatsApp para confirmações de agendamento'),
      h('input', {
        class: 'input', name: 'whatsapp', type: 'tel',
        value: settings.whatsapp || '',
        placeholder: 'Ex.: 5584999999999 ou (84) 99999-9999',
      }),
      h('div', { class: 'field__help' }, 'Recebe as mensagens dos clientes ao confirmarem no link público. Informe DDD + número.')
    ),
    h('div', { class: 'grid grid--2' },
      h('div', { class: 'field' },
        h('label', { class: 'field__label' }, 'Abre'),
        h('input', { class: 'input', name: 'open', type: 'time', value: settings.open || '09:00' })
      ),
      h('div', { class: 'field' },
        h('label', { class: 'field__label' }, 'Fecha'),
        h('input', { class: 'input', name: 'close', type: 'time', value: settings.close || '19:00' })
      ),
    ),
    h('div', { class: 'grid grid--2' },
      h('div', { class: 'field' },
        h('label', { class: 'field__label' }, 'Intervalo entre horários (min)'),
        h('select', { class: 'select', name: 'slot_interval' },
          [10, 15, 20, 30, 60].map(v =>
            h('option', { value: v, selected: (settings.slot_interval || 30) === v }, `${v} min`)
          )
        )
      ),
      h('div', { class: 'field' },
        h('label', { class: 'field__label' }, 'Comissão padrão (%)'),
        h('input', {
          class: 'input', name: 'default_commission_pct', type: 'number',
          min: 0, max: 100, step: '1', value: settings.default_commission_pct || 40
        })
      ),
    ),
    h('div', { class: 'grid grid--2' },
      h('div', { class: 'field' },
        h('label', { class: 'field__label' }, 'Retenção de solicitações pendentes (min)'),
        h('input', {
          class: 'input', name: 'pending_ttl_minutes', type: 'number',
          min: 5, max: 120, step: 5, value: settings.pending_ttl_minutes || 15
        }),
        h('div', { class: 'field__help' }, 'Tempo que uma solicitação aguardando confirmação ocupa o horário antes de expirar.')
      ),
    ),
    h('div', { style: { display: 'flex', gap: 'var(--s-2)', marginTop: 'var(--s-3)' } },
      h('button', { class: 'btn btn--primary', type: 'submit' }, 'Salvar configurações')
    )
  );

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const waRaw = String(fd.get('whatsapp') || '').trim();
    const waDigits = waRaw.replace(/\D/g, '');
    if (waRaw && waDigits.length < 10) {
      toastError('WhatsApp inválido. Informe DDD + número (mín. 10 dígitos).');
      return;
    }
    try {
      const { error } = await sb.from('tenants').update({
        name: fd.get('name'),
        slug: slugify(fd.get('slug')),
        settings: {
          ...settings,
          whatsapp: waDigits,
          open: fd.get('open'),
          close: fd.get('close'),
          slot_interval: Number(fd.get('slot_interval')),
          default_commission_pct: Number(fd.get('default_commission_pct')),
          pending_ttl_minutes: Number(fd.get('pending_ttl_minutes') || 15),
        },
      }).eq('id', tenant.id);
      if (error) throw new Error(error.message || 'Falha ao salvar.');
      toastSuccess('Configurações salvas.');
      renderSettings(root, { user });
    } catch (err) {
      toastError(err.message || 'Falha ao salvar.');
    }
  });

  const supportCard = h('div', { class: 'card', style: { marginBottom: 'var(--s-5)' } },
    h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--s-3)', flexWrap: 'wrap' } },
      h('div', {},
        h('h3', {}, 'Suporte'),
        h('p', { style: { fontSize: '13px', color: 'var(--salon-muted)', margin: 'var(--s-1) 0 0' } },
          'Encontrou algum problema ou tem uma sugestão? Abra um chamado.')
      ),
      h('button', {
        class: 'btn btn--primary btn--sm',
        onClick: () => openSupportModal({
          tenant,
          user,
          onCreated: () => renderSettings(root, { user }),
        })
      }, 'Abrir chamado de suporte')
    ),
    recentRequests.length
      ? h('div', { style: { marginTop: 'var(--s-4)' } },
          h('div', {
            style: {
              fontSize: '12px', fontWeight: 600, color: 'var(--salon-muted)',
              marginBottom: 'var(--s-2)', textTransform: 'uppercase', letterSpacing: '.04em'
            }
          }, 'Chamados recentes'),
                    h('div', { class: 'support-list' }, recentRequests.map(r =>
            h('div', { class: 'support-item' },
              h('div', { class: 'support-item__main' },
                h('strong', {}, r.protocol || '—'),
                h('span', { class: 'support-item__subject' }, r.subject || '—')
              ),
              h('div', { class: 'support-item__meta' },
                h('span', { class: `badge badge--${supportStatusBadge(r.status)}` }, recentTicketLabel(r.status)),
                h('button', {
                  class: 'btn btn--secondary btn--sm',
                  type: 'button',
                  title: 'Marcar como resolvido',
                  onClick: () => setSupportStatus({
                    request: r, status: 'resolved',
                    onDone: () => renderSettings(root, { user }),
                  })
                }, 'Sim'),
                h('button', {
                  class: 'btn btn--secondary btn--sm',
                  type: 'button',
                  title: 'Marcar como não resolvido',
                  onClick: () => setSupportStatus({
                    request: r, status: 'open',
                    onDone: () => renderSettings(root, { user }),
                  })
                }, 'Não'),
                h('span', { class: 'support-item__date' },
                  r.created_at
                    ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(r.created_at))
                    : ''
                )
              )
            )
          ))
        )
      : null
  );

  const content = h('div', {},
    trialCard(tenant),
    h('div', { class: 'card', style: { marginBottom: 'var(--s-5)' } },
      h('h3', {}, 'Link público de agendamento'),
      h('div', { style: { display: 'flex', gap: 'var(--s-2)', alignItems: 'center', flexWrap: 'wrap', marginTop: 'var(--s-3)' } },
        h('code', {
          style: {
            background: 'var(--surface-secondary)', color: 'var(--salon-ink)',
            padding: 'var(--s-2) var(--s-3)',
            borderRadius: 'var(--r-md)', fontSize: '13px', wordBreak: 'break-all', flex: '1 1 320px'
          }
        }, bookingUrl),
        h('button', {
          class: 'btn btn--secondary btn--sm', type: 'button',
          onClick: async () => {
            try { await navigator.clipboard.writeText(bookingUrl); toastSuccess('Link copiado.'); }
            catch { toastError('Não foi possível copiar.'); }
          }
        }, 'Copiar'),
        h('a', { class: 'btn btn--primary btn--sm', href: `#/agendar/${tenant.slug}`, target: '_blank' }, 'Abrir')
      )
    ),
    h('div', { class: 'card', style: { marginBottom: 'var(--s-5)' } },
      h('h3', {}, 'Negócio e horários'),
      h('div', { style: { marginTop: 'var(--s-3)' } }, form)
    ),
    supportCard,
    h('div', { class: 'card' },
      h('h3', {}, 'Outros cadastros'),
      h('p', { style: { fontSize: '13px', color: 'var(--salon-muted)' } }, 'Edite serviços, profissionais e clientes pelas abas dedicadas.'),
      h('div', { style: { display: 'flex', gap: 'var(--s-2)', marginTop: 'var(--s-3)', flexWrap: 'wrap' } },
        h('a', { class: 'btn btn--secondary btn--sm', href: '#/app/servicos' }, 'Serviços'),
        h('a', { class: 'btn btn--secondary btn--sm', href: '#/app/profissionais' }, 'Profissionais'),
        h('a', { class: 'btn btn--secondary btn--sm', href: '#/app/clientes' }, 'Clientes'),
      )
    )
  );

    const headerActions = h('a', {
    class: 'btn btn--primary btn--sm',
    href: '#/app/estudio',
  }, 'Abrir Emerald Studio');

  mount(app, appShell({ active: 'settings', user, title: 'Configurações', actions: headerActions, content }));
}

function supportStatusLabel(s) {
  const map = { open: 'Aberto', in_progress: 'Em andamento', resolved: 'Resolvido', closed: 'Fechado' };
  return map[s] || s || 'Aberto';
}

function supportStatusBadge(s) {
  const map = { open: 'pending', in_progress: 'in-progress', resolved: 'confirmed', closed: 'completed' };
  return map[s] || 'pending';
}

// Label específico para a lista de Chamados recentes
// (o status 'open' é exibido como "Não resolvido" aqui, para deixar claro que o usuário reabriu)
function recentTicketLabel(s) {
  if (s === 'resolved') return 'Resolvido';
  if (s === 'open') return 'Não resolvido';
  if (s === 'in_progress') return 'Em andamento';
  if (s === 'closed') return 'Fechado';
  return s || 'Não resolvido';
}

async function setSupportStatus({ request, status, onDone }) {
  const sb = getSupabase();
  try {
    const { data, error } = await sb.rpc('update_support_request_status', {
      p_id: request.id || null,
      p_protocol: request.protocol || null,
      p_status: status,
    });
    if (error) throw new Error(error.message);
    if (data?.error === 'UNAUTHENTICATED') throw new Error('Sessão expirada. Faça login novamente.');
    if (data?.error === 'FORBIDDEN')      throw new Error('Sem permissão para atualizar este chamado.');
    if (data?.error === 'NOT_FOUND')      throw new Error('Chamado não encontrado.');
    if (data?.error === 'INVALID_STATUS') throw new Error('Status inválido.');
    if (data?.error === 'MISSING_KEY')    throw new Error('Chamado sem identificador.');
    if (data?.error) throw new Error(data.error);
    if (!data?.ok) throw new Error('Falha ao atualizar o chamado.');
    toastSuccess(status === 'resolved'
      ? 'Chamado marcado como resolvido.'
      : 'Chamado marcado como não resolvido.');
    onDone?.();
  } catch (e) {
    toastError(e.message || 'Falha ao atualizar chamado.');
  }
}

function labelOf(list, value) {
  const found = list.find(x => x.v === value);
  return found ? found.l : (value || '—');
}

function openSupportModal({ tenant, user, onCreated }) {
  const sb = getSupabase();
  const nowFormatted = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date());

  let values = {
    subject: '',
    category: 'duvida',
    module: 'geral',
    priority: 'normal',
    description: '',
    contactExtra: '',
  };

  const box = h('div', {});
  let modal;

  const close = () => modal?.close();

  function autoInfoBlock() {
    return h('div', { class: 'support-auto' },
      h('div', { class: 'support-auto__row' }, h('span', {}, 'Estabelecimento'), h('strong', {}, tenant.name || '—')),
      h('div', { class: 'support-auto__row' }, h('span', {}, 'Identificador'), h('code', {}, tenant.id || '—')),
      h('div', { class: 'support-auto__row' }, h('span', {}, 'Usuário'), h('span', {}, user?.email || '—')),
      h('div', { class: 'support-auto__row' }, h('span', {}, 'Data/hora'), h('span', {}, nowFormatted)),
      h('div', { class: 'support-auto__row' }, h('span', {}, 'Versão'), h('span', {}, config.APP_VERSION || '1.0.0'))
    );
  }

  function renderStep1() {
    box.innerHTML = '';
    const form = h('form', { class: 'form' },
      autoInfoBlock(),
      h('div', { class: 'field' },
        h('label', { class: 'field__label' }, 'Assunto'),
        h('input', { class: 'input', name: 'subject', value: values.subject, placeholder: 'Resumo do chamado', required: true })
      ),
      h('div', { class: 'grid grid--2' },
        h('div', { class: 'field' },
          h('label', { class: 'field__label' }, 'Categoria'),
          h('select', { class: 'select', name: 'category' },
            SUPPORT_CATEGORIES.map(c => h('option', { value: c.v, selected: c.v === values.category }, c.l))
          )
        ),
        h('div', { class: 'field' },
          h('label', { class: 'field__label' }, 'Módulo afetado'),
          h('select', { class: 'select', name: 'module' },
            SUPPORT_MODULES.map(m => h('option', { value: m.v, selected: m.v === values.module }, m.l))
          )
        )
      ),
      h('div', { class: 'field' },
        h('label', { class: 'field__label' }, 'Nível de urgência'),
        h('select', { class: 'select', name: 'priority' },
          SUPPORT_PRIORITIES.map(p => h('option', { value: p.v, selected: p.v === values.priority }, p.l))
        )
      ),
      h('div', { class: 'field' },
        h('label', { class: 'field__label' }, 'Descrição da ocorrência'),
        h('textarea', { class: 'textarea', name: 'description', required: true, placeholder: 'Descreva o que aconteceu, com o máximo de detalhes possível.' }, values.description)
      ),
      h('div', { class: 'field' },
        h('label', { class: 'field__label' }, 'Informação de contato adicional (opcional)'),
        h('input', { class: 'input', name: 'contactExtra', value: values.contactExtra, placeholder: 'Telefone, e-mail alternativo, etc.' })
      ),
        h('div', { style: { display: 'flex', gap: 'var(--s-2)', justifyContent: 'flex-end', marginTop: 'var(--s-4)', flexWrap: 'wrap' } },
        h('button', { class: 'btn btn--secondary', type: 'button', onClick: close }, 'Cancelar'),
        h('button', {
          class: 'btn btn--primary', type: 'submit'
        }, 'Revisar chamado')
      )
    );

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      const fd = new FormData(form);
      values = {
        subject: String(fd.get('subject') || '').trim(),
        category: String(fd.get('category') || 'duvida'),
        module: String(fd.get('module') || 'geral'),
        priority: String(fd.get('priority') || 'normal'),
        description: String(fd.get('description') || '').trim(),
        contactExtra: String(fd.get('contactExtra') || '').trim(),
      };
      if (!values.subject) { toastError('Informe o assunto.'); return; }
      if (!values.description) { toastError('Informe a descrição.'); return; }
      renderStep2();
    });

    box.appendChild(form);
  }

  function renderStep2() {
    box.innerHTML = '';
    const confirmBtn = h('button', { class: 'btn btn--primary', type: 'button' }, 'Confirmar envio');

    confirmBtn.addEventListener('click', async () => {
      confirmBtn.disabled = true;
      confirmBtn.textContent = 'Enviando…';
      try {
        const { data, error } = await sb.rpc('create_support_request', {
          p_subject: values.subject,
          p_category: values.category,
          p_description: values.description,
          p_module: values.module,
          p_priority: values.priority,
          p_contact_extra: values.contactExtra || null,
        });
        if (error) throw new Error(error.message);
        if (!data) throw new Error('Resposta vazia do servidor.');
                if (data.error === 'UNAUTHENTICATED') throw new Error('Sessão expirada. Faça login novamente.');
        if (data.error === 'INVALID_SUBJECT') throw new Error('Assunto inválido.');
        if (data.error === 'INVALID_DESCRIPTION') throw new Error('Descrição inválida.');
        if (data.error) throw new Error(data.error);

        // Marca como resolvido por padrão — via RPC (RLS bloqueia UPDATE direto)
        try {
          const upd = await sb.rpc('update_support_request_status', {
            p_id: null,
            p_protocol: data.protocol,
            p_status: 'resolved',
          });
          if (!upd?.error && upd?.data?.ok) data.status = 'resolved';
        } catch (_) { /* best-effort — o usuário ainda pode marcar Sim/Não na lista */ }

        // Notificação automática por e-mail (Static Forms). Não bloqueia o registro.
        let notified = false;
        try {
          notified = await notifySupportRequest({
            protocol: data.protocol,
            tenantName: tenant.name,
            userName: user?.user_metadata?.name || user?.email || '',
            userEmail: user?.email || '',
            subject: values.subject,
            category: labelOf(SUPPORT_CATEGORIES, values.category),
            module: labelOf(SUPPORT_MODULES, values.module),
            priority: labelOf(SUPPORT_PRIORITIES, values.priority),
            description: values.description,
            contactExtra: values.contactExtra || '',
          });
        } catch (_) { notified = false; }

        renderStep3(data, { notified });
        onCreated?.();
      } catch (e) {
        toastError(e.message || 'Falha ao abrir chamado.');
        confirmBtn.disabled = false;
        confirmBtn.textContent = 'Confirmar envio';
      }
    });

    box.appendChild(h('div', {},
      h('p', { style: { marginTop: 0, color: 'var(--salon-muted)', fontSize: '13px' } }, 'Revise as informações antes de enviar:'),
      autoInfoBlock(),
      h('div', { class: 'support-review' },
        h('div', { class: 'support-review__row' }, h('span', {}, 'Assunto'), h('strong', {}, values.subject)),
        h('div', { class: 'support-review__row' }, h('span', {}, 'Categoria'), h('span', {}, labelOf(SUPPORT_CATEGORIES, values.category))),
        h('div', { class: 'support-review__row' }, h('span', {}, 'Módulo'), h('span', {}, labelOf(SUPPORT_MODULES, values.module))),
        h('div', { class: 'support-review__row' }, h('span', {}, 'Urgência'), h('span', {}, labelOf(SUPPORT_PRIORITIES, values.priority))),
        h('div', { class: 'support-review__row' }, h('span', {}, 'Descrição'), h('span', { class: 'support-review__desc' }, values.description)),
        values.contactExtra
          ? h('div', { class: 'support-review__row' }, h('span', {}, 'Contato adicional'), h('span', {}, values.contactExtra))
          : null
      ),
        h('div', { style: { display: 'flex', gap: 'var(--s-2)', justifyContent: 'flex-end', marginTop: 'var(--s-4)', flexWrap: 'wrap' } },
        h('button', { class: 'btn btn--secondary', type: 'button', onClick: () => renderStep1() }, 'Voltar'),
        confirmBtn
      )
    ));
  }

    function renderStep3(data, opts = {}) {
    const protocol = data.protocol || '—';
    const notified = !!opts.notified;
    const created = data.created_at
      ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(data.created_at))
      : nowFormatted;

    const waRaw = String(config.SUPPORT_WHATSAPP || '5584988164322').replace(/\D/g, '');
    const mail = String(config.SUPPORT_EMAIL || 'msstore.msi19@gmail.com').trim();

    const waMsg = [
      'Olá, suporte Emerald! Abri um chamado.',
      `Protocolo: ${protocol}`,
      `Estabelecimento: ${tenant.name}`,
      `Assunto: ${values.subject}`,
      `Categoria: ${labelOf(SUPPORT_CATEGORIES, values.category)}`,
      `Módulo: ${labelOf(SUPPORT_MODULES, values.module)}`,
      `Urgência: ${labelOf(SUPPORT_PRIORITIES, values.priority)}`,
      `Descrição: ${values.description}`,
      values.contactExtra ? `Contato adicional: ${values.contactExtra}` : '',
    ].filter(Boolean).join('\n');

    const waUrl = waRaw
      ? `https://wa.me/${waRaw.startsWith('55') ? waRaw : ('55' + waRaw)}?text=${encodeURIComponent(waMsg)}`
      : null;
    const mailUrl = mail
      ? `mailto:${mail}?subject=${encodeURIComponent(`[${protocol}] ${values.subject}`)}&body=${encodeURIComponent(waMsg)}`
      : null;

    box.innerHTML = '';
    box.appendChild(h('div', { class: 'support-success' },
      h('div', { class: 'support-success__icon' }, '✓'),
      h('h3', {}, 'Chamado registrado'),
      h('p', {}, 'Guarde o protocolo para acompanhamento.'),
      h('div', { class: 'support-protocol' }, protocol),
      h('div', { style: { display: 'flex', gap: 'var(--s-2)', justifyContent: 'center', flexWrap: 'wrap' } },
        h('button', {
          class: 'btn btn--secondary btn--sm', type: 'button',
          onClick: async () => {
            try { await navigator.clipboard.writeText(protocol); toastSuccess('Protocolo copiado.'); }
            catch { toastError('Não foi possível copiar.'); }
          }
        }, 'Copiar protocolo'),
        h('span', { class: 'badge badge--pending' }, supportStatusLabel(data.status || 'open'))
      ),
            h('p', { style: { fontSize: '12px', color: 'var(--salon-muted)' } }, `Registrado em ${created}`),
      h('p', { style: { fontSize: '12px', color: notified ? 'var(--success)' : 'var(--salon-muted)', marginTop: '-8px' } },
        notified
          ? 'Notificação enviada para a equipe por e-mail.'
          : 'Chamado salvo. Se o e-mail não chegar, use o WhatsApp abaixo para falar com o suporte.'),

      (waUrl || mailUrl)
        ? h('div', { class: 'card', style: { marginTop: 'var(--s-4)', textAlign: 'left' } },
            h('p', { style: { margin: '0 0 var(--s-2)', fontSize: '13px' } },
              'Para agilizar o atendimento, você pode encaminhar o protocolo ao suporte:'),
            h('div', { style: { display: 'flex', gap: 'var(--s-2)', flexWrap: 'wrap' } },
              waUrl ? h('a', { class: 'btn btn--secondary btn--sm', href: waUrl, target: '_blank' }, 'Falar com suporte no WhatsApp') : null,
              mailUrl ? h('a', { class: 'btn btn--secondary btn--sm', href: mailUrl }, 'Enviar e-mail ao suporte') : null
            )
          )
        : h('div', {
            class: 'support-honest',
            style: { marginTop: 'var(--s-4)', textAlign: 'left', padding: 'var(--s-3)', background: 'var(--n-100)', borderRadius: 'var(--r-md)' }
          },
            h('p', { style: { margin: 0, fontSize: '13px', color: 'var(--salon-muted)' } },
              'O registro foi salvo no sistema. A notificação externa automática ainda não está habilitada neste ambiente, mas o chamado está armazenado e será analisado pelo suporte.')
          ),

      h('div', { style: { marginTop: 'var(--s-4)' } },
        h('button', { class: 'btn btn--primary btn--block', type: 'button', onClick: close }, 'Fechar')
      )
    ));
  }

  modal = openModal({
    title: 'Abrir chamado de suporte',
    maxWidth: '560px',
    body: box,
    actions: [],
    onClose: () => { modal = null; }
  });

  renderStep1();
}

function trialCard(tenant) {
  const status = tenant.subscription_status || 'active';
  const base = { marginBottom: 'var(--s-5)' };
      if (status === 'active') {
    const planName = { essencial: 'Essencial', profissional: 'Profissional', gestao: 'Gestão' }[tenant.plan_id] || tenant.plan_id || '—';
    const cycleName = { monthly: 'Mensal', quarterly: 'Trimestral', semiannual: 'Semestral', yearly: 'Anual' }[tenant.plan_cycle] || tenant.plan_cycle || '';
    const providerName = tenant.payment_provider === 'kiwify' ? 'Kiwify' : (tenant.payment_provider === 'paypal' ? 'PayPal (legado)' : null);
    return h('div', { class: 'card', style: base },
      h('h3', {}, 'Assinatura'),
      h('p', { style: { color: 'var(--salon-muted)', marginTop: 'var(--s-2)' } },
        `Assinatura ativa — Plano ${planName}${cycleName ? ' · ' + cycleName : ''}${providerName ? ' · via ' + providerName : ''}.`),
      h('div', { style: { display: 'flex', gap: 'var(--s-2)', marginTop: 'var(--s-3)', flexWrap: 'wrap' } },
        h('a', { class: 'btn btn--secondary btn--sm', href: '#/planos' }, 'Ver planos'),
        h('button', { class: 'btn btn--secondary btn--sm', onClick: () => exportTenantData(tenant) }, 'Exportar dados')
      )
    );
  }
  const isTrial = status === 'trial';
  const ended = isTrial && tenant.trial_ends_at && new Date(tenant.trial_ends_at) <= new Date();
  const title = isTrial && !ended ? 'Período de teste' : 'Assinatura inativa';
  let msg;
  if (isTrial && !ended) {
    const hrs = Math.ceil((new Date(tenant.trial_ends_at) - new Date()) / (60 * 60 * 1000));
    msg = `Você está no período de teste gratuito. Restam ${hrs} hora${hrs > 1 ? 's' : ''}.`;
  } else if (ended) {
    msg = 'Seu período de teste encerrou. Seus dados estão preservados. Escolha um plano para voltar a operar.';
  } else {
    msg = 'Sua assinatura está inativa. Seus dados estão preservados. Escolha um plano para voltar a operar.';
  }
  return h('div', { class: 'card', style: base },
    h('h3', {}, title),
    h('p', { style: { color: 'var(--salon-muted)', marginTop: 'var(--s-2)' } }, msg),
    h('div', { style: { display: 'flex', gap: 'var(--s-2)', marginTop: 'var(--s-3)', flexWrap: 'wrap' } },
      h('a', { class: 'btn btn--primary btn--sm', href: '#/planos' }, 'Ver planos'),
      h('button', { class: 'btn btn--secondary btn--sm', onClick: () => exportTenantData(tenant) }, 'Exportar dados')
    )
  );
}

async function exportTenantData(tenant) {
  try {
    const sb = getSupabase();
    const [clients, professionals, services, bookings, orders, order_items] = await Promise.all([
      sb.from('clients').select(),
      sb.from('professionals').select(),
      sb.from('services').select(),
      sb.from('bookings').select(),
      sb.from('orders').select(),
      sb.from('order_items').select(),
    ]);
    const payload = {
      tenant: { id: tenant.id, name: tenant.name, slug: tenant.slug, settings: tenant.settings },
      clients: clients?.data || [],
      professionals: professionals?.data || [],
      services: services?.data || [],
      bookings: bookings?.data || [],
      orders: orders?.data || [],
      order_items: order_items?.data || [],
      exported_at: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `salon-emerald-${tenant.slug}-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toastSuccess('Dados exportados.');
  } catch (e) {
    toastError(e.message || 'Falha ao exportar.');
  }
}