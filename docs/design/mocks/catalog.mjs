import { get, normalize, readJson, status } from './common.mjs';
import { delta, marginBadge, readScore, scoreText } from './grades.mjs';
import { offerings, schools, years } from './sample.mjs';
import { addPin, createMap } from './map.mjs';
import { demoAddresses, getDraft, saveDraft } from './student.mjs';

const draft = getDraft();
const chosen = draft.choices;
const form = get('search');
const message = get('search-status');
const legend = get('map-legend');
const schoolOptions = Object.entries(schools).map(([id, school]) => '<option value="' + id + '">' + school.short + '</option>').join('');
const schoolLink = id => 'P38-pub-school-detail.html?school=' + encodeURIComponent(id);
const addressKey = value => normalize(value).replace(/\b(?:strada|str|numarul|nr|municipiul|mun|comuna|satul)\b/g, ' ').replace(/ +/g, ' ').trim();

let activeScore = draft.grade;
let origin = null;
let map;
let pins;
let index;
let searchVersion = 0;

function distance(coord) {
  if (!origin) return '';
  const radians = value => value * Math.PI / 180;
  const [lat1, lon1] = origin.map(radians);
  const [lat2, lon2] = coord.map(radians);
  const a = Math.sin((lat2 - lat1) / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin((lon2 - lon1) / 2) ** 2;
  const km = 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, a)));
  return km.toLocaleString('ro', { maximumFractionDigits: 1 }) + ' km';
}

function renderPins() {
  if (!map) return;
  pins.clearLayers();
  const selected = form.elements.school.value;
  const visible = selected ? [[selected, schools[selected]]] : Object.entries(schools);
  const points = [];
  for (const [id, school] of visible) {
    addPin(pins, school.coord, school.name, () => location.assign(schoolLink(id)));
    points.push(school.coord);
  }
  if (origin) {
    L.circleMarker(origin, { radius: 7, color: '#166534', fillColor: '#DCFCE7', fillOpacity: 1,
      weight: 2, interactive: false }).addTo(pins);
    points.push(origin);
  }
  map.fitBounds(points, { padding: [24, 24], maxZoom: selected ? 13 : 12 });
}

async function applyAddress() {
  const request = ++searchVersion;
  const address = form.elements.address.value.trim();
  const key = addressKey(address);
  origin = null;
  status(message, '');
  if (key) {
    const localSchool = Object.values(schools).find(school => addressKey(school.address) === key);
    if (localSchool) origin = localSchool.coord;
    else {
      status(message, 'Se caută adresa în indexul local…');
      try {
        index ??= readJson('./data/addresses.json').catch(error => {
          index = undefined;
          throw error;
        });
        const entries = await index;
        if (request !== searchVersion) return;
        const match = entries.find(entry => addressKey(entry.address) === key);
        if (match) origin = [match.latitude, match.longitude];
        status(message, match ? '' : 'Adresa nu a fost găsită în indexul local.', !match);
      } catch {
        if (request !== searchVersion) return;
        status(message, 'Indexul local de adrese nu este disponibil.', true);
      }
    }
  }
  legend.textContent = origin ? 'Distanțe în linie dreaptă de la ' + address + '.' :
    'Introdu o adresă din județul Sibiu pentru a vedea distanțele.';
  const demo = demoAddresses.find(value => addressKey(value) === key);
  draft.address = demo ?? '';
  renderCatalog();
  renderPins();
}

form.elements.grade.value = scoreText(activeScore);
form.elements.address.value = draft.address;
form.elements.school.insertAdjacentHTML('beforeend', schoolOptions);
get('compare-a').innerHTML = get('compare-b').innerHTML = schoolOptions;
get('compare-b').value = 'bruk';
for (const id of ['compare-a', 'compare-b']) get(id).addEventListener('change', renderComparison);
form.elements.grade.addEventListener('input', () => form.elements.grade.setCustomValidity(''));
form.addEventListener('submit', async event => {
  event.preventDefault();
  const grade = readScore(form.elements.grade);
  if (grade === null) return;
  activeScore = draft.grade = grade;
  form.elements.grade.value = scoreText(grade);
  await applyAddress();
  saveDraft(draft);
});
form.elements.school.addEventListener('change', () => {
  renderCatalog();
  renderPins();
});
get('results').addEventListener('click', event => {
  const button = event.target.closest('[data-add]');
  if (!button || chosen.includes(button.dataset.add)) return;
  chosen.push(button.dataset.add);
  if (!saveDraft(draft)) {
    chosen.pop();
    status(message, 'Lista nu poate fi salvată în acest browser.', true);
    return;
  }
  status(message, 'Specializarea a fost adăugată în lista din simulator.');
  renderCatalog();
});

renderCatalog();
renderComparison();
void applyAddress();
const loadedMap = await createMap();
if (loadedMap) {
  map = loadedMap;
  pins = L.layerGroup().addTo(map);
  renderPins();
}

function rows(offering) {
  return [...years].reverse().map((year, index) => {
    const i = years.length - index - 1;
    const grade = offering.grades[i];
    const difference = grade === null ? null : activeScore - grade;
    return `<tr><td>${year}</td><td>${scoreText(grade)}</td><td>${marginBadge(difference, !offering.uncertain)}</td><td>${offering.seats[i] ?? '—'}</td></tr>`;
  }).join('');
}
function renderCatalog() {
  const schoolId = get('search').elements.school.value;
  const entries = offerings.filter(item => !schoolId || item.school === schoolId);
  get('result-count').textContent = `${entries.length} rezultate · ordonate după pragul 2026`;
  get('results').innerHTML = entries.map(item => {
    const history = item.grades.filter(grade => grade !== null);
    const meta = item.uncertain ? 'Istoric insuficient pentru comparație' :
      `Istoric: ${scoreText(Math.min(...history))} – ${scoreText(Math.max(...history))} · Tendință ${delta(history.at(-1) - history[0])}`;
    return `<article class="result">
      <div class="result-header"><div><h3>${item.name}</h3><a href="${schoolLink(item.school)}">${schools[item.school].name}</a><p class="muted small">${item.language}${origin ? " · " + distance(schools[item.school].coord) : ""}</p></div>
      <button data-add="${item.id}" ${chosen.includes(item.id) ? 'disabled' : ''}>${chosen.includes(item.id) ? 'În simulator' : '+ În simulator'}</button></div>
      <div class="table-wrap"><table><thead><tr><th scope="col">An</th><th scope="col">Ultima medie</th><th scope="col">Marjă</th><th scope="col">Locuri</th></tr></thead><tbody>${rows(item)}</tbody></table></div>
      <p class="result-meta ${item.uncertain ? 'warning' : ''}">${meta}</p></article>`;
  }).join('');
}
function renderComparison() {
  get('comparison').innerHTML = ['compare-a', 'compare-b'].map(control => {
    const schoolId = get(control).value;
    const entries = offerings.filter(item => item.school === schoolId);
    return `<div class="metric"><strong>${schools[schoolId].short}</strong>${entries.map(item =>
      `<span class="small">${item.name} · ${scoreText(item.grades.at(-1))}</span>`).join('')}</div>`;
  }).join('');
}
