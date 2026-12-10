# Datele proiectului P38

Catalogul include repartizarea computerizată din județul Sibiu pentru 2024, 2025 și 2026. Ani, coduri, locuri și medii se preiau din raportul anului respectiv. Catalogul include și unitățile cu nivel liceal din rețeaua județeană pentru care rapoartele nu oferă praguri comparabile.

| An | Sursă oficială | Structură | Specializări |
| --- | --- | --- | ---: |
| 2024 | [Situația liceelor publicată de ISJ Sibiu](https://drive.google.com/file/d/1n_KkB1qDCxlgP3HgNpyTigLsy9dxAYgw/view), raport datat 26 iulie 2024 | PDF tabelar pe cinci pagini. Numele unității, profilul și specializarea pot ocupa mai multe linii. Limba și codul urmează denumirii specializării. | 73 |
| 2025 | [Raportul Ministerului Educației pentru Sibiu](https://static.admitere.edu.ro/2025/repartizare/SB/index.html), [tabelul specializărilor](https://static.admitere.edu.ro/2025/repartizare/SB/data/specialization.json), [lista liceelor](https://static.admitere.edu.ro/2025/repartizare/SB/data/highschool.json) | Pagina HTML încarcă JSON UTF-8. Coloanele includ codul SIIIR, profilul, filiera, limbile, locurile și pragul anual. | 74 |
| 2026 | [Raportul Ministerului Educației pentru Sibiu](https://static.admitere.edu.ro/2026/repartizare/SB/index.html), [tabelul specializărilor](https://static.admitere.edu.ro/2026/repartizare/SB/data/specialization.json), [lista liceelor](https://static.admitere.edu.ro/2026/repartizare/SB/data/highschool.json) | Raport JSON UTF-8 cu indicatorul suplimentar pentru învățământ dual. Unele locuri nu au o ultimă medie publicată. | 117 |

Adresele sunt preluate din [rețeaua ISJ Sibiu](https://sbisj.ro/despre-noi/retea-scolara/) și completate din rapoartele Ministerului. Coordonatele unităților provin din [setul guvernamental de geocodare SIIIR](https://data.gov.ro/dataset/coordonate-geografice-unitati-de-invatamant-geocodare), licențiat OGL-ROU-1.0. Am completat cele trei cazuri fără potrivire directă cu dovezile din [fișierul de corespondențe](data/fixtures/school-coordinate-overrides.json). Coordonatele vechi sunt verificabile după codul SIIIR. Actualitatea amplasamentului depinde de sursa unității.

## Fișierele originale ale importului

Datele de descărcare provin din metadatele copiilor locale folosite la import, în fusul Europe/Bucharest. Hash-urile SHA-256 sunt calculate din fișierele originale. Fișierele din `data/fixtures/` sunt extrase sau normalizate și au propriile hash-uri.

| Fișier original | Editor și URL | Descărcat | Licență | SHA-256 |
| --- | --- | --- | --- | --- |
| `2024-inspector-summary.pdf` | [ISJ Sibiu, situația liceelor din 26.07.2024](https://drive.google.com/file/d/1n_KkB1qDCxlgP3HgNpyTigLsy9dxAYgw/view) | 08.12.2026 | Editorul nu declară o licență pentru această resursă | `91c1968d12e675731b59faf4bb795abbc49aa3f0ae74e3bff19e04156105996b` |
| `2025-spec.json` | [Ministerul Educației, specializări Sibiu 2025](https://static.admitere.edu.ro/2025/repartizare/SB/data/specialization.json) | 08.12.2026 | Editorul nu declară o licență pentru această resursă | `1115804cca5b0aa887ee3564e946be83f775a06aa0cbb84217b40ef062179528` |
| `2025-schools.json` | [Ministerul Educației, licee Sibiu 2025](https://static.admitere.edu.ro/2025/repartizare/SB/data/highschool.json) | 08.12.2026 | Editorul nu declară o licență pentru această resursă | `1b53ff26b3371b2abe77c90828c1ab17997bf98fdd91f3f1bc44b3feb06fe1ff` |
| `2026-spec.json` | [Ministerul Educației, specializări Sibiu 2026](https://static.admitere.edu.ro/2026/repartizare/SB/data/specialization.json) | 08.12.2026 | Editorul nu declară o licență pentru această resursă | `bb8b16ac3e8089d3f97fdcbef878296e8dc1a2e96ec5b57b9867c9a0fac7a376` |
| `2026-schools.json` | [Ministerul Educației, licee Sibiu 2026](https://static.admitere.edu.ro/2026/repartizare/SB/data/highschool.json) | 08.12.2026 | Editorul nu declară o licență pentru această resursă | `8d08fa5995fa31a5f08a2772e93b28f567160c0b540b9d911a52f5076b98a157` |
| `2026-school-network.xlsx` | [ISJ Sibiu, exportul rețelei școlare 2026–2027](https://docs.google.com/spreadsheets/d/1B81E3awHPVShyQiPNGn_sQFbdTJYRon3/export?format=xlsx) | 08.12.2026 | Editorul nu declară o licență pentru această resursă | `023913f97ea0c9c8af2c17f9d502bb59baad3cc5865811eba22a4c2d48be48e1` |
| `coordinates.xlsx` | [data.gov.ro, resursa XLSX de coordonate SIIIR](https://data.gov.ro/dataset/a37f4344-d4fe-40e1-bba7-125e1fea8137/resource/cb27e7f7-065a-4a47-a4eb-9715bfe5e0ce/download/20170327-coordonategps-scoli.xlsx) | 08.12.2026 | [OGL-ROU-1.0](https://data.gov.ro/base/images/logoinst/OGL-ROU-1.0.pdf) | `f3d319ef8f8d96dc6423a97bea762e78bab515a6701b3acd6076dd948d26418a` |
| `romania-latest.osm.pbf` | [Geofabrik, URL-ul de descărcare](https://download.geofabrik.de/europe/romania/romania-latest.osm.pbf) · [Arhiva folosită, 07.12.2026](https://download.geofabrik.de/europe/romania/romania-261207.osm.pbf) | 08.12.2026 | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) | `187161d9b0aadc913cbacb89e1f1fdf202e09947ee9f3fb1fc5a9aba4ae29ef6` |

## Mapări și comparații

Cheia unui rând este perechea an și cod de specializare. Legătura automată între ani consecutivi cere o potrivire unică după codul SIIIR al unității, denumirea normalizată a specializării, profil, filieră, limbi, forma de învățământ și regimul dual. La ambiguități, precum o împărțire sau comasare, opțiunile primesc serii separate până la existența unei corespondențe documentate. Legăturile explicite pot fi păstrate în [fișierul de mapări](data/fixtures/aliases.json).

Coloana referitoare la anul anterior este păstrată în datele de test ca parte a sursei, însă catalogul folosește ultima medie din raportul fiecărui an. De exemplu, pentru codul 103 în 2026, valoarea anului anterior din tabel este 6.09. Raportul direct din 2025 arată 9.37 pentru Matematică-Informatică la Colegiul Național „Gheorghe Lazăr”. Calculele folosesc 9.37.

Locurile și condițiile de admitere pot varia între ani. Din 2026, raportul include și noile oferte cu regim dual, iar istoricul acestora este tratat separat. O ultimă medie observată descrie rezultatul raportat, inclusiv când au rămas locuri neocupate. Diferențele de metodologie, locuri și contexte excepționale între cohorte limitează comparabilitatea. Comparațiile sunt estimări și nu garantează admiterea.

[D-022](docs/agents/DECISIONS.md#d-022--comparabilitatea-și-limitele-estimării-p38) leagă aceste reguli de observațiile despre [istoric](INTERVIEW.md#intrebarea-4), [schimbarea ofertei](INTERVIEW.md#intrebarea-5) și [transparența estimării](INTERVIEW.md#intrebarea-12). Rapoartele agregate folosite aici conțin praguri și locuri. O estimare bazată pe ierarhia județeană ar necesita surse și o metodă de calcul proprii.

## Reproducerea catalogului

1. Salvează sursele din tabel într-un director temporar ca `2024-inspector-summary.pdf`, `2025-spec.json`, `2025-schools.json`, `2026-spec.json` și `2026-schools.json`.
2. Salvează [Excelul SIIIR 2026–2027](https://docs.google.com/spreadsheets/d/1B81E3awHPVShyQiPNGn_sQFbdTJYRon3/export?format=xlsx) ca `2026-school-network.xlsx` și [resursa de coordonate din catalogul național](https://data.gov.ro/dataset/a37f4344-d4fe-40e1-bba7-125e1fea8137/resource/cb27e7f7-065a-4a47-a4eb-9715bfe5e0ce/download/20170327-coordonategps-scoli.xlsx) ca `coordinates.xlsx`.
3. Cu Python și `pypdf` disponibile, rulează `python data/prepare-sources.py <director-temporar>`. Scriptul păstrează în repo doar textul tabelului și datele agregate necesare, fără rapoartele pe candidați sau câmpurile de contact.
4. Rulează `node data/catalog.mjs` și `node --test data/catalog.test.mjs`. Parserul raportează rândul sau pagina pentru datele neinterpretate. Cele trei rapoarte din snapshot trec fără rânduri respinse.

## Verificare manuală pentru media 8.40

Marja este media introdusă minus ultima medie raportată. Tabelul oferă cinci repere pentru verificarea interfeței live.

| An | Cod | Specializare | Ultima medie | Marjă la 8.40 |
| --- | --- | --- | ---: | ---: |
| 2024 | 113 | Matematică-Informatică, Colegiul Național „Gheorghe Lazăr” Sibiu | 9.57 | −1.17 |
| 2025 | 129 | Filologie bilingv engleză, Colegiul Național Pedagogic „Andrei Șaguna” Sibiu | 8.40 | 0.00 |
| 2026 | 106 | Matematică-Informatică, Colegiul Național „Octavian Goga” Sibiu | 8.97 | −0.57 |
| 2026 | 135 | Matematică-Informatică în limba germană, Liceul Teoretic „Roth – Oberth” Mediaș | 6.05 | +2.35 |
| 2026 | 114 | Științe ale naturii în limba germană, Colegiul Național „Samuel von Brukenthal” Sibiu | 8.95 | −0.55 |

## Indexul local de adrese

`data/addresses.json` este un extras © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), distribuit sub [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Pentru reproducere, folosește arhiva datată din [tabelul surselor](#fișierele-originale-ale-importului). Suma MD5 a fișierului descărcat de la adresa `latest` coincide cu [suma publicată de Geofabrik pentru arhivă](https://download.geofabrik.de/europe/romania/romania-261207.osm.pbf.md5).

Indexul include 36.217 de adrese numerotate, 3.415 puncte reprezentative pe străzi și 191 de centre de localitate. Delimitarea județului provine din relația OpenStreetMap pentru Sibiu. Localitatea explicită din datele cartografice are prioritate. Când lipsește, punctul se leagă de cea mai apropiată localitate cartografiată, dacă aceasta se află la aproximativ patru kilometri sau mai puțin. Rezultatele la nivel de stradă sau localitate sunt aproximative. Acoperirea numerelor depinde de datele OpenStreetMap și diferă între localități.

Pentru refacerea indexului, instalează `osmium` pentru Python și rulează `python data/prepare-addresses.py <romania-latest.osm.pbf>`. Căutarea aplicației folosește extrasul local și nu transmite adresa introdusă către un serviciu extern.
