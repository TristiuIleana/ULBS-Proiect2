export const guide = {
  title: 'Cum funcționează repartizarea computerizată',
  validated: false,
  steps: [
    { title: 'Verifică oferta din anul tău', text: 'Folosește codurile și locurile din broșura inspectoratului. Pentru unele specializări ai nevoie de probe sau de o etapă diferită.' },
    { title: 'Pune opțiunile în ordinea în care le dorești', text: 'Așază prima specializarea pe care ai alege-o dacă ai avea loc. Continuă cu celelalte opțiuni pe care chiar le-ai accepta.' },
    { title: 'Calculatorul parcurge opțiunile tale în ordine', text: 'Candidații sunt luați în ordinea mediilor și a criteriilor de departajare din metodologia anului. Când îți vine rândul, primești prima opțiune din listă la care mai este loc.' },
    { title: 'Verifică și opțiunile de rezervă', text: 'Dacă la niciuna dintre opțiuni nu mai sunt locuri când îți vine rândul, poți rămâne nerepartizat în această etapă. Un prag istoric egal cu media ta nu arată cum s-ar fi rezolvat departajarea.' }
  ],
  example: 'Dacă prima opțiune s-a ocupat, dar a doua are încă locuri, repartizarea te trimite la a doua. Dacă prima are locuri, ea are prioritate.',
  limitations: 'Simulatorul folosește pragurile publicate pentru anii disponibili. Numărul de locuri, metodologia, cererea și condițiile din anii de pandemie pot schimba comparația. Rezultatele sunt estimări fără garanția admiterii.',
  sources: [
    { name: 'Ministerul Educației · admitere', url: 'https://www.edu.ro/admitere-liceu-si-inv-profesional' },
    { name: 'Inspectoratul Școlar Județean Sibiu · admitere', url: 'https://sbisj.ro/examene-nationale/admitere-in-licee/' }
  ]
};
