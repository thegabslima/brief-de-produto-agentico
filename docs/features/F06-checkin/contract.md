# F06 — Contrato

## Pré-requisitos de ambiente
- Produto no ar com `./scripts/up.sh`; `WEB=http://localhost:3000`.
- Jars `a.jar` (organizador A) e `b.jar` (organizador B).
- Evento publicado `$EV` de A com: ingresso confirmado `C1` (cartão 0001), ingresso recusado ou pendente `C2` (0004 ou 0002); evento publicado `$EVB` de B com ingresso `C3`. Compras feitas pela CLI de F03 (`docker compose exec -T app node src/cli/purchase.js …`) e, se disponível, pela vitrine/API.

## Itens verificáveis

| Item | Como verificar | Esperado |
|---|---|---|
| F06-C01 | `GET /organizer/events/$EV` com `a.jar` | Seção de check-in com campo `code` |
| F06-C02 | `curl -b a.jar -d code=C1 $WEB/organizer/events/$EV/checkin` | Página contém "Entrada liberada" |
| F06-C03 | Repetir com `C1` | "Ingresso já utilizado" |
| F06-C04 | `code=C2` (pendente ou recusado) | "Ingresso não confirmado" |
| F06-C05 | `code=ZZZZZZZZ` e `code=C3` (de outro evento) | "Ingresso inválido para este evento" nos dois |
| F06-C06 | `code=c1` minúsculo com espaços (novo ingresso confirmado) | normalizado: "Entrada liberada" |
| F06-C07 | `node src/cli/ticket.js <id de C1>` | `status: "confirmed"` e `checked_in_at` preenchido |
| F06-C08 | `curl -b b.jar -i -d code=C1 $WEB/organizer/events/$EV/checkin` | `404`, sem nome do evento; C1 não muda |
| F06-C09 | `./scripts/gates.sh` — `checkin.test.js` (inclui evento cancelado → "Evento cancelado", e a ordem: código de outro evento em evento cancelado → "Ingresso inválido para este evento") | passa |

## Mapeamento critério → itens

| Critério (PRD) | Itens |
|---|---|
| CA-F06-01 | F06-C02, F06-C03, F06-C04, F06-C05, F06-C09 |
| CA-F06-02 | F06-C07 |
| CA-F06-03 | F06-C08 |
| CX-11 (F02→F06) | F06-C01, F06-C05, F06-C08 |
| CX-12 (F03→F06) | F06-C02, F06-C04, F06-C07 |
