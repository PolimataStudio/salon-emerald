import { h, mount } from '../../utils/dom.js';
import { signUp } from '../../core/auth.js';
import { toastSuccess, toastError } from '../../components/toast.js';
import { isEmail, minLen } from '../../utils/validation.js';

export function renderSignup(root, { params } = {}) {
  const app = root || document.getElementById('app');
  let loading = false;

  // Captura intenção de plano/ciclo (vinda da página de Planos)
  const intentPlan = String(params?.plano || '').trim();
  const intentCycle = String(params?.ciclo || '').trim();
  if (intentPlan) {
    try {
      localStorage.setItem('emerald.intent.plan', intentPlan);
      if (intentCycle) localStorage.setItem('emerald.intent.cycle', intentCycle);
      else localStorage.removeItem('emerald.intent.cycle');
    } catch (_) {}
  }

  const intentBadge = intentPlan
    ? h('div', { style: { marginBottom: 'var(--s-4)', textAlign: 'center' } },
        h('span', { class: 'badge badge--confirmed' },
          `Plano escolhido: ${intentPlan}${intentCycle ? ' · ' + intentCycle : ''}`
        )
      )
    : null;

  const form = h('form', { class: 'auth__card', noValidate: true },
    h('h1', {}, 'Criar conta'),
    h('p', { style: { color: 'var(--salon-muted)', marginBottom: 'var(--s-5)' } },
      intentPlan
        ? 'Sua conta começará com 72 horas gratuitas. Após esse período você poderá ativar o plano escolhido.'
        : 'Comece grátis. Configure seu salão em minutos.'
    ),
    intentBadge,
    field('name', 'Seu nome', 'text', 'Seu nome completo'),
    field('email', 'E-mail', 'email', 'voce@exemplo.com'),
    field('password', 'Senha', 'password', 'Mínimo 10 caracteres'),
    h('button', { class: 'btn btn--primary btn--block', type: 'submit' }, 'Criar conta'),
    h('p', { style: { textAlign: 'center', marginTop: 'var(--s-4)', fontSize: '13px' } },
      'Já tem conta? ', h('a', { href: '#/entrar' }, 'Entrar')
    )
  );

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (loading) return;
    const name = form.name.value.trim();
    const email = form.email.value.trim();
    const password = form.password.value;
    const setErr = (field, msg) => {
      const el = form.querySelector(`[name="${field}"]`).closest('.field');
      el.classList.toggle('is-invalid', !!msg);
      el.querySelector('.field__error').textContent = msg || '';
    };
    ['name', 'email', 'password'].forEach(f => setErr(f, ''));
    let ok = true;
    if (!minLen(name, 2)) { setErr('name', 'Informe seu nome.'); ok = false; }
    if (!isEmail(email)) { setErr('email', 'E-mail inválido.'); ok = false; }
    if (!minLen(password, 10)) { setErr('password', 'Senha mínima de 10 caracteres.'); ok = false; }
    if (!ok) return;
    loading = true;
    const btn = form.querySelector('button[type=submit]');
    btn.classList.add('btn--loading');
    try {
      await signUp(email, password, name);
      toastSuccess('Conta criada. Vamos configurar seu salão.');
      location.hash = '#/app/onboarding';
    } catch (err) {
      toastError(err.message || 'Não foi possível criar a conta.');
    } finally {
      loading = false;
      btn.classList.remove('btn--loading');
    }
  });

  const aside = h('aside', { class: 'auth__aside' },
    h('div', {},
      h('h2', {}, 'Comece grátis.'),
      h('p', {}, 'Sem cartão. Configure seu salão e publique sua agenda.')
    ),
    h('p', { style: { fontSize: '13px', opacity: .8 } }, 'Salão Emerald')
  );

  mount(app, h('div', { class: 'auth' }, aside, h('div', { class: 'auth__form' }, form)));
}

function field(name, label, type, placeholder) {
  return h('div', { class: 'field' },
    h('label', { class: 'field__label', for: name }, label),
    h('input', { class: 'input', id: name, name, type, placeholder, required: true }),
    h('div', { class: 'field__error' })
  );
}