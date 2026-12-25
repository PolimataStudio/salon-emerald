import { h, mount } from '../../utils/dom.js';
import { getSupabase } from '../../core/supabase.js';
import { toastSuccess, toastError } from '../../components/toast.js';
import { authStore } from '../../core/auth.js';

export function renderDemo(root) {
  const app = root || document.getElementById('app');

  async function enterDemo() {
    try {
      const sb = getSupabase();
      const { data } = await sb.auth.signInWithPassword({ email: 'demo@emerald.local', password: 'demo12345' });
      if (data?.session) {
        authStore.set({ session: data.session, user: data.session.user, loading: false });
        toastSuccess('Bem-vindo à demonstração.');
        location.hash = '#/app/dashboard';
      } else {
        toastError('Não foi possível entrar na demo.');
      }
    } catch (e) { toastError(e.message || 'Erro ao entrar na demo.'); }
  }

  const header = h('header', { class: 'pub-header' },
    h('a', { class: 'pub-header__brand', href: '#/' },
      h('img', { src: './assets/logo/salon-emerald.svg', alt: '' }),
      h('strong', {}, 'Salão Emerald')
    ),
    h('nav', { class: 'pub-nav' },
      h('a', { href: '#/planos' }, 'Planos'),
      h('a', { href: '#/entrar' }, 'Entrar'),
      h('a', { class: 'btn btn--primary btn--sm', href: '#/criar-conta' }, 'Começar grátis')
    )
  );

  const content = h('main', { class: 'pub-main', style: { padding: 'var(--s-10) 0' } },
    h('div', { style: { background: '#FCF2DC', color: '#8A5A0F', padding: 'var(--s-3) var(--s-4)', borderRadius: 'var(--r-md)', marginBottom: 'var(--s-5)', fontWeight: 600 } },
      '⚠️ Ambiente de demonstração — todos os dados são fictícios'
    ),
    h('h1', {}, 'Explore o Salão Emerald'),
    h('p', { style: { fontSize: 'var(--fs-md)', maxWidth: '640px' } },
      'Você vai entrar numa conta de demonstração ("Studio Aurora (DEMO)") já com profissionais, serviços, agendamentos, uma comanda fechada e um caixa aberto.'
    ),
    h('div', { class: 'card', style: { marginBottom: 'var(--s-5)' } },
      h('h3', {}, 'O que você vai poder ver'),
      h('ul', { style: { marginTop: 'var(--s-3)', paddingLeft: 'var(--s-5)', listStyle: 'disc' } },
        h('li', {}, 'Painel com KPIs do dia'),
        h('li', {}, 'Agenda com 2 agendamentos de exemplo'),
        h('li', {}, '3 profissionais e 4 serviços cadastrados'),
        h('li', {}, 'Comanda fechada e caixa aberto'),
        h('li', {}, 'Link público funcional: studio-aurora-demo')
      )
    ),
    h('div', { style: { display: 'flex', gap: 'var(--s-3)', flexWrap: 'wrap' } },
      h('button', { class: 'btn btn--primary', onClick: enterDemo }, 'Entrar como demonstração'),
      h('a', { class: 'btn btn--secondary', href: '#/' }, 'Voltar ao site')
    )
  );

  mount(app, header, content);
}