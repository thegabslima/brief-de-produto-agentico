# F05 — API de parceiros · Spec

## Objetivo
Implementar o contrato fixo da API de parceiros sobre o motor de vendas (F03) e o inventário (F02).

## Decisões técnicas
- Módulo `src/partner/routes.js`, montado em `/api/partner` **antes** de qualquer parser de corpo global para esse prefixo. Ordem do router:
  1. `requireApiKey`: compara `X-Api-Key` com `config.partnerApiKey` (`crypto.timingSafeEqual`); ausente/inválida → `401 {"error":"unauthorized"}` em qualquer rota, inclusive inexistente.
  2. `express.json()` local; JSON malformado → `422 {"error":"invalid_request"}`.
- `GET /events` → `200` array de `{ id, name, startsAt, priceCents, availableSeats }` a partir de `listOnSale()`. `startsAt` via `toIsoOffset` (`2026-12-05T21:00:00-03:00`).
- `POST /events/:eventId/purchases` — validação nesta ordem:
  1. corpo: objeto com `buyerEmail` string que casa `/^[^\s@]+@[^\s@]+\.[^\s@]+$/` e `cardNumber` string `/^\d{16}$/` → senão `422 invalid_request`;
  2. `purchaseTicket({channel:'partner', buyerEmail, cardNumber, eventId})`: `EventNotAvailable` → `404 {"error":"event_not_available"}`; `SoldOut` → `409 {"error":"sold_out"}`;
  3. sucesso → `202 { ticketId, code, status: "pending" }`.
- `GET /tickets/:ticketId` → `200 { ticketId, code, eventId, status, checkedIn }` (qualquer canal; `checkedIn = checked_in_at != null`); inexistente → `404 {"error":"ticket_not_found"}`.
- Rota desconhecida com chave válida → `404 {"error":"not_found"}`.
- Sem vínculo com conta de participante (`user_id` nulo); conta para lotação, painel, check-in e cancelamento porque usa o mesmo `purchaseTicket` e a mesma tabela.
- `scripts/burst.sh <eventId> [n]` — rajada do fluxo do avaliador (30 compras simultâneas por padrão), imprime `uniq -c` dos status HTTP.

## Testes
`test/partner.test.js`: 401 nas três rotas (sem chave e chave errada); formato da listagem; rascunho fora/publicado dentro; 202; ordem 422→404→409; ticket 404; recusa libera vaga; 2 rodadas de 30 requisições HTTP simultâneas → 5×202 e 25×409.
