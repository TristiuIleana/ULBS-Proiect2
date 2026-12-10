import { drawOptions, get, normalize, status } from './common.mjs';
import { loadAdminCatalog, saveAdminCatalog } from './admin-data.mjs';
import { offeringKey } from './annual-import.mjs';
import { addPin, createMap } from './map.mjs';

const schoolForm = get('school-form');
const offeringForm = get('offering-form');
const schoolPicker = get('school-picker');
const offeringPicker = get('offering-picker');
const search = get('school-search');
const schoolMessage = get('school-status');
const offeringMessage = get('offering-status');
const coordinateMessage = get('coordinate-status');
const cancelSchool = get('cancel-school');
const cancelOffering = get('cancel-offering');
const addOffering = get('new-specialization');

let catalog;
let newSchool = false;
let newOffering = false;
let map;
let pins;

function renderSchoolList(selected = schoolPicker.value) {
  const needle = normalize(search.value);
  const schools = catalog.schools.filter(school =>
    normalize(school.name + ' ' + school.address).includes(needle)
  ).sort((a, b) => a.name.localeCompare(b.name, 'ro'));
  drawOptions(schoolPicker, schools.map(school => [school.id, school.name]), selected);
  schoolPicker.disabled = !schools.length;
}

function renderMap(school) {
  const hasCoordinates = school?.latitude != null && school?.longitude != null;
  coordinateMessage.textContent = hasCoordinates ?
    'Lat. ' + school.latitude.toLocaleString('ro', { maximumFractionDigits: 7 }) + ' · Long. ' +
    school.longitude.toLocaleString('ro', { maximumFractionDigits: 7 }) : 'Liceul selectat nu are coordonate salvate.';
  if (!map) return;
  pins.clearLayers();
  if (hasCoordinates) {
    const point = [school.latitude, school.longitude];
    addPin(pins, point, school.name);
    map.setView(point, 13, { animate: false });
  } else {
    map.setView([45.92, 24.28], 9, { animate: false });
  }
}

function renderMappingHistory(schoolId) {
  const history = get('mapping-history');
  history.className = 'settings-list';
  const entries = catalog.mappings.filter(row => row.schoolId === schoolId);
  if (!entries.length) {
    history.textContent = 'Nu sunt modificări manuale pentru acest liceu.';
    return;
  }
  history.replaceChildren(...entries.map(row => {
    const item = document.createElement('p');
    item.textContent = offeringKey(row) + ' · ' + row.previous + ' → ' + row.next +
      ' · ' + (row.comparable ? 'Comparabil' : 'Necomparabil');
    return item;
  }));
}

function renderOfferingForm() {
  const row = newOffering ? null : catalog.offerings.find(item => offeringKey(item) === offeringPicker.value);
  offeringForm.hidden = !row && !newOffering;
  cancelOffering.hidden = !newOffering;
  get('no-offerings').hidden = !offeringForm.hidden;
  offeringForm.reset();
  const fields = offeringForm.elements;
  fields.year.readOnly = fields.code.readOnly = !newOffering;
  fields.year.value = row?.year ?? catalog.years.at(-1);
  fields.code.value = row?.code ?? '';
  fields.name.value = row?.name ?? '';
  fields.language.value = row?.language ?? '';
  fields.seriesId.value = row?.seriesId ?? '';
  fields.comparable.checked = row?.comparable ?? false;
  status(offeringMessage, '');
}

function renderOfferings(schoolId, selected) {
  const rows = catalog.offerings.filter(row => row.schoolId === schoolId)
    .sort((a, b) => b.year - a.year || Number(a.code) - Number(b.code));
  drawOptions(offeringPicker, rows.map(row => [offeringKey(row), row.year + ' · ' + row.code + ' · ' + row.name]), selected);
  offeringPicker.disabled = !rows.length;
  addOffering.disabled = !schoolId || newSchool;
  renderOfferingForm();
  renderMappingHistory(schoolId);
}

function renderSchool() {
  const school = newSchool ? null : catalog.schools.find(item => item.id === schoolPicker.value);
  schoolForm.hidden = !school && !newSchool;
  cancelSchool.hidden = !newSchool;
  for (const key of ['name', 'address', 'latitude', 'longitude']) schoolForm.elements[key].value = school?.[key] ?? '';
  status(schoolMessage, '');
  renderMap(school);
  newOffering = false;
  renderOfferings(school?.id);
}

