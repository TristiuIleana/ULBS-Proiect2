# Design P38

Interfața pentru elevi și părinți păstrează tema luminoasă indiferent de tema sistemului. Media, anul și poziția opțiunii apar lângă rezultatul pe care îl descriu.

| Rol | Culoare |
| --- | --- |
| Fundal | `#F8FAFC` |
| Card și antet | `#FFFFFF` |
| Text | `#0F172A` |
| Text secundar | `#475569` |
| Contur card | `#E2E8F0` |
| Contur control | `#94A3B8` |
| Accent | `#4F46E5` |
| Accent activ | `#3730A3` |
| Fundal de selecție | `#EEF2FF` |
| Text pe accent | `#FFFFFF` |
| Marjă peste prag | text `#166534`, fundal `#DCFCE7` |
| Egalitate sau rezultat incert | text `#9A3412`, fundal `#FFEDD5` |
| Marjă sub prag | text `#991B1B`, fundal `#FEE2E2` |
| Hartă | fundal `#F7F9FA`, drumuri `#C6CFDB`, drumuri principale `#9DAAC0`, ape `#9ECFE4`, păduri `#DAE8DC`, limite `#9CA9BE` |

Antetul are fundal alb și indică pagina activă prin accentul indigo. Cardurile au contur fin, colțuri de 16 px și umbră discretă. Tipografia de sistem folosește titluri de 32–48 px, text de 16 px și etichete secundare de 14 px. Spațierea urmează multipli de 4 px, focusul este vizibil, iar tabelele pot derula local pe ecrane înguste.

Ecusoanele de marjă afișează valoarea cu semn și un text scurt. Verdele indică o medie peste prag, roșul indică o medie sub prag, iar portocaliul indică egalitatea, un prag lipsă sau un an necomparabil. O marjă numerică poate fi afișată și pentru un prag cunoscut, dar necomparabil, cu eticheta „Incert”.

Harta Leaflet folosește un fundal vectorial local de culoare deschisă, cu drumuri gri, ape albastre și zone verzi discrete. Geometria simplificată provine din extrasul OpenStreetMap pentru România. Catalogul și panoul de licee partajează biblioteca Leaflet locală și folosesc același fișier GeoJSON ca aplicația. Marcajele rămân interactive și fundalul se afișează fără cereri de tile-uri. [Extras Geofabrik](https://download.geofabrik.de/europe/romania.html) · [Date OpenStreetMap și licența ODbL](https://www.openstreetmap.org/copyright)

## Machete aprobate

Deschide [indexul de previzualizare](http://localhost:17174/preview-grid.html) pentru a parcurge cele cinci ecrane Public și cele trei ecrane Admin. Fiecare ecran are propriul fișier HTML și folosește tema luminoasă inclusiv când sistemul solicită o temă întunecată. [Registrul de design](registry.yaml) include rutele Admin, capturile aprobate și capturile aplicației pe desktop și mobil.

| Ecran | Machetă |
| --- | --- |
| Catalog specializări | [P38-pub-catalog.html](mocks/P38-pub-catalog.html) |
| Detaliu liceu | [P38-pub-school-detail.html](mocks/P38-pub-school-detail.html) |
| Simulator | [P38-pub-simulator.html](mocks/P38-pub-simulator.html) |
| Ghid de admitere | [P38-pub-guide.html](mocks/P38-pub-guide.html) |
| Cont elev | [P38-pub-account.html](mocks/P38-pub-account.html) |
| Autentificare administrator | [P38-adm-login.html](mocks/P38-adm-login.html) |
| Medii și locuri | [P38-adm-averages.html](mocks/P38-adm-averages.html) |
| Licee și specializări | [P38-adm-schools.html](mocks/P38-adm-schools.html) |

Pe desktop, rezultatele catalogului și harta stau în coloane. Pe mobil, harta și comparațiile urmează rezultatele. Tabelul Admin derulează în interiorul cardului și păstrează antetul vizibil. Filtrele și acțiunile se așază pe mai multe rânduri la lățimi mici.

Panoul **Medii și locuri** listează catalogul oficial pentru 2024–2026. Căutarea combină textul, liceul și anul. Editarea rapidă permite salvarea sau anularea pe rând și afișează distinct valorile lipsă și zero locuri. Adăugarea unui an îl face disponibil pentru import. Importul JSON previzualizează ofertele noi, actualizate și identice înainte de aplicare.

Panoul **Licee și specializări** permite verificarea coordonatelor pe hartă și afișează istoricul modificărilor de mapare. Formularele, opțiunile și rulările salvate sunt descrise în [nota machetelor](mocks/p38.md).
