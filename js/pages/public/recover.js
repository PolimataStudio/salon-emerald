import { h, mount } from '../../utils/dom.js';
import { recoverPassword } from '../../core/auth.js';
import { toastSuccess, toastError } from '../../components/toast.js';
import { isEmail } from '../../utils/validation.js';

export function renderRecover(root) {
  const app = root || document.getElementById('app');
  const form = h('form', { class:'auth__card', noValidate: true },
    h('h1', {}, 'Recuperar senha'),
    h('p', { style:{ color:'var(--salon-muted)', marginBottom:'var(--s-5)' } }, 'Enviaremos um link para redefinir sua senha.'),
    h('div', { class:'field' },
      h('label', { class:'field__label', for:'email' }, 'E-mail'),
      h('input', { class:'input', id:'email', name:'email', type:'email', required: true }),
      h('div', { class:'field__error' })
    ),
    h('button', { class:'btn btn--primary btn--block', type:'submit' }, 'Enviar link'),
    h('p', { style:{ textAlign:'center', marginTop:'var(--s-4)', fontSize:'13px' } }, h('a', { href:'#/entrar' }, 'Voltar ao login'))
  );
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = form.email.value.trim();
    if (!isEmail(email)) { const f = form.email.closest('.field'); f.classList.add('is-invalid'); f.querySelector('.field__error').textContent = 'E-mail inválido.'; return; }
    const btn = form.querySelector('button[type=submit]'); btn.classList.add('btn--loading');
    try { await recoverPassword(email); toastSuccess('Se o e-mail existir, enviaremos o link.'); }
    catch (err) { toastError(err.message || 'Falha ao enviar.'); }
    finally { btn.classList.remove('btn--loading'); }
  });
  mount(app, h('div', { class:'auth' },
    h('aside', { class:'auth__aside' }, h('div', {}, h('h2', {}, 'Recuperar acesso.'), h('p', {}, 'Enviaremos um link seguro para o seu e-mail.'))),
    h('div', { class:'auth__form' }, form)
  ));
}