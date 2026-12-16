type CatalogProfile = { track?: string | null; profile?: string | null; language?: string | null };
type SubjectRule = {
  track: string;
  profile: string;
  compulsory: string;
  electives: readonly string[];
};

const sciences = ['Fizică', 'Chimie', 'Biologie'] as const;
const socialStudies = ['Geografie', 'Logică și argumentare', 'Psihologie', 'Economie'] as const;
const motherTongueSubjects = new Map([
  ['germana', 'Limba și literatura germană'],
  ['maghiara', 'Limba și literatura maghiară'],
  ['materna', 'Limba și literatura maternă']
]);

// Anexa 1 la OMECTS 4800/2010, folosită pentru Bacalaureat 2026 prin OMEC 6059/2025.
const catalogRules: readonly SubjectRule[] = [
  { track: 'Teoretică', profile: 'Real', compulsory: 'Matematică', electives: [...sciences, 'Informatică'] },
  { track: 'Teoretică', profile: 'Umanist', compulsory: 'Istorie', electives: [...socialStudies, 'Sociologie', 'Filosofie'] },
  { track: 'Tehnologică', profile: 'Servicii', compulsory: 'Matematică', electives: socialStudies },
  { track: 'Tehnologică', profile: 'Tehnic', compulsory: 'Matematică', electives: sciences },
  { track: 'Tehnologică', profile: 'Resurse naturale și protecția mediului', compulsory: 'Matematică', electives: sciences }
];

function normalizeLabel(label: string | null | undefined) {
  return (label ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function baccalaureateSubjects({ track, profile, language }: CatalogProfile, rules = catalogRules) {
  const trackKey = normalizeLabel(track);
  const profileKey = normalizeLabel(profile);
  const rule = rules.find(entry => normalizeLabel(entry.track) === trackKey && normalizeLabel(entry.profile) === profileKey);
  const teachingLanguage = normalizeLabel(language).replace(/^limba /, '');
  return {
    common: 'Limba și literatura română',
    motherTongue: motherTongueSubjects.get(teachingLanguage) ?? null,
    compulsory: rule?.compulsory ?? null,
    electives: rule ? [...rule.electives] : [],
    note: 'Reper orientativ, bazat pe lista pentru Bacalaureat 2026. Consultă metodologia pentru anul în care vei susține examenul.'
  };
}
