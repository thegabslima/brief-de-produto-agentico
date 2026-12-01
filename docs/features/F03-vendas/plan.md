# F03 — Plano

1. `003_sales.sql` com `gateway_requests`.
2. `src/gateway/simulator.js` (`simulate`) e `src/gateway/worker.js` (`startGatewayWorker`, `applyGatewayResult`).
3. `src/sales/errors.js`, `src/sales/codes.js`, `src/sales/service.js` (`purchaseTicket`, `getTicket`, `ticketsByUser`), `src/sales/labels.js`.
4. `server.js` inicia o worker.
5. CLIs `src/cli/purchase.js`, `src/cli/ticket.js`.
6. Testes: `test/gateway.test.js` (tabela de finais, faixas de atraso, escala), `test/sales.test.js` (pendente, confirmado/recusado, vaga liberada, preço congelado, rascunho, cartão inválido, guarda de resposta tardia, lotação editada), `test/sales.concurrency.test.js` (5 rodadas × 30 compras).
7. Gates; commit.
