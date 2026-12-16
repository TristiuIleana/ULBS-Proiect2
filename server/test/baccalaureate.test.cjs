const assert = require('node:assert/strict');
const { test } = require('node:test');
const { baccalaureateSubjects } = require('../../dist/baccalaureate');

test('maps all five catalog profiles to their written Bacalaureat subjects', () => {
  const cases = [
    ['Teoretică', 'Real', 'Matematică', ['Fizică', 'Chimie', 'Biologie', 'Informatică']],
    ['Teoretică', 'Umanist', 'Istorie', ['Geografie', 'Logică și argumentare', 'Psihologie', 'Economie', 'Sociologie', 'Filosofie']],
    ['Tehnologică', 'Servicii', 'Matematică', ['Geografie', 'Logică și argumentare', 'Psihologie', 'Economie']],
    ['Tehnologică', 'Tehnic', 'Matematică', ['Fizică', 'Chimie', 'Biologie']],
    ['  TEHNOLOGICA ', 'Resurse naturale  şi protecţia mediului', 'Matematică', ['Fizică', 'Chimie', 'Biologie']]
  ];
  for (const [track, profile, compulsory, electives] of cases) {
    const result = baccalaureateSubjects({ track, profile });
    assert.equal(result.compulsory, compulsory, profile);
    assert.deepEqual(result.electives, electives, profile);
    assert.match(result.note, /reper orientativ/i);
  }
});

test('returns an orientative fallback for unmapped or missing catalog fields and accepts configured rules', () => {
  for (const input of [{ track: 'Vocațională', profile: 'Real' }, { track: '', profile: 'Real' }, {}]) {
    const result = baccalaureateSubjects(input);
    assert.equal(result.compulsory, null);
    assert.deepEqual(result.electives, []);
    assert.match(result.note, /metodologia/i);
  }
  const custom = [{ track: 'Vocațională', profile: 'Arte', compulsory: 'Istorie', electives: ['Geografie'] }];
  const result = baccalaureateSubjects({ track: 'vocationala', profile: 'arte' }, custom);
  assert.equal(result.compulsory, 'Istorie');
  assert.deepEqual(result.electives, ['Geografie']);
});
