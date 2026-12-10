# P38 — Admiterea la liceu

Proiect studențesc al Universității „Lucian Blaga” din Sibiu (ULBS). Aplicația îi ajută pe elevii de clasa a VIII-a și pe părinții lor să exploreze liceele și specializările din județul Sibiu, să vadă ultimele medii de admitere și distanța de acasă și să simuleze o listă de opțiuni pentru media elevului.

## Rulare

```bash
docker compose up -d --build --wait postgres app
bash scripts/smoke.sh http://localhost:17173
```

Imaginea servește interfața și API-ul pe portul `8000`. În producție, serviciul `app` primește `DATABASE_URL` de la configurația Compose. Rolul PostgreSQL trebuie să poată aplica migrarea în schema aplicației la prima pornire. Pentru inițializarea unui administrator nou se pot injecta `P38_ADMIN_EMAIL` și `P38_ADMIN_PASSWORD` prin configurația privată a serviciului. Conturile publice au rolul de utilizator.

Autentificarea Admin este la `/administrare/autentificare`. În `/administrare` poți edita pragurile și locurile, înregistra un an și verifica un catalog JSON înainte de import. În `/administrare/licee` poți edita liceele, coordonatele și specializările, inclusiv mapările istorice.

Testele pornesc aplicația cu o schemă temporară în baza indicată de `DATABASE_URL`. Folosește o bază locală sau serviciul PostgreSQL din CI.

```bash
npm ci
npm run lint
npm test
python3 docs/agents/tools/ledger-lint.py
```

## Deploy cu verificarea gazdei SSH

Configurează secretul GitHub Actions `SSH_KNOWN_HOSTS` cu intrarea OpenSSH `known_hosts` pentru numele exact din `SSH_HOST`. Confirmă cheia publică a gazdei prin consola de administrare a serverului sau printr-un alt canal de încredere înainte de a o configura. La schimbarea cheii, actualizează secretul după aceeași verificare.

Workflow-ul [Publish and deploy](.github/workflows/deploy.yml) oprește publicarea imaginii dacă intrarea lipsește sau este nevalidă. SSH folosește verificare strictă și întrerupe conexiunea dacă serverul prezintă altă cheie. După configurarea secretului, pornește din nou workflow-ul pentru `main`.

## Documentație

| Fișier | Conținut |
| --- | --- |
| [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md) | Matricea cerințelor și a dovezilor de verificare |
| [DATA.md](DATA.md) | Sursele și seturile de date |
| [DECISIONS.md](DECISIONS.md) | Deciziile proiectului |
| [INTERVIEW.md](INTERVIEW.md) | Interviul de clarificare |
| [OPEN-QUESTIONS.md](OPEN-QUESTIONS.md) | Întrebările deschise |
| [AI_LOG.md](AI_LOG.md) | Jurnalul utilizării AI |
| [SUBMISSION.md](SUBMISSION.md) | Materialele de predare |
