const assert = require('node:assert/strict');
const { createHash, randomBytes } = require('node:crypto');
const { URL } = require('node:url');
const { after, afterEach, before, beforeEach, test } = require('node:test');
const { Pool } = require('pg');
const { createApplication } = require('../../dist/main');

const initialUrl = process.env.DATABASE_URL;
const adminPassword = randomBytes(22).toString('hex');
const annualCatalog = {
  years: [2027],
  schools: [{ id: 'test-school', name: 'Liceu de test', address: '', latitude: null, longitude: null }],
  offerings: [{
    year: 2027, code: 'example-code', schoolId: 'test-school', seriesId: 'example-series',
    profile: '', name: 'Specializare de test', language: 'română', seats: 24, cutoff: '8.399', comparable: true
  }],
  sources: [],
  warnings: ['Un rând de test necesită verificare.']
};
let schema;
let base;
let pool;
let app;

async function start() {
  app = await createApplication();
  await app.listen(0, '127.0.0.1');
  base = await app.getUrl();
}

async function request(path, method = 'GET', body, cookie, extraHeaders) {
  const headers = { ...extraHeaders };
  if (cookie) {
    headers.cookie = cookie;
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && !headers.origin && !headers.referer) {
      headers.origin = headers['x-forwarded-proto'] === 'https' ? base.replace(/^http:/, 'https:') : base;
    }
  }
  if (body !== undefined) headers['content-type'] = 'application/json';
  return fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
}

async function loginAsAdmin(path = '/api/admin/login') {
  const response = await request(path, 'POST', { email: 'administrator@example.test', password: adminPassword });
  assert.equal(response.status, 200);
  return response.headers.get('set-cookie').split(';')[0];
}

async function assertImportRollsBack(data, adminCookie) {
  const state = async () => {
    const years = [data.years];
    const schoolIds = [data.schools.map(({ id }) => id)];
    const results = await Promise.all([
      pool.query(`SELECT * FROM "${schema}".p38_admission_years WHERE year = ANY($1) ORDER BY year`, years),
      pool.query(`SELECT * FROM "${schema}".p38_schools WHERE id = ANY($1) ORDER BY id`, schoolIds),
      // The public catalog joins offers with their mappings. A partially written offer could be invisible there.
      pool.query(`SELECT * FROM "${schema}".p38_offerings WHERE year = ANY($1) ORDER BY year, code`, years),
      pool.query(`SELECT * FROM "${schema}".p38_mappings WHERE year = ANY($1) ORDER BY year, code`, years),
      pool.query(`SELECT * FROM "${schema}".p38_imports WHERE years && $1::integer[] ORDER BY id`, years)
    ]);
    return results.map(({ rows }) => rows);
  };
  const before = await state();
  const response = await request('/api/admin/import', 'POST', data, adminCookie);
  assert.equal(response.status, 409);
  assert.deepEqual(await state(), before, 'a mapping conflict must roll back earlier import writes');
}

async function firstPageText(pdf) {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = getDocument({ data: Uint8Array.from(pdf) });
  try {
    const document = await task.promise;
    const page = await document.getPage(1);
    const { items } = await page.getTextContent();
    return items.map(({ str }) => str).join(' ').replace(/\s+/g, ' ');
  } finally {
    await task.destroy();
  }
}

before(async () => {
  assert.ok(initialUrl, 'DATABASE_URL must point to a PostgreSQL test database');
  pool = new Pool({ connectionString: initialUrl });
});

beforeEach(async () => {
  schema = `p38_test_${randomBytes(8).toString('hex')}`;
  await pool.query(`CREATE SCHEMA "${schema}"`);
  const testUrl = new URL(initialUrl);
  testUrl.searchParams.set('options', `-c search_path=${schema}`);
  process.env.DATABASE_URL = testUrl.toString();
  process.env.P38_ADMIN_EMAIL = 'administrator@example.test';
  process.env.P38_ADMIN_PASSWORD = adminPassword;
  await start();
});

afterEach(async () => {
  try {
    await app?.close();
  } finally {
    app = undefined;
    if (schema) await pool.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    schema = undefined;
  }
});

after(async () => {
  await pool?.end();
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
  const guideResponse = await request('/api/guide');
  assert.equal(guideResponse.status, 200);
  const guide = await guideResponse.json();
  assert.equal(guide.validated, false);
  assert.ok(guide.sources.some(({ url }) => url === 'https://www.edu.ro/admitere-liceu-si-inv-profesional'));
  assert.equal((await request('/api/explore?grade=invalid')).status, 400);
  const search = await (await request('/api/explore?grade=8.40')).json();
  assert.ok(search.series.length);
  assert.ok(search.series.some((series) => series.history.some((row) => row.margin !== null)));
  const cutoffs = search.series.map(({ latestCutoff }) => latestCutoff === null ? -Infinity : Number(latestCutoff));
  assert.deepEqual(cutoffs, cutoffs.toSorted((left, right) => right - left));
  const rows = new Map(search.series.flatMap((series) => series.history)
    .map((row) => [`${row.year}:${row.code}`, row.margin]));
  const checked = ['2024:113', '2025:129', '2026:106', '2026:135', '2026:114'];
  assert.deepEqual(checked.map((key) => rows.get(key)), ['-1.17', '0', '-0.57', '2.35', '-0.55']);
});

