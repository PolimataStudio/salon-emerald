import { h, mount } from '../../utils/dom.js';
import { getSupabase } from '../../core/supabase.js';
import { toastSuccess, toastError } from '../../components/toast.js';
import { slugify } from '../../utils/validation.js';
import { publicBookingUrl } from '../../utils/url.js';

const STEPS = ['Negócio','Horários','Serviços','Equipe','Link'];

export function renderOnboarding(root, { user }) {
  const app = root || document.getElementById('app');
  const state = { step: 0, data: { name:'', slug:'', timezone:'America/Sao_Paulo', open:'09:00', close:'19:00', services:[], team:[] }, saving:false };

  const stepper = h('div', { class:'booking__steps', style:{ maxWidth:'520px' } }, STEPS.map(() => h('div', { class:'booking__step' })));
  const content = h('div', { class:'card', style:{ maxWidth:'620px', margin:'0 auto' } });
  const actions = h('div', { style:{ display:'flex', justifyContent:'space-between', marginTop:'var(--s-5)', flexWrap:'wrap', gap:'var(--s-2)' } });

  function render() {
    stepper.querySelectorAll('.booking__step').forEach((el, i) => { el.classList.toggle('is-done', i < state.step); el.classList.toggle('is-current', i === state.step); });
    content.innerHTML = '';
    content.appendChild([stepBusiness, stepHours, stepServices, stepTeam, stepLink][state.step]());
    actions.innerHTML = '';
    if (state.step > 0) actions.appendChild(h('button', { class:'btn btn--secondary', onClick: () => { state.step--; render(); } }, 'Voltar'));
    actions.appendChild(h('button', { class:'btn btn--primary', disabled: state.saving, onClick: async () => {
      if (state.saving) return;
      if (await next()) { if (state.step < 4) { state.step++; render(); } }
    } }, state.saving ? 'Salvando…' : (state.step === 4 ? 'Concluir' : 'Continuar')));
  }

  function stepBusiness() {
    return h('form', { class:'form', onInput: (e) => {
      if (e.target.name === 'name') { state.data.name = e.target.value; state.data.slug = slugify(e.target.value); const s = content.querySelector('input[name="slug"]'); if (s) s.value = state.data.slug; }
    } },
      h('h2', { style:{ marginBottom:'var(--s-4)' } }, 'Vamos configurar seu salão'),
      h('div', { class:'field' }, h('label', { class:'field__label' }, 'Nome do salão'), h('input', { class:'input', name:'name', value:state.data.name, placeholder:'Studio Aurora', required:true })),
      h('div', { class:'field' }, h('label', { class:'field__label' }, 'Link público'), h('input', { class:'input', name:'slug', value:state.data.slug, placeholder:'studio-aurora', readonly:true })),
      h('p', { style:{ fontSize:'13px', color:'var(--salon-muted)' } }, 'Você poderá alterar depois nas configurações.')
    );
  }
  function stepHours() {
    return h('div', { class:'form' },
      h('h2', { style:{ marginBottom:'var(--s-4)' } }, 'Horário de funcionamento'),
      h('div', { class:'grid grid--2' },
        h('div', { class:'field' }, h('label', { class:'field__label' }, 'Abre'), h('input', { class:'input', type:'time', value:state.data.open, onInput:e=>state.data.open=e.target.value })),
        h('div', { class:'field' }, h('label', { class:'field__label' }, 'Fecha'), h('input', { class:'input', type:'time', value:state.data.close, onInput:e=>state.data.close=e.target.value }))
      ),
      h('p', { style:{ fontSize:'13px', color:'var(--salon-muted)' } }, 'Você poderá configurar pausas e dias específicos depois.')
    );
  }
  function stepServices() {
    const list = h('div', { style:{ display:'flex', flexDirection:'column', gap:'var(--s-2)' } });
    const renderList = () => {
      list.innerHTML = '';
      if (!state.data.services.length) list.appendChild(h('p', { style:{ color:'var(--salon-muted)' } }, 'Nenhum serviço adicionado ainda.'));
      state.data.services.forEach((s, i) => list.appendChild(h('div', { class:'choice' },
        h('div', {}, h('div', { class:'choice__title' }, s.name), h('div', { class:'choice__meta' }, `${s.duration_minutes} min · R$ ${Number(s.price).toFixed(2)}`)),
        h('button', { class:'btn btn--tertiary btn--sm', type:'button', onClick:() => { state.data.services.splice(i,1); renderList(); } }, 'Remover')
      )));
    };
    renderList();
    return h('div', {},
      h('h2', { style:{ marginBottom:'var(--s-4)' } }, 'Serviços'),
      list,
      h('button', { class:'btn btn--secondary btn--sm', type:'button', style:{ marginTop:'var(--s-3)' }, onClick:() => {
        const nameRaw = prompt('Nome do serviço (ex: Corte feminino)');
        const name = String(nameRaw || '').trim();
        if (!name) return;

        const durRaw = prompt('Duração em minutos (ex: 60)', '60');
        const durNum = Number(String(durRaw ?? '').replace(',', '.'));
        if (!Number.isFinite(durNum) || durNum < 5) {
          toastError('Duração inválida. Informe um número em minutos (mínimo 5).');
          return;
        }

        const priceRaw = prompt('Preço em reais (ex: 90)', '0');
        const priceNum = Number(String(priceRaw ?? '0').replace(',', '.'));
        if (!Number.isFinite(priceNum) || priceNum < 0) {
          toastError('Preço inválido. Informe um número maior ou igual a 0.');
          return;
        }

        state.data.services.push({ name, duration_minutes: Math.round(durNum), price: priceNum });
        renderList();
      } }, '+ Adicionar serviço')
    );
  }
  function stepTeam() {
    const list = h('div', { style:{ display:'flex', flexDirection:'column', gap:'var(--s-2)' } });
    const renderList = () => {
      list.innerHTML = '';
      if (!state.data.team.length) list.appendChild(h('p', { style:{ color:'var(--salon-muted)' } }, 'Nenhum profissional adicionado ainda.'));
      state.data.team.forEach((p, i) => list.appendChild(h('div', { class:'choice' },
        h('div', { class:'choice__title' }, p.name),
        h('button', { class:'btn btn--tertiary btn--sm', type:'button', onClick:() => { state.data.team.splice(i,1); renderList(); } }, 'Remover')
      )));
    };
    renderList();
    return h('div', {},
      h('h2', { style:{ marginBottom:'var(--s-4)' } }, 'Equipe'),
      list,
            h('button', { class:'btn btn--secondary btn--sm', type:'button', style:{ marginTop:'var(--s-3)' }, onClick:() => {
        if (state.data.team.length >= 1) {
          toastError('O plano de teste permite até 1 profissional. Escolha um plano para adicionar mais.');
          return;
        }
        const nameRaw = prompt('Nome da profissional');
        const name = String(nameRaw || '').trim();
        if (!name) return;
        state.data.team.push({ name });
        renderList();
      } }, '+ Adicionar profissional'),
      h('p', { style:{ fontSize:'12px', color:'var(--salon-muted)', marginTop:'var(--s-2)' } },
        'Plano de teste: até 1 profissional. Serviços ilimitados.')
    );
  }
  function stepLink() {
    const slug = state.data.slug || 'seu-salao';
    const url = publicBookingUrl(slug);
    return h('div', {},
      h('h2', { style:{ marginBottom:'var(--s-4)' } }, 'Tudo pronto'),
      h('p', {}, 'Seu link público de agendamento é:'),
      h('div', { class:'card', style:{ marginTop:'var(--s-3)', wordBreak:'break-all' } }, url),
      h('button', { class:'btn btn--secondary btn--sm', type:'button', style:{ marginTop:'var(--s-3)' }, onClick: async () => {
        try { await navigator.clipboard.writeText(url); toastSuccess('Link copiado.'); }
        catch { toastError('Não foi possível copiar.'); }
      } }, 'Copiar link'),
      h('p', { style:{ fontSize:'13px', color:'var(--salon-muted)', marginTop:'var(--s-3)' } }, `Serviços: ${state.data.services.length} · Profissionais: ${state.data.team.length}`)
    );
  }

  async function next() {
    if (state.step === 0 && !state.data.name) { toastError('Informe o nome do salão.'); return false; }
    if (state.step === 4) {
      state.saving = true; render();
      try {
        const sb = getSupabase();
        const { data: sess } = await sb.auth.getSession();
        const userId = sess?.session?.user?.id;
        if (!userId) throw new Error('Sessão inválida.');

        // 0) Validação local da equipe (trial = 1 profissional)
        if (state.data.team.length > 1) {
          throw new Error('O plano de teste permite até 1 profissional. Remova os adicionais antes de concluir.');
        }

        // 1) Validação local dos serviços (evita 400 no banco)
        for (const s of state.data.services) {
          const dur = Number(s.duration_minutes);
          if (!Number.isFinite(dur) || dur < 5) {
            throw new Error(`Serviço "${s.name}": duração inválida (${s.duration_minutes} min). Precisa ser um número ≥ 5.`);
          }
          const price = Number(s.price);
          if (!Number.isFinite(price) || price < 0) {
            throw new Error(`Serviço "${s.name}": preço inválido.`);
          }
        }

        // 2) Reaproveita tenant existente (permite retomar onboarding após falha parcial)
        let tenant = null;
        {
          const { data: existing } = await sb.from('tenants').select('id, slug, settings').eq('owner_id', userId).limit(1);
          if (existing && existing[0]) {
            tenant = { id: existing[0].id, slug: existing[0].slug };
            try {
              const newSlug = state.data.slug || slugify(state.data.name);
              await sb.from('tenants').update({
                name: state.data.name,
                slug: newSlug,
                settings: {
                  ...(existing[0].settings || {}),
                  open: state.data.open,
                  close: state.data.close,
                },
              }).eq('id', tenant.id);
              tenant.slug = newSlug;
            } catch (_) { /* se falhar o sync, segue com o que já existe */ }
          }
        }

        // 3) Cria tenant somente se não existir
        if (!tenant) {
          const { data: result, error: rpcErr } = await sb.rpc('create_tenant_for_current_user', {
            p_name: state.data.name,
            p_slug: state.data.slug || slugify(state.data.name),
            p_open: state.data.open,
            p_close: state.data.close,
            p_interval: 30,
          });
          if (rpcErr) throw rpcErr;
          if (result?.error === 'UNAUTHENTICATED') throw new Error('Sessão expirada. Faça login novamente.');
          if (result?.error === 'ALREADY_HAS_TENANT') {
            const { data: existing } = await sb.from('tenants').select('id, slug').eq('owner_id', userId).limit(1);
            if (existing && existing[0]) tenant = { id: existing[0].id, slug: existing[0].slug };
            else throw new Error('Sua conta já possui um salão, mas não foi possível localizá-lo.');
          } else if (result?.error === 'SLUG_TAKEN') {
            throw new Error('Este link público já está em uso. Escolha outro nome.');
          } else if (result?.error) {
            throw new Error(result.error);
          } else {
            tenant = { id: result.tenant_id, slug: result.slug };
          }
        }

        if (!tenant?.id) throw new Error('Falha ao criar estabelecimento.');

        // 4) Insere serviços com erro explícito por item
        for (const s of state.data.services) {
          const { error } = await sb.from('services').insert({
            tenant_id: tenant.id,
            name: String(s.name || '').trim(),
            duration_minutes: Math.round(Number(s.duration_minutes)),
            price: Number(s.price),
            active: true,
          });
          if (error) throw new Error(`Serviço "${s.name}": ${error.message || 'falha ao salvar.'}`);
        }

        // 5) Insere profissionais com erro explícito por item
        for (const p of state.data.team) {
          const { error } = await sb.from('professionals').insert({
            tenant_id: tenant.id,
            name: String(p.name || '').trim(),
            specialties: [],
            status: 'active',
          });
          if (error) throw new Error(`Profissional "${p.name}": ${error.message || 'falha ao salvar.'}`);
        }

        toastSuccess('Salão configurado.');

        const intentPlan = (() => { try { return localStorage.getItem('emerald.intent.plan'); } catch (_) { return null; } })();
        const intentCycle = (() => { try { return localStorage.getItem('emerald.intent.cycle') || 'monthly'; } catch (_) { return 'monthly'; } })();
        if (intentPlan) location.hash = `#/checkout?plano=${intentPlan}&ciclo=${intentCycle}`;
        else location.hash = '#/app/dashboard';
      } catch (e) {
        console.error(e);
        toastError(e.message || 'Falha ao concluir.');
      } finally {
        state.saving = false;
      }
      return false;
    }
    return true;
  }

  render();
  mount(app, h('div', { class:'auth' },
    h('aside', { class:'auth__aside' }, h('div', {}, h('h2', {}, 'Vamos configurar seu salão.'), h('p', {}, 'Leva menos de 5 minutos.'))),
    h('div', { class:'auth__form' }, h('div', { style:{ width:'100%', maxWidth:'620px' } }, stepper, content, actions))
  ));
}