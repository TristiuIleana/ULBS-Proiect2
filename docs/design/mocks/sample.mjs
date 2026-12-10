export const years = [2024, 2025, 2026];
export const schools = {
  lazar: { name: 'Colegiul Național „Gheorghe Lazăr”, Sibiu', short: 'Gheorghe Lazăr · Sibiu', address: 'Str. Gheorghe Lazăr 1, Sibiu', coord: [45.7971831, 24.1521724] },
  bruk: { name: 'Colegiul Național „Samuel von Brukenthal”, Sibiu', short: 'Samuel von Brukenthal', address: 'Piața Huet 5, Sibiu', coord: [45.7981448, 24.1506754] },
  goga: { name: 'Colegiul Național „Octavian Goga”, Sibiu', short: 'Octavian Goga', address: 'Str. Mitropoliei/Bastionului 34/7, Sibiu', coord: [45.793293, 24.145831] },
  saguna: { name: 'Colegiul Național Pedagogic „Andrei Șaguna”, Sibiu', short: 'Andrei Șaguna', address: 'Str. Turnu Roșu 2, Sibiu', coord: [45.781061, 24.1548425] },
  avrig: { name: 'Liceul Teoretic „Gheorghe Lazăr”, Avrig', short: 'Gheorghe Lazăr · Avrig', address: 'Str. Horea 27, Avrig', coord: [45.7288293, 24.3784376] }
};
export const offerings = [
  { id: 'lazar-mate', school: 'lazar', name: 'Matematică-Informatică', language: 'română', codes: [113, 113, 103], grades: [957, 937, 905], seats: [26, 26, 28] },
  { id: 'goga-mate', school: 'goga', name: 'Matematică-Informatică', language: 'română', codes: [118, 118, 106], grades: [935, 922, 897], seats: [26, 26, 28] },
  { id: 'bruk-mate', school: 'bruk', name: 'Matematică-Informatică', language: 'germană', codes: [124, 123, 113], grades: [945, 898, 858], seats: [26, 26, 28] },
  { id: 'bruk-filo', school: 'bruk', name: 'Filologie', language: 'germană', codes: [123, 122, 115], grades: [878, 875, 855], seats: [26, 26, 28] },
  { id: 'saguna-filo', school: 'saguna', name: 'Filologie', language: 'română · bilingv engleză', codes: [130, 129, 117], grades: [807, 840, 797], seats: [26, 26, 28] },
  { id: 'goga-natura', school: 'goga', name: 'Științe ale naturii', language: 'maghiară', codes: [null, null, 107], grades: [null, null, 780], seats: [null, null, 28], uncertain: true },
  { id: 'avrig-filo', school: 'avrig', name: 'Filologie', language: 'română', codes: [178, 178, 128], grades: [450, 517, 460], seats: [52, 52, 56] }
];
export const byId = Object.fromEntries(offerings.map(entry => [entry.id, entry]));
