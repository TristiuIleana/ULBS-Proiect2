# Predare P38 — Admitere Licee Județul Sibiu

## Aplicație și revizie

- [Aplicația live](https://admitere-licee.duckdns.org/) · [Simulator](https://admitere-licee.duckdns.org/simulator) · [Ghidul repartizării computerizate](https://admitere-licee.duckdns.org/ghid)
- Ultimele modificări de aplicație din revizia publicată sunt pe commitul [`878cebc`](https://github.com/TristiuIleana/ULBS-Proiect2/commit/878cebc88bf013f258726244961de8c20284e3be). Verificările pentru predare au rulat pe commitul `adcfb79`. [Istoricul branchului `main`](https://github.com/TristiuIleana/ULBS-Proiect2/commits/main/)
- [Planul proiectului](PLAN.md) · [Matricea cerințelor și a testelor](docs/REQUIREMENTS.md) · [Date și proveniență](DATA.md) · [Decizii](DECISIONS.md) · [Jurnalul utilizării AI](AI_LOG.md)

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
npm run build
python3 docs/agents/tools/ledger-lint.py
```

Pentru verificarea după deploy, rulează `bash scripts/smoke.sh https://admitere-licee.duckdns.org` și compară rezultatele pentru media 8,40 cu reperele pentru cele cinci specializări. Dovezile din teren descriu versiunea verificată atunci. Pentru revizia de predare, consultă separat rezultatele CI și ale publicării. Workflow-ul de deploy cere secretul `SSH_KNOWN_HOSTS` cu cheia gazdei verificată în prealabil. [Reperele pentru media 8,40](DATA.md#verificare-manuală-pentru-media-840) · [Verificări tehnice consemnate](FIELD.md#verificări-tehnice-în-producție) · [GitHub Actions](https://github.com/TristiuIleana/ULBS-Proiect2/actions) · [Configurarea cheii SSH](README.md#deploy-cu-verificarea-gazdei-ssh)

Secretul `SSH_KNOWN_HOSTS` a fost adăugat. Pe commitul `adcfb79`, workflow-ul Publish and deploy #9 (run `48598463857`) a trecut verificarea cheii gazdei SSH, publicarea imaginii în GHCR, actualizarea aplicației prin SSH și smoke testul pe `https://admitere-licee.duckdns.org`. CI #7 (run `48585528041`) a trecut pe același commit. [Publish and deploy #9](https://github.com/TristiuIleana/ULBS-Proiect2/actions/runs/48598463857) · [CI #7](https://github.com/TristiuIleana/ULBS-Proiect2/actions/runs/48585528041)

Proba autentificată pentru profilul elevului, exportul PDF și Admin a fost acoperită de testele de integrare din CI și va fi demonstrată live la prezentare.

## Validare cu dirigintele

Interviul scris cu Duțu Ioan susține explicația ordinii opțiunilor și abordarea estimării istorice. Demo-ul cu interlocutorul este de realizat până la 20 decembrie 2026. Data și canalul demo-ului, feedbackul asupra simulatorului și confirmarea formulărilor finale ale ghidului sunt de consemnat după primire. `P38-F-06`, `P38-TW-06` și `P38-DOD-04` rămân `PARTIAL`. [Interviul și secțiunea pentru feedback](INTERVIEW.md#feedback-după-demo-pe-live) · [Stadiul validării](FIELD.md#stadiul-validării)
