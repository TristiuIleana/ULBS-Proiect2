import { get } from './common.mjs';
import { scoreText } from './grades.mjs';
import { offerings, schools, years } from './sample.mjs';

const id = new URLSearchParams(location.search).get('school') ?? 'bruk';
const school = Object.hasOwn(schools, id) ? schools[id] : null;
const history = get('school-history');

if (!school) {
  get('school-title').textContent = 'Liceu indisponibil';
  history.textContent = 'Alege un liceu din catalog pentru a vedea istoricul disponibil.';
} else {
  get('school-title').textContent = school.name;
  get('school-address').textContent = school.address;
  document.title = school.short + ' · Admitere Sibiu';
  history.innerHTML = '<table class="detail-table"><thead><tr><th scope="col">Specializare</th>' +
    years.map(year => '<th scope="col">' + year + '</th>').join('') + '</tr></thead><tbody>' +
    offerings.filter(item => item.school === id).map(item =>
      '<tr><th scope="row">' + item.name + '<br><span class="muted small">' + item.language + '</span></th>' +
        years.map((year, index) => '<td><strong>' + scoreText(item.grades[index]) +
          '</strong><br><span class="muted small">' + (item.seats[index] === null ? 'Date lipsă' : item.seats[index] + ' locuri') +
          '</span></td>').join('') + '</tr>').join('') + '</tbody></table>';
}
