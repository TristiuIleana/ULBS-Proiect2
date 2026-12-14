# P38 — Admiterea la liceu

Proiect studențesc al Universității „Lucian Blaga” din Sibiu (ULBS). Aplicația îi ajută pe elevii de clasa a VIII-a și pe părinții lor să exploreze liceele și specializările din județul Sibiu, să vadă ultimele medii de admitere și distanța de acasă și să simuleze o listă de opțiuni pentru media elevului.

## Rulare

```bash
docker compose up -d --build --wait postgres app
bash scripts/smoke.sh http://localhost:17173
```

Imaginea servește interfața și API-ul pe portul `8000`. În producție, serviciul `app` primește `DATABASE_URL` de la configurația Compose. Rolul PostgreSQL trebuie să poată aplica migrările în schema aplicației. Configurează secretele GitHub Actions `ADMIN_EMAIL` și `ADMIN_PASSWORD` împreună pentru a crea sau actualiza administratorul la pornire. Workflow-ul transmite valorile către serviciul `app` prin SSH și Compose. Perechea existentă `P38_ADMIN_EMAIL` și `P38_ADMIN_PASSWORD` păstrează comportamentul de bootstrap anterior dacă perechea nouă lipsește.

Din **Medii și locuri**, un administrator poate genera o invitație pentru o adresă cu domeniul `admin.*`. Codul afișat la emitere poate fi folosit o singură dată în **Creează cont** din portalul Admin și expiră după 24 de ore. Înscrierea publică prin **Cont** acordă rolul de utilizator.

Autentificarea Admin este la `/administrare/autentificare`. În `/administrare` poți edita pragurile și locurile, înregistra un an și verifica un catalog JSON înainte de import. În `/administrare/licee` poți edita liceele, coordonatele și specializările, inclusiv mapările istorice.

Formularul Admin precompletează adresa din `ADMIN_EMAIL` și permite completarea parolei de către managerul de parole al browserului. `ADMIN_EMAIL` trebuie să fie o adresă care poate fi afișată în formularul public.

Pentru **Ai uitat parola?**, configurează împreună `P38_RESET_SMTP_URL` și `P38_RESET_FROM` în mediul serviciului `app` sau ca secrete GitHub Actions pentru producție. Folosește o adresă de expeditor autorizată de furnizor. Codul trimis prin e-mail expiră în 15 minute și poate fi folosit o singură dată. În dezvoltare, un serviciu Mailpit pe aceeași rețea Docker poate primi codul prin `smtp://mailpit:1025`. Accesează căsuța de test printr-un port expus doar pe loopback.

Testele pornesc aplicația cu o schemă temporară în baza indicată de `DATABASE_URL`. Folosește o bază locală sau serviciul PostgreSQL din CI.

```bash
npm ci
npm run lint
npm test
npx playwright install chromium
npm run test:browser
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
