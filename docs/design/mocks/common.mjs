export const get = id => document.getElementById(id);
export const escapeText = value => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[character]);
export const normalize = value => value.normalize('NFD').replace(/\p{Diacritic}/gu, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export async function readJson(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error('Datele locale nu sunt disponibile.');
  return response.json();
}

export function readLocal(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem('p38-preview-' + key)) ?? fallback;
  } catch {
    return fallback;
  }
}

export function writeLocal(key, value) {
  try {
    localStorage.setItem('p38-preview-' + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function drawOptions(select, options, selected) {
  select.replaceChildren(...options.map(([value, name]) => new Option(name, value)));
  if (options.some(([value]) => String(value) === String(selected))) select.value = selected;
}

export function status(element, message, error = false) {
  element.textContent = message;
  element.classList.toggle('error', error);
}
