# Patterns — ULBS-Proiect

<!-- graffino-agentic:begin v1 -->
> How we build things here. Copy only `approved` entries. `candidate` = seen once or
> not yet confirmed; agents add these freely. Promotion needs the user's OK.
<!-- graffino-agentic:end -->

## Index
- PATTERN-001 · Containerized server execution · approved
- PATTERN-002 · Recheck slot availability after a PostgreSQL row lock · candidate
- PATTERN-003 · Durable claim before a scheduled SMTP send · candidate
- PATTERN-004 · Reîncarcă disponibilitatea după commit prin SSE · candidate
- PATTERN-005 · Verifică același termen la citirea și reutilizarea unui slot · candidate
- PATTERN-006 · Verifică aceeași sesiune pentru documentul intern și API · candidate
- PATTERN-007 · Blochează schimbările de catalog împreună cu rezervările · candidate
- PATTERN-008 · Refolosește sincronizarea jobului înainte de citiri · candidate
- PATTERN-009 · Citește împreună listele legate de aceeași tranzacție · candidate
- PATTERN-010 · Păstrează istoricul la rerularea datelor demonstrative · candidate
- PATTERN-011 · Leagă un feed privat de abonare de titularul personalului · candidate
- PATTERN-012 · Serializează mutările de program prin lock-ul specialistei · candidate
- PATTERN-013 · Refolosește un control accesibil pentru afișarea parolei · candidate
- PATTERN-014 · Normalizează telefonul RO la limita formularului · candidate
- PATTERN-015 · Returnează politica zilei împreună cu disponibilitatea · candidate
- PATTERN-017 · Folosește istoricul routerului cu accesul la document verificat · candidate
- PATTERN-018 · Publică imaginea înainte de deploy · candidate
- PATTERN-019 · Preia pragurile din raportul anului de referință · candidate
- PATTERN-020 · Servește resursele existente în previzualizarea machetelor · candidate
- PATTERN-021 · Include coordonatele editabile în cheia de cache a geocodării · candidate
- PATTERN-022 · Verifică cheia gazdei SSH înainte de publicare · candidate
- PATTERN-023 · Consumă invitația în tranzacția care acordă accesul · candidate
- PATTERN-024 · Refolosește pictograme decorative în controalele cu text · candidate
- PATTERN-025 · Grupează contextul și acțiunea principală în antetul paginii · candidate
- PATTERN-026 · Partajează contoarele de rate limit prin PostgreSQL · candidate
- PATTERN-027 · Rulează CI reutilizabil înainte de publicare · candidate
- PATTERN-028 · Verifică aceeași configurație înainte de publicare și la pornire · candidate

### [Test database](patterns/test-database.md)
- PATTERN-016 · Izolează testele PostgreSQL care simulează timpul · candidate

---

## PATTERN-001 · Containerized server execution
- **Status:** approved
- **Confirmed:** 2026-12-10
- **Use when:** Defining or launching backend services, databases, or API components.
- **How:** Encapsulate runtime dependencies and configuration in Dockerfile and docker-compose.yml files.
- **Example:** docs/agents/DECISIONS.md
- **Why:** Eliminates environment discrepancies and provides standard startup workflows.
- **Source:** user · confidence high

---