test('rejects NUL in profile fields and returns a generic 400 for malformed JSON', async () => {
  const cookie = await loginAsAdmin();
  for (const body of [
    { grade: null, address: 'Adresă\0invalidă', options: [] },
    { grade: null, address: '', options: ['serie\0invalidă'] }
  ]) {
    const response = await request('/api/profile', 'PUT', body, cookie);
    assert.equal(response.status, 400);
  }
  assert.equal((await request('/api/geocode', 'POST', { address: 'Adresă\0invalidă' })).status, 400);
  const malformed = await fetch(base + '/api/login', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: '{'
  });
  assert.equal(malformed.status, 400);
  assert.deepEqual(await malformed.json(), { statusCode: 400, message: 'Corpul cererii nu conține JSON valid.' });
  assert.match(malformed.headers.get('content-security-policy'), /script-src 'self'/);
});

test('returns a validation 400 before writing an Admin edit or import containing NUL', async () => {
  const cookie = await loginAsAdmin();
  const catalogBefore = await (await request('/api/admin/catalog', 'GET', undefined, cookie)).json();
  const historyBefore = await (await request('/api/admin/history', 'GET', undefined, cookie)).json();
  const school = catalogBefore.schools.find(school => school.address);
  assert.ok(school);
  const { id, address, latitude, longitude } = school;
  const invalidName = 'Denumire de test' + String.fromCharCode(0);
  const edit = { name: invalidName, address, latitude, longitude };
  const imported = { ...annualCatalog, schools: [{ ...annualCatalog.schools[0], name: invalidName }] };
  for (const [path, method, body, field] of [
    ['/api/admin/schools/' + encodeURIComponent(id), 'PATCH', edit, 'name'],
    ['/api/admin/import/preview', 'POST', imported, 'schools.0.name'],
    ['/api/admin/import', 'POST', imported, 'schools.0.name']
  ]) {
    const response = await request(path, method, body, cookie);
    assert.equal(response.status, 400, path);
    assert.deepEqual((await response.json()).message, [field + ': Textul conține un caracter nepermis.']);
  }
  assert.deepEqual(await (await request('/api/admin/catalog', 'GET', undefined, cookie)).json(), catalogBefore);
  assert.deepEqual(await (await request('/api/admin/history', 'GET', undefined, cookie)).json(), historyBefore);
});

test('requires a valid source for cookie writes and sets CSP and HSTS on HTTPS', async () => {
  const cookie = await loginAsAdmin();
  const write = headers => fetch(base + '/API/PROFILE', {
    method: 'PUT', headers: { cookie, 'content-type': 'application/json', ...headers },
    body: JSON.stringify({ grade: null, address: '', options: [] })
  });
  for (const headers of [{}, { origin: 'https://other.example.test', referer: base + '/cont' }]) {
    const response = await write(headers);
    assert.equal(response.status, 403);
    assert.equal(response.headers.get('cache-control'), 'no-store');
  }
  assert.equal((await write({ referer: 'https://other.example.test/cont' })).status, 403);
  assert.equal((await write({ referer: base + '/cont' })).status, 200);
  assert.equal((await write({ origin: base })).status, 200);

  const response = await request('/api/health', 'GET', undefined, undefined, { 'x-forwarded-proto': 'https' });
  assert.match(response.headers.get('content-security-policy'), /script-src 'self';/);
  assert.match(response.headers.get('content-security-policy'), /img-src 'self' data:/);
  assert.match(response.headers.get('strict-transport-security'), /max-age=\d+/);
});

