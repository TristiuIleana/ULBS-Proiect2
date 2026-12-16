# Arhitectura P38

## Componente

| Componentă | Cale | Rol |
| --- | --- | --- |
| API NestJS | `server/src/` | Catalog, simulator, geocodare, conturi și administrare |
| Interfață React | `frontend/` | Catalog, hartă, comparații, simulator, ghid și cont |
| Date oficiale agregate | `data/` | Surse, parsere, fixtures, catalog și index local de adrese |
| PostgreSQL | serviciu Docker separat | Catalog persistent, mapări auditate, conturi și cache |

Interfața folosită de clientul React este descrisă de [C-002](CONTRACTS.md#c-002--api-ul-http-p38).

## Date

La pornire, serverul aplică migrările și încarcă o singură dată catalogul inițial. Scrierile Admin în catalog rulează în tranzacții serializate printr-un lock PostgreSQL. Oferta se identifică prin an și cod, iar seria comparabilă se păstrează în tabela de mapări. Importul actualizează ofertele și păstrează mapările existente și înregistrările de liceu editate manual. Un an înregistrat fără oferte apare în Admin și devine vizibil în catalog și simulator odată cu prima ofertă.

API-ul transmite mediile ca șiruri zecimale. PostgreSQL stochează mediile în coloane `numeric`, iar simulatorul compară valori cu `decimal.js`. Profilul și Admin folosesc sesiuni cu expirare și cookie HTTP-only. Rutele Admin verifică rolul în baza de date. Geocodarea caută adresele exacte ale liceelor în PostgreSQL înainte de a folosi indexul local. Cheia de cache include coordonatele liceului găsit, iar distanța se calculează în linie dreaptă.

## Rulare și deploy

Dockerfile construiește React și NestJS. Serviciul `app` ascultă pe `0.0.0.0:8000`, servește interfața și rutele `/api` și citește `DATABASE_URL` la pornire. Compose local expune portul `17173`. În producție, reverse proxy-ul accesează `app:8000`. Datele PostgreSQL rămân pe volumul serviciului de bază de date.

Workflow-ul [deploy](../../.github/workflows/deploy.yml) publică imaginea GHCR și actualizează serviciile din configurația Compose de pe server. [CI](../../.github/workflows/ci.yml) testează aplicația cu PostgreSQL 16. [Scriptul smoke](../../scripts/smoke.sh) verifică interfața și endpoint-urile după instalare.
