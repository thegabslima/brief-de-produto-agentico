# F02 — Eventos do organizador e inventário · Spec

## Objetivo
Área do organizador para criar, editar e publicar os próprios eventos, página de gestão com URL própria e a definição única de vagas (R05) que todas as features usam.

## Decisões técnicas
- **Migração `002_events.sql`**:
  - `events(id text pk, owner_id → users, name, starts_at timestamptz, venue, capacity int check ≥1, price_cents int check >0, status text check in ('draft','published','cancelled') default 'draft', created_at, updated_at, published_at, cancelled_at)`.
  - `tickets(id text pk, code text unique, event_id → events, user_id → users null, buyer_email, channel check in ('web','partner'), status check in ('pending','confirmed','declined','cancelled','refunded'), price_cents, checked_in_at, created_at)` + índice `(event_id, status)`. O esquema de ingressos mora aqui porque o inventário (R05) é definido aqui; F03 é quem cria linhas.
- **IDs**: `evt_` + 10 caracteres base36 aleatórios (`src/lib/ids.js`).
- **Serviço** `src/events/service.js`:
  - `createEvent(ownerId, input)`, `updateEvent(ownerId, id, input)`, `publishEvent(ownerId, id)`, `getOwnEvent(ownerId, id)`, `listOwnEvents(ownerId)`.
  - `listOnSale()` → eventos `published` (nunca `draft`/`cancelled`) com `available_seats`, ordenados por data.
  - `occupiedSeats(client, eventId)` = `count(*) where status in ('pending','confirmed')`.
  - `availableSeats(event, occupied)` = `status='cancelled' ? 0 : max(capacity − occupied, 0)`.
  - `lockEvent(client, id)` = `SELECT … FOR UPDATE`. Usado por edição (R03), compra (F03) e cancelamento (F08) para serializar mudanças no mesmo evento.
- **Validação** (`src/events/validate.js`), ao criar e ao editar: nome e local não vazios; `startsAt` (input `datetime-local`, interpretado em −03:00) válido e **no futuro**; `capacity` inteiro ≥ 1; `price` em reais (`100`, `100,00`, `100.00`, `1.234,50`) > 0 → `price_cents`. Erro → página com mensagens, HTTP 422.
- **R03**: `updateEvent` abre transação, `lockEvent`, calcula ocupadas e rejeita `capacity < ocupadas` com "A lotação não pode ser menor que as vagas ocupadas (N)". Preço novo vale só para compras futuras porque F03 copia `price_cents` para o ingresso.
- **Rotas** (todas com `requireOrganizer`):
  - `GET /organizer` lista os próprios eventos (nome, data, status, link para gestão).
  - `GET /organizer/events/new`, `POST /organizer/events` (campos `name`, `startsAt`, `venue`, `capacity`, `price`).
  - `GET /organizer/events/:id` página de gestão (R04).
  - `POST /organizer/events/:id` editar; `POST /organizer/events/:id/publish` publicar (só de `draft`).
- **Posse (R13)**: toda rota `:id` usa `loadOwnEvent` que busca `where id=$1 and owner_id=$2`; se não achar responde **404** "Evento não encontrado", sem nenhum dado do evento.
- **Pontos de extensão**: `registerManagementSection({ id, order, render(ctx) })` em `src/events/sections.js`. A página de gestão renderiza os detalhes/edição e depois as seções registradas, em `order`. `ctx = { event, user, flash, available, occupied }`. Rotas extras de features usam o router `organizerEventRouter` com `loadOwnEvent` já aplicado.

## Fora desta feature
Compra (F03), check-in (F06), painel (F07), cancelamento (F08).
