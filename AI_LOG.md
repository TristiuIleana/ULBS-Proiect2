# Jurnalul utilizării AI — P38

## Contribuții consemnate în istoricul Git

Commiturile de mai jos includ trailerul `Co-authored-by: Codex`. Descrierile rezumă contribuțiile din modificările înregistrate în Git.

| Domeniu | Lucrări și commituri |
| --- | --- |
| Implementare | API pentru catalog și simulator, interfața React și gestionarea anilor, ofertelor și liceelor în administrare. [`586485b`](https://github.com/TristiuIleana/ULBS-Proiect2/commit/586485b) · [`c64e3cd`](https://github.com/TristiuIleana/ULBS-Proiect2/commit/c64e3cd) · [`f8fd988`](https://github.com/TristiuIleana/ULBS-Proiect2/commit/f8fd988) |
| Teste | Verificări pentru previzualizări, import, autentificare și persistența catalogului administrat. [`cd5feed`](https://github.com/TristiuIleana/ULBS-Proiect2/commit/cd5feed) · [`1dd481e`](https://github.com/TristiuIleana/ULBS-Proiect2/commit/1dd481e) |
| Date | Importul rapoartelor oficiale pentru Sibiu din 2024–2026 și pregătirea indexului local de adrese pentru geocodare. [`789f725`](https://github.com/TristiuIleana/ULBS-Proiect2/commit/789f725) · [`0d6554a`](https://github.com/TristiuIleana/ULBS-Proiect2/commit/0d6554a) |
| CI și deploy | Publicarea imaginii în GHCR, actualizarea aplicației prin SSH, verificările CI și consemnarea verificărilor tehnice în producție. [`5a08634`](https://github.com/TristiuIleana/ULBS-Proiect2/commit/5a08634) · [`cf51ddc`](https://github.com/TristiuIleana/ULBS-Proiect2/commit/cf51ddc) · [`ef26db5`](https://github.com/TristiuIleana/ULBS-Proiect2/commit/ef26db5) |
| Documentație | Inițializarea documentației, consemnarea interviului și provenienței datelor, alinierea matricei de cerințe și redactarea planului de predare. [`bfa8d94`](https://github.com/TristiuIleana/ULBS-Proiect2/commit/bfa8d94) · [`f973a7e`](https://github.com/TristiuIleana/ULBS-Proiect2/commit/f973a7e) · [`c619753`](https://github.com/TristiuIleana/ULBS-Proiect2/commit/c619753) · [`54b822f`](https://github.com/TristiuIleana/ULBS-Proiect2/commit/54b822f) |

## Redactarea planului proiectului

Codex a redactat [PLAN.md](PLAN.md) pe baza documentației și a fișierelor existente din repository. A sintetizat cerințele Must și Twist, etapele, livrabilele și criteriile de verificare. Stadiul consultării și al feedbackului după demo a fost preluat din [INTERVIEW.md](INTERVIEW.md) și [FIELD.md](FIELD.md).

## Auditul tehnic și documentația de predare

Codex a consultat istoricul Git și dovezile din repository, a completat [SUBMISSION.md](SUBMISSION.md) și a consemnat stadiul validării cu dirigintele pe baza [interviului](INTERVIEW.md#feedback-după-demo-pe-live) și a [evidenței din teren](FIELD.md#stadiul-validării).

La remediere, Codex a verificat prin HTTP sursa Ministerului, a implementat marcajul anual de risc și limita comună de autentificare, a extins testele de integrare și a configurat verificarea strictă a gazdei în workflow. Capturile simulatorului provin din browserul local, iar testele API au rulat cu PostgreSQL local. [Matricea verificărilor](docs/REQUIREMENTS.md) · [Workflow-ul de deploy](.github/workflows/deploy.yml)

În sesiunea consemnată prin commitul `00e9385`, Codex a actualizat [SUBMISSION.md](SUBMISSION.md) cu rezultatele CI și ale publicării disponibile atunci și a uniformizat afișarea mediilor, pragurilor, marjelor și tendințelor la două zecimale. Câmpurile editabile au păstrat precizia valorilor folosite la salvare și calcul. [Commitul 00e9385](https://github.com/TristiuIleana/ULBS-Proiect2/commit/00e93850141dfb7ffb222e4de54fbe92845ab606)


## Notițe din lucru (decembrie 2026)

### 2026-12-04 · Structura inițială a aplicației și a documentației (`bfa8d94`, `586485b`)
- Am cerut: pornirea proiectului de admitere la liceu cu structura de bază, API-ul pentru catalog/simulator și documentația inițială.
- Am primit: scheletul aplicației, rutele de bază pentru catalog și simulator și primele fișiere de documentație.
- Ce am corectat/respins și de ce: am ținut ca scopul să fie clar orientat pe admiterea la licee și am verificat ca documentația să nu rămână doar o schiță goală.
- Ce am învățat: dacă pui ordinea și structura de la început, eviți să rescrii totul mai târziu.

### 2026-12-05 · Importul datelor oficiale Sibiu și indexul de adrese (`789f725`, `0d6554a`)
- Am cerut: aducerea datelor reale de admitere (2024–2026) pentru Sibiu și pregătirea indexului local pentru geocodare.
- Am primit: importul rapoartelor oficiale și indexul de adrese, plus documentarea provenienței datelor.
- Ce am corectat/respins și de ce: am verificat să fie clar notată sursa și proveniența datelor, fără să se piardă ce vine din rapoarte și ce este index local.
- Ce am învățat: la date reale contează mult să știi exact de unde vin și cum sunt pregătite.

### 2026-12-07 · Interfața React și zona de administrare (`c64e3cd`, `f8fd988`)
- Am cerut: interfața pentru catalog, comparare și simulator, plus administrarea pentru ani, oferte și licee.
- Am primit: paginile și componentele React pentru utilizator și panoul de administrare.
- Ce am corectat/respins și de ce: am ajustat din mers modul în care se afișează informațiile ca să fie ușor de urmărit la comparare și în administrare.
- Ce am învățat: o interfață aerisită și clară face diferența când ai multe licee și specializări de comparat.

### 2026-12-08 · Formatarea zecimalelor și actualizarea predării (`00e9385`)
- Am cerut: uniformizarea afișării mediilor, pragurilor, marjelor și tendințelor la două zecimale și actualizarea SUBMISSION.md.
- Am primit: afișarea la două zecimale în UI și actualizarea documentației de predare.
- Ce am corectat/respins și de ce: am vrut ca valorile editabile să își păstreze precizia la salvare și calcul, chiar dacă pe ecran se afișează rotunjit la două zecimale.
- Ce am învățat: afișarea pentru utilizator și precizia de calcul nu trebuie amestecate.

### 2026-12-09 · CI/CD, Docker și deploy pe server (`5a08634`, `cf51ddc`, `ef26db5`)
- Am cerut: rularea pipeline-ului CI, publicarea imaginii în GHCR și deploy pe serverul live, fără să stric configurarea locală.
- Am primit: workflow-ul de build/deploy și verificările pe serverul live.
- Ce am corectat/respins și de ce: am scos fallback-ul vechi din docker-compose în repo (`cf51ddc`) și am păstrat docker-compose.yml local neatins, fără git pull peste modificările mele locale.
- Ce am învățat: la deploy contează mult să ai grijă ce rămâne local pe mașină și ce ajunge în repo și pe server.

### 2026-12-10 · Feedback după demo și stadiul cerințelor (`INTERVIEW.md`, `FIELD.md`, `REQUIREMENTS.md`)
- Am cerut: consemnarea feedbackului primit după demo și ținerea realistă a statusurilor în matricea de cerințe.
- Am primit: actualizarea evidențelor din teren/interviu și marcarea stadiilor în REQUIREMENTS.md.
- Ce am corectat/respins și de ce: am refuzat să forțez în OK rândurile care încă așteaptă confirmare formală (cele trei rânduri PARTIAL), ca să fie totul cinstit la evaluare.
- Ce am învățat: e mai bine să lași PARTIAL unde lipsește confirmarea decât să bifezi OK pe hârtie.

### 2026-12-12 · Invitații Admin și recuperarea/schimbarea parolei
- Am cerut: fluxurile pentru invitațiile de admin și schimbarea/resetarea parolei fără să stric ce funcționa deja.
- Am primit: rutele și ecranele pentru invitații, resetare/schimbare parolă și precompletarea emailului la login-ul de admin.
- Ce am corectat/respins și de ce: am păstrat precompletarea emailului la admin pentru că îmi era utilă, dar am cerut să se blocheze înscrierea normală pe un email cu invitație de admin activă (409), ca să nu ocupe altcineva adresa.
- Ce am învățat: la conturi și invitații trebuie tratate explicit cazurile în care două fluxuri se suprapun pe același email.

### 2026-12-15 · Teste care chiar pică când ceva nu merge (`3d2a38c`, `7749769`)
- Am cerut: verificarea suitei de teste să nu fie doar de formă sau dependente de ordinea de rulare.
- Am primit: identificarea punctelor slabe (resetare/schimbare parolă, cache, rollback la import, rulare izolată a testelor API) și întărirea testelor.
- Ce am corectat/respins și de ce: nu am vrut teste care trec chiar dacă lipsește funcționalitatea, așa că am cerut verificări reale pe cereri, cache, rollback după o scriere începută la import și izolarea testelor rulate individual.
- Ce am învățat: un test este bun doar dacă pică atunci când se strică regula pe care o testează.

### 2026-12-16 · Materii de BAC pe profil după feedback (`1940892`, `15c5c47`)
- Am cerut: afișarea materiilor de bacalaureat în funcție de profil din feedbackul primit, fără chat box și fără să modificăm rândurile PARTIAL.
- Am primit: secțiunea cu materii de bacalaureat în catalog, la detalii și la comparare.
- Ce am corectat/respins și de ce: când am verificat pe site la Economic, nu mi s-a părut ok că apărea doar matematica și materia la alegere fără română (și fără limbă maternă unde e cazul), așa că am cerut punerea lor clar pe rânduri separate și am reverificat live.
- Ce am învățat: după deploy merită să verifici cazuri concrete în browser, nu doar un singur exemplu.

### 2026-12-16 · Securitate, contract HTTP și alinierea registrului (`a8f6760`, `d63429f`, `88d1217`)
- Am cerut: auditul și remedierea de securitate, contractul API și alinierea deciziilor D-/C-, fără git pull, fără să atingem docker-compose.yml local și fără să schimbăm rândurile PARTIAL.
- Am primit: rate limit în baza de date, verificări CSRF, 400 pe inputuri greșite, CSP și HSTS, documentarea celor 31 de rute în API.md / C-002 și actualizarea D-002, D-003 și D-024.
- Ce am corectat/respins și de ce: am vrut limite persistente (nu doar în memorie), header-ele CSP și HSTS active și modificarea deciziilor vechi doar cu trimitere clară la deciziile P38 în vigoare.
- Ce am învățat: codul, testele, securitatea și registrul de decizii trebuie aduse la același numitor comun înainte de predare.

### Remedierea auditului de securitate pornind de la `79565a5`

- Cerere aprobată. Remedierea configurației Admin și SMTP, rezervarea adreselor administrative, păstrarea identității administratorului de bootstrap la rotație, validarea NUL, limitarea geocodării și izolarea profilurilor. Parola PostgreSQL din istoricul Git și procedura de rotație sunt documentate în [README](README.md#parola-postgresql-din-istoricul-git). Rotația rămâne neconfirmată.
- Implementare. Configurația se validează înainte de publicare și la pornirea în producție. PostgreSQL păstrează ID-ul administratorului de bootstrap și aplică limita separată de 30 de cereri de geocodare pe minut per IP. Cache-ul expiră după 24 de ore și are un plafon de 10.000 de intrări. D-026 înlocuiește D-024, iar D-020 și contractul C-002 consemnează regulile actuale.
- Verificare izolată. Prima rundă a trecut 48 de teste Node cu PostgreSQL, 7 teste Chromium, auditul npm fără vulnerabilități, buildul și smoke-ul Docker. După completarea testelor de editare și import Admin cu răspuns HTTP 400 pentru NUL și de refuz al schimbării bootstrap către o adresă ocupată, au trecut 50 de teste Node cu PostgreSQL, aceleași 7 teste Chromium și lintul.
- Limite. Schimbările sunt în worktree-ul `fix/p38-security-remediation`. Fișierul local `docker-compose.yml` și rândurile `P38-F-06`, `P38-TW-06` și `P38-DOD-04` au rămas intacte. Verificarea nu a inclus publicarea remediilor sau un deploy în producție.
