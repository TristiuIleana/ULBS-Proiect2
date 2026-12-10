import { drawOptions, get, status } from './common.mjs';
import { readScore, scoreText } from './grades.mjs';
import { byId, schools } from './sample.mjs';
import { demoAddresses, getDraft, getProfile, getSimulations, saveDraft, saveProfile } from './student.mjs';

const form = get('profile');
const message = get('profile-status');
const draft = getDraft();
form.elements.grade.value = scoreText(draft.grade);
form.elements.grade.addEventListener('input', () => form.elements.grade.setCustomValidity(''));
drawOptions(form.elements.address, [['', 'Fără adresă'], ...demoAddresses.map(address => [address, address])], draft.address);
get('profile-count').textContent = draft.choices.length + ' opțiuni în lista curentă';

function renderProfile() {
  const profile = getProfile();
  const saved = get('saved-options');
  if (!profile) {
    saved.textContent = 'Nicio listă salvată încă.';
    return;
  }
  const link = document.createElement('a');
  link.href = 'P38-pub-simulator.html';
  link.textContent = 'Redeschide lista salvată (' + profile.choices.length + ' opțiuni)';
  link.addEventListener('click', event => {
    if (saveDraft(profile)) return;
    event.preventDefault();
    status(message, 'Lista nu a putut fi redeschisă în acest browser.', true);
  });
  const list = document.createElement('ol');
  for (const id of profile.choices) {
    if (!Object.hasOwn(byId, id)) continue;
    const item = document.createElement('li');
    item.textContent = byId[id].name + ' · ' + schools[byId[id].school].short;
    list.append(item);
  }
  saved.replaceChildren(link, list);
}

form.addEventListener('submit', event => {
  event.preventDefault();
  const grade = readScore(form.elements.grade);
  if (grade === null) return;
  const next = { ...draft, grade, address: form.elements.address.value };
  const saved = saveProfile(next) && saveDraft(next);
  status(message, saved ? 'Profilul și lista au fost salvate.' : 'Salvarea nu este disponibilă în acest browser.', !saved);
  if (saved) renderProfile();
});

const simulations = getSimulations();
const container = get('saved-simulations');
container.className = 'settings-list';
if (!simulations.length) {
  const link = document.createElement('a');
  link.href = 'P38-pub-simulator.html';
  link.textContent = 'Salvează prima simulare';
  container.append(link);
}
const date = new Intl.DateTimeFormat('ro-RO', { dateStyle: 'medium', timeStyle: 'short' });
for (const simulation of simulations) {
  const item = document.createElement('div');
  item.className = 'stack';
  const label = document.createElement('strong');
  label.textContent = 'Media ' + scoreText(simulation.grade) + ' · ' + simulation.choices.length + ' opțiuni';
  const time = document.createElement('small');
  time.textContent = date.format(new Date(simulation.savedAt));
  const link = document.createElement('a');
  link.href = 'P38-pub-simulator.html';
  link.textContent = 'Redeschide simularea';
  link.addEventListener('click', event => {
    if (saveDraft({ ...getDraft(), grade: simulation.grade, choices: simulation.choices })) return;
    event.preventDefault();
    status(message, 'Simularea nu a putut fi redeschisă în acest browser.', true);
  });
  item.append(label, time, link);
  container.append(item);
}
renderProfile();
