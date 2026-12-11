import { get } from './common.mjs';

const form = get('admin-login');
const password = form.querySelector('input[type="password"]');
const signIn = get('mode-login');
const signUp = get('mode-register');

function changeMode(register) {
  form.reset();
  password.type = 'password';
  password.minLength = register ? 12 : 1;
  get('invitation-field').hidden = !register;
  get('invitation-code').required = register;
  get('access-title').textContent = register ? 'Creează cont de administrator' : 'Autentificare administrator';
  get('access-description').textContent = register
    ? 'Folosește adresa demonstrativă cu @admin și un cod de probă.'
    : 'Pentru previzualizare, folosește valori demonstrative.';
  get('access-submit').textContent = register ? 'Creează contul' : 'Intră în panoul Admin';
  signIn.setAttribute('aria-pressed', String(!register));
  signUp.setAttribute('aria-pressed', String(register));
  signIn.classList.toggle('primary', !register);
  signUp.classList.toggle('primary', register);
}

signIn.addEventListener('click', () => changeMode(false));
signUp.addEventListener('click', () => changeMode(true));
get('show-password').addEventListener('change', event => {
  password.type = event.target.checked ? 'text' : 'password';
});
form.addEventListener('submit', event => {
  event.preventDefault();
  form.reset();
  location.assign('P38-adm-averages.html');
});
