# F04 — Vitrine e "Meus ingressos" · Spec

## Objetivo
Canal web de venda: vitrine pública, página do evento com compra por cartão, "Ingressos esgotados" e "Meus ingressos".

## Decisões técnicas
- Módulo `src/storefront/routes.js` (router próprio, montado em `app.js`).
- `GET /` — vitrine: usa `listOnSale()` de F02. Cada card: nome, data/hora (`formatDateTime`), local, preço (`formatBRL`), vagas disponíveis e link `/events/:id`. Se `available_seats = 0`, mostra **Ingressos esgotados**.
- `GET /events/:id` — só para evento em `listOnSale` (rascunho, cancelado ou inexistente → 404 "Evento não disponível").
  - Vagas > 0 e participante logado: formulário `POST /events/:id/purchase` com campo `cardNumber`.
  - Vagas > 0 e visitante: link "Entre para comprar" (`/login?next=/events/:id`).
  - Organizador logado: aviso "Compras são feitas por contas de participante".
  - Vagas = 0: texto **Ingressos esgotados** no lugar do formulário.
- `POST /events/:id/purchase` (`requireParticipant`): remove espaços do cartão e chama `purchaseTicket({channel:'web', userId, buyerEmail: user.email})` de F03.
  - Sucesso → `302 /my-tickets?ok=<ticketId>`.
  - `InvalidRequest` → 422 na página do evento: "Número do cartão deve ter 16 dígitos".
  - `SoldOut` → 409 na página do evento com **Ingressos esgotados**.
  - `EventNotAvailable` → 404 "Evento não disponível".
- `GET /my-tickets` (`requireParticipant`): `ticketsByUser` — tabela com Evento, Data, Status (rótulo pt: pendente/confirmado/recusado/cancelado/estornado), Código e "Check-in feito" quando houver. Mensagem "Compra recebida! Recarregue para ver a confirmação." após compra.
- Navegação no layout: "Meus ingressos" para participante (F01 provê `page()`; F04 só adiciona o link se ainda não existir).

## Testes
`test/storefront.test.js`: vitrine com rascunho/publicado; compra web pendente→confirmada (escala de gateway pequena); esgotado (form some + POST → 409 com a mensagem); visitante redirecionado; cartão inválido 422; isolamento de "Meus ingressos" entre participantes; vagas ocupadas pelo canal partner refletem na vitrine.
