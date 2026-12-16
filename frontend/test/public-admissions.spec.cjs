const { expect, test } = require('@playwright/test');

const schools = [
  { id: 'alpha', name: 'Liceul Alfa', address: 'Sibiu', latitude: 45.79, longitude: 24.15 },
  { id: 'beta', name: 'Colegiul Național Beta de Științe și Tehnologie', address: 'Sibiu', latitude: 45.95, longitude: 24.47 }
];
const betaName = schools[1].name;
const years = [2024, 2025, 2026];
const series = [
  ['1', 'alpha', 'Matematică-informatică', '9.45'],
  ['2', 'beta', 'Științe sociale', '9.12'],
  ['3', 'alpha', 'Științe ale naturii', '8.75'],
  ['4', 'alpha', 'Filologie', '8.43'],
  ['5', 'beta', 'Economic', '8.01'],
  ['6', 'alpha', 'Comerț', '7.90'],
  ['7', 'alpha', 'Turism', null]
].map(([id, schoolId, name, cutoff]) => {
  const latest = {
    year: 2026, code: id, schoolId, name, cutoff, seriesId: id,
    profile: 'Real', language: 'Limba română', seats: 26, comparable: true,
    baccalaureate: {
      common: 'Limba și literatura română', motherTongue: null,
      compulsory: 'Matematică', electives: ['Informatică'], note: 'Reper orientativ.'
    }
  };
  return {
    id, latest, latestCutoff: cutoff, cutoffYear: cutoff === null ? null : 2026, trend: null,
    history: [{ ...latest, margin: null }]
  };
});

test.beforeEach(async ({ page }) => {
  await page.route('**/api/catalog', route => route.fulfill({
    json: { schools, years, offerings: series.map(({ latest }) => latest) }
  }));
  await page.route('**/api/session', route => route.fulfill({ json: { user: null } }));
  await page.route('**/api/explore?*', route => route.fulfill({ json: { series } }));
});

test('păstrează ordinea pragurilor și activează marcajul liceului selectat', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const results = page.getByRole('region', { name: 'Specializări' });
  const titles = results.getByRole('heading', { level: 3 });
  await expect(titles).toHaveText(series.map(item => item.latest.name));

  await page.getByLabel('Liceu', { exact: true }).selectOption('beta');
  await expect(titles).toHaveText(['Științe sociale', 'Economic']);
  const map = page.getByLabel('Hartă cu liceele din județul Sibiu');
  const tooltip = map.locator('.leaflet-tooltip');
  await expect(tooltip).toHaveText(betaName);
  const mapBounds = await map.boundingBox();
  const tooltipBounds = await tooltip.boundingBox();
  expect(tooltipBounds.x).toBeGreaterThanOrEqual(mapBounds.x);
  expect(tooltipBounds.x + tooltipBounds.width).toBeLessThanOrEqual(mapBounds.x + mapBounds.width);
  expect(tooltipBounds.y).toBeGreaterThanOrEqual(mapBounds.y);
  expect(tooltipBounds.y + tooltipBounds.height).toBeLessThanOrEqual(mapBounds.y + mapBounds.height);
  const marker = map.getByRole('button', { name: betaName });
  await expect(marker).toBeVisible();
  await expect(marker).toHaveAttribute('aria-current', 'true');
  await marker.press('Enter');
  await expect(page).toHaveURL(/\/liceu\/beta$/);
  await expect(page.getByRole('heading', { name: betaName })).toBeVisible();
});

test('actualizează comparația și afișează toate ofertele liceului ales', async ({ page }) => {
  await page.goto('/');
  const columns = page.locator('.comparison-school');
  const firstOffers = columns.first().locator('.comparison-offer > span:first-child');
  const secondOffers = columns.last().locator('.comparison-offer > span:first-child');
  await expect(firstOffers).toHaveText(['Matematică-informatică', 'Științe ale naturii', 'Filologie', 'Comerț', 'Turism']);
  await expect(secondOffers).toHaveText(['Științe sociale', 'Economic']);

  await page.getByLabel('Primul liceu').selectOption('beta');
  await expect(columns.first().getByRole('heading')).toHaveText(betaName);
  await expect(firstOffers).toHaveText(['Științe sociale', 'Economic']);
  await page.getByLabel('Al doilea liceu').selectOption('alpha');
  await expect(secondOffers).toHaveText(['Matematică-informatică', 'Științe ale naturii', 'Filologie', 'Comerț', 'Turism']);
  await expect(firstOffers).toHaveText(['Științe sociale', 'Economic']);
});

test('afișează lipsa garanției și limitele lângă estimarea din simulator', async ({ page }) => {
  await page.route('**/api/simulator', route => route.fulfill({ json: {
    risky: true,
    years: years.map(year => ({
      year, status: 'below', position: null, seriesId: null, margin: null, earlierUnknown: false, risky: true
    }))
  } }));
  await page.goto('/');
  await page.getByRole('article').first().getByRole('button', { name: /în simulator/i }).click();
  await page.getByRole('link', { name: 'Simulator', exact: true }).click();
  await page.getByRole('button', { name: 'Simulează', exact: true }).click();

  await expect(page.getByRole('table').getByRole('row')).toHaveCount(4);
  await expect(page.getByText('Rezultatele nu garantează admiterea.', { exact: false })).toBeVisible();
  await expect(page.getByText(/numărul de locuri, metodologia, departajarea.*pandemie/i)).toBeVisible();
  await expect(page.getByText(/^Listă riscantă:/)).toBeVisible();
});
