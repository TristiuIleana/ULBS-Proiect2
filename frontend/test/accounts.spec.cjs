const { expect, test } = require('@playwright/test');
const { randomBytes } = require('node:crypto');

const email = 'elev@example.test';
const adminEmail = 'bootstrap@admin.example.test';
const code = randomBytes(32).toString('hex');
const password = () => randomBytes(22).toString('hex');

test.beforeEach(async ({ page }) => {
  await page.route('**/api/catalog', route => route.fulfill({ json: { schools: [], offerings: [], years: [] } }));
  await page.route('**/api/session', route => route.fulfill({ json: { user: null } }));
});

test('completează e-mailul Admin și păstrează formularul de invitație separat', async ({ page }) => {
  await page.route('**/api/admin/login-hint', route => route.fulfill({ json: { email: adminEmail } }));
  await page.goto('/administrare/autentificare');
  const username = page.getByLabel('E-mail');
  const field = page.getByLabel('Parolă', { exact: true });
  await expect(username).toHaveValue(adminEmail);
  await expect(username).toHaveAttribute('autocomplete', 'username');
  await expect(field).toHaveAttribute('autocomplete', 'current-password');
  await expect(field).toHaveValue('');
  await username.fill(email);
  await expect(username).toHaveValue(email);
  await page.getByRole('button', { name: 'Creează cont', exact: true }).click();
  await expect(username).toHaveValue('');
  await expect(field).toHaveAttribute('autocomplete', 'new-password');
  await expect(page.getByLabel('Cod de invitație')).toBeVisible();
});

test('cere codul de resetare și setează o parolă nouă din cont', async ({ page }) => {
  const newPassword = password();
  await page.route('**/api/password-reset/request', route => route.fulfill({
    status: 202, json: { accepted: true }
  }));
  await page.route('**/api/password-reset/confirm', route => route.fulfill({ status: 204 }));
  await page.goto('/cont');
  await page.getByRole('button', { name: 'Ai uitat parola?' }).click();
  await page.getByLabel('E-mail').fill(email);
  const [resetRequest] = await Promise.all([
    page.waitForRequest('**/api/password-reset/request', { timeout: 5000 }),
    page.getByRole('button', { name: 'Trimite codul' }).click()
  ]);
  expect(resetRequest.method()).toBe('POST');
  expect(resetRequest.postDataJSON()).toEqual({ email });
  await page.getByLabel('Cod de resetare').fill(code);
  await page.getByLabel('Parola nouă', { exact: true }).fill(newPassword);
  await page.getByLabel('Confirmă parola nouă').fill(newPassword);
  const [confirmation] = await Promise.all([
    page.waitForRequest('**/api/password-reset/confirm', { timeout: 5000 }),
    page.getByRole('button', { name: 'Resetează parola' }).click()
  ]);
  expect(confirmation.method()).toBe('POST');
  expect(confirmation.postDataJSON()).toEqual({ email, code, password: newPassword });
  await expect(page.getByText('Parola a fost resetată.', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Intră în cont' })).toBeVisible();
});

test('schimbă parola dintr-o sesiune activă', async ({ page }) => {
  const currentPassword = password();
  const newPassword = password();
  await page.route('**/api/session', route => route.fulfill({
    json: { user: { id: 'test', email, role: 'user', grade: null, address: '', options: [] } }
  }));
  await page.route('**/api/password-change', route => route.fulfill({ status: 204 }));
  await page.goto('/cont');
  await page.getByRole('button', { name: 'Schimbă parola', exact: true }).click();
  await page.getByLabel('Parola actuală').fill(currentPassword);
  await page.getByLabel('Parola nouă', { exact: true }).fill(newPassword);
  await page.getByLabel('Confirmă parola nouă').fill(password());
  await page.getByRole('button', { name: 'Salvează parola' }).click();
  await expect(page.getByText('Parolele noi nu coincid.')).toBeVisible();
  await page.getByLabel('Confirmă parola nouă').fill(newPassword);
  const [changeRequest] = await Promise.all([
    page.waitForRequest('**/api/password-change', { timeout: 5000 }),
    page.getByRole('button', { name: 'Salvează parola' }).click()
  ]);
  expect(changeRequest.method()).toBe('POST');
  expect(changeRequest.postDataJSON()).toEqual({ currentPassword, password: newPassword });
  await expect(page.getByText('Parola a fost schimbată.', { exact: false })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Sesiunea ta' })).toBeVisible();
});
