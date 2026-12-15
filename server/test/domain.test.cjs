const assert = require('node:assert/strict');
const { test } = require('node:test');
const { estimate, margin, normalizeAddress, distanceKm } = require('../../dist/domain');

const row = (year, seriesId, cutoff, comparable = true) => ({ year, seriesId, cutoff, comparable });

test('compares 8.40 against 8.399 using exact decimal arithmetic', () => {
  assert.equal(margin('8.40', '8.399'), '0.001');
  assert.equal(margin('8.399', '8.40'), '-0.001');
});

test('warns when options exceed the score in a historical year', () => {
  const rows = [row(2024, 'first', '8.50'), row(2024, 'second', '8.60'), row(2025, 'first', '8.399')];
  const result = estimate('8.40', ['first', 'second'], [2024, 2025], rows);
  assert.equal(result.risky, true);
  assert.deepEqual(result.years.map(({ risky }) => risky), [true, false]);
  assert.deepEqual(result.years.map(({ status, position }) => [status, position]), [
    ['below', null], ['above', 1]
  ]);
});

test('ties and missing comparable history have distinct uncertainty states', () => {
  const rows = [row(2024, 'first', '8.40'), row(2025, 'first', '7.00', false)];
  const result = estimate('8.40', ['first'], [2024, 2025], rows);
  assert.deepEqual(result.years.map(({ status }) => status), ['tie', 'unknown']);
  assert.deepEqual(result.years.map(({ risky }) => risky), [true, false]);
  assert.equal(result.risky, true);
});

test('keeps preference order and signals missing evidence before the first match', () => {
  const rows = [row(2024, 'second', '7.00'), row(2024, 'third', '6.00')];
  const result = estimate('8.40', ['first', 'second', 'third'], [2024], rows);
  assert.equal(result.years[0].position, 2);
  assert.equal(result.years[0].earlierUnknown, true);
  assert.equal(result.risky, false);
  assert.equal(estimate('8.40', ['third', 'second'], [2024], rows).years[0].seriesId, 'third');
});

test('normalizes local address lookup and measures zero distance at the same point', () => {
  assert.equal(normalizeAddress(' Str. Școlii, 2, Sibiu '), 'str scolii 2 sibiu');
  assert.equal(distanceKm(45.8, 24.15, 45.8, 24.15), 0);
  assert.equal(distanceKm(45.8, 24.15, 46.8, 24.15), 111.2);
});
