import { h, mount } from '../../utils/dom.js';
import { getAvailability, createPublicBooking, newIdempotencyKey } from '../../services/booking.js';
import { getSupabase } from '../../core/supabase.js';
import { toastError, toastSuccess } from '../../components/toast.js';
import { currency, phoneBR, phoneE164BR } from '../../utils/format.js';
import { addDaysISO, todayISO, weekdayShort, tenantLocalToUTC } from '../../utils/date.js';

function mixHex(hex, delta) {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex || '')) return hex;
  const n = parseInt(hex.replace('#', ''), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (delta >= 0) { r += (255 - r) * delta; g += (255 - g) * delta; b += (255 - b) * delta; }
  else { r *= (1 + delta); g *= (1 + delta); b *= (1 + delta); }
  const toH = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return '#' + toH(r) + toH(g) + toH(b);
}

export function renderBookingPublic(root, { slug }) {
  const app = root || document.getElementById('app');
  const state = {
    loading: true, error: null, business: null,
    branding: null,
    step: 1,
    services: [],
    professional: null,
    date: todayISO(), time: null, availability: null,
    client: { name: '', phone: '' },
  };

  const container = h('div', { class: 'booking' });
  mount(app, container);
  load();

  async function load() {
    container.innerHTML = '';
    container.appendChild(h('div', { class: 'card', style: { marginTop: 'var(--s-10)', textAlign: 'center' } }, 'Carregando estabelecimento…'));
    try {
      const sb = getSupabase();
      const { data, error } = await sb.rpc('get_public_business', { slug });
      if (error || !data || data.error) {
        throw new Error((data && data.error === 'NOT_FOUND')
          ? 'Estabelecimento não encontrado.'
          : (error?.message || 'Estabelecimento não encontrado.'));
      }
      state.business = data;

      // Branding (opcional — pode falhar se a migration 027 ainda não foi aplicada)
      let brandingData = null;
      try {
        const bRes = await sb.rpc('get_public_tenant_branding', { p_slug: slug });
        if (!bRes?.error && bRes?.data && !bRes.data.error) {
          brandingData = bRes.data;
        }
      } catch (_) { /* branding é opcional */ }

      state.branding = brandingData || {
        display_name: data.name,
        primary_color: null,
        logo_url: null,
      };

      state.loading = false;
      draw();
    } catch (e) {
      state.loading = false; state.error = e.message;
      container.innerHTML = '';
      container.appendChild(h('div', { class: 'card', style: { marginTop: 'var(--s-10)' } },
        h('h2', {}, 'Não foi possível carregar'),
        h('p', {}, e.message),
        h('a', { class: 'btn btn--secondary', href: '#/' }, 'Voltar ao início')
      ));
    }
  }

  function draw() {
    container.innerHTML = '';

    const brandName = state.branding?.display_name || state.business.name;
    const brandLogo = state.branding?.logo_url;

    const heroOverlay = h('div', { class: 'booking__hero-overlay' });
    if (brandLogo) {
      heroOverlay.appendChild(h('img', {
        src: brandLogo,
        alt: '',
        style: {
          width: '44px', height: '44px',
          objectFit: 'contain',
          marginBottom: 'var(--s-2)',
          padding: '6px',
          borderRadius: '10px',
          background: 'rgba(255,255,255,.14)',
          border: '1px solid rgba(255,255,255,.28)',
        }
      }));
    }
    heroOverlay.appendChild(h('h1', {}, brandName));
    heroOverlay.appendChild(h('p', { style: { color: 'rgba(255,255,255,.85)', margin: 0 } }, 'Agende seu horário online'));

    container.appendChild(h('div', { class: 'booking__hero' },
      h('img', { src: 'https://images.unsplash.com/photo-1600948836101-f9ffda59d250?auto=format&fit=crop&w=1200&q=70', alt: '' }),
      heroOverlay
    ));

    container.appendChild(h('div', { class: 'booking__steps' }, [1, 2, 3, 4].map(i =>
      h('div', { class: `booking__step ${i < state.step ? 'is-done' : ''} ${i === state.step ? 'is-current' : ''}` })
    )));

    if (state.step === 1) container.appendChild(stepService());
    if (state.step === 2) container.appendChild(stepProfessional());
    if (state.step === 3) container.appendChild(stepDate());
    if (state.step === 4) container.appendChild(stepConfirm());
  }

  function stepService() {
    const list = state.business.services || [];
    if (!list.length) {
      return h('section', { class: 'booking__section' },
        h('h2', {}, 'Escolha o serviço'),
        h('p', { style: { color: 'var(--salon-muted)' } }, 'Este estabelecimento ainda não cadastrou serviços.')
      );
    }

    const selected = new Set(state.services.map(s => s.id));
    const summaryEl = h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', flexWrap: 'wrap', gap: 'var(--s-2)' } });

    function updateSummary() {
      const sel = list.filter(s => selected.has(s.id));
      const totalDur = sel.reduce((acc, s) => acc + Number(s.duration_minutes || 0), 0);
      const totalPrice = sel.reduce((acc, s) => acc + Number(s.price || 0), 0);
      summaryEl.innerHTML = '';
      if (sel.length === 0) {
        summaryEl.appendChild(h('span', { style: { color: 'var(--salon-muted)' } }, 'Selecione ao menos um serviço'));
      } else {
        summaryEl.appendChild(h('span', {}, `${sel.length} serviço${sel.length > 1 ? 's' : ''} · ${totalDur} min`));
        summaryEl.appendChild(h('strong', {}, currency(totalPrice)));
      }
    }

    const continueBtn = h('button', {
      class: 'btn btn--primary btn--block', type: 'button',
      disabled: selected.size === 0,
      onClick: () => {
        state.services = list.filter(s => selected.has(s.id));
        state.step = 2;
        draw();
      }
    }, 'Continuar');

    const items = list.map(s => {
      const isSel = selected.has(s.id);
      const btn = h('button', {
        class: `choice ${isSel ? 'is-selected' : ''}`, type: 'button',
        onClick: () => {
          if (selected.has(s.id)) selected.delete(s.id);
          else selected.add(s.id);
          btn.classList.toggle('is-selected', selected.has(s.id));
          updateSummary();
          continueBtn.disabled = selected.size === 0;
        }
      },
        h('div', {},
          h('div', { class: 'choice__title' }, s.name),
          h('div', { class: 'choice__meta' }, `${s.duration_minutes} min`)
        ),
        h('div', { style: { fontWeight: 700 } }, currency(s.price))
      );
      return btn;
    });

    updateSummary();

    return h('section', { class: 'booking__section' },
      h('h2', {}, 'Escolha os serviços'),
      h('p', { style: { color: 'var(--salon-muted)', marginBottom: 'var(--s-3)' } }, 'Você pode selecionar um ou mais serviços.'),
      h('div', { class: 'choice-list' }, items),
      h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 'var(--s-3) 0', borderTop: '1px solid var(--salon-line)', marginTop: 'var(--s-3)' } }, summaryEl),
      continueBtn
    );
  }

  function stepProfessional() {
    const profs = state.business.professionals || [];
    return h('section', { class: 'booking__section' },
      h('h2', {}, 'Escolha o profissional'),
      h('div', { class: 'choice-list' },
        h('button', { class: 'choice', onClick: () => { state.professional = null; state.step = 3; draw(); } },
          h('div', {},
            h('div', { class: 'choice__title' }, 'Qualquer profissional disponível'),
            h('div', { class: 'choice__meta' }, 'Escolhemos o melhor horário para você')
          )
        ),
        profs.map(p => h('button', { class: 'choice', onClick: () => { state.professional = p; state.step = 3; draw(); } },
          h('div', { class: 'choice__title' }, p.name)
        ))
      )
    );
  }

  function stepDate() {
    const wrap = h('section', { class: 'booking__section' }, h('h2', {}, 'Escolha data e horário'));

    wrap.appendChild(h('div', { class: 'slot-grid', style: { gridTemplateColumns: 'repeat(7,1fr)' } },
      Array.from({ length: 14 }, (_, i) => {
        const iso = addDaysISO(todayISO(), i);
        return h('button', {
          class: `slot ${iso === state.date ? 'is-selected' : ''}`,
          onClick: () => { state.date = iso; state.time = null; draw(); }
        },
          h('div', { style: { fontSize: '10px', textTransform: 'uppercase' } }, weekdayShort(iso)),
          h('div', { style: { fontWeight: 700 } }, iso.slice(8, 10))
        );
      })
    ));

    const slotsEl = h('div', { class: 'slot-grid', style: { marginTop: 'var(--s-4)' } },
      h('div', { class: 'skeleton skeleton--line', style: { gridColumn: '1 / -1' } })
    );
    wrap.appendChild(slotsEl);

    const serviceIds = state.services.map(s => s.id);
    if (!serviceIds.length) {
      slotsEl.innerHTML = '';
      slotsEl.appendChild(h('p', { style: { color: 'var(--danger)', gridColumn: '1 / -1' } },
        'Selecione ao menos um serviço para ver os horários.'));
      return wrap;
    }

    getAvailability({
      tenantSlug: slug,
      serviceIds,
      professionalId: state.professional?.id || null,
      date: state.date,
    }).then(data => {
      state.availability = data;
      slotsEl.innerHTML = '';
      if (!data || data.error) {
        const msg = (data && data.error === 'SERVICE_NOT_FOUND')
          ? 'Os serviços selecionados não estão disponíveis.'
          : (data && data.error === 'TENANT_NOT_FOUND')
            ? 'Estabelecimento não encontrado.'
            : 'Não foi possível carregar horários. Tente novamente.';
        slotsEl.appendChild(h('p', { style: { color: 'var(--danger)', gridColumn: '1 / -1' } }, msg));
        return;
      }
      if (!data.slots || !data.slots.length) {
        slotsEl.appendChild(h('p', { style: { color: 'var(--salon-muted)', gridColumn: '1 / -1' } },
          'Não há horários disponíveis neste dia. Escolha outra data.'));
      } else {
        data.slots
          .slice()
          .sort((a, b) => a.time.localeCompare(b.time))
          .forEach(s => {
            slotsEl.appendChild(h('button', {
              class: `slot ${state.time === s.time ? 'is-selected' : ''}`,
              onClick: () => { state.time = s.time; state.step = 4; draw(); }
            }, s.time));
          });
      }
    }).catch((err) => {
      console.error('[booking] getAvailability:', err);
      slotsEl.innerHTML = '';
      slotsEl.appendChild(h('p', { style: { color: 'var(--danger)', gridColumn: '1 / -1' } },
        `Não foi possível carregar horários (${err?.message || 'erro de rede'}). Tente novamente.`));
    });

    return wrap;
  }

  function totalDuration() {
    return state.services.reduce((acc, s) => acc + Number(s.duration_minutes || 0), 0);
  }
  function totalPrice() {
    return state.services.reduce((acc, s) => acc + Number(s.price || 0), 0);
  }

  function stepConfirm() {
    const primaryColor = state.branding?.primary_color;

    const submitBtn = h('button', {
      class: 'btn btn--primary', type: 'submit', style: { flex: 1 }
    }, 'Confirmar agendamento');

    if (primaryColor && /^#[0-9a-fA-F]{6}$/.test(primaryColor)) {
      submitBtn.style.setProperty('--tenant-primary', primaryColor);
      submitBtn.style.setProperty('--tenant-primary-2', mixHex(primaryColor, 0.15));
      submitBtn.style.setProperty('--tenant-primary-deep', mixHex(primaryColor, -0.15));
    }

    const form = h('form', { class: 'form' },
      h('h2', { style: { marginBottom: 'var(--s-4)' } }, 'Confirme seus dados'),
      h('div', { class: 'card', style: { marginBottom: 'var(--s-4)' } },
        h('div', { style: { fontWeight: 700, marginBottom: 'var(--s-2)' } }, 'Serviços selecionados'),
        state.services.map(s => h('div', { style: { display: 'flex', justifyContent: 'space-between', fontSize: '13px', padding: '3px 0' } },
          h('span', {}, `${s.name} (${s.duration_minutes} min)`),
          h('span', {}, currency(s.price))
        )),
        h('div', { style: { borderTop: '1px solid var(--salon-line)', marginTop: 'var(--s-2)', paddingTop: 'var(--s-2)', display: 'flex', justifyContent: 'space-between', fontWeight: 700 } },
          h('span', {}, 'Total'),
          h('span', {}, currency(totalPrice()))
        ),
        h('div', { style: { fontSize: '13px', color: 'var(--salon-muted)', marginTop: 'var(--s-2)' } },
          `${state.date} às ${state.time}${state.professional ? ' · ' + state.professional.name : ''} · ${totalDuration()} min`)
      ),
      h('div', { class: 'field' },
        h('label', { class: 'field__label' }, 'Nome'),
        h('input', { class: 'input', name: 'name', value: state.client.name, onInput: e => state.client.name = e.target.value, required: true })
      ),
      h('div', { class: 'field' },
        h('label', { class: 'field__label' }, 'Telefone'),
        h('input', { class: 'input', name: 'phone', value: state.client.phone, onInput: e => state.client.phone = e.target.value, placeholder: '(84) 99999-0000', required: true })
      ),
        h('div', { style: { display: 'flex', gap: 'var(--s-2)', flexWrap: 'wrap' } },
        h('button', { class: 'btn btn--secondary', type: 'button', onClick: () => { state.step = 3; draw(); } }, 'Voltar'),
        submitBtn
      )
    );
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      const btn = form.querySelector('button[type=submit]');
      btn.classList.add('btn--loading');
      try {
        const tz = (state.business?.settings && state.business.settings.timezone) || 'America/Sao_Paulo';
        const startsAt = tenantLocalToUTC(state.date, state.time, tz);
        const res = await createPublicBooking({
          tenantSlug: slug,
          serviceIds: state.services.map(s => s.id),
          professionalId: state.professional?.id || null,
          startsAt,
          client: state.client,
          idempotencyKey: newIdempotencyKey(),
        });
        if (res && res.status === 'REQUESTED') drawRequested(res);
        else if (res && res.status === 'CONFIRMED') drawSuccess(res);
        else { toastError((res && res.message) || 'Horário indisponível. Escolha outro.'); state.step = 3; draw(); }
      } catch (err) {
        toastError(err.message || 'Falha ao confirmar.');
      } finally {
        btn.classList.remove('btn--loading');
      }
    });
    return form;
  }

  function buildWhatsAppMessage(res) {
    const [y, m, d] = state.date.split('-');
    const dateBR = `${d}/${m}/${y}`;
    const prof = res.professional_name || state.professional?.name || 'Qualquer profissional';
    const srvList = res.services || state.services || [];
    const lines = srvList.map(s => `- ${s.name} (${s.duration_minutes} min)`).join('\n');
    const dur = srvList.reduce((acc, s) => acc + Number(s.duration_minutes || 0), 0);
    const price = srvList.reduce((acc, s) => acc + Number(s.price || 0), 0);
    return [
      'Olá! Acabei de registrar uma solicitação de agendamento pelo Emerald Salon.',
      '',
      `Estabelecimento: ${state.business.name}`,
      `Cliente: ${state.client.name}`,
      `Telefone: ${phoneBR(state.client.phone) || state.client.phone}`,
      '',
      'Serviços:',
      lines,
      '',
      `Profissional: ${prof}`,
      `Data: ${dateBR}`,
      `Horário: ${state.time}`,
      `Duração total: ${dur} min`,
      `Valor total: ${currency(price)}`,
      '',
      `Solicitação: ${res.booking_id}`,
      '',
      'Gostaria de confirmar os detalhes do atendimento. Obrigado!',
    ].join('\n');
  }

  function buildWhatsAppUrl(res) {
    const raw = state.business.whatsapp || (state.business.settings && state.business.settings.whatsapp) || '';
    const e164 = phoneE164BR(raw);
    if (!e164) return null;
    const msg = buildWhatsAppMessage(res);
    return `https://wa.me/${e164}?text=${encodeURIComponent(msg)}`;
  }

  function drawRequested(res) {
    const waUrl = buildWhatsAppUrl(res);
    const message = buildWhatsAppMessage(res);
    const srvList = res.services || state.services || [];

    container.innerHTML = '';
    container.appendChild(h('div', { class: 'card', style: { textAlign: 'center', marginTop: 'var(--s-10)' } },
      h('div', { style: { fontSize: '48px', marginBottom: 'var(--s-3)', lineHeight: 1 } }, '✓'),
      h('h2', {}, 'Solicitação registrada!'),
      h('p', {}, `${srvList.map(s => s.name).join(', ')} — ${state.date} às ${state.time}${res.professional_name ? ' · ' + res.professional_name : ''}`),
      h('p', { style: { fontSize: '13px', color: 'var(--salon-muted)' } }, `Solicitação: ${res.booking_id}`),

      h('div', { class: 'card', style: { marginTop: 'var(--s-5)', textAlign: 'left' } },
        h('p', { style: { margin: 0 } }, 'Seu horário foi registrado. Agora, envie a mensagem pelo WhatsApp para conversar com o salão e confirmar os detalhes.'),
        waUrl
          ? h('button', {
              class: 'btn btn--primary btn--block',
              style: { marginTop: 'var(--s-3)' },
              onClick: () => {
                const w = window.open(waUrl, '_blank');
                if (!w) toastError('Popup bloqueado. Use o botão novamente ou copie a mensagem abaixo.');
                else { try { w.opener = null; } catch (_) {} }
              }
            }, 'Abrir WhatsApp')
          : h('p', { style: { color: 'var(--danger)', marginTop: 'var(--s-3)' } }, 'O estabelecimento ainda não configurou um WhatsApp para confirmações. Entre em contato diretamente com o salão.'),
        h('div', { style: { marginTop: 'var(--s-3)' } },
          h('div', { style: { fontSize: '12px', fontWeight: 600, color: 'var(--salon-muted)', marginBottom: 'var(--s-1)' } }, 'Mensagem:'),
          h('pre', {
            style: {
              background: 'var(--n-100)', padding: 'var(--s-3)',
              borderRadius: 'var(--r-md)', fontSize: '12px',
              whiteSpace: 'pre-wrap', wordBreak: 'break-word',
              margin: 0, maxHeight: '240px', overflowY: 'auto',
            }
          }, message)
        ),
        h('button', {
          class: 'btn btn--secondary btn--sm', style: { marginTop: 'var(--s-3)' },
          onClick: async () => {
            try { await navigator.clipboard.writeText(message); toastSuccess('Mensagem copiada.'); }
            catch { toastError('Não foi possível copiar.'); }
          }
        }, 'Copiar mensagem')
      ),
      h('div', { style: { marginTop: 'var(--s-5)', padding: 'var(--s-3)', background: 'var(--n-100)', borderRadius: 'var(--r-md)', fontSize: '13px', color: 'var(--salon-muted)' } },
        'A confirmação final é feita pelo salão. A abertura do WhatsApp não confirma automaticamente o agendamento.'),
      h('a', { class: 'btn btn--secondary', href: '#/', style: { marginTop: 'var(--s-4)' } }, 'Voltar ao início')
    ));
  }

  function drawSuccess(res) {
    const srvList = res.services || state.services || [];
    container.innerHTML = '';
    container.appendChild(h('div', { class: 'card', style: { textAlign: 'center', marginTop: 'var(--s-10)' } },
      h('h2', {}, 'Reserva confirmada!'),
      h('p', {}, `${srvList.map(s => s.name).join(', ')} — ${state.date} às ${state.time}`),
      h('p', { style: { fontSize: '13px', color: 'var(--salon-muted)' } }, `Código: ${res.booking_id || '—'}`),
      h('a', { class: 'btn btn--secondary', href: '#/' }, 'Voltar ao início')
    ));
  }
}