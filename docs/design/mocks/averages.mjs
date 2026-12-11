import { drawOptions, escapeText, get, normalize, status } from './common.mjs';
import { cutoffValue, mergeAnnualImport, offeringKey, prepareAnnualImport } from './annual-import.mjs';
import { loadAdminCatalog, saveAdminCatalog } from './admin-data.mjs';

const message = get('catalog-status');
const filters = { school: get('filter-school'), year: get('filter-year'), search: get('filter-search') };
const rows = get('annual-rows');
const yearDialog = get('year-dialog');
const importDialog = get('import-dialog');
const yearForm = get('year-form');
const importForm = get('import-form');
const importMessage = get('import-status');
const preview = get('import-preview');
const apply = get('apply-import');
let catalog;
let editKey;
let prepared;
let importVersion = 0;

function renderFilters() {
  const sortedSchools = [...catalog.schools].sort((a, b) => a.name.localeCompare(b.name, 'ro'));
  drawOptions(filters.school, [['', 'Toate liceele'], ...sortedSchools.map(school => [school.id, school.name])], filters.school.value);
  const years = [...catalog.years].reverse().map(year => [year, year]);
  drawOptions(filters.year, [['', 'Toți anii'], ...years], filters.year.value);
  drawOptions(importForm.elements.year, years, filters.year.value);
}

function renderRows() {
  const schools = new Map(catalog.schools.map(school => [school.id, school.name]));
  const terms = normalize(filters.search.value).split(' ').filter(Boolean);
  const entries = catalog.offerings.filter(row => {
    const matchesSchool = !filters.school.value || row.schoolId === filters.school.value;
    const matchesYear = !filters.year.value || row.year === Number(filters.year.value);
    const searchable = normalize([schools.get(row.schoolId), row.name, row.code].join(' '));
    return matchesSchool && matchesYear && terms.every(term => searchable.includes(term));
  }).sort((a, b) => b.year - a.year || Number(a.code) - Number(b.code));
  get('annual-count').textContent = entries.length + ' din ' + catalog.offerings.length + ' oferte';
  rows.innerHTML = entries.length ? entries.map(row => {
    const key = offeringKey(row);
    const label = escapeText(row.year + ' · ' + row.code + ' · ' + row.name);
    const grade = escapeText(row.cutoff?.replace('.', ',') ?? '');
    const seats = escapeText(row.seats);
    const cells = key === editKey ?
      '<td><input aria-label="Ultima medie · ' + label + '" name="cutoff" inputmode="decimal" maxlength="8" value="' + grade + '"></td>' +
      '<td><input aria-label="Locuri · ' + label + '" name="seats" type="number" min="0" max="10000" value="' + seats + '"></td>' +
      '<td><div class="controls"><button class="primary" data-action="save">Salvează</button><button data-action="cancel">Anulează</button></div></td>' :
      '<td>' + (grade || '—') + '</td><td>' + (seats || '—') + '</td><td><button data-action="edit" aria-label="Editează · ' + label + '">Editează</button></td>';
    return '<tr data-key="' + escapeText(key) + '"><td>' + row.year + '</td><td>' + escapeText(row.code) +
      '</td><td class="school-cell">' + escapeText(schools.get(row.schoolId)) + '</td><td class="offering-cell">' +
      escapeText(row.name) + '</td>' + cells + '</tr>';
  }).join('') : '<tr><td class="empty-row" colspan="7">Nu există oferte pentru filtrele selectate.</td></tr>';
}

function renderHistory() {
  get('import-records').innerHTML = '<div class="settings-list">' + catalog.imports.map(record =>
    '<div><strong>' + escapeText(record.label) + '</strong> <span class="muted small">· ' +
    record.years.join(', ') + ' · ' + record.records + ' oferte</span>' +
    (record.warnings.length ? '<details><summary>' + record.warnings.length + ' mesaje</summary><ul>' +
      record.warnings.map(item => '<li>' + escapeText(item) + '</li>').join('') + '</ul></details>' : '') + '</div>'
  ).join('') + '</div>';
}

function refresh() {
  renderFilters();
  renderRows();
  renderHistory();
}

for (const control of Object.values(filters)) {
  control.addEventListener(control === filters.search ? 'input' : 'change', () => {
    editKey = undefined;
    renderRows();
  });
}