test('includes known and unmapped Bacalaureat subjects in public catalog and exploration responses', async () => {
  const adminCookie = await loginAsAdmin('/api/login');
  assert.equal((await request('/api/admin/import', 'POST', annualCatalog, adminCookie)).status, 201);

  const catalog = await (await request('/api/catalog')).json();
  const exploration = await (await request('/api/explore')).json();
  for (const offerings of [catalog.offerings, exploration.series.map(({ latest }) => latest)]) {
    const real = offerings.find(row => row.year === 2026 && row.code === '101');
    assert.equal(real.baccalaureate.common, 'Limba și literatura română');
    assert.equal(real.baccalaureate.motherTongue, null);
    assert.equal(real.baccalaureate.compulsory, 'Matematică');
    assert.deepEqual(real.baccalaureate.electives, ['Fizică', 'Chimie', 'Biologie', 'Informatică']);
    assert.match(real.baccalaureate.note, /reper orientativ/i);
    const languages = new Map(offerings.filter(row => row.year === 2026)
      .map(row => [row.code, row.baccalaureate.motherTongue]));
    assert.equal(languages.get('105'), null); // Predare în română, bilingv engleză.
    assert.equal(languages.get('107'), 'Limba și literatura maghiară');
    assert.equal(languages.get('113'), 'Limba și literatura germană');
    const unmapped = offerings.find(row => row.year === 2027 && row.code === 'example-code');
    assert.equal(unmapped.baccalaureate.common, 'Limba și literatura română');
    assert.equal(unmapped.baccalaureate.compulsory, null);
    assert.deepEqual(unmapped.baccalaureate.electives, []);
    assert.match(unmapped.baccalaureate.note, /metodologia/i);
  }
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
  const cachedLocation = await pool.query(`
    UPDATE "${schema}".p38_address_cache SET latitude = latitude + 0.01
    RETURNING latitude, longitude, precision
  `);
  assert.equal(cachedLocation.rowCount, 1);
  assert.notDeepEqual(cachedLocation.rows[0], first.location);
  const hit = await request('/api/geocode', 'POST', body);
  assert.equal(hit.status, 200);
  assert.deepEqual((await hit.json()).location, cachedLocation.rows[0], 'a cache hit must return the persisted location');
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
  const [memberCookie, ...attributes] = registered.headers.get('set-cookie').split('; ');
  assert.ok(attributes.includes('HttpOnly'));
  assert.ok(attributes.includes('SameSite=Lax'));
  assert.equal((await request('/api/admin/history', 'GET', undefined, memberCookie)).status, 403);
  const address = 'Strada Exemplu 12, Sibiu';
  const options = ['2024:130', '2024:113'];
  const save = await request('/api/profile', 'PUT', { grade: '8.40', address, options }, memberCookie);
  assert.equal(save.status, 200);
  assert.equal((await save.json()).user.grade, '8.40');
  await app.close();
  app = undefined;
  await start();
  const user = (await (await request('/api/session', 'GET', undefined, memberCookie)).json()).user;
  assert.equal(user.grade, '8.40');
  assert.equal(user.address, address);
  assert.deepEqual(user.options, options);
  const exportBody = { grade: user.grade, options: user.options };
  assert.equal((await request('/api/export', 'POST', exportBody)).status, 401);
  const pdf = await request('/api/export', 'POST', exportBody, memberCookie);
  assert.equal(pdf.status, 200);
  assert.match(pdf.headers.get('content-type'), /application\/pdf/);
  const bytes = Buffer.from(await pdf.arrayBuffer());
  assert.equal(bytes.subarray(0, 5).toString(), '%PDF-');
  const contents = await firstPageText(bytes);
  assert.match(contents, /Media folosită: 8,40/);
  assert.match(contents, /1\. Filologie · Colegiul Național Pedagogic "Andrei [ȘŞ]aguna" Sibiu · cod 117 \(2026\).*2\. Matematică-Informatică · Colegiul Național "Gheorghe Lazăr" Sibiu · cod 103 \(2026\)/);
  assert.match(contents, /Verifică opțiunile și codurile în broșura oficială pentru anul admiterii/);
  assert.ok(!contents.includes(address));
  const afterExport = (await (await request('/api/session', 'GET', undefined, memberCookie)).json()).user;
  assert.equal(afterExport.address, address);
  assert.equal((await request('/api/logout', 'POST', {}, memberCookie)).status, 200);
  assert.equal((await (await request('/api/session', 'GET', undefined, memberCookie)).json()).user, null);
});

test('administrator imports a year atomically and edits a mapping with an audit history', async () => {
  const adminCookie = await loginAsAdmin('/api/login');
  const imported = await request('/api/admin/import', 'POST', annualCatalog, adminCookie);
  assert.equal(imported.status, 201);
  assert.equal((await imported.json()).records, 1);
  const newSchool = { ...annualCatalog.schools[0], id: 'school-from-failed-import' };
  const conflict = { ...annualCatalog.offerings[0], code: 'conflicting-code', schoolId: newSchool.id };
  await assertImportRollsBack({
    ...annualCatalog,
    years: [2027, 2028],
    schools: [newSchool],
    offerings: [conflict, { ...conflict, year: 2028 }]
  }, adminCookie);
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
  assert.equal(history.imports[0].warnings[0], annualCatalog.warnings[0]);
});

test('requires an administrator session on the dedicated login and catalog writes', async () => {
  const credentials = { email: 'admin-gate@example.test', password: randomBytes(22).toString('hex') };
  const registration = await request('/api/register', 'POST', credentials);
  assert.equal(registration.status, 201);
  const ordinaryCookie = registration.headers.get('set-cookie').split(';')[0];
  for (const body of [credentials, { email: 'administrator@example.test', password: 'wrong-password' }]) {
    const denied = await request('/api/admin/login', 'POST', body, ordinaryCookie);
    assert.equal(denied.status, 401);
    assert.equal(denied.headers.get('set-cookie'), null);
  }
  const session = await request('/api/session', 'GET', undefined, ordinaryCookie);
  assert.equal((await session.json()).user.role, 'user');
  for (const [path, method, body] of [
    ['/api/admin/catalog', 'GET'],
    ['/api/admin/years', 'POST', { year: 2030 }],
    ['/api/admin/offerings/2027/example-code', 'PATCH', { cutoff: '8.399', seats: 0 }],
    ['/api/admin/schools', 'POST', {}],
    ['/api/admin/schools/test-school', 'PATCH', {}],
    ['/api/admin/offerings', 'POST', {}],
    ['/api/admin/offerings/2027/example-code/details', 'PATCH', {}],
    ['/api/admin/import/preview', 'POST', {}],
    ['/api/admin/import', 'POST', {}],
    ['/api/admin/mappings/2027/example-code', 'PATCH', {}]
  ]) {
    assert.equal((await request(path, method, body)).status, 401, path);
    assert.equal((await request(path, method, body, ordinaryCookie)).status, 403, path);
  }
  const login = await request('/api/admin/login', 'POST', { email: 'administrator@example.test', password: adminPassword });
  assert.equal(login.status, 200);
  assert.equal((await login.json()).user.role, 'admin');
});

