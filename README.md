# P38 — Admiterea la liceu

Proiect studențesc al Universității „Lucian Blaga” din Sibiu (ULBS). Aplicația îi ajută pe elevii de clasa a VIII-a și pe părinții lor să exploreze liceele și specializările din județul Sibiu, să vadă ultimele medii de admitere și distanța de acasă și să simuleze o listă de opțiuni pentru media elevului. Catalogul, detaliile ofertei și comparația dintre licee afișează orientativ probele scrise de Bacalaureat.

[Aplicația live](https://admitere-licee.duckdns.org)

## Stack și arhitectură

Aplicația folosește Node.js 22+, NestJS pentru API, React/Vite pentru interfață, PostgreSQL pentru date, Leaflet pentru hartă și Docker Compose pentru rularea serviciilor.

```mermaid
flowchart LR
    Browser["Browser"]
    Proxy["Reverse proxy în producție"]
    App["app:8000 — React/Vite + Leaflet și API NestJS /api"]
    DB[("PostgreSQL")]
    Browser -->|HTTPS| Proxy
    Proxy --> App
    App -->|DATABASE_URL| DB
```

Local, Docker Compose expune aplicația la `http://localhost:17173`. [Arhitectura P38](docs/agents/ARCHITECTURE.md)

## Rulare

```bash
docker compose up -d --build --wait postgres app
bash scripts/smoke.sh http://localhost:17173
```

Imaginea servește interfața și API-ul pe portul `8000`. În producție, serviciul `app` primește `DATABASE_URL` de la configurația Compose. Rolul PostgreSQL trebuie să poată aplica migrările în schema aplicației. Workflow-ul de producție cere secretele `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `P38_RESET_SMTP_URL` și `P38_RESET_FROM` înainte de publicare. Suprapunerea Compose setează `P38_DEPLOYMENT=production`, iar serviciul oprește pornirea în cazul configurației invalide. În dezvoltare se poate folosi perechea `P38_ADMIN_EMAIL` și `P38_ADMIN_PASSWORD` dacă perechea nouă lipsește.

La prima actualizare a unei baze cu administratori existenți, verifică identitatea administratorului de bootstrap și setează `P38_PREVIOUS_BOOTSTRAP_EMAIL` ca secret GitHub Actions pentru acea rulare. După înregistrarea identității în PostgreSQL, valoarea poate fi eliminată. Schimbarea adresei sau a parolei bootstrap păstrează ID-ul contului și revocă sesiunile și codurile de resetare. Dacă adresa de destinație este ocupată, pornirea se oprește înainte de modificarea contului.

Din **Medii și locuri**, un administrator poate genera o invitație pentru o adresă disponibilă cu domeniul `admin.*`. Codul afișat la emitere poate fi folosit o singură dată în **Creează cont** din portalul Admin și expiră după 24 de ore. Înscrierea publică prin **Cont** acordă rolul de utilizator și returnează `409 Conflict` pentru adrese rezervate, inclusiv domeniile `admin.*`.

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

Configurează secretele GitHub Actions `SSH_HOST` pentru gazda de deploy, `SSH_USER` pentru utilizatorul SSH și `SSH_PRIVATE_KEY` pentru cheia privată de autentificare. Setează `SSH_KNOWN_HOSTS` cu intrarea OpenSSH `known_hosts` pentru numele exact din `SSH_HOST`. Confirmă cheia publică a gazdei prin consola de administrare a serverului sau printr-un alt canal de încredere înainte de a o configura. La schimbarea cheii, actualizează secretul după aceeași verificare.

Workflow-ul [Publish and deploy](.github/workflows/deploy.yml) oprește publicarea imaginii dacă intrarea lipsește sau este nevalidă. SSH folosește verificare strictă și întrerupe conexiunea dacă serverul prezintă altă cheie. După configurarea secretului, pornește din nou workflow-ul pentru `main`.

### Parola PostgreSQL din istoricul Git

Commitul `5a08634` conține o parolă PostgreSQL de dezvoltare, eliminată din configurație prin `cf51ddc`. Rotația nu este atestată. Dacă verificarea configurațiilor autorizate confirmă că parola este încă folosită, rotește-o în PostgreSQL și actualizează secretul aplicației în același interval de mentenanță. Verifică autentificarea cu noua configurație, respingerea credențialei vechi și răspunsul `/api/health`. Consemnează data și mediul verificat fără a include valorile parolelor.

## Documentație

| Fișier | Conținut |
| --- | --- |
| [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md) | Matricea cerințelor și a dovezilor de verificare |
| [docs/API.md](docs/API.md) | Rutele HTTP și formatele cererilor, răspunsurilor și erorilor |
| [C-002 în docs/agents/CONTRACTS.md](docs/agents/CONTRACTS.md#c-002--api-ul-http-p38) | Contractul HTTP al aplicației |
| [DATA.md](DATA.md) | Sursele și seturile de date |
| [DECISIONS.md](DECISIONS.md) | Deciziile proiectului |
| [INTERVIEW.md](INTERVIEW.md) | Interviul de clarificare |
| [OPEN-QUESTIONS.md](OPEN-QUESTIONS.md) | Întrebările deschise |
| [AI_LOG.md](AI_LOG.md) | Jurnalul utilizării AI |
| [SUBMISSION.md](SUBMISSION.md) | Materialele de predare |
