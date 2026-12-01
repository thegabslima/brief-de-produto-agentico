# F06 — Check-in · Spec

## Objetivo
Na página de gestão do evento, o organizador informa um código e vê a mensagem exata de R10.

## Decisões técnicas
- Módulo `src/checkin/` com `service.js` e `routes.js`.
- Seção registrada em F02: `registerManagementSection({ id:'checkin', order: 20, render })` — formulário `POST /organizer/events/:id/checkin` com campo `code` e a última mensagem (`ctx.flash.checkin`). Se o evento estiver cancelado, a seção mostra **Evento cancelado** no lugar do campo (permitido por R10); a rota continua aplicando a lista.
- `checkIn(eventId, rawCode)` — normaliza (`trim().toUpperCase()`) e, numa transação:
  1. `SELECT t.* FROM tickets t WHERE t.code=$1 AND t.event_id=$2 FOR UPDATE` → nenhum: **Ingresso inválido para este evento**
  2. evento `status='cancelled'` → **Evento cancelado**
  3. `status <> 'confirmed'` → **Ingresso não confirmado**
  4. `checked_in_at IS NOT NULL` → **Ingresso já utilizado**
  5. `UPDATE tickets SET checked_in_at = now()` → **Entrada liberada**
  - Retorna `{ ok: boolean, message }`. O `FOR UPDATE` no ingresso impede dupla entrada simultânea.
- Rota `POST /organizer/events/:id/checkin` usa o `loadOwnEvent` de F02 (evento de outro organizador → 404, R13) e re-renderiza a página de gestão com a mensagem (HTTP 200), em elemento `<p class="checkin-result" data-ok="…">`.
- Check-in não altera `status` (é um dado à parte, exposto como `checkedIn` por F05).

## Testes
`test/checkin.test.js`: as cinco mensagens na ordem (inclusive ingresso de outro evento, código inexistente, pendente, recusado, duplicado), ingresso de canal partner e web, normalização do código, organizador B → 404, evento cancelado (status forçado no banco) → "Evento cancelado".