test('adds an empty admin year and persists exact cutoff and nullable seats across restart', async () => {
  const adminCookie = await loginAsAdmin();
  assert.equal((await request('/api/admin/import', 'POST', annualCatalog, adminCookie)).status, 201);
  const path = '/api/admin/offerings/2027/example-code';
  const create = () => request('/api/admin/years', 'POST', { year: 2030 }, adminCookie);
  const duplicate = await Promise.all([create(), create()]);
  assert.deepEqual(duplicate.map(response => response.status).sort(), [201, 409]);
  assert.equal((await request('/api/admin/years', 'POST', { year: 2101 }, adminCookie)).status, 400);
  assert.equal((await request(path, 'PATCH', { cutoff: '8.399123', seats: 0 }, adminCookie)).status, 200);
  assert.equal((await request(path, 'PATCH', { cutoff: '11', seats: 1 }, adminCookie)).status, 400);
  assert.equal((await request(path, 'PATCH', { cutoff: null, seats: -1 }, adminCookie)).status, 400);
  assert.equal((await request('/api/admin/offerings/2030/missing', 'PATCH',
    { cutoff: null, seats: null }, adminCookie)).status, 404);
  await app.close();
  app = undefined;
  await start();
  const adminCatalog = await (await request('/api/admin/catalog', 'GET', undefined, adminCookie)).json();
  assert.ok(adminCatalog.years.includes(2030));
  const catalog = await (await request('/api/catalog')).json();
  assert.ok(!catalog.years.includes(2030));
  const offering = catalog.offerings.find(row => row.code === 'example-code' && row.year === 2027);
  assert.equal(offering.cutoff, '8.399123');
  assert.equal(offering.seats, 0);
  assert.equal((await request(path, 'PATCH', { cutoff: null, seats: null }, adminCookie)).status, 200);
  const cleared = (await (await request('/api/catalog')).json()).offerings.find(row => row.code === 'example-code');
  assert.equal(cleared.cutoff, null);
  assert.equal(cleared.seats, null);
});

test('saves schools, refreshes geocoding and creates or updates annual specializations', async () => {
  const adminCookie = await loginAsAdmin();
  assert.equal((await request('/api/admin/years', 'POST', { year: 2030 }, adminCookie)).status, 201);
  const address = 'Strada Exemplului 45, Sibiu';
  const school = { name: 'Liceu Admin Test', address, latitude: 45.7719, longitude: 24.1493 };
  const created = await request('/api/admin/schools', 'POST', school, adminCookie);
  assert.equal(created.status, 201);
  const { id } = await created.json();
  assert.ok(id);
  const path = '/api/admin/schools/' + encodeURIComponent(id);
  const locate = async input => (await (await request('/api/geocode', 'POST', { address: input })).json()).location;
  assert.equal((await locate(address)).latitude, school.latitude);
  assert.equal((await request(path, 'PATCH', { ...school, latitude: null }, adminCookie)).status, 400);
  const edited = { ...school, latitude: 45.7821 };
  assert.equal((await request(path, 'PATCH', edited, adminCookie)).status, 200);
  assert.equal((await locate(address)).latitude, edited.latitude);
  const newAddress = 'Strada Atelierului 47, Sibiu';
  assert.equal((await request(path, 'PATCH', { ...edited, address: newAddress }, adminCookie)).status, 200);
  assert.equal((await locate(newAddress)).latitude, edited.latitude);
  assert.notEqual((await locate(address))?.latitude, edited.latitude);
  const details = { name: 'Filologie Admin', language: 'română', seriesId: 'admin-series', comparable: true };
  const offering = { ...details, year: 2030, code: 'admin-101', schoolId: id };
  assert.equal((await request('/api/admin/offerings', 'POST', { ...offering, year: 2090 }, adminCookie)).status, 404);
  assert.equal((await request('/api/admin/offerings', 'POST', offering, adminCookie)).status, 201);
  assert.equal((await request('/api/admin/offerings', 'POST', offering, adminCookie)).status, 409);
  const edit = await request('/api/admin/offerings/2030/admin-101/details', 'PATCH',
    { ...details, name: 'Filologie actualizată', seriesId: 'admin-series-new' }, adminCookie);
  assert.equal(edit.status, 200);
  const catalog = await (await request('/api/catalog')).json();
  const saved = catalog.offerings.find(row => row.year === 2030 && row.code === 'admin-101');
  assert.equal(saved.name, 'Filologie actualizată');
  assert.equal(saved.seriesId, 'admin-series-new');
  assert.equal(saved.cutoff, null);
  assert.ok(catalog.schools.some(row => row.id === id && row.latitude === edited.latitude));
});

