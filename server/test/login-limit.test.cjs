const assert = require('node:assert/strict');
const { test } = require('node:test');
const { LoginLimit } = require('../../dist/login-limit');

test('allows another login attempt when its fixed window expires', () => {
  const limit = new LoginLimit();
  const client = '192.0.2.1';
  const minute = 60_000;

  for (let count = 0; count < 10; count++) {
    assert.equal(limit.retryAfter(client, 0), 0);
  }
  assert.equal(limit.retryAfter(client, 0), 15 * 60);
  assert.equal(limit.retryAfter(client, 15 * minute - 1), 1);
  assert.equal(limit.retryAfter(client, 15 * minute), 0);
});
