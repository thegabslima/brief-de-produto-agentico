# F03 — Contrato

## Pré-requisitos de ambiente
- Produto no ar com `./scripts/up.sh` (modo padrão, `GATEWAY_DELAY_SCALE=1`).
- Um evento publicado `$EV` (lotação conhecida) criado pela área do organizador A (F02).
- Comandos de compra: `docker compose exec -T app node src/cli/purchase.js $EV <cartão> [email]` e consulta `docker compose exec -T app node src/cli/ticket.js <ticketId>`.

## Itens verificáveis

| Item | Como verificar | Esperado |
|---|---|---|
| F03-C01 | `purchase.js $EV 4000000000000001` | JSON com `status: "pending"`, `code` de 8 caracteres `[A-Z2-9]`, retorno imediato (< 1 s) |
| F03-C02 | Consultar o ingresso de C01 a cada segundo | `confirmed` entre 2 e 5 s |
| F03-C03 | `purchase.js $EV 4000000000000002` e `…9999` | `declined` entre 2 e 5 s |
| F03-C04 | Teste automatizado `gateway.test.js` (escala real verificada nos limites de `simulate`) | 0003 aprovado 30–40 s, 0004 recusado 30–40 s; demais conforme tabela |
| F03-C05 | `purchase.js $EV 123` | `invalid_request`; nenhum ingresso novo no banco |
| F03-C06 | Evento lotação 1: compra 0004 (pendente) → nova compra | segunda = `sold_out`; após a recusa (~30–40 s), nova compra aceita |
| F03-C07 | `./scripts/gates.sh` — `sales.concurrency.test.js` | 5 rodadas: exatamente 5 sucessos e 25 `SoldOut`, ocupadas = 5 |
| F03-C08 | Teste "price is frozen per purchase": compra a R$ 100, muda preço para R$ 150, compra de novo | `price_cents` 10000 e 15000 nos ingressos |
| F03-C09 | Teste "late gateway response is ignored": ingresso marcado `cancelled` antes da entrega | após a entrega continua `cancelled` |
| F03-C10 | `purchase.js <id de rascunho> 4000000000000001` | `event_not_available` |
| F03-C11 | Teste "capacity edit applies to sales": lotação 1 cheia → edita para 2 em F02 → nova compra aceita; reduzir para 0 ocupadas-1 → rejeitado | conforme |
| F03-C12 | Teste "capacity reduction races purchases": compras e redução de lotação concorrentes | ocupadas ≤ lotação final sempre |
| F03-C13 | `docker compose exec app env | grep -i -E 'stripe|secret|gateway_key'` | nada; gateway simulado sem chave |

## Mapeamento critério → itens

| Critério (PRD) | Itens |
|---|---|
| CA-F03-01 | F03-C01 |
| CA-F03-02 | F03-C02, F03-C03, F03-C04 |
| CA-F03-03 | F03-C05 |
| CA-F03-04 | F03-C06 |
| CA-F03-05 | F03-C06, F03-C07 |
| CA-F03-06 | F03-C08 |
| CA-F03-07 | F03-C09 |
| CX-02 (F01→F03) | F03-C02, F03-C13 |
| CX-03 (F02→F03) | F03-C10, F03-C11 |
| CX-04 (F02→F03) | F03-C11, F03-C12 |
