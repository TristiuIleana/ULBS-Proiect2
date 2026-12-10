import { get } from './common.mjs';

const form = get('admin-login');
const password = form.querySelector('input[type="password"]');
get('show-password').addEventListener('change', event => {
  password.type = event.target.checked ? 'text' : 'password';
});
form.addEventListener('submit', event => {
  event.preventDefault();
  form.reset();
  location.assign('P38-adm-averages.html');
});
