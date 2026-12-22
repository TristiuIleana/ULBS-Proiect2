# Predare P38 — Admitere Licee Județul Sibiu

## Aplicație și revizie

- [Aplicația live](https://admitere-licee.duckdns.org/) · [Simulator](https://admitere-licee.duckdns.org/simulator) · [Ghidul repartizării computerizate](https://admitere-licee.duckdns.org/ghid)
- Revizia de cod verificată pentru predare este [`8ee026b`](https://github.com/TristiuIleana/ULBS-Proiect2/commit/8ee026bbf961ffe5f7b89de9f54ff8c02de88888). [Istoricul branchului `main`](https://github.com/TristiuIleana/ULBS-Proiect2/commits/main/)
- [Planul proiectului](PLAN.md) · [Date și proveniență](DATA.md) · [Decizii](DECISIONS.md) · [Jurnalul utilizării AI](AI_LOG.md) · [Referința API](docs/API.md) · [Contractul C-002](docs/agents/CONTRACTS.md#c-002--api-ul-http-p38)

## Rulare și verificare

Din rădăcina repository-ului, pornește aplicația și PostgreSQL cu Docker Compose. Smoke-ul verifică pornirea, interfața, catalogul, ghidul și accesul la rutele de administrare.

```bash
docker compose up -d --build --wait postgres app
bash scripts/smoke.sh http://localhost:17173
```

Pentru verificarea codului, folosește o versiune actualizată Node.js 22 sau mai nouă și setează `DATABASE_URL` spre o bază PostgreSQL de test accesibilă runnerului, conform [configurației CI](.github/workflows/ci.yml). Testele de integrare creează o schemă temporară. Comanda de lint include verificarea tipurilor, iar buildul compilează și serverul.

```bash
npm ci
npm run lint
npm test
npx playwright install chromium
npm run test:browser
npm run build
python3 docs/agents/tools/ledger-lint.py
```

Pentru verificarea după deploy, rulează `bash scripts/smoke.sh https://admitere-licee.duckdns.org` și compară rezultatele pentru media 8,40 cu reperele pentru cele cinci specializări. Dovezile din teren descriu versiunea verificată atunci. Pentru revizia de predare, consultă separat rezultatele CI și ale publicării. Workflow-ul de deploy cere secretul `SSH_KNOWN_HOSTS` cu cheia gazdei verificată în prealabil. [Reperele pentru media 8,40](DATA.md#verificare-manuală-pentru-media-840) · [Verificări tehnice consemnate](FIELD.md#verificări-tehnice-în-producție) · [GitHub Actions](https://github.com/TristiuIleana/ULBS-Proiect2/actions) · [Configurarea cheii SSH](README.md#deploy-cu-verificarea-gazdei-ssh)

**Revizia de predare `8ee026b`.** Au trecut local 40 de teste Node cu PostgreSQL, 7 teste Chromium, lintul, verificarea ledgerului, auditul dependențelor de producție și buildul. Workflow-ul de publicare rulează CI pentru commitul care va fi publicat. Deploy-ul pornește după ce trec toate verificările. [Workflow-ul de publicare pe `main`](https://github.com/TristiuIleana/ULBS-Proiect2/actions/workflows/deploy.yml?query=branch%3Amain)

**Remedierea de securitate, verificată local în `fix/p38-security-remediation`.** Prima rundă în mediul izolat a trecut 48 de teste Node cu PostgreSQL, 7 teste Chromium, auditul npm, buildul și smoke-ul Docker. După adăugarea celor două teste pentru editare și import Admin și pentru adresa bootstrap ocupată, suita a trecut 50 de teste Node cu PostgreSQL și 7 teste Chromium. Aceste rezultate sunt pentru worktree-ul de remediere, încă nepublicat. [Jurnalul verificărilor](AI_LOG.md#remedierea-auditului-de-securitate-pornind-de-la-79565a5)

Verificarea anterioară pe live, inclusiv publicarea în GHCR, actualizarea prin SSH și smoke-ul pe domeniul public, a rulat pe revizia `e7e38cd`. [CI](https://github.com/TristiuIleana/ULBS-Proiect2/actions/runs/49767760794) · [Publish and deploy și smoke](https://github.com/TristiuIleana/ULBS-Proiect2/actions/runs/49767760623)

## Tabel de self-check

[docs/REQUIREMENTS.md](docs/REQUIREMENTS.md) este tabelul complet de self-check, cu stări, referințe la implementare, teste și pași de verificare pe live.

| Cerință verificată | Dovezi la revizia de predare |
| --- | --- |
| Profilul elevului și exportul PDF | Salvarea profilului la [server/src/api.ts:185](server/src/api.ts#L185) și exportul la [server/src/api.ts:119](server/src/api.ts#L119). Testul [`validates access roles and persists the 8.40 grade and ordered choices across restart`](server/test/api.test.cjs#L236) verifică persistența și documentul exportat. |
| Rute de administrare | Catalogul Admin la [server/src/api.ts:227](server/src/api.ts#L227) și testul [`requires an administrator session on the dedicated login and catalog writes`](server/test/api.test.cjs#L303). Fără sesiune, [ruta catalogului Admin](https://admitere-licee.duckdns.org/api/admin/catalog) răspunde cu HTTP 401. |
| Probe orientative de Bacalaureat | API-ul include probele în [catalog](server/src/api.ts#L74) și în [explorare](server/src/api.ts#L85). Testul [`afișează probele orientative și fallbackul în catalog, comparare și detaliile ofertei`](frontend/test/baccalaureate.spec.cjs#L22) verifică interfața. Pe [fișa liceului cu predare în germană](https://admitere-licee.duckdns.org/liceu/3261101335), deschide „Materii Bacalaureat” pentru oferta Filologie, cod 115 din 2026. |
| Originea cererilor și headerele de securitate | [server/src/main.ts:51](server/src/main.ts#L51) și testul [`requires a valid source for cookie writes and sets CSP and HSTS on HTTPS`](server/test/api.test.cjs#L156). |

Verificările pentru profil, export PDF și Admin sunt acoperite de testele de integrare din CI. Demonstrația autentificată pe live rămâne un pas al prezentării.

## Cum verifici twist-ul

1. În [Catalog](https://admitere-licee.duckdns.org/), găsește Filologie bilingv engleză de la Colegiul Național Pedagogic „Andrei Șaguna”. În istoricul cardului, verifică minimul 7,97, maximul 8,40 și tendința −0,10. Pe [fișa liceului](https://admitere-licee.duckdns.org/liceu/3261102137), verifică marcajul „Incert” la Științe ale Naturii, cod 119 din 2024.
2. Rulează cererea de mai jos pentru media 8,40 și cele două serii în ordinea indicată. Rezultatul așteptat este poziția 2 în toți cei trei ani, cu egalitate și risc în 2025. Înlocuiește lista cu `["2024:113"]` pentru a verifica riscul în fiecare dintre cei trei ani. [Scenarii observate pe live](FIELD.md#verificări-tehnice-în-producție) · [Testul regulii de risc](server/test/domain.test.cjs#L12)

   ```bash
   curl -fsS https://admitere-licee.duckdns.org/api/simulator \
     -H 'Content-Type: application/json' \
     --data '{"grade":"8.40","options":["2024:113","2024:130"]}'
   ```

3. În [Simulator](https://admitere-licee.duckdns.org/simulator), rulează o listă și verifică nota despre diferențele dintre ani și faptul că estimările nu garantează admiterea. [Regulile din twist și starea verificărilor](docs/REQUIREMENTS.md#reguli-din-twist)

## Ce nu am terminat

Interviul scris cu Duțu Ioan susține explicația ordinii opțiunilor și abordarea estimării istorice. Demo-ul cu interlocutorul este de realizat până la 20 decembrie 2026. Data și canalul demo-ului, feedbackul asupra simulatorului și confirmarea formulărilor finale ale ghidului sunt de consemnat după primire. `P38-F-06`, `P38-TW-06` și `P38-DOD-04` rămân `PARTIAL`. [Interviul și secțiunea pentru feedback](INTERVIEW.md#feedback-după-demo-pe-live) · [Stadiul validării](FIELD.md#stadiul-validării)
