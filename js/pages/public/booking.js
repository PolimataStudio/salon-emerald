import { h, mount } from '../../utils/dom.js';
import { getAvailability, createPublicBooking, newIdempotencyKey } from '../../services/booking.js';
import { getSupabase } from '../../core/supabase.js';
import { toastError } from '../../components/toast.js';
import { currency } from '../../utils/format.js';
import { addDaysISO, todayISO, weekdayShort } from '../../utils/date.js';

export function renderBookingPublic(root, { slug }) {
  const app = root || document.getElementById('app');
  const state = {
    loading: true, error: null, business: null,
    step: 1, service: null, professional: null,
    date: todayISO(), time: null, availability: null,
    client: { name:'', phone:'' },
  };

  const container = h('div', { class:'booking' });
  mount(app, container);
  load();

  async function load() {
    container.innerHTML = '';
    container.appendChild(h('div', { class:'card', style:{ marginTop:'var(--s-10)', textAlign:'center' } }, 'Carregando estabelecimento…'));
    try {
      const sb = getSupabase();
      const { data, error } = await sb.rpc('get_public_business', { slug });
      if (error || !data) throw new Error(error?.message || 'Estabelecimento não encontrado.');
      state.business = data;
      state.loading = false;
      draw();
    } catch (e) {
      state.loading = false; state.error = e.message;
      container.innerHTML = '';
      container.appendChild(h('div', { class:'card', style:{ marginTop:'var(--s-10)' } },
        h('h2', {}, 'Não foi possível carregar'),
        h('p', {}, e.message),
        h('a', { class:'btn btn--secondary', href:'#/' }, 'Voltar ao início')
      ));
    }
  }

  function draw() {
    container.innerHTML = '';
    container.appendChild(h('div', { class:'booking__hero' },
      h('img', { src:'https://images.unsplash.com/photo-1600948836101-f9ffda59d250?auto=format&fit=crop&w=1200&q=70', alt:'' }),
      h('div', { class:'booking__hero-overlay' },
        h('h1', {}, state.business.name),
        h('p', { style:{ color:'rgba(255,255,255,.85)', margin:0 } }, 'Agende seu horário online')
      )
    ));

    container.appendChild(h('div', { class:'booking__steps' }, [1,2,3,4].map(i =>
      h('div', { class:`booking__step ${i < state.step ? 'is-done':''} ${i === state.step ? 'is-current':''}` }))));

    if (state.step === 1) container.appendChild(stepService());
    if (state.step === 2) container.appendChild(stepProfessional());
    if (state.step === 3) container.appendChild(stepDate());      // agora síncrono ✓
    if (state.step === 4) container.appendChild(stepConfirm());
  }

  function stepService() {
    const list = state.business.services || [];
    return h('section', { class:'booking__section' },
      h('h2', {}, 'Escolha o serviço'),
      list.length
        ? h('div', { class:'choice-list' }, list.map(s =>
            h('button', { class:'choice', onClick: () => { state.service = s; state.step = 2; draw(); } },
              h('div', {}, h('div', { class:'choice__title' }, s.name), h('div', { class:'choice__meta' }, `${s.duration_minutes} min`)),
              h('div', { style:{ fontWeight:700 } }, currency(s.price))
            )))
        : h('p', { style:{ color:'var(--salon-muted)' } }, 'Este estabelecimento ainda não cadastrou serviços.')
    );
  }

  function stepProfessional() {
    const profs = state.business.professionals || [];
    return h('section', { class:'booking__section' },
      h('h2', {}, 'Escolha o profissional'),
      h('div', { class:'choice-list' },
        h('button', { class:'choice', onClick: () => { state.professional = null; state.step = 3; draw(); } },
          h('div', {}, h('div', { class:'choice__title' }, 'Qualquer profissional disponível'), h('div', { class:'choice__meta' }, 'Escolhemos o melhor horário para você'))
        ),
        profs.map(p => h('button', { class:'choice', onClick: () => { state.professional = p; state.step = 3; draw(); } },
          h('div', { class:'choice__title' }, p.name)
        ))
      )
    );
  }

  // ── SYNCHRONOUS: retorna o Node imediatamente; carrega os slots via .then ──
  function stepDate() {
    const wrap = h('section', { class:'booking__section' }, h('h2', {}, 'Escolha data e horário'));

    wrap.appendChild(h('div', { class:'slot-grid', style:{ gridTemplateColumns:'repeat(7,1fr)' } },
      Array.from({ length: 14 }, (_, i) => {
        const iso = addDaysISO(todayISO(), i);
        return h('button', { class:`slot ${iso === state.date ? 'is-selected' : ''}`, onClick: () => { state.date = iso; state.time = null; draw(); } },
          h('div', { style:{ fontSize:'10px', textTransform:'uppercase' } }, weekdayShort(iso)),
          h('div', { style:{ fontWeight:700 } }, iso.slice(8,10))
        );
      })
    ));

    const slotsEl = h('div', { class:'slot-grid', style:{ marginTop:'var(--s-4)' } },
      h('div', { class:'skeleton skeleton--line', style:{ gridColumn:'1 / -1' } })
    );
    wrap.appendChild(slotsEl);

    getAvailability({
      tenantSlug: slug,
      serviceId: state.service.id,
      professionalId: state.professional?.id || null,
      date: state.date,
    }).then(data => {
      state.availability = data;
      slotsEl.innerHTML = '';
      if (!data.slots || !data.slots.length) {
        slotsEl.appendChild(h('p', { style:{ color:'var(--salon-muted)', gridColumn:'1 / -1' } },
          'Não há horários disponíveis neste dia. Escolha outra data.'));
      } else {
        data.slots.forEach(s => {
          slotsEl.appendChild(h('button', {
            class:`slot ${state.time === s.time ? 'is-selected' : ''}`,
            onClick: () => { state.time = s.time; state.step = 4; draw(); }
          }, s.time));
        });
      }
    }).catch(() => {
      slotsEl.innerHTML = '';
      slotsEl.appendChild(h('p', { style:{ color:'var(--danger)', gridColumn:'1 / -1' } },
        'Não foi possível carregar horários. Tente novamente.'));
    });

    return wrap;
  }

  function stepConfirm() {
    const form = h('form', { class:'form' },
      h('h2', { style:{ marginBottom:'var(--s-4)' } }, 'Confirme seus dados'),
      h('div', { class:'card', style:{ marginBottom:'var(--s-4)' } },
        h('div', {}, h('strong', {}, state.service.name)),
        h('div', { style:{ fontSize:'13px', color:'var(--salon-muted)' } },
          `${state.date} às ${state.time}${state.professional ? ' · ' + state.professional.name : ''}`),
        h('div', { style:{ fontWeight:700, marginTop:'var(--s-2)' } }, currency(state.service.price))
      ),
      h('div', { class:'field' },
        h('label', { class:'field__label' }, 'Nome'),
        h('input', { class:'input', name:'name', value:state.client.name, onInput:e=>state.client.name=e.target.value, required:true })
      ),
      h('div', { class:'field' },
        h('label', { class:'field__label' }, 'Telefone'),
        h('input', { class:'input', name:'phone', value:state.client.phone, onInput:e=>state.client.phone=e.target.value, placeholder:'(84) 99999-0000', required:true })
      ),
      h('div', { style:{ display:'flex', gap:'var(--s-2)' } },
        h('button', { class:'btn btn--secondary', type:'button', onClick: () => { state.step = 3; draw(); } }, 'Voltar'),
        h('button', { class:'btn btn--primary', type:'submit', style:{ flex:1 } }, 'Confirmar agendamento')
      )
    );
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      const btn = form.querySelector('button[type=submit]'); btn.classList.add('btn--loading');
      try {
        const res = await createPublicBooking({
          tenantSlug: slug,
          serviceId: state.service.id,
          professionalId: state.professional?.id || null,
          startsAt: `${state.date}T${state.time}:00`,
          client: state.client,
          idempotencyKey: newIdempotencyKey(),
        });
        if (res.status === 'CONFIRMED') { drawSuccess(res); }
        else { toastError(res.message || 'Horário indisponível. Escolha outro.'); state.step = 3; draw(); }
      } catch (err) { toastError(err.message || 'Falha ao confirmar.'); }
      finally { btn.classList.remove('btn--loading'); }
    });
    return form;
  }

  function drawSuccess(res) {
    container.innerHTML = '';
    container.appendChild(h('div', { class:'card', style:{ textAlign:'center', marginTop:'var(--s-10)' } },
      h('h2', {}, 'Reserva confirmada!'),
      h('p', {}, `${state.service.name} — ${state.date} às ${state.time}`),
      h('p', { style:{ fontSize:'13px', color:'var(--salon-muted)' } }, `Código: ${res.booking_id || '—'}`),
      h('a', { class:'btn btn--secondary', href:'#/' }, 'Voltar ao início')
    ));
  }
}