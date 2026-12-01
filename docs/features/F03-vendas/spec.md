# F03 — Motor de vendas e gateway simulado · Spec

## Objetivo
Um único caminho de compra, usado pela vitrine (F04) e pela API (F05), que garante a lotação sob concorrência (R07), congela o preço (R03), gera código único (R09) e integra o gateway assíncrono (R06, R08) de forma que respostas tardias não sobrescrevam cancelamentos (R11).

## Decisões técnicas

### Compra — `src/sales/service.js`
```
purchaseTicket({ eventId, cardNumber, buyerEmail, userId, channel })
  1. valida cardNumber /^\d{16}$/        → InvalidRequest (nada é criado)
  2. BEGIN
  3. SELECT * FROM events WHERE id=$1 FOR UPDATE      (lockEvent de F02)
  4. inexistente ou status <> 'published'            → EventNotAvailable
  5. occupied = count(pending+confirmed)              (occupiedSeats de F02)
  6. occupied >= capacity                             → SoldOut
  7. INSERT tickets (status 'pending', price_cents = events.price_cents, code)
  8. INSERT gateway_requests (ticket_id, approved, respond_at)
  9. COMMIT  → devolve o ingresso sem esperar o gateway
```
- **Por que garante R07**: o `FOR UPDATE` na linha do evento serializa, por evento, todas as transações que podem mudar as vagas (compra, edição de lotação, cancelamento). A contagem e a inserção acontecem dentro do mesmo bloqueio; duas compras nunca leem a mesma contagem. Isolamento `READ COMMITTED` basta porque a segunda transação só lê depois que a primeira comitou.
- **Prova**: teste `test/sales.concurrency.test.js` dispara 30 compras simultâneas (pool com 30+ conexões) em evento de lotação 5, por 5 rodadas em eventos novos, e afirma exatamente 5 sucessos e 25 `SoldOut`, e `count(pending+confirmed) = 5` no banco. `scripts/burst.sh` repete a rajada pela API (após F05).
- **Código**: 8 caracteres do alfabeto `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (sem 0/O/1/I), `crypto.randomInt`; colisão no índice único → nova tentativa (até 5).
- **IDs**: `tkt_` + 10 base36.
- **E-mail**: canal `web` usa o e-mail do usuário; `partner` usa `buyerEmail`.

### Gateway simulado — `src/gateway/`
- `simulate(cardNumber)` → `{ approved, delayMs }` pelo final: `0001` aprovado 2–5 s; `0002` recusado 2–5 s; `0003` aprovado 30–40 s; `0004` recusado 30–40 s; outro final recusado 2–5 s. `delayMs` sorteado no intervalo e multiplicado por `GATEWAY_DELAY_SCALE` (padrão `1`; os testes usam `0.01`).
- A requisição ao gateway é **persistida** em `gateway_requests(ticket_id pk, approved bool, respond_at timestamptz, delivered_at)` na mesma transação da compra (migração `003_sales.sql`). Assim, nenhuma resposta se perde se o app reiniciar e a resposta chega de forma assíncrona.
- **Worker** (`src/gateway/worker.js`), iniciado pelo `server.js`: a cada 250 ms, `SELECT … WHERE delivered_at IS NULL AND respond_at <= now() FOR UPDATE SKIP LOCKED LIMIT 100`; para cada uma chama `applyGatewayResult(ticketId, approved)` e marca `delivered_at`.
- `applyGatewayResult`: `UPDATE tickets SET status = $2 WHERE id = $1 AND status = 'pending'`. A condição `status='pending'` é a guarda de R11: se o ingresso já virou `cancelled`/`refunded`, a resposta tardia não muda nada. Recusa → `declined`, o que libera a vaga automaticamente (R05 conta só pendentes+confirmados).

### Consulta
- `getTicket(id)` → `{ id, code, event_id, status, checked_in_at, … }`; `ticketsByUser(userId)` com nome do evento.
- Rótulos: `src/sales/labels.js` (`pending→pendente`, …).

### Ferramenta de linha de comando (para avaliação antes de F04/F05)
- `docker compose exec app node src/cli/purchase.js <eventId> <cardNumber> [email]` → imprime JSON do ingresso ou o erro (`invalid_request`, `event_not_available`, `sold_out`).
- `docker compose exec app node src/cli/ticket.js <ticketId>` → JSON do ingresso.

## Fora desta feature
Telas e rotas HTTP de compra (F04, F05).
