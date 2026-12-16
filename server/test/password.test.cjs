const assert = require('node:assert/strict');
const { createHash, randomBytes } = require('node:crypto');
const { after, before, mock, test } = require('node:test');
const { URL } = require('node:url');
const { Pool } = require('pg');
const nodemailer = require('nodemailer');
const { createApplication } = require('../../dist/main');

const schema = `p38_password_${randomBytes(8).toString('hex')}`;
const initialUrl = process.env.DATABASE_URL;
const adminEmail = 'bootstrap@admin.example.test';
const adminPassword = randomBytes(22).toString('hex');
const messages = [];
let pool;
let app;
let base;

before(async () => {
  assert.ok(initialUrl, 'DATABASE_URL must point to a PostgreSQL test database');
  pool = new Pool({ connectionString: initialUrl });
  await pool.query(`CREATE SCHEMA "${schema}"`);
  const url = new URL(initialUrl);
  url.searchParams.set('options', `-c search_path=${schema}`);
  process.env.DATABASE_URL = String(url);
  process.env.ADMIN_EMAIL = ` ${adminEmail.toUpperCase()} `;
  process.env.ADMIN_PASSWORD = adminPassword;
  process.env.P38_RESET_SMTP_URL = 'smtp://mailpit:1025';
  process.env.P38_RESET_FROM = 'test@example.test';
  mock.method(nodemailer, 'createTransport', () => ({
    async sendMail(message) { messages.push(message); }
  }));
  app = await createApplication();
  await app.listen(0, '127.0.0.1');
  base = await app.getUrl();
});

after(async () => {
  await app?.close();
  if (pool) {
    await pool.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    await pool.end();
  }
});

function request(path, body, cookie, ip = '192.0.2.11') {
  const headers = { 'x-forwarded-for': ip };
  if (body) headers['content-type'] = 'application/json';
  if (cookie) {
    headers.cookie = cookie;
    if (body) headers.origin = base;
  }
  return fetch(`${base}/api${path}`, {
    method: body ? 'POST' : 'GET', headers, body: JSON.stringify(body)
  });
}

function sessionCookie(response) {
  return response.headers.get('set-cookie').split(';')[0];
}

test('provides only the configured admin email to the login form', async () => {
  const response = await request('/admin/login-hint');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), { email: adminEmail });
});

test('recovers user passwords with a private, expiring, single-use code and revokes every session', async () => {
  const email = 'recovery@example.test';
  const password = randomBytes(22).toString('hex');
  const credentials = { email, password };
  const first = sessionCookie(await request('/register', credentials));
  const second = sessionCookie(await request('/login', credentials));
  const start = () => request('/password-reset/request', { email });
  const finish = (code, newPassword) => request('/password-reset/confirm', { email, code, password: newPassword });
  const reset = await start();
  assert.equal(reset.status, 202);
  const generic = await reset.json();
  assert.deepEqual(generic, { accepted: true });
  for (const other of ['unknown@example.test', adminEmail]) {
    const response = await request('/password-reset/request', { email: other });
    assert.equal(response.status, 202);
    assert.deepEqual(await response.json(), generic);
  }
  assert.equal(messages.length, 1);
  assert.equal(messages[0].to, email);
  const expiredCode = messages[0].text.match(/\b[a-f0-9]{64}\b/)[0];
  const table = `"${schema}".p38_password_resets`;
  const { rows } = await pool.query(`SELECT token_hash FROM ${table}`);
  assert.deepEqual(rows, [{ token_hash: createHash('sha256').update(expiredCode).digest('hex') }]);
  assert.equal((await start()).status, 202);
  assert.equal(messages.length, 1);
  await pool.query(`UPDATE ${table} SET expires_at = now() - interval '1 second'`);
  const newPassword = randomBytes(22).toString('hex');
  assert.equal((await finish(expiredCode, newPassword)).status, 400);
  assert.equal((await start()).status, 202);
  const code = messages[1].text.match(/\b[a-f0-9]{64}\b/)[0];
  assert.equal((await finish(code, 'short')).status, 400);
  const attempts = await Promise.all([finish(code, newPassword), finish(code, newPassword)]);
  assert.deepEqual(attempts.map(({ status }) => status).sort(), [204, 400]);
  for (const cookie of [first, second]) {
    assert.deepEqual(await (await request('/session', undefined, cookie)).json(), { user: null });
  }
  assert.equal((await request('/login', credentials)).status, 401);
  assert.equal((await request('/login', { email, password: newPassword })).status, 200);
});

test('changes a user password with the current password and preserves only the requesting session', async () => {
  const email = 'change@example.test';
  const password = randomBytes(22).toString('hex');
  const credentials = { email, password };
  const ip = '192.0.2.12';
  const first = sessionCookie(await request('/register', credentials));
  const second = sessionCookie(await request('/login', credentials, undefined, ip));
  const admin = sessionCookie(await request('/admin/login', { email: adminEmail, password: adminPassword }, undefined, ip));
  const newPassword = randomBytes(22).toString('hex');
  const change = (currentPassword, cookie) => request('/password-change', { currentPassword, password: newPassword }, cookie, ip);
  assert.equal((await change(password)).status, 401);
  assert.equal((await change(adminPassword, admin)).status, 403);
  assert.equal((await change('wrong-password', first)).status, 401);
  assert.equal((await change(password, first)).status, 204);
  assert.equal((await (await request('/session', undefined, first)).json()).user.email, email);
  assert.deepEqual(await (await request('/session', undefined, second)).json(), { user: null });
  assert.equal((await request('/login', credentials, undefined, ip)).status, 401);
  assert.equal((await request('/login', { email, password: newPassword }, undefined, ip)).status, 200);
});
