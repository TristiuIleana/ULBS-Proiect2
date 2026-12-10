import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const screens = [
  'P38-pub-catalog.html', 'P38-pub-school-detail.html', 'P38-pub-simulator.html',
  'P38-pub-guide.html', 'P38-pub-account.html', 'P38-adm-login.html',
  'P38-adm-averages.html', 'P38-adm-schools.html'
];
const read = name => readFile(new URL('./mocks/' + name, import.meta.url), 'utf8');

test('all eight screens have their own document and direct preview links', async () => {
  const index = await read('preview-grid.html').catch(() => '');
  assert.ok(index, 'the preview index is missing');
  for (const screen of screens) {
    assert.ok(index.includes(`href="${screen}"`), screen);
    const markup = await read(screen);
    assert.match(markup, /<html lang="ro">/);
    assert.equal([...markup.matchAll(/<h1\b/g)].length, 1, screen);
  }
});

test('annual import updates only the selected year and preserves manual mappings', async () => {
  const { mergeAnnualImport, prepareAnnualImport } = await import('./mocks/annual-import.mjs');
  const school = { id: 'school', name: 'Liceu', address: 'Sibiu', latitude: null, longitude: null };
  const old = { year: 2025, code: '101', schoolId: school.id, name: 'Filologie',
    seats: 26, cutoff: '8.40', seriesId: 'original', comparable: true };
  const newer = { ...old, year: 2026, seriesId: 'manual', comparable: false, manualMapping: true };
  const catalog = { years: [2025, 2026], schools: [school], offerings: [old, newer] };
  const input = { ...catalog, offerings: [{ ...old, cutoff: '9.00' },
    { ...old, year: 2026, cutoff: '8.41', seats: 0, seriesId: 'imported', comparable: true }] };
  const prepared = prepareAnnualImport(input, 2026, catalog);
  assert.deepEqual([prepared.added, prepared.updated], [0, 1]);
  assert.deepEqual(mergeAnnualImport(catalog, prepared).offerings, [
    old, { ...newer, cutoff: '8.41', seats: 0 }
  ]);
  assert.throws(() => prepareAnnualImport({ ...input, offerings: [newer, newer] }, 2026, catalog), /duplicat/i);
});
