# F05 — Plano

1. `src/partner/routes.js` com `requireApiKey`, parser local e as três rotas.
2. Montar em `src/app.js` em `/api/partner` antes do `express.json()` global (ou isolar o prefixo).
3. `scripts/burst.sh` (bit de execução).
4. Testes `test/partner.test.js`, incluindo rajada HTTP concorrente.
5. Gates; commits na branch `feat/F05-api-parceiros`; PR para `main`.
