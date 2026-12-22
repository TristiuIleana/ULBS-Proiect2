const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { test } = require('node:test');
const { catalogSchema, offeringDetailsSchema, schoolEditSchema } = require('../../dist/domain');
const { createApplication } = require('../../dist/main');

test('catalog validators reject NUL before data is sent to PostgreSQL', () => {
  const invalid = 'text' + String.fromCharCode(0);
  const school = { id: 'test-school', name: 'Liceu', address: 'Sibiu', latitude: null, longitude: null };
  const details = { name: 'Profil', language: 'română', seriesId: 'test-series', comparable: true };
  const offering = { ...details, year: 2027, code: '101', schoolId: school.id, profile: '', seats: null, cutoff: null };
  assert.equal(schoolEditSchema.safeParse({ ...school, name: invalid }).success, false);
  assert.equal(offeringDetailsSchema.safeParse({ ...details, seriesId: invalid }).success, false);
  assert.equal(catalogSchema.safeParse({
    years: [2027], schools: [school], offerings: [offering], sources: [], warnings: [invalid]
  }).success, false);
});

test('production validates credentials before opening a database connection', async () => {
  const keys = ['P38_DEPLOYMENT', 'DATABASE_URL', 'ADMIN_EMAIL', 'ADMIN_PASSWORD', 'P38_RESET_SMTP_URL', 'P38_RESET_FROM'];
  const previous = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  try {
    for (const key of keys) delete process.env[key];
    process.env.P38_DEPLOYMENT = 'production';
    await assert.rejects(createApplication(), /P38 admin bootstrap/);
    process.env.ADMIN_EMAIL = 'bootstrap@example.test';
    process.env.ADMIN_PASSWORD = ' '.repeat(12);
    await assert.rejects(createApplication(), /P38 admin bootstrap/);
    process.env.ADMIN_PASSWORD = randomBytes(22).toString('hex');
    await assert.rejects(createApplication(), /P38 password recovery/);
    process.env.P38_RESET_FROM = 'test@example.test';
    process.env.P38_RESET_SMTP_URL = 'https://example.test';
    await assert.rejects(createApplication(), /P38 password recovery/);
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
