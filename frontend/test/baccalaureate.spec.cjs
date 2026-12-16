const { expect, test } = require('@playwright/test');

const known = {
  year: 2026, code: '101', seriesId: 'known', schoolId: 'school-a',
  name: 'Matematică-Informatică', profile: 'Real', language: 'română', seats: 24,
  cutoff: '8.40', comparable: true,
  baccalaureate: {
    compulsory: 'Matematică', electives: ['Fizică', 'Chimie', 'Biologie', 'Informatică'],
    note: 'Reper orientativ. Consultă metodologia pentru anul în care vei susține examenul.'
  }
};
const unmapped = {
  ...known, code: '102', seriesId: 'unmapped', name: 'Specializare fără mapare', profile: 'Alt profil',
  baccalaureate: { compulsory: null, electives: [], note: known.baccalaureate.note }
};

test('afișează probele orientative și fallbackul în catalog, comparare și detaliile ofertei', async ({ page }) => {
  const offerings = [known, unmapped];
  await page.route('**/api/catalog', route => route.fulfill({ json: {
    years: [2026], offerings,
    schools: [
      { id: 'school-a', name: 'Liceul A', address: '', latitude: null, longitude: null },
      { id: 'school-b', name: 'Liceul B', address: '', latitude: null, longitude: null }
    ]
  } }));
  await page.route('**/api/session', route => route.fulfill({ json: { user: null } }));
  await page.route('**/api/explore?*', route => route.fulfill({ json: {
    series: offerings.map(latest => ({
      id: latest.seriesId, latest, latestCutoff: latest.cutoff, cutoffYear: latest.year, trend: null,
      history: [{ ...latest, margin: '0' }]
    }))
  } }));

  async function checkSubjects(knownOffer, unmappedOffer) {
    await knownOffer.getByText('Materii Bacalaureat', { exact: true }).click();
    await expect(knownOffer.getByText('Proba obligatorie a profilului: Matematică')).toBeVisible();
    await expect(knownOffer.getByText('Proba la alegere a profilului și specializării: Fizică, Chimie, Biologie, Informatică')).toBeVisible();
    await expect(knownOffer.getByText(/reper orientativ/i)).toBeVisible();
    await unmappedOffer.getByText('Materii Bacalaureat', { exact: true }).click();
    await expect(unmappedOffer.getByText('Materiile nu sunt disponibile pentru acest profil.')).toBeVisible();
    await expect(unmappedOffer.getByText(/consultă metodologia/i)).toBeVisible();
    await expect(unmappedOffer.getByText(/proba obligatorie/i)).toHaveCount(0);
  }

  await page.goto('/');
  await checkSubjects(
    page.getByRole('article').filter({ hasText: known.name }),
    page.getByRole('article').filter({ hasText: unmapped.name })
  );
  const comparison = page.locator('.comparison-panel');
  await checkSubjects(
    comparison.locator('.comparison-offer').filter({ hasText: known.name }),
    comparison.locator('.comparison-offer').filter({ hasText: unmapped.name })
  );
  await page.getByRole('article').filter({ hasText: known.name }).getByRole('link', { name: 'Liceul A' }).click();
  await checkSubjects(
    page.getByRole('row').filter({ hasText: known.name }),
    page.getByRole('row').filter({ hasText: unmapped.name })
  );
});
