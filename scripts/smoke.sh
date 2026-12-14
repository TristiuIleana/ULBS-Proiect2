#!/usr/bin/env bash
set -euo pipefail

base_url=${1:-${BASE_URL:-http://localhost:17173}}
base_url=${base_url%/}
response_file=$(mktemp)
trap 'rm -f -- "$response_file"' EXIT

expect_status() {
  local path=$1 expected=$2 actual
  shift 2
  if ! actual=$(curl --silent --show-error --connect-timeout 5 --max-time 8 \
      --output "$response_file" --write-out '%{http_code}' "$@" -- "${base_url}${path}"); then
    printf 'Request failed for %s%s (HTTP %s)\n' "$base_url" "$path" "${actual:-unknown}" >&2
    exit 1
  fi
  if [[ $actual != "$expected" ]]; then
    printf '%s%s returned HTTP %s, expected %s\n' "$base_url" "$path" "$actual" "$expected" >&2
    exit 1
  fi
}

check_json() {
  node --input-type=module - "$response_file" "$1" <<'NODE'
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const [file, route] = process.argv.slice(2);
let body;
try {
  body = JSON.parse(readFileSync(file, 'utf8'));
} catch {
  throw new Error(`Invalid JSON at ${route}`);
}

if (route === '/api/health') {
  assert.ok(body?.status === 'ok', 'PostgreSQL health status is not ok');
}
if (route === '/api/catalog') {
  assert.ok(Array.isArray(body?.years) && body.years.length >= 3, 'Catalog must include at least three years');
  assert.ok(Array.isArray(body?.schools) && body.schools.length > 0, 'Catalog has no schools');
  assert.ok(Array.isArray(body?.offerings) && body.offerings.length > 0, 'Catalog has no offerings');
}
if (route === '/api/guide') {
  assert.ok(typeof body?.title === 'string' && body.title.trim().length > 0, 'Guide title is missing');
}
if (route === '/api/admin/login-hint') {
  assert.deepEqual(Object.keys(body), ['email'], 'Admin login hint must contain only the e-mail field');
  assert.ok(body.email === null || typeof body.email === 'string', 'Admin login hint has an invalid value');
}
NODE
}

expect_status /api/health 200 --retry 10 --retry-connrefused --retry-max-time 30 --retry-delay 2
check_json /api/health
printf 'OK /api/health\n'

expect_status / 200
if ! grep -Eq '<div[^>]*id="root"' "$response_file"; then
  printf 'GET %s/ did not return the application HTML\n' "$base_url" >&2
  exit 1
fi
printf 'OK /\n'

asset_path=$(node --input-type=module - "$response_file" <<'NODE'
import { readFileSync } from 'node:fs';
const html = readFileSync(process.argv[2], 'utf8');
const path = html.match(/<script[^>]+src="(\/assets\/[^"]+\.js)"/)?.[1];
if (!path) throw new Error('JavaScript entry point missing from the application HTML');
console.log(path);
NODE
)
expect_status "$asset_path" 200
printf 'OK frontend JavaScript\n'

expect_status /simulator 200
if ! grep -Eq '<div[^>]*id="root"' "$response_file"; then
  printf 'GET %s/simulator did not return the application HTML\n' "$base_url" >&2
  exit 1
fi
printf 'OK /simulator\n'

for page_path in /cont /administrare/autentificare /administrare /administrare/licee; do
  expect_status "$page_path" 200
  if ! grep -Eq '<div[^>]*id="root"' "$response_file"; then
    printf 'GET %s%s did not return the application HTML\n' "$base_url" "$page_path" >&2
    exit 1
  fi
  printf 'OK %s\n' "$page_path"
done

expect_status /api/admin/login-hint 200
check_json /api/admin/login-hint
printf 'OK /api/admin/login-hint\n'

for password_path in /api/password-reset/request /api/password-reset/confirm /api/password-change; do
  expect_status "$password_path" 400 --header 'Content-Type: application/json' --data '{}'
  printf 'OK %s validates input\n' "$password_path"
done

expect_status /api/admin/catalog 401
printf 'OK /api/admin/catalog requires authentication\n'

expect_status /api/catalog 200
check_json /api/catalog
printf 'OK /api/catalog\n'

expect_status /api/guide 200
check_json /api/guide
printf 'OK /api/guide\n'

expect_status /api/smoke-missing-route 404
printf 'OK missing API route returns 404\n'
