# Decisions — ULBS-Proiect

<!-- graffino-agentic:begin v1 -->
> Constraints the code must obey. Status: `approved` (obey) · `proposed` (do not
> build on it) · `superseded-by <ID>` (kept to explain old code).
> Adding or changing an entry needs the user's OK (AGENTS.md → The gate).
<!-- graffino-agentic:end -->

## Index
- D-001 · Docker for all server components
- D-002 · Application stack NestJS PostgreSQL React in Docker
- D-020 · Runtime, geocodare și estimări pentru P38
- D-021 · Ordinea opțiunilor și verificarea codurilor P38
- D-022 · Comparabilitatea și limitele estimării P38
- D-023 · Limitarea autentificării și verificarea gazdei de deploy P38
- D-024 · Provizionarea administratorilor P38 prin bootstrap și invitații
- D-003 · Visual identity and design tokens
- D-004 · Salon schedule, split interleaving, waitlist locking and Mailpit
- D-018 · Prag configurabil pentru modificarea rezervărilor
- D-007 · Waitlist fără cont și asocierea prin e-mail
- D-009 · Fereastra și idempotența reminderelor
- D-010 · Blocarea slotului și confirmarea programării prin e-mail
- D-012 · Acces exclusiv și drepturi distincte pentru personal
- D-019 · Recepție, Waitlist și descărcarea agendei personale
- D-016 · Zile demonstrative pentru Waitlist
- D-017 · Interval și conținut pentru abonarea la iCalendar

### [Automatic completion](decisions/automatic-completion.md)
- D-015 · Finalizarea automată și corectarea neprezentărilor

### [Sprint 5](decisions/sprint-5.md)
- D-014 · Conversie Waitlist, Rapoarte și Gestiunea Serviciilor

---

## D-001 · Docker for all server components
- **Status:** approved
- **Date:** 2026-11-06
- **Confirmed:** 2026-12-10
- **Rule:** All server components, backend services, databases, and associated infrastructure must run in Docker containers (via Docker / Docker Compose).
- **Why:** Ensures isolated, reproducible environments and clean separation from host OS dependencies.
- **Rejected:** Running services directly on host OS without containerization.
- **Evidence:** User requirement: "vei felosii docker pentru oricce tine de server"
- **Source:** user · confidence high

---

## D-002 · Application stack NestJS PostgreSQL React in Docker
- **Status:** approved
- **Date:** 2026-11-18
- **Confirmed:** 2026-12-04
- **Rule:** The backend service is built using NestJS (TypeScript) with PostgreSQL (using ACID transactions and row-level locks for booking concurrency) and scheduled jobs via NestJS Schedule / BullMQ. The frontend is built as a separate React SPA (Vite + Tailwind CSS + FullCalendar). All services run containerized via Docker Compose.
- **Why:** Provides robust modular architecture, strict type safety across the entire stack, reliable ACID transaction controls for preventing simultaneous double-booking, and clean responsive UI.
- **Rejected:** Monolithic full-stack framework without container separation; Python/Django or PHP stacks without full TypeScript end-to-end typing.
- **Evidence:** User decision during P01 project scoping interview answering Q-001 and explicit confirmation: "Da, aprob decizia D-002."
- **Source:** user · confidence high

---

