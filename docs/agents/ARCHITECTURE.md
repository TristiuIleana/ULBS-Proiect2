# Arhitectura P38

## Componente

| Componentă | Cale | Rol |
| --- | --- | --- |
| API NestJS | `server/src/` | Catalog, simulator, geocodare, conturi și administrare |
| Interfață React | `frontend/` | Catalog, hartă, comparații, simulator, ghid și cont |
| Date oficiale agregate | `data/` | Surse, parsere, fixtures, catalog și index local de adrese |
| PostgreSQL | serviciu Docker separat | Catalog persistent, mapări auditate, conturi și cache |

## Date

La pornire, serverul aplică migrarea și încarcă o singură dată catalogul inițial. Scrierile de import și mapare rulează în tranzacții serializate printr-un lock PostgreSQL. Un import ulterior actualizează datele aceleiași oferte fără a pierde o mapare corectată de administrator. Oferta se identifică prin an și cod, iar seria comparabilă se păstrează în tabela de mapări.

API-ul transmite mediile ca șiruri zecimale. PostgreSQL stochează mediile în coloane `numeric`, iar simulatorul compară valori cu `decimal.js`. Profilul are acces printr-o sesiune cu expirare și cookie HTTP-only. Geocodarea rulează în aplicație printr-un index local, iar distanța afișată este în linie dreaptă.

## Rulare și deploy

Dockerfile construiește React și NestJS. Serviciul `app` ascultă pe `0.0.0.0:8000`, servește interfața și rutele `/api` și citește `DATABASE_URL` la pornire. Compose local expune portul `17173`. În producție, reverse proxy-ul accesează `app:8000`. Datele PostgreSQL rămân pe volumul serviciului de bază de date.

Workflow-ul [deploy](../../.github/workflows/deploy.yml) publică imaginea GHCR și actualizează serviciile din configurația Compose de pe server. [CI](../../.github/workflows/ci.yml) testează aplicația cu PostgreSQL 16. [Scriptul smoke](../../scripts/smoke.sh) verifică interfața și endpoint-urile după instalare.
