# F07 — Painel do evento · Spec

## Objetivo
Mostrar na página de gestão os números de R12, a partir do estado real dos ingressos de todos os canais.

## Decisões técnicas
- Módulo `src/dashboard/` com `service.js` e `section.js`.
- `getDashboard(eventId)` — uma consulta agregada:
  ```sql
  SELECT
    count(*) FILTER (WHERE status='confirmed')                              AS confirmed,
    count(*) FILTER (WHERE status='pending')                                AS pending,
    count(*) FILTER (WHERE status='confirmed' AND checked_in_at IS NOT NULL) AS checked_in,
    count(*) FILTER (WHERE status='refunded')                               AS refunded,
    coalesce(sum(price_cents) FILTER (WHERE status='confirmed'),0)          AS revenue_cents
  FROM tickets WHERE event_id=$1
  ```
  e `available = availableSeats(event, confirmed + pending)` de F02 (0 se cancelado).
- Receita usa `tickets.price_cents` (preço congelado por F03), nunca `events.price_cents`. Estornados não entram em receita.
- Seção `registerManagementSection({ id:'dashboard', order: 10, render })` com uma tabela de rótulos fixos: **Confirmados**, **Pendentes**, **Check-ins**, **Vagas disponíveis**, **Receita** (`formatBRL`, ex. `R$ 350,00`), **Estornados**. Cada valor num `<td data-metric="confirmed|pending|checked_in|available|revenue|refunded">`.
- Posse herdada da página de gestão de F02 (R13).

## Testes
`test/dashboard.test.js`: estados mistos (confirmado, pendente, recusado, estornado, check-in) de canais web e partner; receita com dois preços (2×R$100 + 1×R$150 = R$ 350,00); vagas após edição de lotação; evento cancelado → vagas 0; organizador B não vê.
