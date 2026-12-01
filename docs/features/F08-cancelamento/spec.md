# F08 — Cancelamento de evento · Spec

## Objetivo
Cancelar um evento publicado de forma irreversível e propagar o efeito para vitrine, API, ingressos, check-in e painel.

## Decisões técnicas
- Módulo `src/cancellation/` com `service.js` e `section.js`.
- `cancelEvent(ownerId, eventId)` — uma transação:
  1. `lockEvent` (F02) — serializa com compras e edições em andamento;
  2. evento de outro dono → não encontrado (404); `status <> 'published'` → erro "Só eventos publicados podem ser cancelados";
  3. `UPDATE events SET status='cancelled', cancelled_at=now()`;
  4. `UPDATE tickets SET status='refunded' WHERE event_id=$1 AND status='confirmed'`;
  5. `UPDATE tickets SET status='cancelled' WHERE event_id=$1 AND status='pending'`;
  6. COMMIT.
  - O efeito de R11 é imediato (bem dentro dos 10 s). Como a compra também pega `lockEvent` e revalida `status='published'`, nenhuma compra entra depois do cancelamento.
- **Resposta tardia**: o worker de F03 só atualiza `WHERE status='pending'`; após o passo 5 nenhum ingresso do evento está pendente, então respostas que cheguem depois não mudam nada. As duas atualizações concorrentes (worker × cancelamento) disputam o lock da linha do ingresso; quem vier depois reavalia o `WHERE` e não sobrescreve.
- **Irreversível**: `updateEvent` e `publishEvent` (F02) passam a rejeitar `status='cancelled'` com "Evento cancelado não pode ser editado" (HTTP 409). A página de gestão de evento cancelado não mostra formulário de edição, botão publicar nem botão cancelar; mostra o selo "Cancelado".
- **Vitrine e API**: já filtram por `listOnSale()` (`status='published'`); F04 devolve 404 na página do evento, F05 404 `event_not_available` na compra.
- **Check-in**: F06 já devolve "Evento cancelado" e mostra a mensagem no lugar do campo.
- **Painel**: F07 conta estornados; vagas = 0 por `availableSeats`.
- Seção `registerManagementSection({ id:'cancel', order: 90 })`: botão "Cancelar evento" (com `confirm()` no navegador) para evento publicado → `POST /organizer/events/:id/cancel` → `302` para a página de gestão.

## Testes
`test/cancellation.test.js`: cancelamento com pendente lento + confirmado → `cancelled`/`refunded` imediato e mantido após a entrega do gateway; edição/publicação/recancelamento rejeitados; rascunho não cancela; B não cancela evento de A; evento some de `listOnSale`, vitrine e API (404 na compra); check-in "Evento cancelado"; painel zerado com Estornados.
