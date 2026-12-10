import { get, status } from './common.mjs';
import { marginBadge, readScore, scoreText } from './grades.mjs';
import { byId, schools, years } from './sample.mjs';
import { getDraft, saveDraft, saveSimulation, validChoices } from './student.mjs';

const draft = getDraft();
const chosen = draft.choices = validChoices(draft.choices);
const form = get('simulation-form');
const message = get('simulation-status');
let activeScore = draft.grade;

form.elements.grade.value = scoreText(activeScore);
form.elements.grade.addEventListener('input', () => form.elements.grade.setCustomValidity(''));
function updateScore() {
  const score = readScore(form.elements.grade);
  if (score === null) return false;
  activeScore = draft.grade = score;
  form.elements.grade.value = scoreText(score);
  saveDraft(draft);
  renderSimulator();
  return true;
}

form.addEventListener('submit', event => {
  event.preventDefault();
  if (updateScore()) status(message, 'Estimările au fost actualizate.');
});
get('save-simulation').addEventListener('click', () => {
  if (!updateScore()) return;
  if (!chosen.length) {
    status(message, 'Adaugă cel puțin o opțiune pentru a salva simularea.', true);
    return;
  }
  const saved = saveSimulation(draft);
  status(message, saved ? 'Simularea a fost salvată în Cont.' : 'Simularea nu a putut fi salvată.', !saved);
});
get('print').addEventListener('click', () => window.print());
get('choices').addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  let index;
  if (button.dataset.remove !== undefined) {
    index = Number(button.dataset.remove);
    chosen.splice(index, 1);
  } else {
    index = Number(button.dataset.index);
    const target = index + Number(button.dataset.move);
    [chosen[index], chosen[target]] = [chosen[target], chosen[index]];
    index = target;
  }
  const saved = saveDraft(draft);
  status(message, saved ? '' : 'Lista actualizată nu a putut fi salvată.', !saved);
  renderSimulator();
  const rows = get('choices').querySelectorAll('.choice');
  const current = rows[Math.min(index, rows.length - 1)];
  (current?.querySelector('button:not(:disabled)') ?? form.elements.grade).focus();
});

renderSimulator();

function renderSimulator() {
  get('choices').innerHTML = chosen.length ? chosen.map((id, index) => `<div class="choice">
    <span class="choice-index">${index + 1}</span><div><strong>${byId[id].name}</strong><p class="muted small">${schools[byId[id].school].short}</p></div>
    <div class="controls"><button aria-label="Mută opțiunea ${index + 1} mai sus" data-move="-1" data-index="${index}" ${index === 0 ? 'disabled' : ''}>↑</button>
    <button aria-label="Mută opțiunea ${index + 1} mai jos" data-move="1" data-index="${index}" ${index === chosen.length - 1 ? 'disabled' : ''}>↓</button><button data-remove="${index}">Elimină</button></div></div>`).join('') :
    '<p class="muted">Lista este goală. Adaugă o specializare din catalog.</p>';
  let risky = false;
  get('estimate').innerHTML = chosen.length ? years.map((year, index) => {
    const comparisons = chosen.map(id => byId[id].uncertain || byId[id].grades[index] === null ? null : activeScore - byId[id].grades[index]);
    const first = comparisons.findIndex(value => value !== null && value >= 0);
    const known = comparisons.some(value => value !== null);
    const rowRisk = known && !comparisons.some(value => value !== null && value > 0);
    if (rowRisk) risky = true;
    const label = first === -1 ? (known ? 'Nicio opțiune peste prag' : 'Date comparabile insuficiente') :
      comparisons[first] === 0 ? `Poziția ${first + 1} · egalitate la prag` : `Poziția ${first + 1} · ${schools[byId[chosen[first]].school].short}`;
    const status = first >= 0 ? marginBadge(comparisons[first]) :
      known ? '<span class="badge below">Sub prag</span>' : '<span class="badge uncertain">Incert</span>';
    const warning = rowRisk ? ' <span class="badge uncertain">Listă riscantă</span>' : '';
    return `<tr><td>${year}</td><td>${label}<br>${status}${warning}</td></tr>`;
  }).join('') : '<tr><td colspan="2">Adaugă o opțiune pentru a vedea estimările.</td></tr>';
  get('risk').textContent = risky ? 'Listă riscantă: în cel puțin un an, media nu depășește niciun prag comparabil.' : '';
}
