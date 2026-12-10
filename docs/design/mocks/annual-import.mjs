export const offeringKey = row => row.year + ':' + row.code;
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const validYear = value => Number.isInteger(value) && value >= 2000 && value <= 2100;
const validSeats = value => value === null || (Number.isInteger(value) && value >= 0 && value <= 10000);

export function cutoffValue(value) {
  const clean = value.trim().replace(',', '.');
  if (!clean) return null;
  if (!/^(?:[1-9](?:\.\d{1,6})?|10(?:\.0{1,6})?)$/.test(clean)) {
    throw new Error('Introdu o medie între 1 și 10, cu maximum 6 zecimale.');
  }
  return clean;
}

export function prepareAnnualImport(input, year, catalog) {
  if (!validYear(year) || !isRecord(input) || !Array.isArray(input.years) || !input.years.includes(year) ||
      !Array.isArray(input.offerings) || !Array.isArray(input.schools)) {
    throw new Error('Alege un catalog JSON care include anul selectat, licee și specializări.');
  }
  const rows = input.offerings.filter(row => row?.year === year);
  if (!rows.length) throw new Error('Fișierul nu conține specializări pentru anul selectat.');
  const knownSchools = new Set(catalog.schools.map(school => school.id));
  const sources = new Map(input.schools.filter(isRecord).map(school => [school.id, school]));
  const schools = new Map();
  const previous = new Map(catalog.offerings.map(row => [offeringKey(row), row]));
  const incoming = new Set();
  const warnings = Array.isArray(input.warnings) ? input.warnings.filter(item => typeof item === 'string') : [];
  let updated = 0;
  let unchanged = 0;

  const offerings = rows.map(row => {
    const key = offeringKey(row);
    if (typeof row.code !== 'string' || !/^\d{1,6}$/.test(row.code) ||
        typeof row.name !== 'string' || !row.name.trim() || typeof row.schoolId !== 'string' ||
        !validSeats(row.seats) || (row.cutoff !== null && typeof row.cutoff !== 'string') ||
        typeof row.seriesId !== 'string' || !row.seriesId.trim() || typeof row.comparable !== 'boolean') {
      throw new Error('Oferta ' + key + ' are câmpuri lipsă sau valori invalide.');
    }
    const cutoff = row.cutoff === null ? null : cutoffValue(row.cutoff);
    if (row.cutoff !== null && cutoff === null) throw new Error('Valoare lipsă la media ofertei ' + key + '.');
    if (incoming.has(key)) throw new Error('Cod duplicat în anul selectat: ' + row.code + '.');
    incoming.add(key);
    if (!knownSchools.has(row.schoolId) && !schools.has(row.schoolId)) {
      const school = sources.get(row.schoolId);
      const validCoordinate = (value, limit) => typeof value === 'number' && Math.abs(value) <= limit;
      if (!school || typeof school.name !== 'string' || !school.name.trim() ||
          typeof school.address !== 'string' ||
          !((school.latitude === null && school.longitude === null) ||
            (validCoordinate(school.latitude, 90) && validCoordinate(school.longitude, 180)))) {
        throw new Error('Verifică datele liceului pentru oferta ' + key + '.');
      }
      schools.set(row.schoolId, school);
    }
    const current = previous.get(key);
    const mapping = current && current.manualMapping ? {
      seriesId: current.seriesId, comparable: current.comparable, manualMapping: true
    } : {};
    const candidate = { ...row, cutoff, ...mapping };
    if (current) {
      const fields = new Set([...Object.keys(current), ...Object.keys(candidate)]);
      const differs = [...fields].some(field => JSON.stringify(current[field]) !== JSON.stringify(candidate[field]));
      if (differs) updated++;
      else unchanged++;
    }
    return candidate;
  });

  return { year, schools: [...schools.values()], offerings, warnings, updated, unchanged,
    added: offerings.length - updated - unchanged };
}

export function mergeAnnualImport(catalog, prepared) {
  const rows = new Map(catalog.offerings.map(row => [offeringKey(row), row]));
  for (const row of prepared.offerings) rows.set(offeringKey(row), row);
  return {
    ...catalog,
    years: [...new Set([...catalog.years, prepared.year])].sort(),
    schools: [...catalog.schools, ...prepared.schools],
    offerings: [...rows.values()]
  };
}
