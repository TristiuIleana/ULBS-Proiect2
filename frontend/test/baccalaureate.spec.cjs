const { expect, test } = require('@playwright/test');

const known = {
  year: 2026, code: '101', seriesId: 'known', schoolId: 'school-a',
  name: 'Matematică-Informatică', profile: 'Real', language: 'română', bilingual: 'Limba engleză', seats: 24,
  cutoff: '8.40', comparable: true,
  baccalaureate: {
    common: 'Limba și literatura română', motherTongue: null,
    compulsory: 'Matematică', electives: ['Fizică', 'Chimie', 'Biologie', 'Informatică'],
    note: 'Reper orientativ. Consultă metodologia pentru anul în care vei susține examenul.'
  }
};
const german = {
  ...known, code: '103', seriesId: 'german', name: 'Filologie', profile: 'Umanist', language: 'Limba germană', bilingual: '',
  baccalaureate: { ...known.baccalaureate, motherTongue: 'Limba și literatura germană', compulsory: 'Istorie', electives: ['Geografie'] }
};
const unmapped = {
  ...known, code: '102', seriesId: 'unmapped', name: 'Specializare fără mapare', profile: 'Alt profil', language: 'Limba maghiară',
  baccalaureate: { ...known.baccalaureate, motherTongue: 'Limba și literatura maghiară', compulsory: null, electives: [] }
};

test('afișează probele orientative și fallbackul în catalog, comparare și detaliile ofertei', async ({ page }) => {
  const offerings = [known, german, unmapped];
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

  async function checkSubjects(findOffer) {
    for (const offer of offerings) {
      const card = findOffer(offer);
      await card.getByText('Materii Bacalaureat', { exact: true }).click();
      await expect(card.getByText('Limba și literatura română', { exact: true })).toBeVisible();
      await expect(card.getByText(/reper orientativ/i)).toBeVisible();
      await expect(card.getByRole('link', { name: 'Bacalaureat pe edu.ro' })).toHaveAttribute('href', 'https://www.edu.ro/bacalaureat');
      if (offer.baccalaureate.motherTongue) {
        await expect(card.getByText(offer.baccalaureate.motherTongue, { exact: true })).toBeVisible();
      } else {
        await expect(card.getByText('Proba obligatorie la limba maternă')).toHaveCount(0);
      }
      if (offer.baccalaureate.compulsory) {
        await expect(card.getByText(offer.baccalaureate.compulsory, { exact: true })).toBeVisible();
        await expect(card.getByText(offer.baccalaureate.electives.join(', '), { exact: true })).toBeVisible();
      } else {
        await expect(card.getByText('Materiile nu sunt disponibile pentru acest profil.')).toBeVisible();
        await expect(card.getByText('Proba obligatorie a profilului', { exact: true })).toHaveCount(0);
      }
    }
  }

  await page.goto('/');
  await checkSubjects(offer => page.getByRole('article').filter({ hasText: offer.name }));
  const comparison = page.locator('.comparison-panel');
  await checkSubjects(offer => comparison.locator('.comparison-offer').filter({ hasText: offer.name }));
  await page.getByRole('article').filter({ hasText: known.name }).getByRole('link', { name: 'Liceul A' }).click();
  await checkSubjects(offer => page.getByRole('row').filter({ hasText: offer.name }));
});
