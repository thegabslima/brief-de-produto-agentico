# F01 — Plano

1. Arquivos de repo: `.gitignore`, `.gitattributes` (LF), `.dockerignore`, `package.json` com `express`, `pg`, `bcryptjs`.
2. `Dockerfile` (node:22-alpine, `npm ci --omit=dev`), `compose.yaml` (db + app com healthchecks), `compose.test.yml`.
3. `src/config.js`, `src/db/pool.js`, runner de migrações `src/db/migrate.js`, `001_foundation.sql` (users, sessions).
4. `src/db/seed.js` idempotente; `src/server.js` = migrar → seed → listen.
5. `src/app.js` (express, urlencoded, json, cookies), `src/auth/*` (sessão, guardas, rotas signup/login/logout), `src/web/layout.js`, `src/lib/format.js`.
6. Página `/organizer` placeholder protegida por `requireOrganizer` (F02 substitui o conteúdo).
7. `scripts/up.sh`, `down.sh`, `gates.sh`, `burst.sh`; bit de execução.
8. Testes: `test/auth.test.js`, `test/format.test.js`; helpers.
9. `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `docs/state.json`.
10. Rodar gates; subir/derrubar; commit.
