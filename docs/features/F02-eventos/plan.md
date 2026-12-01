# F02 — Plano

1. `002_events.sql` com `events` e `tickets`.
2. `src/lib/ids.js`, `src/lib/money.js` (parse de reais), parse de `datetime-local` em −03:00.
3. `src/events/validate.js` e `src/events/service.js` (CRUD, publicar, `listOnSale`, `occupiedSeats`, `availableSeats`, `lockEvent`).
4. `src/events/sections.js` (registro de seções) e `src/events/routes.js` (lista, novo, criar, gestão, editar, publicar) com `loadOwnEvent`.
5. Montar rotas em `src/app.js`.
6. Testes `test/events.test.js`: validações R01, rascunho/publicado em `listOnSale`, R03 com ingressos inseridos direto no banco, posse entre A e B, participante/visitante barrados.
7. Gates; commit.
