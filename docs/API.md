# API HTTP P38

[Contractul C-002](agents/CONTRACTS.md#c-002--api-ul-http-p38) se aplică rutelor publicate sub `/api`, la aceeași origine ca interfața. Tabelele folosesc căi relative la acest prefix. Trimite corpurile JSON cu `Content-Type: application/json`. Răspunsurile sunt JSON, cu excepția PDF-ului și a răspunsurilor `204`, care au corpul gol.

## Acces și formate comune

- **Public** permite accesul fără sesiune. **Sesiune** cere un cont autentificat. **Admin** cere o sesiune cu rolul `admin`. **Elev** cere rolul `user` și o adresă din afara domeniilor `admin.*`.
- Loginul și înregistrarea setează cookie-ul `p38_session` pentru 7 zile, cu `HttpOnly`, `SameSite=Lax`, `Path=/` și `Secure` pe HTTPS. La cererile de modificare cu cookie, trimite un `Origin` de aceeași origine sau, în absența acestuia, un `Referer` de aceeași origine. O origine declarată diferită poate fi respinsă și fără cookie. Răspunsurile API folosesc `Cache-Control: no-store`.
- `grade` și `cutoff` sunt șiruri zecimale între 1 și 10, cu punct și cel mult șase zecimale. Exemplu `"8.399"`. Mediile, diferențele și tendințele se transmit ca șiruri pentru a păstra precizia. Tabelele precizează unde se acceptă `null`.
- `options` este o listă ordonată cu cel mult 150 de identificatori unici `seriesId`, fiecare având între 1 și 250 de caractere, fără NUL. Poziția din lista de simulare începe de la 1.
- `email` este o adresă validă de maximum 254 de caractere, curățată la capete și convertită la litere mici. `password` are 1–200 de caractere la login și 12–200 la înregistrare, resetare sau schimbare.
- `User` conține `{ id, email, role, grade, address, options }`. `role` este `user` sau `admin`, iar `grade` poate fi `null`. Identitatea și rolul sunt stabilite pe server.

## Catalog, simulare și ghid

| Metodă și cale | Acces | Cerere | Răspuns de succes |
| --- | --- | --- | --- |
| `GET /health` | Public | — | `200 { status: "ok" }` după verificarea bazei de date. |
| `GET /catalog` | Public | — | `200 Catalog`. Include anii cu oferte și câmpul `baccalaureate` pentru fiecare ofertă. |
| `GET /explore` | Public | Parametru query opțional `grade`. | `200 { series: Series[] }`, cu seriile ordonate descrescător după ultimul prag publicat. Seriile fără prag vin la final. |
| `GET /guide` | Public | — | `200 { title, validated, steps, example, limitations, sources }`. `steps` conține `{ title, text }`, iar `sources` conține `{ name, url }`. `validated` este `false` în implementarea curentă. |
| `POST /geocode` | Public | `{ address }`, între 3 și 400 de caractere după eliminarea spațiilor de la capete, fără NUL. | `200 { matched, location, distances }`. `location` este `{ latitude, longitude, precision }` sau `null`. `precision` este `address`, `street` sau `locality`. `distances` asociază ID-urile liceelor cu distanțele numerice în kilometri. O adresă negăsită produce `matched: false`, `location: null` și `distances: {}`. |
| `POST /simulator` | Public | `{ grade, options }`, cu `grade` obligatorie. | `200 { risky, years }`. Fiecare rezultat anual are `{ year, status, position, seriesId, margin, earlierUnknown, risky }`. `status` este `above`, `tie`, `below` sau `unknown`. `position`, `seriesId` și `margin` pot fi `null`. |
| `POST /export` | Sesiune | `{ grade, options }`, cu cel puțin o opțiune. | `200 application/pdf`, atașament `optiuni-admitere-sibiu.pdf`. Ordinea opțiunilor este cea trimisă în cerere. |

`Catalog` conține `{ years, schools, offerings, sources, warnings }`. `years` este o listă de ani întregi, `sources` conține `{ year, url }`, iar `warnings` este o listă de șiruri.

- `School` conține `{ id, name, address, latitude, longitude }`. Coordonatele sunt numere sau `null`.
- `Offering` conține `{ year, code, schoolId, seriesId, profile, name, language, bilingual, track, attendance, dual, seats, occupied, cutoff, comparable }`. `dual` și `comparable` sunt booleene. `seats` și `occupied` sunt întregi sau `null`, iar `cutoff` este șir zecimal sau `null`.
- `Series` conține `{ id, latest, latestCutoff, cutoffYear, min, max, trend, history }`. `latest` este ultima ofertă din serie. `history` conține ofertele în ordine cronologică, cu câmpul `margin` calculat dacă a fost transmisă media și există pragul. `latestCutoff`, `cutoffYear`, `min`, `max`, `trend` și fiecare `margin` pot fi `null`. Minimul, maximul și tendința folosesc istoricul comparabil.
- `baccalaureate` conține `{ common, motherTongue, compulsory, electives, note }`. `common` este proba de limba și literatura română. `motherTongue` și `compulsory` pot fi `null`. `electives` este lista de discipline la alegere, goală când profilul nu este mapat. `note` marchează caracterul orientativ. În `/explore`, câmpul apare în `latest`.

## Cont, autentificare și invitații

| Metodă și cale | Acces | Cerere | Răspuns de succes |
| --- | --- | --- | --- |
| `GET /session` | Public | — | `200 { user: User \| null }`. |
| `POST /register` | Public | `{ email, password }`. | `201 { user: User }`, cu rolul `user` și cookie de sesiune. Domeniile `admin.*`, adresa de bootstrap, conturile existente și adresele cu invitație Admin activă produc `409`. |
| `POST /accounts/register` | Public | Aceeași schemă ca `/register`. | Alias cu același răspuns și aceeași limită de încercări. |
| `POST /login` | Public | `{ email, password }`. | `200 { user: User }` și cookie de sesiune. |
| `POST /logout` | Public | — | `200 { user: null }`. Revocă sesiunea furnizată și șterge cookie-ul. |
| `PUT /profile` | Sesiune | `{ grade, address, options }`. `grade` poate fi `null`, iar `address` poate fi vidă și are maximum 400 de caractere, fără NUL. | `200 { user: User }` cu profilul sesiunii curente. |
| `POST /password-reset/request` | Public | `{ email }`. | `202 { accepted: true }` dacă recuperarea prin e-mail este configurată. Răspunsul nu confirmă existența contului sau livrarea codului. |
| `POST /password-reset/confirm` | Public | `{ email, code, password }`. Codul are 64 de caractere hexazecimale și expiră după 15 minute. | `204`. Consumă codul și revocă sesiunile contului. |
| `POST /password-change` | Elev | `{ currentPassword, password }`. | `204`. Păstrează sesiunea curentă și revocă celelalte sesiuni și codurile de resetare. |
| `GET /admin/login-hint` | Public | — | `200 { email: string \| null }`. Folosește `ADMIN_EMAIL` pentru precompletare când este configurat. |
| `POST /admin/login` | Public | `{ email, password }` ale unui Admin. | `200 { user: User }` și cookie de sesiune. Un cont fără rolul Admin primește `401` pe această rută. |
| `POST /admin/invitations` | Admin | `{ email }`, cu domeniul `admin.*`. | `201 { code, expiresAt }`. Codul are 64 de caractere hexazecimale, este de unică folosință și expiră după 24 de ore. `expiresAt` este o dată ISO 8601. O adresă ocupată sau rezervată pentru bootstrap produce `409`. |
| `POST /admin/register` | Public | `{ email, password, code }`. Adresa cu domeniul `admin.*` trebuie să corespundă invitației active. | `201 { user: User }`, cu rolul `admin` și cookie de sesiune. |

Loginurile folosesc împreună limita de 10 încercări per IP în 15 minute. Înscrierea publică, înscrierea Admin, cererea de resetare, confirmarea și schimbarea parolei au fiecare un contor separat, cu aceleași limite. Contoarele sunt păstrate în PostgreSQL.

Geocodarea are un contor PostgreSQL separat, cu 30 de cereri per IP într-un minut de la prima cerere. Depășirea cotei întoarce `429` cu antetul `Retry-After`, în secunde.

## Administrarea catalogului

Toate rutele din acest tabel cer rolul Admin. Anii din corp sunt numere întregi între 2000 și 2100. Folosește patru cifre pentru anii din căi. Codul ofertei este un șir, inclusiv atunci când conține numai cifre.

| Metodă și cale | Cerere | Răspuns de succes |
| --- | --- | --- |
| `GET /admin/catalog` | — | `200 Catalog`, inclusiv anii fără oferte. Ofertele sunt returnate fără câmpul calculat `baccalaureate`. |
| `GET /admin/history` | — | `200 { imports, mappings }`. Importurile au `{ id, origin, imported_at, years, sources, warnings, records }`, iar mapările au `{ changed_at, year, code, previous_series, previous_comparable, next_series, next_comparable }`. |
| `POST /admin/years` | `{ year }`. | `201 { year }`. |
| `POST /admin/schools` | `{ name, address, latitude, longitude }`. | `201 School`. |
| `PATCH /admin/schools/:id` | Aceleași patru câmpuri ca la creare. | `200 School`. |
| `POST /admin/offerings` | `{ year, code, schoolId, name, language, seriesId, comparable }`. | `201 { year, code }`. |
| `PATCH /admin/offerings/:year/:code` | `{ cutoff, seats }`. Ambele câmpuri acceptă `null`. `seats` acceptă și un întreg între 0 și 10.000. | `200 { updated: true }`. |
| `PATCH /admin/offerings/:year/:code/details` | `{ name, language, seriesId, comparable }`. | `200 { updated: true }`. |
| `PATCH /admin/mappings/:year/:code` | `{ seriesId, comparable }`. | `200 { updated: true }`. |
| `POST /admin/import/preview` | `Catalog` pentru import. | `200 { added, updated, unchanged, records, warnings }`. Previzualizarea nu scrie în catalog. |
| `POST /admin/import` | `Catalog` pentru import. | `201 { records, warnings }`. Importul aplică modificările într-o tranzacție. |

Pentru scrierea unui liceu, `name` are 1–250 de caractere, `address` are 1–400 de caractere, iar coordonatele sunt fie ambele `null`, fie ambele numere în intervalele `[-90, 90]` și `[-180, 180]`. La crearea unei oferte, `code` are 1–80 de caractere. La crearea sau editarea detaliilor unei oferte, `name` are 1–500 de caractere, `language` și `seriesId` au 1–250, iar `comparable` este boolean. Câmpurile text de catalog, inclusiv cele din import, și identificatorii text din căi nu acceptă NUL.

La import, `years`, `schools` și `offerings` au cel puțin o intrare. Anii și ID-urile liceelor trebuie să fie unice, iar fiecare ofertă trebuie să trimită la un an și un liceu din document. Perechea `(year, code)` este unică. O serie poate avea cel mult o ofertă comparabilă într-un an. Câmpurile `bilingual`, `track`, `attendance`, `dual` și `occupied` pot lipsi la import. Schema completă este în [validatoarele catalogului](../server/src/domain.ts).

## Erori

Erorile JSON au de regulă `{ statusCode, message }` și pot include câmpul `error`. `message` este fie un șir, fie o listă de mesaje de validare de forma `câmp: explicație`. Refuzul de origine folosește direct `{ message: "Origine neacceptată." }`. Citește codul din statusul HTTP.

| Status | Cazuri și mesaje reprezentative |
| --- | --- |
| `400` | Câmpuri lipsă, format sau valori invalide, cod de invitație ori resetare invalid sau expirat. JSON-ul malformat primește „Corpul cererii nu conține JSON valid.” Datele de profil cu NUL sunt respinse la validare. |
| `401` | Sesiune lipsă sau expirată, credențiale greșite ori parolă curentă incorectă. Exemple „Autentifică-te pentru a continua.” și „E-mail sau parolă incorectă.” |
| `403` | Sesiune fără rolul cerut sau origine respinsă. Exemple „Ai nevoie de acces de administrator.” și „Origine neacceptată.” |
| `404` | Rută API necunoscută ori resursă inexistentă la o operație asupra catalogului. Exemplu „Specializare inexistentă pentru anul ales.” |
| `409` | Cont existent, adresă rezervată, invitație pentru o adresă ocupată sau conflict de an, cod ori mapare. Exemplu „Adresa de e-mail nu este disponibilă pentru înregistrare.” |
| `413` | Corp JSON peste limita parserului de 4 MB. |
| `429` | Limita de încercări a fost depășită. Antetul `Retry-After` indică timpul de așteptare în secunde. |
| `500` | Eroare internă neașteptată, cu mesaj generic „Internal server error”. |
| `503` | PostgreSQL indisponibil la verificarea de sănătate sau recuperarea prin e-mail neconfigurată. |

Comportamentul este verificabil în [controllerul API](../server/src/api.ts), [configurația HTTP](../server/src/main.ts), [testele API](../server/test/api.test.cjs) și [testele pentru parole](../server/test/password.test.cjs).
