# Contracts — ULBS-Proiect

<!-- graffino-agentic:begin v1 -->
> Promises across a boundary. **Provided:** this repo owns the contract; the text
> lives here only. **Consumed:** a link to the provider's entry plus the fields this
> repo relies on. **External:** what we rely on from a third-party service.
> Changing a provided contract is a PROPOSAL (AGENTS.md → The gate) and the plan
> lists the consumers' files too. Status: `approved` · `proposed` · `superseded-by`.
<!-- graffino-agentic:end -->

## Index
- C-001 · Server container interface · provided
- C-002 · API-ul HTTP P38 · provided

---

## Provided

### C-001 · Server container interface
- **Status:** approved
- **Confirmed:** 2026-12-10
- **Interface:** Docker / Docker Compose container definitions and port mappings
- **Consumers:** Local development environment and host services
- **Shape:** Exposed container ports, health check endpoints, environment variables
- **Rules:** Must run inside Docker container per D-001
- **Evidence:** docs/agents/DECISIONS.md
- **Source:** user · confidence high

### C-002 · API-ul HTTP P38
- **Status:** approved
- **Interface:** Rutele HTTP sub `/api`, servite de aplicația NestJS la aceeași origine ca interfața React.
- **Consumers:** [Clientul React](../../frontend/src/api.ts) și [verificările smoke](../../scripts/smoke.sh).
- **Shape:** [Referința API](../API.md) documentează rutele, metodele, cererile, răspunsurile și erorile.
- **Rules:** Sesiunea este transmisă prin cookie, iar serverul verifică accesul la rutele protejate. Înscrierea publică la o adresă rezervată și emiterea unei invitații pentru o adresă ocupată produc HTTP 409. Geocodarea publică produce HTTP 429 cu `Retry-After` la depășirea cotei. Mediile și marjele circulă ca șiruri zecimale. Datele despre Bacalaureat au caracter orientativ.
- **Evidence:** [Controllerul API](../../server/src/api.ts), [inițializarea HTTP](../../server/src/main.ts) și [testele de integrare](../../server/test/api.test.cjs).
- **Source:** Implementarea și cererea de documentare P38 · confidence high

## Consumed

## External
