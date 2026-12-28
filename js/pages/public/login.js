import { h, mount } from '../../utils/dom.js';
import { signIn } from '../../core/auth.js';
import { toastSuccess, toastError } from '../../components/toast.js';
import { isEmail } from '../../utils/validation.js';

export function renderLogin(root) {
  const app = root || document.getElementById('app');
  let loading = false;

  const form = h('form', { class: 'auth__card', noValidate: true },
    h('h1', {}, 'Entrar'),
    h('p', { style: { color: 'var(--salon-muted)', marginBottom: 'var(--s-5)' } }, 'Acesse o painel do seu salão.'),
    h('div', { class: 'field' },
      h('label', { class: 'field__label', for: 'email' }, 'E-mail'),
      h('input', { class: 'input', id: 'email', type: 'email', name: 'email', autocomplete: 'email', required: true, placeholder: 'voce@exemplo.com' }),
      h('div', { class: 'field__error', id: 'email-err' })
    ),
    h('div', { class: 'field' },
      h('label', { class: 'field__label', for: 'password' }, 'Senha'),
      h('input', { class: 'input', id: 'password', type: 'password', name: 'password', autocomplete: 'current-password', required: true }),
      h('div', { class: 'field__error', id: 'password-err' })
    ),
    h('button', { class: 'btn btn--primary btn--block', type: 'submit' }, 'Entrar'),
    h('p', { style: { textAlign: 'center', marginTop: 'var(--s-4)', fontSize: '13px' } },
      h('a', { href: '#/recuperar-senha' }, 'Esqueci a senha'), ' · ', h('a', { href: '#/criar-conta' }, 'Criar conta')
    ),
    h('p', { style: { textAlign: 'center', marginTop: 'var(--s-2)', fontSize: '13px' } },
      h('a', { href: '#/' }, '← Voltar para a página inicial')
    )
  );

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (loading) return;
    const email = form.email.value.trim();
    const password = form.password.value;
    let ok = true;
    const setErr = (id, msg) => {
      const f = form.querySelector(`#${id}`).closest('.field');
      f.classList.toggle('is-invalid', !!msg);
      f.querySelector('.field__error').textContent = msg || '';
    };
    setErr('email-err', ''); setErr('password-err', '');
    if (!isEmail(email)) { setErr('email-err', 'Informe um e-mail válido.'); ok = false; }
    if (!password || password.length < 6) { setErr('password-err', 'Senha mínima de 6 caracteres.'); ok = false; }
    if (!ok) return;
    loading = true;
    const btn = form.querySelector('button[type=submit]');
    btn.classList.add('btn--loading');
        try {
      await signIn(email, password);
      toastSuccess('Bem-vindo de volta.');
      // Se veio do checkout, volta para lá preservando plano e ciclo
      const intentPlan = localStorage.getItem('emerald.intent.plan');
      const intentCycle = localStorage.getItem('emerald.intent.cycle') || 'monthly';
      if (intentPlan) {
        location.hash = `#/checkout?plano=${intentPlan}&ciclo=${intentCycle}`;
      } else {
        location.hash = '#/app/dashboard';
      }
    } catch (err) {
      toastError(err.message || 'Não foi possível entrar.');
    } finally {
      loading = false;
      btn.classList.remove('btn--loading');
    }
  });

  const aside = h('aside', { class: 'auth__aside' },
    h('div', {},
      h('h2', {}, 'Seu salão, sem planilha.'),
      h('p', {}, 'Agenda, comissão e ficha técnica em um só lugar.')
    ),
    h('p', { style: { fontSize: '13px', opacity: .8 } }, 'Salão Emerald — gestão para salões de beleza.')
  );

  mount(app, h('div', { class: 'auth' }, aside, h('div', { class: 'auth__form' }, form)));
}