## PATTERN-002 · Recheck slot availability after a PostgreSQL row lock
- **Status:** candidate
- **Use when:** Confirming a booking from a previously displayed slot.
- **How:** Acquire a row lock for the specialist in a `READ COMMITTED` transaction. Re-read the shift and busy stages using the same transaction client, then save the booking and stages atomically. Keep the database exclusion constraint as a backstop.
- **Example:** [AppointmentsService](https://github.com/TristiuIleana/ULBS-Proiect/blob/5e6650fcf4b8489d49f2631a2c175ce874c1e776/server/src/modules/appointments/appointments.service.ts)
- **Why:** A waiting request rechecks against the committed booking and still permits interleaving during free stages.
- **Source:** Sprint 2 implementation · confidence high

---

## PATTERN-003 · Durable claim before a scheduled SMTP send
- **Status:** candidate
- **Use when:** Concurrent scheduler runs can dispatch the same transactional notification.
- **How:** Atomically persist a claim for the eligible record, recheck the current appointment state before SMTP, and record acceptance. Reopen a claim only after a definite pre-acceptance failure. Reconcile ambiguous results by stable Message-ID.
- **Example:** [NotificationJobsService](https://github.com/TristiuIleana/ULBS-Proiect/blob/5e6650fcf4b8489d49f2631a2c175ce874c1e776/server/src/modules/notifications/notification-jobs.service.ts)
- **Why:** Repeated runs, concurrent workers and restarts honor the same claim. Ambiguous delivery does not trigger a duplicate.
- **Source:** Sprint 3 implementation · confidence high

---

## PATTERN-004 · Reîncarcă disponibilitatea după commit prin SSE
- **Status:** candidate
- **Use when:** Mai multe pagini deschise afișează sloturile unei specialiste.
- **How:** După commit, Serverul publică prin SSE numai ziua afectată pe fluxul specialistei. Browserul recitește disponibilitatea pentru perioada afișată și la reconectare. Tranzacția verifică din nou disponibilitatea înainte de a salva.
- **Example:** [AvailabilityController](https://github.com/TristiuIleana/ULBS-Proiect/blob/5e6650fcf4b8489d49f2631a2c175ce874c1e776/server/src/modules/availability/availability.controller.ts) și [BookingControls](https://github.com/TristiuIleana/ULBS-Proiect/blob/5e6650fcf4b8489d49f2631a2c175ce874c1e776/frontend/src/components/public/BookingControls.tsx)
- **Why:** Paginile deschise primesc rapid starea actuală, inclusiv după o reconectare.
- **Source:** Implementarea D-010 · confidence high

---

## PATTERN-005 · Verifică același termen la citirea și reutilizarea unui slot
- **Status:** candidate
- **Use when:** O rezervare temporară are un termen de expirare, iar PostgreSQL verifică suprapunerile prin starea etapelor.
- **How:** Exclude la citire rezervările expirate. Sub blocarea specialistei, folosește același moment pentru verificarea disponibilității și eliberarea etapelor înainte să scrii noua rezervare. Persistă anularea prin jobul periodic sau prin acțiunea care întâlnește rezervarea expirată, apoi publică actualizarea calendarului după commit.
- **Example:** [AppointmentsService](https://github.com/TristiuIleana/ULBS-Proiect/blob/5e6650fcf4b8489d49f2631a2c175ce874c1e776/server/src/modules/appointments/appointments.service.ts)
- **Why:** Slotul poate fi rezervat la termen, iar baza de date continuă să verifice suprapunerile.
- **Source:** Implementarea expirării din D-010 · confidence high

---

## PATTERN-006 · Verifică aceeași sesiune pentru documentul intern și API
- **Status:** candidate
- **Use when:** O aplicație SPA deservește pagini publice și pagini de personal pe aceeași origine.
- **How:** Proxy-ul verifică documentele interne prin endpointul de sesiune al Serverului. Guard-urile Serverului verifică din nou sesiunea și dreptul operației la fiecare API. Derivă specialista din sesiune pentru agenda proprie și export. Restricționează rutele de echipă prin guard-ul Admin.
- **Example:** [Proxy Vite](https://github.com/TristiuIleana/ULBS-Proiect/blob/5e6650fcf4b8489d49f2631a2c175ce874c1e776/frontend/vite.config.ts) și [controlerele de calendar](https://github.com/TristiuIleana/ULBS-Proiect/blob/5e6650fcf4b8489d49f2631a2c175ce874c1e776/server/src/modules/appointments/staff-calendar.controller.ts)
- **Why:** Accesul direct la un document, o cerere API și descărcarea calendarului respectă aceeași identitate și același domeniu de acces.
- **Source:** Implementarea D-012 și D-013 · confidence high

---

## PATTERN-007 · Blochează schimbările de catalog împreună cu rezervările
- **Status:** candidate
- **Use when:** O editare de catalog poate afecta disponibilitatea unui serviciu rezervabil.
- **How:** Ia în tranzacție aceeași blocare a specialistei folosită pentru rezervare. Recitește serviciul, verifică programările și ofertele active și salvează serviciul cu etapele într-o singură tranzacție.
- **Example:** [StaffServicesController](https://github.com/TristiuIleana/ULBS-Proiect/blob/5e6650fcf4b8489d49f2631a2c175ce874c1e776/server/src/modules/staff-access/staff-services.controller.ts)
- **Why:** O rezervare și o modificare a duratei nu pot trece simultan verificările pe configurații diferite.
- **Source:** Implementarea D-014 · confidence high

---

## PATTERN-008 · Refolosește sincronizarea jobului înainte de citiri
- **Status:** candidate
- **Use when:** O tranziție programată trebuie să fie vizibilă și între două execuții ale jobului.
- **How:** Apelează aceeași tranziție din job și înainte de citirea care depinde de ea. Reverifică eligibilitatea după blocare și salvează starea și efectele asociate într-o singură tranzacție.
- **Example:** [AppointmentsService](https://github.com/TristiuIleana/ULBS-Proiect/blob/5e6650fcf4b8489d49f2631a2c175ce874c1e776/server/src/modules/appointments/appointments.service.ts)
- **Why:** Citirile și joburile concurente produc un singur rezultat persistat.
- **Source:** Implementarea D-015 · confidence high

---

## PATTERN-009 · Citește împreună listele legate de aceeași tranzacție
- **Status:** candidate
- **Use when:** Un ecran afișează în paralel liste actualizate de aceeași operație.
- **How:** Aplică același filtru ambelor citiri și execută-le într-o tranzacție PostgreSQL `REPEATABLE READ`.
- **Example:** [StaffCalendarService.queue](https://github.com/TristiuIleana/ULBS-Proiect/blob/5e6650fcf4b8489d49f2631a2c175ce874c1e776/server/src/modules/appointments/staff-calendar.service.ts)
- **Why:** Cererea și anularea afișate provin din aceeași stare a bazei de date, inclusiv dacă o anulare are loc în timpul citirii.
- **Source:** Fluxul Waitlist din Recepție · confidence high

---

## PATTERN-010 · Păstrează istoricul la rerularea datelor demonstrative
- **Status:** candidate
- **Use when:** Seed-ul local are nevoie de date demonstrative viitoare într-o bază deja folosită.
- **How:** Marchează înregistrările demonstrative. Refolosește seturile de date încă valide și creează seturi noi pe date eligibile. Verifică rezultatul cu aceeași logică de disponibilitate ca aplicația.
- **Example:** [Seed-ul Waitlist](https://github.com/TristiuIleana/ULBS-Proiect/blob/5e6650fcf4b8489d49f2631a2c175ce874c1e776/server/prisma/waitlist-demo.ts)
- **Why:** Rerularea produce o demonstrație utilizabilă și păstrează istoricul creat prin aplicație.
- **Source:** Implementarea D-016 · confidence high

## PATTERN-011 · Leagă un feed privat de abonare de titularul personalului
- **Status:** candidate
- **Use when:** Un calendar privat trebuie citit de o aplicație externă fără sesiunea web a personalului.
- **How:** Păstrează tokenul bearer într-un tabel dedicat titularului, emite URL-ul numai prin sesiune autentificată, verifică identitatea titularului la citirea publică și revocă tokenul anterior la regenerare.
- **Example:** [StaffCalendarSubscriptionService](https://github.com/TristiuIleana/ULBS-Proiect/blob/5e6650fcf4b8489d49f2631a2c175ce874c1e776/server/src/modules/appointments/staff-calendar-subscription.service.ts)
- **Why:** URL-ul permite citirea feed-ului, iar regenerarea revocă imediat accesul vechi fără a schimba sesiunea personalului.
- **Source:** Implementarea D-017 · confidence high

---

## PATTERN-012 · Serializează mutările de program prin lock-ul specialistei
- **Status:** candidate
- **Use when:** O excepție de program sau o blocare manuală schimbă disponibilitatea de rezervare.
- **How:** Ia același lock PostgreSQL al specialistei ca fluxurile de rezervare, verifică programările active și persistă schimbarea în aceeași tranzacție. Verificările de slot includ blocările manuale ca intervale ocupate pentru toate etapele serviciului.
- **Example:** [StaffSchedulesService](https://github.com/TristiuIleana/ULBS-Proiect/blob/5e6650fcf4b8489d49f2631a2c175ce874c1e776/server/src/modules/staff-access/staff-schedules.controller.ts) și [AvailabilityService](https://github.com/TristiuIleana/ULBS-Proiect/blob/5e6650fcf4b8489d49f2631a2c175ce874c1e776/server/src/modules/availability/availability.service.ts)
- **Why:** O rezervare concurentă nu poate intra între validarea și scrierea unei modificări a programului.
- **Source:** Implementarea programelor personalului · confidence high

## PATTERN-013 · Refolosește un control accesibil pentru afișarea parolei
- **Status:** candidate
- **Use when:** Formulare de autentificare, înregistrare sau resetare colectează parole.
- **How:** Folosește același control pentru tipul de input, eticheta accesibilă a butonului ochi, stare pressed și țintă tactilă de cel puțin 40 px.
- **Example:** [PasswordInput](https://github.com/TristiuIleana/ULBS-Proiect/blob/5e6650fcf4b8489d49f2631a2c175ce874c1e776/frontend/src/components/common/PasswordInput.tsx)
- **Why:** Păstrează același comportament cu tastatura și pe mobil în toate fluxurile de acces.
- **Source:** Implementarea recuperării parolei · confidence high

## PATTERN-014 · Normalizează telefonul RO la limita formularului
- **Status:** candidate
- **Use when:** Un formular acceptă numere românești cu un prefix fix, dar API-ul cere forma internațională.
- **How:** Păstrează numai cifrele naționale în input, elimină prefixul național sau de țară duplicat, validează lungimea și conversia la forma internațională atât înainte de request, cât și în Server.
- **Example:** [RomanianPhoneField](https://github.com/TristiuIleana/ULBS-Proiect/blob/5e6650fcf4b8489d49f2631a2c175ce874c1e776/frontend/src/components/common/RomanianPhoneField.tsx) și [validarea Serverului](https://github.com/TristiuIleana/ULBS-Proiect/blob/5e6650fcf4b8489d49f2631a2c175ce874c1e776/server/src/common/romanian-phone.ts)
- **Why:** Formularele afișează un singur format, iar toate API-urile primesc aceeași valoare validată.
- **Source:** Implementarea validării telefonului RO · confidence high

## PATTERN-015 · Returnează politica zilei împreună cu disponibilitatea
- **Status:** candidate
- **Use when:** Un calendar de rezervări trebuie să explice diferența dintre o zi nelucrătoare și o zi lucrătoare fără sloturi.
- **How:** Calculează starea din politica de lucru, păstrează inventarul real al sloturilor și returnează motivul excepției și intervalele blocate în același răspuns datat.
- **Example:** [AvailabilityService.getDays](https://github.com/TristiuIleana/ULBS-Proiect/blob/5e6650fcf4b8489d49f2631a2c175ce874c1e776/server/src/modules/availability/availability.service.ts) și [DayStrip](https://github.com/TristiuIleana/ULBS-Proiect/blob/5e6650fcf4b8489d49f2631a2c175ce874c1e776/frontend/src/components/public/BookingControls.tsx)
- **Why:** Interfața poate explica disponibilitatea curentă și modificările Admin fără cereri suplimentare.
- **Source:** Afișarea programului și a intervalelor blocate · confidence high

## PATTERN-017 · Folosește istoricul routerului cu accesul la document verificat
- **Status:** candidate
- **Use when:** Aplicația oferă săgeți pentru istoricul browserului și are pagini interne protejate la solicitarea documentului.
- **How:** Pune săgețile în antetul comun și apelează istoricul din router. Folosește navigarea la nivel de document pentru linkurile care intră în paginile interne și păstrează verificarea sesiunii în pagină.
- **Example:** [HistoryNavButtons](https://github.com/TristiuIleana/ULBS-Proiect/blob/5e6650fcf4b8489d49f2631a2c175ce874c1e776/frontend/src/components/common/HistoryNavButtons.tsx) și [StaffArea](https://github.com/TristiuIleana/ULBS-Proiect/blob/5e6650fcf4b8489d49f2631a2c175ce874c1e776/frontend/src/main.tsx)
- **Why:** Controalele urmăresc istoricul filei, iar solicitările pentru documentele interne trec prin verificarea de acces existentă.
- **Source:** Implementarea navigării rapide · confidence high

## PATTERN-018 · Publică imaginea înainte de deploy
- **Status:** candidate
- **Use when:** Un workflow publică o imagine și actualizează o instalare Docker Compose de pe altă gazdă.
- **How:** Rulează comenzile Compose prin SSH după ce publicarea imaginii în registru a reușit.
- **Example:** [.github/workflows/deploy.yml](../../.github/workflows/deploy.yml)
- **Why:** Gazda poate descărca imaginea publicată de workflow înainte de actualizarea serviciilor.
- **Source:** Implementarea workflow-ului de deploy · confidence high

## PATTERN-019 · Preia pragurile din raportul anului de referință
- **Status:** candidate
- **Use when:** Un tabel anual conține atât valori pentru anul propriu, cât și valori republicate din anii anteriori.
- **How:** Preia fiecare prag din raportul anului de referință. Leagă seriile prin identificatori și atribute comparabile documentate.
- **Example:** [Importul catalogului P38](../../data/catalog.mjs)
- **Why:** Valorile republicate pot urma codurile noului an, chiar când codul a fost realocat altei specializări.
- **Source:** Verificarea rapoartelor oficiale P38 · confidence high

## PATTERN-020 · Servește resursele existente în previzualizarea machetelor
- **Status:** candidate
- **Use when:** Mai multe machete HTML folosesc harta sau datele deja prezente în repo.
- **How:** Servește resursele de la aceeași origine cu machetele. Montează fișierele sursă cu acces de citire și verifică în browser consola, răspunsurile HTTP și afișarea la lățimile vizate.
- **Example:** [Serverul de previzualizare P38](../design/preview.compose.yaml)
- **Why:** Machetele folosesc catalogul și geometria din repo fără copii ale datelor sau cereri către servicii de hartă externe.
- **Source:** Separarea machetelor P38 · confidence high

## PATTERN-021 · Include coordonatele editabile în cheia de cache a geocodării
- **Status:** candidate
- **Use when:** O adresă poate fi rezolvată dintr-o înregistrare editabilă sau dintr-un index local.
- **How:** Identifică înregistrarea curentă înainte de a calcula cheia de cache. Include coordonatele ei și versiunea indexului în cheie, astfel încât o editare sau eliminare a potrivirii schimbă cheia folosită.
- **Example:** [Geocodarea P38](../../server/src/database.ts)
- **Why:** O coordonată corectată devine disponibilă imediat, inclusiv când adresa are o intrare în cache.
- **Source:** Implementarea Admin P38 · confidence high

## PATTERN-022 · Verifică cheia gazdei SSH înainte de publicare
- **Status:** candidate
- **Use when:** Un workflow publică o imagine și o instalează apoi prin SSH pe o gazdă cunoscută.
- **How:** Verifică prezența intrării pentru gazdă în fișierul `known_hosts` înainte de publicarea imaginii. Folosește cheia confirmată printr-un canal de încredere și impune `StrictHostKeyChecking=yes` la conectare.
- **Example:** [Deploy P38](../../.github/workflows/deploy.yml)
- **Why:** Scade riscul de a publica o imagine pe care workflow-ul nu o poate instala din cauza unei configurări SSH incomplete și protejează conexiunea către gazdă.
- **Source:** Remedierea auditului P38 · confidence high

## PATTERN-023 · Consumă invitația în tranzacția care acordă accesul
- **Status:** candidate
- **Use when:** Un cod cu utilizare unică autorizează crearea unui cont în PostgreSQL.
- **How:** Șterge condiționat invitația după hash, destinatar și expirare, apoi salvează contul și sesiunea în aceeași tranzacție.
- **Example:** [Înscrierea Admin P38](../../server/src/accounts.ts)
- **Why:** O singură cerere concurentă poate valorifica invitația, iar un eșec la scriere permite reîncercarea.
- **Source:** Implementarea D-024 · confidence high

## PATTERN-024 · Refolosește pictograme decorative în controalele cu text
- **Status:** candidate
- **Use when:** Acțiunile, filtrele sau ecusoanele cu etichete text au nevoie de pictograme în mai multe ecrane P38.
- **How:** Refolosește componenta SVG, folosește `currentColor` și ascunde pictograma din arborele de accesibilitate. Păstrează eticheta textuală a controlului.
- **Example:** [Componente vizuale P38](../../frontend/src/ui.tsx)
- **Why:** Controalele au un aspect uniform, iar cititoarele de ecran anunță eticheta o singură dată.
- **Source:** Actualizarea vizuală P38 · confidence high

## PATTERN-025 · Grupează contextul și acțiunea principală în antetul paginii
- **Status:** candidate
- **Use when:** Formularul principal al unei pagini P38 folosește direct contextul din introducere.
- **How:** Așază contextul, titlul și descrierea în același panou cu formularul. Păstrează ordinea câmpurilor în DOM și adaptează grila la lățimea ecranului.
- **Example:** [Antetul și căutarea din catalog](../../frontend/src/Catalog.tsx)
- **Why:** Elevul poate înțelege pagina și începe căutarea din aceeași zonă.
- **Source:** Actualizarea de design P38 · confidence high

## PATTERN-026 · Partajează contoarele de rate limit prin PostgreSQL
- **Status:** candidate
- **Use when:** Un endpoint cu fereastră fixă trebuie să limiteze cererile cumulate între procesele aplicației.
- **How:** Calculează rezultatul printr-un UPSERT pe cheia contorului și folosește ceasul bazei pentru expirare. Curăță intrările expirate în loturi limitate, prin index.
- **Example:** [Rate limit P38](../../server/src/login-limit.ts)
- **Why:** Repornirea procesului păstrează fereastra, iar cererile concurente consumă din aceeași limită.
- **Source:** Remedierea auditului secțiunii F P38 · confidence high

## PATTERN-027 · Rulează CI reutilizabil înainte de publicare
- **Status:** candidate
- **Use when:** Un workflow de publicare depinde de verificările codului din aceeași revizie.
- **How:** Apelează workflow-ul CI ca job reutilizabil cu permisiuni de citire. Declară dependența jobului de publicare prin `needs` și rezervă permisiunea de publicare pentru acel job.
- **Example:** [CI](../../.github/workflows/ci.yml) · [Publish and deploy](../../.github/workflows/deploy.yml)
- **Why:** Verificările și publicarea folosesc același commit, iar eșecul unei verificări oprește construirea imaginii de deploy.
- **Source:** Remedierea fluxului de livrare P38 · confidence high

## PATTERN-028 · Verifică aceeași configurație înainte de publicare și la pornire
- **Status:** candidate
- **Use when:** O imagine și procesul de deploy folosesc aceleași variabile obligatorii de producție.
- **How:** Rulează validatorul imaginii cu acces la variabilele de producție înainte de publicare. Apelează aceeași validare la pornire, înainte de inițializarea serviciilor.
- **Example:** [Validarea P38](../../server/src/account-config.ts) · [Deploy P38](../../.github/workflows/deploy.yml)
- **Why:** Reduce diferențele dintre verificarea din workflow și cea din runtime.
- **Source:** Remedierea de securitate P38 · confidence high