test('previews annual import without writes and preserves manual corrections on apply', async () => {
  const adminCookie = await loginAsAdmin();
  const school = { name: 'Liceu Admin Test', address: 'Strada Atelierului 47, Sibiu', latitude: 45.7821, longitude: 24.1493 };
  const created = await request('/api/admin/schools', 'POST', school, adminCookie);
  assert.equal(created.status, 201);
  const { id } = await created.json();
  assert.equal((await request('/api/admin/years', 'POST', { year: 2030 }, adminCookie)).status, 201);
  const details = { name: 'Filologie actualizată', language: 'română', seriesId: 'admin-series', comparable: true };
  const offering = { ...details, year: 2030, code: 'admin-101', schoolId: id };
  assert.equal((await request('/api/admin/offerings', 'POST', offering, adminCookie)).status, 201);
  assert.equal((await request('/api/admin/offerings/2030/admin-101/details', 'PATCH',
    { ...details, seriesId: 'admin-series-new' }, adminCookie)).status, 200);
  const catalog = await (await request('/api/catalog')).json();
  const editedSchool = catalog.schools.find(row => row.id === id);
  const original = catalog.offerings.find(row => row.year === 2030 && row.code === 'admin-101');
  const data = {
    years: [2030],
    schools: [{ ...editedSchool, latitude: 45.701 }],
    offerings: [{ ...original, cutoff: '8.399', seats: 27, seriesId: 'from-catalog' }],
    sources: [], warnings: ['2030, rândul 2: ultima medie necesită verificare.']
  };
  const historySize = (await (await request('/api/admin/history', 'GET', undefined, adminCookie)).json()).imports.length;
  const preview = await request('/api/admin/import/preview', 'POST', data, adminCookie);
  assert.equal(preview.status, 200);
  const { added, updated, unchanged, warnings } = await preview.json();
  assert.deepEqual([added, updated, unchanged], [0, 1, 0]);
  assert.deepEqual(warnings, data.warnings);
  const before = await (await request('/api/catalog')).json();
  assert.equal(before.offerings.find(row => row.code === 'admin-101').cutoff, null);
  assert.equal((await (await request('/api/admin/history', 'GET', undefined, adminCookie)).json()).imports.length, historySize);
  const bad = { ...data, offerings: [...data.offerings, { ...data.offerings[0], code: 'bad', seats: -1 }] };
  assert.equal((await request('/api/admin/import', 'POST', bad, adminCookie)).status, 400);
  assert.equal((await (await request('/api/admin/history', 'GET', undefined, adminCookie)).json()).imports.length, historySize);
  const conflict = { ...data.offerings[0], code: 'conflicting-code', seriesId: original.seriesId };
  await assertImportRollsBack({ ...data, offerings: [...data.offerings, conflict] }, adminCookie);
  assert.equal((await request('/api/admin/import', 'POST', data, adminCookie)).status, 201);
  const after = await (await request('/api/catalog')).json();
  const imported = after.offerings.find(row => row.code === 'admin-101');
  assert.equal(imported.cutoff, '8.399');
  assert.equal(imported.seats, 27);
  assert.equal(imported.seriesId, 'admin-series-new');
  assert.equal(after.schools.find(row => row.id === editedSchool.id).latitude, editedSchool.latitude);
  const again = await (await request('/api/admin/import/preview', 'POST', data, adminCookie)).json();
  assert.deepEqual([again.added, again.updated, again.unchanged], [0, 0, 1]);
  assert.deepEqual(again.warnings, data.warnings);
});

test('issues and clears session cookies with Secure on proxied HTTPS', async () => {
  const credentials = { email: 'administrator@example.test', password: adminPassword };
  const direct = await request('/api/login', 'POST', credentials);
  assert.equal(direct.status, 200);
  const [, ...directAttributes] = direct.headers.get('set-cookie').split('; ');
  assert.ok(directAttributes.includes('HttpOnly'));
  assert.ok(directAttributes.includes('SameSite=Lax'));
  assert.ok(!directAttributes.includes('Secure'));

  const proxyHeaders = { 'x-forwarded-proto': 'https', 'x-forwarded-for': '192.0.2.21' };
  const proxied = await request('/api/admin/login', 'POST', credentials, undefined, proxyHeaders);
  assert.equal(proxied.status, 200);
  const [cookie, ...issuedAttributes] = proxied.headers.get('set-cookie').split('; ');
  const logout = await request('/api/logout', 'POST', {}, cookie, proxyHeaders);
  assert.equal(logout.status, 200);
  const [, ...clearedAttributes] = logout.headers.get('set-cookie').split('; ');
  for (const attributes of [issuedAttributes, clearedAttributes]) {
    assert.ok(attributes.includes('HttpOnly'));
    assert.ok(attributes.includes('SameSite=Lax'));
    assert.ok(attributes.includes('Secure'));
  }
});

