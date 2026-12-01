# F05 — Contrato

## Pré-requisitos de ambiente
- Produto no ar com `./scripts/up.sh` (modo padrão); `API=http://localhost:3000`; `KEY=catraca-partner-dev-key`.
- Organizador A logado (`a.jar`) para criar/publicar eventos pela área de organizador.

## Itens verificáveis

| Item | Como verificar | Esperado |
|---|---|---|
| F05-C01 | As três rotas sem cabeçalho: `curl -s -i $API/api/partner/events`, `-X POST …/events/x/purchases`, `…/tickets/x` | `401` e corpo `{"error":"unauthorized"}` nas três |
| F05-C02 | As três rotas com `X-Api-Key: errada` | `401 {"error":"unauthorized"}` nas três |
| F05-C03 | Criar rascunho `$DR` e publicar `$EV` (lotação 2, R$ 100,00); `curl -s -H "X-Api-Key: $KEY" $API/api/partner/events` | `$DR` ausente; `$EV` presente com `id`, `name`, `startsAt` (ISO com offset), `priceCents: 10000`, `availableSeats: 2` |
| F05-C04 | `POST $API/api/partner/events/$EV/purchases` com `{"buyerEmail":"t@example.com","cardNumber":"4000000000000001"}` | `202 {"ticketId":"tkt_…","code":"…","status":"pending"}`; listagem passa a `availableSeats: 1` |
| F05-C05 | `GET /api/partner/tickets/<ticketId>` após 5 s | `200` com `ticketId, code, eventId, status:"confirmed", checkedIn:false` |
| F05-C06 | `cardNumber:"123"`; e-mail `"x"`; sem `buyerEmail`; JSON malformado — inclusive em evento inexistente | `422 {"error":"invalid_request"}` |
| F05-C07 | Corpo válido em evento inexistente e em `$DR` (rascunho) | `404 {"error":"event_not_available"}` |
| F05-C08 | Corpo válido em evento esgotado | `409 {"error":"sold_out"}` |
| F05-C09 | `GET /api/partner/tickets/tkt_naoexiste` | `404 {"error":"ticket_not_found"}` |
| F05-C10 | Evento lotação 1: compra `4000000000000004` → 202; segunda compra → 409; após ~45 s ticket `declined` e `availableSeats: 1` | conforme |
| F05-C11 | Dois eventos novos (lotação 5): `./scripts/burst.sh $E 30` em cada | exatamente `5 202` e `25 409` nas duas rodadas |
| F05-C12 | Ingresso comprado na vitrine (F04) ou CLI web consultado por `GET /tickets/:id` | `200` com o mesmo formato (consulta de qualquer canal) |
| F05-C13 | `./scripts/gates.sh` | `test/partner.test.js` passa |

## Mapeamento critério → itens

| Critério (PRD) | Itens |
|---|---|
| CA-F05-01 | F05-C01, F05-C02 |
| CA-F05-02 | F05-C03 |
| CA-F05-03 | F05-C04 |
| CA-F05-04 | F05-C06, F05-C07, F05-C08 |
| CA-F05-05 | F05-C05, F05-C09, F05-C12 |
| CX-08 (F01→F05) | F05-C01, F05-C02, F05-C03 |
| CX-09 (F02→F05) | F05-C03, F05-C07 |
| CX-10 (F03→F05) | F05-C04, F05-C10, F05-C11, F05-C13 |