## D-020 · Runtime, geocodare și estimări pentru P38
- **Status:** approved
- **Date:** 2026-12-08
- **Confirmed:** 2026-12-10
- **Rule:** Pentru P38, aplicația NestJS ascultă pe `0.0.0.0:8000`, servește API-ul sub `/api` și interfața React compilată din aceeași imagine Docker. PostgreSQL rulează separat și se conectează prin `DATABASE_URL`. Producția folosește `reverse_proxy app:8000`. Compose local expune aplicația la `localhost:17173`. Geocodarea folosește date locale cu cache și distanță în linie dreaptă. Pentru fiecare an comparabil, lista este riscantă dacă nicio opțiune cu un prag cunoscut nu are pragul strict sub media elevului. Egalitatea și absența istoricului comparabil se afișează ca stări distincte de incertitudine.
- **Why:** Folosește o singură origine pentru interfață și API, păstrează separarea bazei de date și limitează simularea la concluzii pe care pragurile istorice le pot susține.
- **Evidence:** Confirmarea explicită a utilizatorului din 2026-12-08. Interviul din 2026-12-09 explică limitele pragurilor când se schimbă oferta, importanța incertitudinii și rolul timpului real de navetă în alegerea liceului. [Întrebarea 5](../../INTERVIEW.md#intrebarea-5) · [Întrebarea 8](../../INTERVIEW.md#intrebarea-8) · [Întrebarea 12](../../INTERVIEW.md#intrebarea-12)
- **Source:** user · confidence high

---

## D-021 · Ordinea opțiunilor și verificarea codurilor P38
- **Status:** approved
- **Date:** 2026-12-10
- **Confirmed:** 2026-12-10
- **Rule:** Ghidul explică repartizarea la prima opțiune cu locuri disponibile, în ordinea preferințelor elevului. Simulatorul parcurge opțiunile în ordinea aleasă. Exportul PDF păstrează această ordine și afișează specializarea, liceul, codul și anul pentru fiecare ofertă disponibilă, cu indicația de a verifica lista în broșura oficială pentru anul admiterii.
- **Why:** Elevii își revizuiesc lista pe parcursul anului. O ordine diferită de preferințe sau o cifră greșită în cod poate duce la altă specializare.
- **Evidence:** Interviul scris din 2026-12-09. [Întrebările 1–3](../../INTERVIEW.md#intrebarea-1) · [Întrebarea 7](../../INTERVIEW.md#intrebarea-7) · [Întrebările 9–11](../../INTERVIEW.md#intrebarea-9) · [Evidență din teren](../../FIELD.md)
- **Source:** interviu cu un diriginte și confirmarea utilizatorului din 2026-12-10 · confidence high

---

## D-022 · Comparabilitatea și limitele estimării P38
- **Status:** approved
- **Date:** 2026-12-10
- **Confirmed:** 2026-12-10
- **Rule:** Catalogul afișează ultima medie și numărul de locuri pe an, când sunt disponibile, și semnalează seriile fără istoric comparabil. Simulatorul prezintă estimări pentru anii disponibili și explică impactul variațiilor de locuri, metodologie și cerere. Egalitatea, lipsa unui prag comparabil și avertismentul anual urmează D-020.
- **Why:** Locurile și specializările se pot schimba între ani. Datele istorice oferă context pentru decizie, iar admiterea depinde de oferta și opțiunile candidaților din anul curent.
- **Evidence:** Interviul scris din 2026-12-09. [Istoricul mediilor, întrebarea 4](../../INTERVIEW.md#intrebarea-4) · [Schimbarea ofertei, întrebarea 5](../../INTERVIEW.md#intrebarea-5) · [Marja, întrebarea 6](../../INTERVIEW.md#intrebarea-6) · [Transparența simulatorului, întrebarea 12](../../INTERVIEW.md#intrebarea-12)
- **Source:** interviu cu un diriginte și confirmarea utilizatorului din 2026-12-10 · confidence high

---

## D-023 · Limitarea autentificării și verificarea gazdei de deploy P38
- **Status:** approved
- **Date:** 2026-12-10
- **Confirmed:** 2026-12-10
- **Rule:** Loginurile public și Admin împart o limită de maximum 10 încercări per IP într-o fereastră de 15 minute de la prima încercare. Cererile care depășesc limita primesc HTTP 429 și antetul `Retry-After`. Workflow-ul de deploy verifică strict cheia gazdei SSH și o acceptă numai dacă este cunoscută în prealabil printr-un canal de încredere și configurată în `SSH_KNOWN_HOSTS`.
- **Why:** Reduce încercările repetate de autentificare și protejează conexiunea de deploy împotriva unei gazde SSH neconfirmate.
- **Evidence:** Planul de remediere și propunerea de decizie aprobate explicit de utilizator.
- **Source:** user · confidence high

---

## D-024 · Provizionarea administratorilor P38 prin bootstrap și invitații
- **Status:** approved
- **Date:** 2026-12-11
- **Confirmed:** 2026-12-11
- **Rule:** La pornire, perechea `ADMIN_EMAIL` și `ADMIN_PASSWORD` creează sau actualizează administratorul configurat. Parolele se stochează cu scrypt, iar producția primește valorile din GitHub Secrets. Un administrator autentificat poate emite o invitație pentru o adresă exactă cu domeniul `admin.*`. Codul are o singură utilizare, expiră după 24 de ore și se păstrează ca hash. Înscrierea Admin validează și consumă invitația în tranzacția care creează contul și sesiunea. Înscrierea publică acordă rolul `user`.
- **Why:** Administratorul inițial poate invita școli, iar alegerea domeniului adresei nu conferă singură acces administrativ.
- **Evidence:** Planul P38 și propunerea D-024 aprobate explicit de utilizator pe 2026-12-11.
- **Source:** user · confidence high

---

## D-003 · Visual identity and design tokens
- **Status:** approved
- **Date:** 2026-11-18
- **Confirmed:** 2026-11-25
- **Rule:** The user interface follows the Warm Minimalist design system documented in docs/design/DESIGN.md: Nude Rose (#C48B71) primary with Terracotta (#9E6B55) and Muted Gold (#D4AF37) accents, warm linen (#FAF7F2) light surface and deep espresso (#1A1716) dark mode, Playfair Display serif for headings with Plus Jakarta Sans for body and UI elements, 4px-based spacing scale, and soft 10-16px border radii.
- **Why:** Delivers an intimate, refined, high-end boutique beauty salon experience aligned with client expectations and visual benchmarks (GlossGenius, Aesop).
- **Rejected:** Generic sterile corporate UI kits or cold dark-slate palettes.
- **Evidence:** User style interview and explicit approval: "Da, aprob decizia D-003. Salvează token-urile în docs/design/DESIGN.md și înregistrează D-003 în docs/agents/DECISIONS.md."
- **Source:** user · confidence high

---

## D-004 · Salon schedule, split interleaving, waitlist locking and Mailpit
- **Status:** approved
- **Date:** 2026-11-18
- **Confirmed:** 2026-11-18
- **Rule:** The business logic and local environment obey the following constraints:
  1. **Working Schedule:** Monday to Saturday 09:00–19:00 for both domains (Ioana – BROWS and Ana – MAKEUP). Sunday 09:00–19:00 is open EXCLUSIVELY for MAKEUP (Ana); BROWS (Ioana) is closed on Sunday.
  2. **Split Interleaving:** The idle action stages of Brow Lamination (Etapa 2 = 20m, Etapa 4 = 25m) are exposed as available slots both in the public client booking wizard and in the reception calendar for short compatible services (Pensat simplu = 20 min).
  3. **Waitlist Priority Locking:** During the 30-minute priority claim window after a slot cancellation, the slot is locked against general public booking and can only be reserved using the secret token link sent to the notified client. On expiration, the slot is offered to the next waitlist entry.
  4. **Email Development:** Local development and testing use a Mailpit container (port 1025 SMTP, port 8025 Web UI) inside Docker Compose to capture all outgoing transactional emails without external dependencies.
- **Why:** Crystalizes the core scheduling constraints, domain partitioning, waitlist exclusivity, and testability required for project P01.
- **Evidence:** User explicit confirmation to final clarification interview: "Iată răspunsurile finale pentru închiderea neclarităților (actualizează te rog OPEN-QUESTIONS.md și DECISIONS.md cu ele)".
- **Source:** user · confidence high

---

## D-018 · Prag configurabil pentru modificarea rezervărilor
- **Status:** approved
- **Date:** 2026-11-30
- **Confirmed:** 2026-11-30
- **Rule:** Pragul minim pentru anularea și reprogramarea online este configurat prin `BOOKING_CHANGE_NOTICE_HOURS`, implicit 24 de ore. Politica Zi Full și limita de trei marcări înainte de blocarea rezervărilor online rămân neschimbate.
- **Why:** Permite salonului să ajusteze fereastra de modificare fără o schimbare de cod, păstrând comportamentul aprobat implicit.
- **Evidence:** Confirmarea utilizatorului: „Da, prag 24 h configurabil prin env (Recommended)”.
- **Source:** user · confidence high

---

## D-007 · Waitlist fără cont și asocierea prin e-mail
- **Status:** approved
- **Date:** 2026-11-26
- **Confirmed:** 2026-11-26
- **Rule:** Vizitatoarele se înscriu cu nume, telefon, e-mail, serviciu, dată și interval preferat. Crearea contului asociază automat programările și înscrierile anterioare fără cont pe același e-mail. Serverul verifică adresa înainte de a acorda acces la datele asociate.
- **Why:** Păstrează opțiunea fără cont și istoricul centralizat.
- **Evidence:** Confirmarea planului Sprintului 3, Q-007.
- **Source:** user · confidence high

---

## D-009 · Fereastra și idempotența reminderelor
- **Status:** approved
- **Date:** 2026-11-26
- **Confirmed:** 2026-11-26
- **Rule:** Jobul periodic NestJS trimite prin Mailpit pentru programări CONFIRMED cu reminderSentAt nul, între 2 și 24 h inclusiv înainte de start. Programările create sau mutate în fereastră primesc reminder la prima rulare. Un reminder deja trimis rămâne înregistrat la mutarea aceleiași programări.
- **Why:** Trimite un reminder util și previne duplicatele.
- **Evidence:** Confirmarea planului Sprintului 3, Q-009.
- **Source:** user · confidence high

---

## D-010 · Blocarea slotului și confirmarea programării prin e-mail
- **Status:** approved
- **Date:** 2026-11-26
- **Confirmed:** 2026-11-27
- **Rule:** Rezervările fără cont, cele din cont și cele revendicate prin Waitlist pornesc în `PENDING_CONFIRMATION`. Etapele ocupate blochează sloturile imediat după salvare, inclusiv când trimiterea e-mailului eșuează, până la `created_at + 60 minute`. Numai linkul dedicat din e-mail poate trece programarea în `CONFIRMED` înainte de termen. Retrimiterea e-mailului și reprogramarea păstrează termenul inițial. E-mailul și pagina de rezervare afișează durata de 1 oră.
  La expirare, slotul redevine disponibil public, sub rezerva ofertelor Waitlist deja active conform D-004. Serverul marchează programarea și etapele `CANCELLED`, cu motivul `CONFIRMATION_EXPIRED`. Expirarea nu lansează o ofertă Waitlist și nu adaugă marcări de anulare târzie. Un link expirat îi spune clientei că termenul de 1 oră a expirat și îi cere să facă o programare nouă. Sumarul și pagina de gestiune afișează starea și permit retrimiterea cât timp confirmarea este posibilă.
- **Why:** Protejează intervalul de rezervări concurente, îl eliberează după termen și comunică starea programării.
- **Evidence:** Utilizatorul a confirmat planul de extindere a D-010 și regula Waitlist la expirare.
- **Source:** user · confidence high

---

## D-012 · Acces exclusiv și drepturi distincte pentru personal
- **Status:** approved
- **Date:** 2026-11-27
- **Confirmed:** 2026-11-27
- **Rule:** Accesul intern aparține exclusiv conturilor fixe din seed: ioana@admin.com (Ioana, ADMIN, BROWS) și ana@admin.com (Ana, SPECIALIST, MAKEUP). Parolele se configurează local pentru seed. Serverul verifică la fiecare cerere internă sesiunea, identitatea și dreptul pentru operație. Accesul personalului nu are înregistrare publică. Ioana vede și administrează toate programările, filtrează pe specialistă sau vede agendele simultan și are acces la Recepție. Ana își vede exclusiv agenda, fără acces la Recepție sau la programările Ioanei, inclusiv prin API.
- **Why:** Limitează accesul la datele clientelor și separă administrarea salonului de operațiile specialistei.
- **Evidence:** Cerința Sprintului 4 și matricea de drepturi ajustată de utilizator.
- **Source:** user · confidence high

---

## D-019 · Recepție, Waitlist și descărcarea agendei personale
- **Status:** approved
- **Date:** 2026-12-02
- **Confirmed:** 2026-12-02
- **Rule:** Ioana creează la recepție programări direct `CONFIRMED` cu nume și telefon, gestionează anulările și mutările în Zi Full și sub 24 h și poate crea sau muta pentru clientele blocate online fără resetare. Waitlist la recepție permite consultarea și expedierea unei oferte active nestrimise, cu prioritatea D-004. Fluxurile publice respectă D-007, D-009, D-010 și D-018.
  Descărcarea din Recepție include programările `CONFIRMED` din ziua sau săptămâna afișată, pentru una sau ambele specialiste. Descărcarea din Agenda mea include programările proprii încă neîncheiate din perioada afișată, confirmate sau în termenul de confirmare. Exportul marchează programările în termenul de confirmare cu `STATUS:TENTATIVE`. Agenda afișează ca „Confirmată” o programare marcată prematur `COMPLETED` până la ora de sfârșit. Abonarea iCal urmează D-017.
- **Why:** Agenda personală poate fi descărcată și când perioada afișată conține numai rezervări în termenul de confirmare.
- **Evidence:** Utilizatorul a aprobat planul și propunerea D-019 la 2026-12-02.
- **Source:** user · confidence high

---

## D-016 · Zile demonstrative pentru Waitlist
- **Status:** approved
- **Date:** 2026-11-30
- **Confirmed:** 2026-11-30
- **Rule:** Seed-ul local poate crea 2–3 zile lucrătoare viitoare comune Ioanei și Anei, în ora studioului, cu excepții de orar 09:00–17:00. Zilele sunt ocupate cu programări demonstrative `CONFIRMED` și etape din catalog. Rerularea păstrează zilele demonstrative încă pline și alege zile eligibile pentru a înlocui zilele folosite. Programările, excepțiile de orar și cererile Waitlist existente se păstrează. Orarul săptămânal urmează D-004.
- **Why:** Permite demonstrarea înscrierii, a anulării și a confirmării din Recepție pe date relative la ziua curentă.
- **Evidence:** Utilizatorul a aprobat planul și excepția D-016 pentru intervalul 09:00–17:00.
- **Source:** user · confidence high

## D-017 · Interval și conținut pentru abonarea la iCalendar
- **Status:** approved
- **Date:** 2026-11-30
- **Confirmed:** 2026-11-30
- **Rule:** Feed-ul privat al fiecărui cont fix de personal include programările `CONFIRMED` încă în curs sau viitoare și programările `COMPLETED` automat, încheiate în ultimele 30 de zile. Feed-ul folosește UTC, identificatori iCalendar stabili și nu include datele de contact ale clientelor. URL-ul de abonare este creat la prima cerere autentificată și poate fi regenerat numai de titularul autentificat; regenerarea revocă URL-ul anterior.
- **Why:** Oferă abonare la agenda actualizată fără să expună calendarul printr-o sesiune de personal.
- **Evidence:** Aprobarea utilizatorului pentru planul și decizia D-017, 2026-11-30.
- **Source:** user · confidence high
