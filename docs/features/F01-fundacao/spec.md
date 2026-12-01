# F01 — Fundação, harness e contas · Spec

## Objetivo
Dar a todas as outras features um ambiente que sobe com um comando, um banco com migrações, uma seed idempotente, sessões e os guardas de papel.

## Decisões técnicas
- **Runtime**: Node.js 22 (imagem `node:22-alpine`), JavaScript ESM, sem etapa de build. Dependências: `express`, `pg`, `bcryptjs`. Testes com `node:test` (embutido).
- **Banco**: PostgreSQL 16 em container. O banco é necessário para R07 (bloqueio de linha `SELECT … FOR UPDATE`).
- **Containers** (`compose.yaml`): `db` (postgres, volume `pgdata`, sem porta no host) e `app` (porta `3000:3000`, healthcheck em `/health`). `COMPOSE_PROJECT_NAME` padrão `catraca`.
- **Migrações**: arquivos `src/db/migrations/NNN_nome.sql`, aplicados em ordem na subida do app, registrados em `schema_migrations`, sob `pg_advisory_lock` (seguro para testes em paralelo).
- **Seed** (`src/db/seed.js`): roda a cada subida, depois das migrações. Faz `INSERT … ON CONFLICT (email) DO UPDATE` para `org.a@catraca.dev`, `org.b@catraca.dev` (organizadores) e `participante@catraca.dev` (participante), todos com senha `catraca123`. Rodar de novo não falha e restaura as credenciais.
- **Sessão**: tabela `sessions(id text pk, user_id, created_at)`; cookie `sid` HttpOnly, SameSite=Lax, com token aleatório de 32 bytes. Senhas com bcrypt (custo 10).
- **Papéis**: `users.role` ∈ {`organizer`, `participant`}. Cadastro só cria `participant`.
- **Guardas** (`src/auth/guards.js`): `requireOrganizer` → visitante: `302 /login?next=…`; participante: `403` página "Acesso restrito a organizadores". `requireParticipant` → visitante: `302 /login`; organizador: `403`.
- **Rotas**: `GET/POST /signup` (campos `name`, `email`, `password` ≥ 6), `GET/POST /login` (`email`, `password`), `POST /logout`, `GET /health`.
- **Layout**: `src/web/layout.js` com `page({title, user, body})` e `esc()` para escapar HTML. Helpers em `src/lib/format.js`: `formatBRL(cents)` → `R$ 1.234,50`, `formatDateTime(date)` em −03:00, `toIsoOffset(date)` → `2026-12-05T21:00:00-03:00`.
- **Config** (`src/config.js`): `PORT=3000`, `DATABASE_URL`, `PARTNER_API_KEY` (padrão `catraca-partner-dev-key`), `GATEWAY_DELAY_SCALE` (padrão `1`; testes usam fração).
- **Harness**:
  - `scripts/up.sh`: `docker compose up -d --build --wait`, imprime endereços.
  - `scripts/down.sh`: `docker compose down --remove-orphans` (mantém o volume; a seed é idempotente).
  - `scripts/gates.sh`: `compose.test.yml` (Postgres em tmpfs + imagem do app) roda `node --check` em todos os fontes e `node --test`; projeto Compose com nome derivado da pasta, sem portas no host, para permitir gates em worktrees paralelas.
- **Testes**: `test/helpers.js` sobe o app em porta aleatória contra o banco de teste, com cliente HTTP com cookie (`agent()`), `login()`, `createUser()`.

## Fora desta feature
Eventos, compras, API de parceiros.
