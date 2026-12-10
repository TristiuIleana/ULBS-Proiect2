# Cerințe P38 — Admiterea la liceu

Fișa P38 vizează elevii de clasa a VIII-a și părinții lor din județul Sibiu. Datele obligatorii sunt rezultatele reale publicate de Ministerul Educației sau inspectorat pentru cel puțin trei ani (HTML sau PDF, cu ultima medie admisă per specializare), lista unităților cu adrese din SIIIR sau de la inspectorat și planul de școlarizare cu numărul de locuri. Sursele se consemnează în [DATA.md](../DATA.md).

Interviul obligatoriu se face cu un diriginte de clasa a VIII-a, un consilier școlar sau trei părinți. Se investighează cum aleg azi, ce îi sperie și ce nu înțeleg la repartizare. Interviul se consemnează în [INTERVIEW.md](../INTERVIEW.md).

Pentru fiecare rând, `status` acceptă `TODO`, `PARTIAL` sau `OK`. În `code` se trece referința `file:line`, în `test` numele testului, iar în `live proof` un URL sau un pas de verificare.

## Cerințe funcționale obligatorii (must)

| ID | requirement | status | code | test | live proof |
| --- | --- | --- | --- | --- | --- |
| P38-F-01 | Include toate liceele din județul Sibiu cu adresă geocodată, profil, specializări, limbi și număr de locuri pe an. Afișează pe pagina fiecărui liceu istoricul mediilor de admitere. | OK | `frontend/src/Catalog.tsx:194` | `migrates PostgreSQL, loads the official catalog for three years and separates API 404s` | Deschide catalogul și selectează un liceu. |
| P38-F-02 | Importă rezultatele pe ani și mapează specializările între ani, inclusiv denumirile schimbate și specializările noi sau dispărute. | OK | `data/catalog.mjs:77` | `generated catalog covers three independent reports and ignores mismatched prior-code references` | Compară anii și sursele din [DATA.md](../DATA.md). |
| P38-F-03 | „Unde intru cu media X” listează specializările sortate după ultima medie admisă, arată marja dintre media elevului și ultima medie admisă în fiecare an și afișează harta și distanța de la adresa introdusă. | OK | `frontend/src/Catalog.tsx:68` | `migrates PostgreSQL, loads the official catalog for three years and separates API 404s` | Caută media `8,40` și adresa `Piața Huet 5, Sibiu`. |
| P38-F-04 | Simulatorul permite elevului să ordoneze opțiunile, arată pe baza anilor trecuți la ce poziție ar fi intrat și avertizează la liste riscante, inclusiv când toate opțiunile au praguri peste media elevului. | OK | `frontend/src/Screens.tsx:7` | `warns when options exceed the score in a historical year` | Adaugă și reordonează specializări, apoi rulează simulatorul. |
| P38-F-05 | Evidențiază specializările cu cele mai mari creșteri și scăderi ale mediilor de admitere și permite comparații între licee. | OK | `frontend/src/Catalog.tsx:21` | Verificare în browser | Schimbă cele două licee selectate în catalog și consultă variațiile. |
| P38-F-06 | Explică repartizarea în limbaj simplu pe o pagină validată de diriginte sau consilier. | PARTIAL | `frontend/src/Screens.tsx:119` | Interviul scris susține explicația ordinii opțiunilor | Ghidul este disponibil la `/ghid`. Aprobarea formulărilor finale rămâne de consemnat. [Stadiul validării](../FIELD.md#stadiul-validării) |
| P38-F-07 | Salvează media, adresa și opțiunile în profilul utilizatorului autentificat și permite exportul PDF al listei. | OK | `frontend/src/Screens.tsx:147` | `validates access roles and persists the 8.40 grade and ordered choices across restart` | Autentifică-te, salvează profilul, apoi exportă opțiunile din simulator. |
| P38-F-08 | Oferă rolurile de vizitator, utilizator și administrator. Administratorul gestionează anii, mediile, locurile, importurile, liceele și mapările. | OK | `frontend/src/Admin.tsx:47`, `frontend/src/AdminAverages.tsx:57`, `frontend/src/AdminSchools.tsx:110` | `requires an administrator session on the dedicated login and catalog writes`, `previews annual import without writes and preserves manual corrections on apply` | Autentifică-te la `/administrare/autentificare` cu un cont Admin configurat și deschide panourile Medii și locuri și Licee. |

## Cerințe tehnice

| ID | requirement | status | code | test | live proof |
| --- | --- | --- | --- | --- | --- |
| P38-T-01 | Păstrează în repo parserele pentru fiecare an și datele de test (fixtures). Raportează liniile neinterpretate și documentează diferențele de structură între ani. | OK | `data/catalog.mjs:77` | `year parsers preserve null cutoffs, decimal text and invalid row evidence` | Rulează reproducerea din [DATA.md](../DATA.md). |
| P38-T-02 | Stochează maparea specializărilor între ani într-o tabelă explicită, editabilă de administrator, cu istoric. | OK | `server/src/database.ts:24` | `administrator imports a year atomically and edits a mapping with an audit history` | Verifică migrarea și istoricul prin `npm test`. |
| P38-T-03 | Calculează distanța folosind geocodare cu cache și afișează harta cu Leaflet. | OK | `frontend/src/SchoolMap.tsx:27` | `returns a cached local location and distances for a known school address` | Activează un marcaj din hartă și verifică distanțele după căutarea unei adrese. |
| P38-T-04 | Reprezintă și compară toate mediile și pragurile în format zecimal (`decimal`), fără `float`. Testează cazul `8.40` față de `8.399`. | OK | `server/src/domain.ts:111` | `compares 8.40 against 8.399 using exact decimal arithmetic` | Verifică marjele prin `npm test`. |

## Reguli din twist

| ID | requirement | status | code | test | live proof |
| --- | --- | --- | --- | --- | --- |
| P38-TW-01 | Folosește toți anii disponibili în simulator și ține cont de limitele comparațiilor directe între ani, inclusiv schimbările de metodologie, numărul de locuri și efectele pandemiei. | OK | `server/src/domain.ts:154` | `ties and missing comparable history have distinct uncertainty states` | Rulează simulatorul și consultă explicația de lângă rezultate. |
| P38-TW-02 | Afișează variația istorică a mediilor prin minim, maxim și tendință. | OK | `frontend/src/Catalog.tsx:68` | Verificare în browser | Consultă istoricul sub tabelul unei specializări comparabile. |
| P38-TW-03 | Marchează clar specializările fără istoric comparabil, ținând cont de redenumiri, împărțiri de specializări și comasări de licee. | OK | `data/mappings.test.mjs:11` | `merger: an unresolved many-to-one relationship cannot silently choose a cutoff` | Consultă marcajele „Incert” și „Istoric insuficient pentru comparație”. |
| P38-TW-04 | Definește și justifică regula avertismentului pentru o listă riscantă. | OK | `docs/agents/DECISIONS.md:56` | `warns when options exceed the score in a historical year` | Consultă D-020 și verifică regula per an. |
| P38-TW-05 | Prezintă explicit rezultatele ca estimări fără garanția admiterii. | OK | `frontend/src/Screens.tsx:7` | Verificare în browser | Citește mesajul „Estimare istorică” din simulator. |
| P38-TW-06 | Validează abordarea simulatorului și explicațiile cu un diriginte sau consilier școlar. | PARTIAL | `server/src/domain.ts` | Feedback scris despre ordinea opțiunilor, comparații pe ani și incertitudine. | Scenarii tehnice verificate în producție. Probarea de către interlocutor rămâne neconfirmată. [Evidență din teren](../FIELD.md) |

## Definition of Done

| ID | requirement | status | code | test | live proof |
| --- | --- | --- | --- | --- | --- |
| P38-DOD-01 | Aplicația live include cel puțin trei ani de date reale. Rezultatul „Unde intru cu 8.40” pentru județul Sibiu este verificat manual pe cinci specializări. | OK | `server/test/api.test.cjs:47` | Cinci marje de referință verificate local și în producție | [Rezultatele pentru 8.40](https://admitere-licee.duckdns.org/api/explore?grade=8.40) corespund reperelor din [DATA.md](../DATA.md). [Deploy și smoke din 2026-12-08](https://github.com/TristiuIleana/ULBS-Proiect2/actions/runs/48100733039). |
| P38-DOD-02 | Testele de mapare între ani acoperă cel puțin cinci cazuri de redenumire sau comasare. | OK | `data/mappings.test.mjs:11` | `rename: matches the same designation when spelling is updated` și încă patru cazuri | Rulează `node --test data/mappings.test.mjs`. |
| P38-DOD-03 | Un test confirmă că simulatorul avertizează la liste riscante. | OK | `server/test/domain.test.cjs:12` | `warns when options exceed the score in a historical year` | Rulează testele simulatorului prin `npm test`. |
| P38-DOD-04 | Validarea paginii de explicații de către interlocutor este consemnată în [INTERVIEW.md](../INTERVIEW.md). | PARTIAL | | Răspunsurile integrale au fost consemnate. | Aprobarea paginii finale rămâne de consemnat. [Stadiul validării](../FIELD.md#stadiul-validării) |
| P38-DOD-05 | Parserele raportează ce nu au putut interpreta. | OK | `data/catalog.mjs:218` | `year parsers preserve null cutoffs, decimal text and invalid row evidence` | Rulează reproducerea din [DATA.md](../DATA.md). |
