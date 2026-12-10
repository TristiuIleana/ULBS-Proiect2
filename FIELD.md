# Evidență din teren P38

Interviul cu Duțu Ioan, diriginte la clasa a VIII-a, s-a desfășurat prin mesaj scris. Întrebările au fost trimise la 08.12.2026, iar răspunsurile au fost primite la 09.12.2026. Acordul de menționare și transcrierea integrală sunt consemnate în [INTERVIEW.md](INTERVIEW.md).

## Ce susține interviul

| Subiect | Observație și legătură cu produsul |
| --- | --- |
| Ghid și ordinea opțiunilor | Familiile consultă broșura, iar printre greșelile frecvente se numără codurile greșite, listele foarte scurte și prioritizarea unei opțiuni accesibile în detrimentul celei dorite. Dirigintele explică parcurgerea opțiunilor în ordinea elevului și oprirea la prima cu locuri disponibile. Aceste observații susțin explicația ghidului și ordonarea manuală din simulator. [Întrebările 1–3](INTERVIEW.md#intrebarea-1) · [Întrebarea 7](INTERVIEW.md#intrebarea-7) · [D-021](docs/agents/DECISIONS.md#d-021--ordinea-opțiunilor-și-verificarea-codurilor-p38) |
| Istoric și incertitudine | Pragurile din mai mulți ani oferă context. Schimbările de locuri, profil sau regim, precum și comasările pot limita comparația. Catalogul afișează pragurile și locurile pe ani. Simulatorul prezintă estimări istorice și semnalează egalitatea și lipsa datelor comparabile. [Întrebările 4–6](INTERVIEW.md#intrebarea-4) · [Întrebarea 12](INTERVIEW.md#intrebarea-12) · [D-022](docs/agents/DECISIONS.md#d-022--comparabilitatea-și-limitele-estimării-p38) |
| Distanță și navetă | Dirigintele acordă prioritate profilului și timpului real de navetă. Distanța în linie dreaptă din catalog oferă un reper geografic. Timpul de transport depinde și de trasee, legături și orarul cursurilor. [Întrebarea 8](INTERVIEW.md#intrebarea-8) · [D-020](docs/agents/DECISIONS.md#d-020--runtime-geocodare-și-estimări-pentru-p38) |
| Păstrarea și exportul listei | Familiile revizuiesc lista după simulări, publicarea broșurii și apariția rezultatelor finale. Lista editabilă în aplicație și PDF-ul numerotat, cu cod și an, sprijină verificarea înainte de depunere. [Întrebările 9–11](INTERVIEW.md#intrebarea-9) · [D-021](docs/agents/DECISIONS.md#d-021--ordinea-opțiunilor-și-verificarea-codurilor-p38) |

Marjele orientative și lungimile de listă din răspunsurile 6 și 7 sunt recomandări ale dirigintelui. Regula de risc aplicată de produs rămâne cea din D-020. Indicatorul explicit al variației locurilor, etichetele de șansă, afișarea codurilor cu font mare și modul bazat pe ierarhia județeană din iulie sunt propuneri din interviu. [Întrebarea 6](INTERVIEW.md#intrebarea-6) · [Întrebarea 7](INTERVIEW.md#intrebarea-7) · [Întrebarea 11](INTERVIEW.md#intrebarea-11) · [Întrebarea 12](INTERVIEW.md#intrebarea-12)

## Stadiul validării

Răspunsurile primite documentează consultarea unui diriginte și susțin abordarea privind ordinea preferințelor, comparația istorică și comunicarea incertitudinii. [Q-013](docs/agents/OPEN-QUESTIONS.md#q-013--validarea-ghidului-și-simulatorului-p38) este închisă cu aceste observații. Confirmarea formulărilor finale, inclusiv departajarea, și probarea ghidului și simulatorului live de către interlocutor rămân neconfirmate.

## Verificări tehnice în producție

La 10.12.2026, versiunii `f8fd988` i-au trecut [CI](https://github.com/TristiuIleana/ULBS-Proiect2/actions/runs/48496962125) și [Publish and deploy](https://github.com/TristiuIleana/ULBS-Proiect2/actions/runs/48496961998). Rularea directă a `scripts/smoke.sh` pe domeniul public a trecut și a confirmat răspunsurile pentru catalog, ghid și ruta simulatorului.

| Verificare tehnică live · 10.12.2026 | Rezultat observat |
| --- | --- |
| `GET /api/guide` | Ghidul livrează explicația repartizării computerizate și `validated: false`. |
| `POST /api/simulator` cu `grade: "8.40"` și `options: ["2024:113", "2024:130"]` | Poziția 2 în 2024 cu marjă +0,33 și în 2026 cu +0,43. Egalitate la poziția 2 în 2025 și avertisment de risc pentru acel an. Identificatorii sunt ai seriilor istorice. |
| `POST /api/simulator` cu `grade: "8.40"` și `options: ["2024:113"]` | Media este sub toate cele trei praguri comparabile pentru opțiunea dată. Lista este marcată ca riscantă în fiecare an. |

Scenariile de mai sus au fost rulate tehnic pe [aplicația publică](https://admitere-licee.duckdns.org/). Pentru catalog sunt disponibile și [cele cinci repere pentru media 8,40](DATA.md#verificare-manuală-pentru-media-840).