schoolPicker.addEventListener('change', () => {
  newSchool = false;
  renderSchool();
});
search.addEventListener('input', () => {
  newSchool = false;
  renderSchoolList();
  renderSchool();
});
get('new-school').addEventListener('click', () => {
  newSchool = true;
  renderSchool();
  schoolForm.elements.name.focus();
});
cancelSchool.addEventListener('click', () => {
  newSchool = false;
  renderSchool();
  get('new-school').focus();
});
schoolForm.addEventListener('submit', event => {
  event.preventDefault();
  const fields = schoolForm.elements;
  const latitude = fields.latitude.value === '' ? null : fields.latitude.valueAsNumber;
  const longitude = fields.longitude.value === '' ? null : fields.longitude.valueAsNumber;
  const name = fields.name.value.trim();
  const address = fields.address.value.trim();
  if (!name || !address) {
    status(schoolMessage, 'Completează denumirea și adresa liceului.', true);
    return;
  }
  if ((latitude === null) !== (longitude === null)) {
    status(schoolMessage, 'Completează ambele coordonate sau lasă ambele câmpuri goale.', true);
    return;
  }
  const school = { id: newSchool ? 'demo-' + crypto.randomUUID() : schoolPicker.value, name, address, latitude, longitude };
  const schools = newSchool ? [...catalog.schools, school] :
    catalog.schools.map(row => row.id === school.id ? { ...row, ...school } : row);
  try {
    const next = { ...catalog, schools };
    saveAdminCatalog(next);
    catalog = next;
    newSchool = false;
    search.value = '';
    renderSchoolList(school.id);
    renderSchool();
    status(schoolMessage, 'Liceul a fost salvat.');
  } catch (error) {
    status(schoolMessage, error.message, true);
  }
});

offeringPicker.addEventListener('change', () => {
  newOffering = false;
  renderOfferingForm();
});
addOffering.addEventListener('click', () => {
  newOffering = true;
  renderOfferingForm();
  offeringForm.elements.year.focus();
});
cancelOffering.addEventListener('click', () => {
  newOffering = false;
  renderOfferingForm();
  addOffering.focus();
});
offeringForm.addEventListener('submit', event => {
  event.preventDefault();
  const fields = offeringForm.elements;
  const year = fields.year.valueAsNumber;
  const code = fields.code.value;
  const schoolId = schoolPicker.value;
  const name = fields.name.value.trim();
  const language = fields.language.value.trim();
  const seriesId = fields.seriesId.value.trim() || year + ':' + code;
  const comparable = fields.comparable.checked;
  const key = year + ':' + code;
  const current = catalog.offerings.find(row => offeringKey(row) === key);
  if (!catalog.years.includes(year)) {
    status(offeringMessage, 'Adaugă mai întâi anul în Medii și locuri.', true);
    return;
  }
  if (!name || !language || (newOffering && current)) {
    status(offeringMessage, current && newOffering ? 'Codul există deja în anul ales.' : 'Completează specializarea și limba de predare.', true);
    return;
  }
  const mappingChanged = Boolean(current && (current.seriesId !== seriesId || current.comparable !== comparable));
  const row = { ...{ seats: null, cutoff: null }, ...current, year, code, schoolId, name, language, seriesId, comparable };
  if (mappingChanged) row.manualMapping = true;
  try {
    const next = { ...catalog,
      offerings: newOffering ? [...catalog.offerings, row] : catalog.offerings.map(item => offeringKey(item) === key ? row : item),
      mappings: mappingChanged ?
        [{ year, code, schoolId, previous: current.seriesId, next: seriesId, comparable }, ...catalog.mappings] : catalog.mappings
    };
    saveAdminCatalog(next);
    catalog = next;
    newOffering = false;
    renderOfferings(schoolId, key);
    status(offeringMessage, 'Specializarea a fost salvată.');
  } catch (error) {
    status(offeringMessage, error.message, true);
  }
});

try {
  catalog = await loadAdminCatalog();
  let selected = catalog.schools.find(school => school.name.includes('Samuel Von Brukenthal') && school.latitude !== null);
  selected ??= catalog.schools.find(school => school.latitude !== null);
  renderSchoolList(selected?.id);
  get('schools-panel').hidden = false;
  status(get('catalog-status'), '');
  renderSchool();
  map = await createMap();
  if (map) {
    pins = L.layerGroup().addTo(map);
    renderMap(catalog.schools.find(school => school.id === schoolPicker.value));
  }
} catch {
  status(get('catalog-status'), 'Catalogul local nu a putut fi încărcat.', true);
}