rows.addEventListener('click', event => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const tr = button.closest('[data-key]');
  const key = tr.dataset.key;
  const action = button.dataset.action;
  if (action === 'save') {
    try {
      const cutoff = cutoffValue(tr.querySelector('[name="cutoff"]').value);
      const field = tr.querySelector('[name="seats"]');
      if (!field.reportValidity()) return;
      const seats = field.value === '' ? null : field.valueAsNumber;
      const next = { ...catalog, offerings: catalog.offerings.map(row => offeringKey(row) === key ? { ...row, cutoff, seats } : row) };
      saveAdminCatalog(next);
      catalog = next;
      status(message, 'Oferta ' + key + ' a fost actualizată.');
    } catch (error) {
      status(message, error.message, true);
      return;
    }
  }
  editKey = action === 'edit' ? key : undefined;
  renderRows();
  const updated = [...rows.querySelectorAll('[data-key]')].find(row => row.dataset.key === key);
  updated?.querySelector(action === 'edit' ? 'input' : 'button')?.focus();
});

get('open-year').addEventListener('click', () => {
  status(get('year-status'), '');
  yearForm.elements.year.value = Math.min(2100, Math.max(...catalog.years) + 1);
  yearDialog.showModal();
});
get('open-import').addEventListener('click', () => {
  resetImport();
  renderFilters();
  importDialog.showModal();
});
for (const dialog of [yearDialog, importDialog]) {
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
}
yearForm.addEventListener('submit', event => {
  event.preventDefault();
  const year = yearForm.elements.year.valueAsNumber;
  const yearStatus = get('year-status');
  if (catalog.years.includes(year)) {
    status(yearStatus, 'Anul există deja în catalog.', true);
    return;
  }
  try {
    const next = { ...catalog, years: [...catalog.years, year].sort() };
    saveAdminCatalog(next);
    catalog = next;
    refresh();
    filters.year.value = year;
    renderRows();
    yearDialog.close();
    status(message, 'Anul ' + year + ' a fost adăugat. Poți importa oferta anuală.');
  } catch (error) {
    status(yearStatus, error.message, true);
  }
});

function resetImport() {
  importVersion++;
  prepared = undefined;
  preview.hidden = apply.hidden = true;
  status(importMessage, '');
}
importDialog.addEventListener('close', () => {
  importForm.reset();
  resetImport();
});
importForm.addEventListener('change', resetImport);
importForm.addEventListener('submit', async event => {
  event.preventDefault();
  resetImport();
  const version = importVersion;
  const file = importForm.elements.file.files[0];
  const year = Number(importForm.elements.year.value);
  status(importMessage, 'Se verifică fișierul…');
  try {
    if (!file?.size || file.size > 3900000) throw new Error('Alege un fișier JSON de până la 3,9 MB.');
    let json;
    try {
      json = JSON.parse(await file.text());
    } catch {
      throw new Error('Fișierul nu conține JSON valid.');
    }
    if (version !== importVersion) return;
    prepared = prepareAnnualImport(json, year, catalog);
    preview.textContent = prepared.added + ' oferte noi · ' + prepared.updated + ' actualizate · ' +
      prepared.unchanged + ' identice · ' + prepared.warnings.length + ' mesaje în raport';
    preview.hidden = apply.hidden = false;
    status(importMessage, 'Fișier verificat pentru ' + year + '.');
  } catch (error) {
    if (version === importVersion) status(importMessage, error.message, true);
  }
});
apply.addEventListener('click', () => {
  if (!prepared) return;
  try {
    const next = mergeAnnualImport(catalog, prepared);
    next.imports = [{ label: 'Import demonstrativ', years: [prepared.year],
      records: prepared.offerings.length, warnings: prepared.warnings }, ...catalog.imports];
    saveAdminCatalog(next);
    catalog = next;
    refresh();
    filters.year.value = prepared.year;
    renderRows();
    importDialog.close();
    status(message, 'Importul pentru ' + prepared.year + ' a fost aplicat.');
  } catch (error) {
    status(importMessage, error.message, true);
  }
});

try {
  catalog = await loadAdminCatalog();
  refresh();
  get('annual-panel').hidden = get('import-history').hidden = false;
  status(message, '');
} catch {
  status(message, 'Catalogul local nu a putut fi încărcat.', true);
}
const invitationDialog = get('invitation-dialog');
const invitationForm = get('invitation-form');
get('open-invitation').addEventListener('click', () => invitationDialog.showModal());
get('close-invitation').addEventListener('click', () => invitationDialog.close());
invitationForm.addEventListener('submit', event => {
  event.preventDefault();
  invitationForm.hidden = true;
  get('invitation-result').hidden = false;
});
invitationDialog.addEventListener('close', () => {
  invitationForm.reset();
  invitationForm.hidden = false;
  get('invitation-result').hidden = true;
});
