const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { URL } = require('node:url');
const { after, before, test } = require('node:test');
const { Pool } = require('pg');
const { createApplication } = require('../../dist/main');

const schema = `p38_test_${randomBytes(8).toString('hex')}`;
const initialUrl = process.env.DATABASE_URL;
const adminPassword = randomBytes(22).toString('hex');
let base;
let pool;
let app;
let memberCookie;
let adminCookie;

async function start() {
  app = await createApplication();
  await app.listen(0, '127.0.0.1');
  base = await app.getUrl();
}

async function request(path, method = 'GET', body, cookie) {
  const headers = {};
  if (cookie) headers.cookie = cookie;
  if (body !== undefined) headers['content-type'] = 'application/json';
  return fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
}

before(async () => {
  assert.ok(initialUrl, 'DATABASE_URL must point to a PostgreSQL test database');
  pool = new Pool({ connectionString: initialUrl });
  await pool.query(`CREATE SCHEMA "${schema}"`);
  const testUrl = new URL(initialUrl);
  testUrl.searchParams.set('options', `-c search_path=${schema}`);
  process.env.DATABASE_URL = testUrl.toString();
  process.env.P38_ADMIN_EMAIL = 'administrator@example.test';
  process.env.P38_ADMIN_PASSWORD = adminPassword;
  await start();
});

after(async () => {
  await app?.close();
  if (pool) {
    await pool.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    await pool.end();
  }
});

test('migrates PostgreSQL, loads the official catalog for three years and separates API 404s', async () => {
  const health = await request('/api/health');
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { status: 'ok' });
  const catalog = await (await request('/api/catalog')).json();
  assert.deepEqual(catalog.years, [2024, 2025, 2026]);
  assert.ok(catalog.schools.length >= 25);
  assert.ok(catalog.offerings.every((row) => row.cutoff === null || typeof row.cutoff === 'string'));
  const missing = await request('/api/unknown');
  assert.equal(missing.status, 404);
  assert.match(missing.headers.get('content-type'), /application\/json/);
  assert.equal((await request('/api/explore?grade=invalid')).status, 400);
  const search = await (await request('/api/explore?grade=8.40')).json();
  assert.ok(search.series.length);
  assert.ok(search.series.some((series) => series.history.some((row) => row.margin !== null)));
  const rows = new Map(search.series.flatMap((series) => series.history)
    .map((row) => [`${row.year}:${row.code}`, row.margin]));
  const checked = ['2024:113', '2025:129', '2026:106', '2026:135', '2026:114'];
  assert.deepEqual(checked.map((key) => rows.get(key)), ['-1.17', '0', '-0.57', '2.35', '-0.55']);
});

test('returns a cached local location and distances for a known school address', async () => {
  const catalog = await (await request('/api/catalog')).json();
  const school = catalog.schools.find((row) => row.address && row.latitude !== null && row.longitude !== null);
  assert.ok(school);
  const body = { address: school.address };
  const first = await (await request('/api/geocode', 'POST', body)).json();
  assert.equal(first.matched, true);
  assert.equal(first.distances[school.id], 0);
  assert.equal(first.location.precision, 'address');
  const second = await (await request('/api/geocode', 'POST', body)).json();
  assert.deepEqual(second, first);
  const cache = await pool.query(`SELECT count(*)::int AS size FROM "${schema}".p38_address_cache`);
  assert.equal(cache.rows[0].size, 1);
});

test('distinguishes official school points from a street and locality approximation', async () => {
  const street = await (await request('/api/geocode', 'POST', { address: 'Strada Dealului, Sibiu' })).json();
  assert.equal(street.location.precision, 'street');
  const unknownStreet = await (await request('/api/geocode', 'POST', { address: 'Stradă inexistentă 999, Sibiu' })).json();
  assert.equal(unknownStreet.location.precision, 'locality');
  const outside = await (await request('/api/geocode', 'POST', { address: 'Localitate necunoscută' })).json();
  assert.equal(outside.matched, false);
});

test('validates access roles and persists the 8.40 grade and ordered choices across restart', async () => {
  const unauthorized = await request('/api/admin/history');
  assert.equal(unauthorized.status, 401);
  const registered = await request('/api/register', 'POST', {
    email: 'member@example.test', password: randomBytes(22).toString('hex')
  });
  assert.equal(registered.status, 201);
  const issued = registered.headers.get('set-cookie');
  assert.match(issued, /HttpOnly/i);
  assert.match(issued, /SameSite=Lax/i);
  memberCookie = issued.split(';')[0];
  assert.equal((await request('/api/admin/history', 'GET', undefined, memberCookie)).status, 403);
  const options = ['first-choice', 'second-choice'];
  const save = await request('/api/profile', 'PUT', { grade: '8.40', address: '', options }, memberCookie);
  assert.equal(save.status, 200);
  assert.equal((await save.json()).user.grade, '8.40');
  await app.close();
  app = undefined;
  await start();
  const user = (await (await request('/api/session', 'GET', undefined, memberCookie)).json()).user;
  assert.equal(user.grade, '8.40');
  assert.deepEqual(user.options, options);
  const pdf = await request('/api/export', 'POST', { grade: user.grade, options }, memberCookie);
  assert.equal(pdf.status, 200);
  assert.match(pdf.headers.get('content-type'), /application\/pdf/);
  assert.equal(Buffer.from(await pdf.arrayBuffer()).subarray(0, 5).toString(), '%PDF-');
  assert.equal((await request('/api/logout', 'POST', {}, memberCookie)).status, 200);
  assert.equal((await (await request('/api/session', 'GET', undefined, memberCookie)).json()).user, null);
});

test('administrator imports a year atomically and edits a mapping with an audit history', async () => {
  const login = await request('/api/login', 'POST', { email: 'administrator@example.test', password: adminPassword });
  assert.equal(login.status, 200);
  adminCookie = login.headers.get('set-cookie').split(';')[0];
  const data = {
    years: [2027],
    schools: [{ id: 'test-school', name: 'Liceu de test', address: '', latitude: null, longitude: null }],
    offerings: [{
      year: 2027, code: 'example-code', schoolId: 'test-school', seriesId: 'example-series',
      profile: '', name: 'Specializare de test', language: 'română', seats: 24, cutoff: '8.399', comparable: true
    }],
    sources: [],
    warnings: ['Un rând de test necesită verificare.']
  };
  const imported = await request('/api/admin/import', 'POST', data, adminCookie);
  assert.equal(imported.status, 201);
  assert.equal((await imported.json()).records, 1);
  const update = await request('/api/admin/mappings/2027/example-code', 'PATCH',
    { seriesId: 'edited-series', comparable: true }, adminCookie);
  assert.equal(update.status, 200);
  const simulation = await request('/api/simulator', 'POST', { grade: '8.40', options: ['edited-series'] });
  const result = await simulation.json();
  assert.equal(result.years.find((row) => row.year === 2027).margin, '0.001');
  const history = await (await request('/api/admin/history', 'GET', undefined, adminCookie)).json();
  assert.equal(history.mappings[0].previous_series, 'example-series');
  assert.equal(history.mappings[0].next_series, 'edited-series');
  assert.equal(history.imports.filter((entry) => entry.origin === 'bundled').length, 1);
  assert.equal(history.imports[0].warnings[0], data.warnings[0]);
});