test('shares the login attempt limit across regular and admin login for each client IP', async () => {
  const credentials = { email: 'administrator@example.test', password: adminPassword };
  const wrongPassword = { ...credentials, password: 'wrong-password' };
  const from = (ip) => ({ 'x-forwarded-for': ip });
  const clientIp = '192.0.2.22';
  assert.equal((await request('/api/admin/login', 'POST', credentials, undefined, from(clientIp))).status, 200);
  for (let attempt = 1; attempt < 10; attempt += 1) {
    const path = attempt % 2 === 0 ? '/api/admin/login' : '/api/login';
    const response = await request(path, 'POST', wrongPassword, undefined, from(clientIp));
    assert.equal(response.status, 401);
  }
  await app.close();
  await start();
  for (const path of ['/api/login', '/api/admin/login']) {
    const response = await request(path, 'POST', credentials, undefined, from(clientIp));
    assert.equal(response.status, 429);
    const retryAfter = Number(response.headers.get('retry-after'));
    assert.ok(Number.isInteger(retryAfter) && retryAfter > 0 && retryAfter <= 15 * 60);
    assert.equal(response.headers.has('set-cookie'), false);
  }
  assert.equal((await request('/api/login', 'POST', credentials, undefined, from('192.0.2.23'))).status, 200);
  await pool.query(`UPDATE "${schema}".p38_rate_limits SET expires_at = now() - interval '1 second'`);
  assert.equal((await request('/api/login', 'POST', credentials, undefined, from(clientIp))).status, 200);
  const remaining = await pool.query(`SELECT attempts FROM "${schema}".p38_rate_limits`);
  assert.deepEqual(remaining.rows, [{ attempts: 1 }]);
});

test('limits concurrent registration and reset requests in independent persisted buckets', async () => {
  for (const paths of [
    ['/api/register', '/api/accounts/register'], ['/api/admin/register'],
    ['/api/password-reset/request'], ['/api/password-reset/confirm']
  ]) {
    const responses = await Promise.all(Array.from({ length: 11 }, (_, i) =>
      request(paths[i % paths.length], 'POST', {})));
    assert.equal(responses.filter(response => response.status === 400).length, 10);
    const blocked = responses.filter(response => response.status === 429);
    assert.equal(blocked.length, 1);
    assert.ok(Number(blocked[0].headers.get('retry-after')) > 0);
  }
});

test('only administrators issue invitations and only the invited address can redeem them once', async () => {
  const adminCookie = await loginAsAdmin();
  const email = 'scoala@admin.test';
  const password = randomBytes(22).toString('hex');
  const issue = (target, cookie) => request('/api/admin/invitations', 'POST', { email: target }, cookie);
  const redeem = (target, code) => request('/api/admin/register', 'POST', { email: target, code, password });
  assert.equal((await issue(email)).status, 401);
  const publicUser = await request('/api/register', 'POST', { email: 'elev@example.test', password });
  assert.equal(publicUser.status, 201);
  assert.equal((await publicUser.json()).user.role, 'user');
  const publicCookie = publicUser.headers.get('set-cookie').split(';')[0];
  assert.equal((await issue(email, publicCookie)).status, 403);
  assert.equal((await request('/api/admin/catalog', 'GET', undefined, publicCookie)).status, 403);

  const wrongDomain = await issue('scoala@administratie.test', adminCookie);
  assert.equal(wrongDomain.status, 400);
  assert.match(JSON.stringify(await wrongDomain.json()), /@admin/);
  const issued = await issue('  SCOALA@ADMIN.TEST  ', adminCookie);
  assert.equal(issued.status, 201);
  assert.match(issued.headers.get('cache-control'), /no-store/);
  const { code, expiresAt } = await issued.json();
  const publicRegistration = await request('/api/accounts/register', 'POST', { email, password });
  assert.equal(publicRegistration.status, 409);
  assert.equal(publicRegistration.headers.has('set-cookie'), false);
  assert.match(code, /^[a-f0-9]{64}$/);
  const remaining = Date.parse(expiresAt) - Date.now();
  assert.ok(remaining > 86_390_000 && remaining <= 86_400_000);
  assert.equal((await redeem('scoala@example.test', code)).status, 400);
  assert.equal((await redeem(email)).status, 400);
  assert.equal((await redeem(email, randomBytes(32).toString('hex'))).status, 400);
  assert.equal((await redeem('alta@admin.test', code)).status, 400);
  const results = await Promise.all([redeem(email, code), redeem(email, code)]);
  assert.deepEqual(results.map(result => result.status).sort(), [201, 400]);
  const registered = results.find(result => result.status === 201);
  assert.equal((await registered.json()).user.role, 'admin');
  const cookie = registered.headers.get('set-cookie').split(';')[0];
  assert.equal((await request('/api/admin/catalog', 'GET', undefined, cookie)).status, 200);
  assert.equal((await request('/api/admin/login', 'POST', { email, password })).status, 200);
  assert.equal((await redeem(email, code)).status, 400);
});

