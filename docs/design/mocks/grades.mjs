export const scoreText = value => value === null ? '—' : `${value < 0 ? '−' : ''}${Math.floor(Math.abs(value) / 100)},${String(Math.abs(value) % 100).padStart(2, '0')}`;
export const delta = value => value > 0 ? '+' + scoreText(value) : scoreText(value);
export function marginBadge(value, comparable = true) {
  if (value === null) return '<span class="badge uncertain">Date lipsă</span>';
  const tone = !comparable || value === 0 ? 'uncertain' : value > 0 ? 'above' : 'below';
  const label = !comparable ? 'Incert' : value === 0 ? 'La prag' : value > 0 ? 'Peste' : 'Sub prag';
  return `<span class="badge margin-badge ${tone}"><strong>${delta(value)}</strong> ${label}</span>`;
}
export const readScore = field => {
  const match = /^(\d{1,2})(?:[,.](\d{1,2}))?$/.exec(field.value.trim());
  const value = match ? Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0')) : -1;
  field.setCustomValidity(value >= 100 && value <= 1000 ? '' : 'Introdu o medie între 1 și 10.');
  if (!field.reportValidity()) return null;
  return value;
};