test('rejects expired invitations and does not promote an existing public account through registration', async () => {
  const adminCookie = await loginAsAdmin();
  const email = 'existent@admin.test';
  const password = randomBytes(22).toString('hex');
  const ordinaryEmail = 'existent@example.test';
  const user = await request('/api/register', 'POST', { email: ordinaryEmail, password });
  assert.equal(user.status, 201);
  await pool.query(`UPDATE "${schema}".p38_users SET email=$1 WHERE email=$2`, [email, ordinaryEmail]);
  assert.equal((await request('/api/admin/invitations', 'POST', { email }, adminCookie)).status, 409);
  // Keep the rejection test for pre-existing invitations issued before address reservation.
  const code = randomBytes(32).toString('hex');
  await pool.query(`INSERT INTO "${schema}".p38_admin_invitations VALUES ($1,$2,now() + interval '1 day')`,
    [createHash('sha256').update(code).digest('hex'), email]);
  const cookie = user.headers.get('set-cookie').split(';')[0];
  assert.equal((await request('/api/admin/register', 'POST', { email, code, password })).status, 409);
  assert.equal((await request('/api/admin/catalog', 'GET', undefined, cookie)).status, 403);
  await pool.query(`UPDATE "${schema}".p38_admin_invitations
    SET expires_at = now() - interval '1 minute' WHERE email=$1`, [email]);
  assert.equal((await request('/api/admin/register', 'POST', { email, code, password })).status, 400);
  const expiredEmail = 'expirat@example.test';
  await pool.query(`INSERT INTO "${schema}".p38_admin_invitations VALUES ($1,$2,now() - interval '1 minute')`,
    [randomBytes(32).toString('hex'), expiredEmail]);
  assert.equal((await request('/api/accounts/register', 'POST', { email: expiredEmail, password })).status, 201);
});

test('bootstraps, updates and restarts the configured administrator without retaining stale access', async () => {
  const email = 'initial@example.test';
  const password = randomBytes(22).toString('hex');
  const changedPassword = randomBytes(22).toString('hex');
  const restart = async () => {
    await app.close();
    app = undefined;
    await start();
  };
  const login = (value) => request('/api/admin/login', 'POST', { email, password: value });
  process.env.ADMIN_EMAIL = email;
  process.env.ADMIN_PASSWORD = password;
  try {
    await restart();
    const first = await login(password);
    assert.equal(first.status, 200);
    const { user } = await first.json();
    assert.equal(user.role, 'admin');
    const oldCookie = first.headers.get('set-cookie').split(';')[0];
    process.env.ADMIN_PASSWORD = changedPassword;
    await restart();
    assert.equal((await login(password)).status, 401);
    assert.equal((await request('/api/admin/catalog', 'GET', undefined, oldCookie)).status, 401);
    const changed = await login(changedPassword);
    assert.equal(changed.status, 200);
    assert.equal((await changed.json()).user.id, user.id);
    const newCookie = changed.headers.get('set-cookie').split(';')[0];
    await restart();
    assert.equal((await request('/api/admin/catalog', 'GET', undefined, newCookie)).status, 200);
  } finally {
    delete process.env.ADMIN_EMAIL;
    delete process.env.ADMIN_PASSWORD;
  }
});

test('isolates two profiles and rejects a profile write without a session', async () => {
  const profiles = [
    { grade: '8.40', address: 'Adresă de test A', options: ['2024:113'] },
    { grade: '9.10', address: 'Adresă de test B', options: ['2024:130'] }
  ];
  assert.equal((await request('/api/profile', 'PUT', profiles[0])).status, 401);
  const cookies = [];
  const accountIds = [];
  for (const name of ['profile-a', 'profile-b']) {
    const registration = await request('/api/register', 'POST', {
      email: name + '@example.test', password: randomBytes(22).toString('hex')
    });
    assert.equal(registration.status, 201);
    cookies.push(registration.headers.get('set-cookie').split(';')[0]);
    accountIds.push((await registration.json()).user.id);
  }
  for (const [index, profile] of profiles.entries()) {
    const saved = await request('/api/profile', 'PUT', { ...profile, id: accountIds[1 - index] }, cookies[index]);
    assert.equal(saved.status, 200);
    assert.equal((await saved.json()).user.id, accountIds[index]);
  }
  for (const [index, profile] of profiles.entries()) {
    const { user } = await (await request('/api/session', 'GET', undefined, cookies[index])).json();
    assert.deepEqual({ grade: user.grade, address: user.address, options: user.options }, profile);
  }
});

test('reserves administrator addresses before invitation issuance', async () => {
  const password = randomBytes(22).toString('hex');
  for (const email of ['new-school@admin.example.test', process.env.P38_ADMIN_EMAIL]) {
    const registration = await request('/api/register', 'POST', { email, password });
    assert.equal(registration.status, 409);
    assert.equal(registration.headers.has('set-cookie'), false);
  }
});

test('moves the tracked bootstrap account and revokes its previous session', async () => {
  const oldCookie = await loginAsAdmin();
  const invitedEmail = 'independent@admin.example.test';
  const invitation = await request('/api/admin/invitations', 'POST', { email: invitedEmail }, oldCookie);
  const { code } = await invitation.json();
  const invited = await request('/api/admin/register', 'POST', {
    email: invitedEmail, code, password: randomBytes(22).toString('hex')
  });
  assert.equal(invited.status, 201);
  const invitedCookie = invited.headers.get('set-cookie').split(';')[0];
  const { user: previous } = await (await request('/api/session', 'GET', undefined, oldCookie)).json();
  const email = 'new-bootstrap@example.test';
  const password = randomBytes(22).toString('hex');
  process.env.ADMIN_EMAIL = email;
  process.env.ADMIN_PASSWORD = password;
  try {
    await app.close();
    app = undefined;
    await start();
    const current = await request('/api/admin/login', 'POST', { email, password });
    assert.equal(current.status, 200);
    assert.equal((await current.json()).user.id, previous.id);
    assert.equal((await request('/api/admin/catalog', 'GET', undefined, oldCookie)).status, 401);
    const oldLogin = await request('/api/admin/login', 'POST', {
      email: previous.email, password: adminPassword
    });
    assert.equal(oldLogin.status, 401);
    assert.equal((await request('/api/admin/catalog', 'GET', undefined, invitedCookie)).status, 200);
  } finally {
    delete process.env.ADMIN_EMAIL;
    delete process.env.ADMIN_PASSWORD;
  }
});

test('keeps the previous bootstrap administrator when the destination address is occupied', async () => {
  const adminCookie = await loginAsAdmin();
  const { user: previousAdmin } = await (await request('/api/session', 'GET', undefined, adminCookie)).json();
  const email = 'occupied-bootstrap@example.test';
  const password = randomBytes(22).toString('hex');
  const registration = await request('/api/register', 'POST', { email, password });
  assert.equal(registration.status, 201);
  const memberCookie = registration.headers.get('set-cookie').split(';')[0];
  const { user: existingMember } = await registration.json();
  assert.equal(existingMember.role, 'user');

  await app.close();
  app = undefined;
  process.env.ADMIN_EMAIL = email;
  process.env.ADMIN_PASSWORD = randomBytes(22).toString('hex');
  try {
    await assert.rejects(createApplication(), /P38 admin bootstrap address is already in use/);
  } finally {
    delete process.env.ADMIN_EMAIL;
    delete process.env.ADMIN_PASSWORD;
  }

  await start();
  assert.deepEqual((await (await request('/api/session', 'GET', undefined, adminCookie)).json()).user, previousAdmin);
  assert.deepEqual((await (await request('/api/session', 'GET', undefined, memberCookie)).json()).user, existingMember);
  const oldLogin = await loginAsAdmin();
  assert.equal((await request('/api/admin/catalog', 'GET', undefined, oldLogin)).status, 200);
});

test('upgrades an existing database only after identifying its bootstrap administrator', async () => {
  const oldCookie = await loginAsAdmin();
  const { user: previous } = await (await request('/api/session', 'GET', undefined, oldCookie)).json();
  await app.close();
  app = undefined;
  await pool.query(`
    DROP TABLE "${schema}".p38_bootstrap_admin;
    ALTER TABLE "${schema}".p38_address_cache DROP COLUMN expires_at;
    DELETE FROM "${schema}".p38_migrations WHERE version=6
  `);
  process.env.P38_DEPLOYMENT = 'production';
  process.env.ADMIN_EMAIL = 'replacement@example.test';
  process.env.ADMIN_PASSWORD = randomBytes(22).toString('hex');
  process.env.P38_RESET_SMTP_URL = 'smtp://mailpit:1025';
  process.env.P38_RESET_FROM = 'test@example.test';
  try {
    await assert.rejects(createApplication(), /requires P38_PREVIOUS_BOOTSTRAP_EMAIL/);
    process.env.P38_PREVIOUS_BOOTSTRAP_EMAIL = previous.email;
    await start();
    const login = await request('/api/admin/login', 'POST', {
      email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD
    });
    assert.equal(login.status, 200);
    assert.equal((await login.json()).user.id, previous.id);
    assert.equal((await request('/api/admin/catalog', 'GET', undefined, oldCookie)).status, 401);
  } finally {
    for (const key of ['P38_DEPLOYMENT', 'ADMIN_EMAIL', 'ADMIN_PASSWORD', 'P38_RESET_SMTP_URL',
      'P38_RESET_FROM', 'P38_PREVIOUS_BOOTSTRAP_EMAIL']) delete process.env[key];
  }
});

test('gives geocoding a persistent quota separate from login', async () => {
  const body = { address: 'Sibiu' };
  const responses = await Promise.all(Array.from({ length: 30 }, () => request('/api/geocode', 'POST', body)));
  assert.ok(responses.every(response => response.status === 200));
  await app.close();
  app = undefined;
  await start();
  const blocked = await request('/api/geocode', 'POST', body);
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get('retry-after')) > 0);
  await loginAsAdmin();
});

test('expires cached coordinates and bounds concurrent cache writes', async () => {
  const cache = `"${schema}".p38_address_cache`;
  const address = 'Sibiu';
  const first = await request('/api/geocode', 'POST', { address });
  assert.equal(first.status, 200);
  const { location } = await first.json();
  assert.ok(location);
  await pool.query(`UPDATE ${cache} SET expires_at = now() - interval '1 minute', latitude = 0`);
  const refreshed = await request('/api/geocode', 'POST', { address });
  assert.deepEqual((await refreshed.json()).location, location);
  await pool.query(`INSERT INTO ${cache} (key, latitude, longitude, precision, expires_at)
    SELECT 'fixture-' || id, 0, 0, 'locality', now() + interval '1 hour' FROM generate_series(1, 9999) id`);
  const responses = await Promise.all(['Alba, Sibiu', 'Centru, Sibiu'].map(address =>
    request('/api/geocode', 'POST', { address })));
  assert.ok(responses.every(response => response.status === 200));
  assert.ok((await Promise.all(responses.map(response => response.json()))).every(result => result.matched));
  const { rows: [total] } = await pool.query(`SELECT count(*)::int AS count FROM ${cache}`);
  assert.equal(total.count, 10_000);
});
