# Avaliação Independente — F04: Vitrine e "Meus ingressos"

- **Feature:** F04 — Vitrine e "Meus ingressos"
- **Data:** `2026-12-02T01:47:48-03:00`
- **Commit avaliado:** `301bd0e` (`301bd0eae75ec053d38bc6061c36da0ef7826e6e`)
- **Branch:** `main`
- **Ferramenta:** Antigravity — subagente isolado feature-evaluator
- **Modelo:** Gemini 4 Neon
- **Veredito geral:** **APROVADO** (10/10 itens do contrato aprovados)

---

## Resumo dos itens do contrato

| Item | Critérios PRD | Veredito |
|---|---|---|
| F04-C01 | CA-F04-01, CX-06 | APROVADO |
| F04-C02 | CX-06 | APROVADO |
| F04-C03 | CA-F04-02, CX-05, CX-07 | APROVADO |
| F04-C04 | CX-07 | APROVADO |
| F04-C05 | CX-05 | APROVADO |
| F04-C06 | CA-F04-03, CX-07 | APROVADO |
| F04-C07 | CA-F04-03 | APROVADO |
| F04-C08 | CA-F04-04 | APROVADO |
| F04-C09 | CA-F04-04 | APROVADO |
| F04-C10 | CX-07 | APROVADO |

---

## Preparação do ambiente de avaliação

A avaliação foi executada em clone limpo (`/tmp/eval-F04`) no WSL Ubuntu no commit exato `301bd0eae75ec053d38bc6061c36da0ef7826e6e`, subindo a aplicação no modo padrão (`./scripts/up.sh`, `GATEWAY_DELAY_SCALE=1`, `WEB=http://localhost:3000`):

- Organizador A autenticado (`org.a@catraca.dev` / `catraca123`) → `a.jar` (`HTTP/1.1 302 Found`, `Location: /organizer`).
- Participante 1 criado via `POST /signup` (`p1@eval.dev`, `Participante Um`) → `p1.jar` (`HTTP/1.1 302 Found`, `Location: /`).
- Participante 2 criado via `POST /signup` (`p2@eval.dev`, `Participante Dois`) → `p2.jar` (`HTTP/1.1 302 Found`, `Location: /`).
- Evento publicado `$EV` (`evt_vje6m0249d`): `Show Eval Publicado`, `2027-06-15T20:00`, `Teatro Eval`, lotação `2`, preço `R$ 100,00`, publicado via `POST /organizer/events/evt_vje6m0249d/publish` (`302`).
- Evento rascunho `$DR` (`evt_ua64k4i89t`): `Show Eval Rascunho`, `2027-06-20T19:00`, `Galpao Eval`, lotação `5`, preço `R$ 50,00` (mantido em rascunho para `F04-C01`).

---

## Evidências detalhadas por item

### F04-C01 — Vitrine exibe só publicados; rascunho fora e `/events/$DR` → 404
- **Critérios PRD:** `CA-F04-01`, `CX-06`
- **Comandos executados:**
  ```bash
  curl -sS "$WEB/"
  curl -sS -i "$WEB/events/$DR"
  ```
- **Evidência observada:**
  ```text
  Home contains EV: 1
  Home contains DR: 0
  25:        <h2><a href="/events/evt_vje6m0249d">Show Eval Publicado</a></h2>
  28:        <p><strong>Preço:</strong> R$ 100,00</p>
  --- GET /events/evt_ua64k4i89t ---
  HTTP/1.1 404 Not Found
  Content-Type: text/html; charset=utf-8
  ...
  <title>Evento não disponível · Catraca</title>
  ```
- **Veredito:** **APROVADO**

---

### F04-C02 — Publicar `$DR` faz o evento aparecer na vitrine com preço `R$` e vagas
- **Critérios PRD:** `CX-06`
- **Comandos executados:**
  ```bash
  curl -sS -i -b "$TMP/a.jar" -X POST "$WEB/organizer/events/$DR/publish"
  curl -sS "$WEB/"
  ```
- **Evidência observada:**
  ```text
  HTTP/1.1 302 Found
  Location: /organizer/events/evt_ua64k4i89t

  Home contains DR after publish: 1
  34:        <h2><a href="/events/evt_ua64k4i89t">Show Eval Rascunho</a></h2>
  36:        <p><strong>Local:</strong> Galpao Eval</p>
  37:        <p><strong>Preço:</strong> R$ 50,00</p>
  38:        <p><strong>Vagas disponíveis:</strong> 5</p>
  ```
- **Veredito:** **APROVADO**

---

### F04-C03 — Compra pela vitrine com cartão `4000000000000001` redireciona e mostra `pendente` imediato com código de 8 caracteres
- **Critérios PRD:** `CA-F04-02`, `CX-05`, `CX-07`
- **Comandos executados:**
  ```bash
  curl -sS -i -b "$TMP/p1.jar" -d "cardNumber=4000000000000001" "$WEB/events/$EV/purchase"
  curl -sS -b "$TMP/p1.jar" "$WEB/my-tickets"
  ```
- **Evidência observada:**
  ```text
  HTTP/1.1 302 Found
  Location: /my-tickets?ok=tkt_9cvyem1bkt
  Date: Wed, 02 Dec 2026 04:46:11 GMT

  35:    <tr>
  36:      <td>Show Eval Publicado</td>
  38:      <td>pendente</td>
  39:      <td><code>9EKGAFFS</code></td>
  EXTRACTED_CODE=9EKGAFFS
  ```
- **Veredito:** **APROVADO**

---

### F04-C04 — Recarregar `/my-tickets` em até 5 s exibe o mesmo código como `confirmado`
- **Critérios PRD:** `CX-07`
- **Comandos executados:**
  ```bash
  # Polling a cada 1 s em GET /my-tickets com p1.jar (GATEWAY_DELAY_SCALE=1)
  curl -sS -b "$TMP/p1.jar" "$WEB/my-tickets"
  ```
- **Evidência observada:**
  ```text
  Poll #1: still not confirmed
  Poll #2: still not confirmed
  Confirmed at poll #3 (~3 s após a compra às 04:46:11 GMT):
  35:    <tr>
  36:      <td>Show Eval Publicado</td>
  38:      <td>confirmado</td>
  39:      <td><code>9EKGAFFS</code></td>
  ```
- **Veredito:** **APROVADO**

---

### F04-C05 — Isolamento de "Meus ingressos" entre participantes (`p2.jar` não vê ingresso de `p1`)
- **Critérios PRD:** `CX-05`
- **Comandos executados:**
  ```bash
  curl -sS -b "$TMP/p2.jar" "$WEB/my-tickets"
  ```
- **Evidência observada:**
  ```text
  p2 /my-tickets contains CODE (9EKGAFFS): 0
  p2 /my-tickets contains Show Eval Publicado: 0
  6:<title>Meus ingressos · Catraca</title>
  19:<nav><a href="/">Vitrine</a> <a href="/my-tickets">Meus ingressos</a> <span class="who">Participante Dois</span> ...
  22:      <h1>Meus ingressos</h1>
  24:      <p>Você ainda não possui ingressos.</p>
  ```
- **Veredito:** **APROVADO**

---

### F04-C06 — Ocupar última vaga via API de parceiros esgota vitrine e página do evento (sem formulário)
- **Critérios PRD:** `CA-F04-03`, `CX-07`
- **Comandos executados:**
  ```bash
  curl -sS -i -X POST "$WEB/api/partner/events/$EV/purchases" \
    -H "X-Api-Key: catraca-partner-dev-key" \
    -H "Content-Type: application/json" \
    -d '{"cardNumber":"4000000000000001","buyerEmail":"parceiro@eval.dev"}'
  curl -sS -b "$TMP/p1.jar" "$WEB/events/$EV"
  curl -sS "$WEB/"
  ```
- **Evidência observada:**
  ```text
  --- Partner API ---
  HTTP/1.1 202 Accepted
  {"ticketId":"tkt_iulhvpa8r8","code":"JW7JZQE6","status":"pending"}

  --- GET /events/evt_vje6m0249d com p1.jar ---
  Event page contains Ingressos esgotados: 1
  Event page contains purchase form (cardNumber or /purchase): 0
  23:    <h1>Show Eval Publicado</h1>
  32:      <p class="warn">Ingressos esgotados</p>

  --- GET / (vitrine) ---
  25:        <h2><a href="/events/evt_vje6m0249d">Show Eval Publicado</a></h2>
  29:        <p class="warn">Ingressos esgotados</p>
  ```
- **Veredito:** **APROVADO**

---

### F04-C07 — `POST /events/$EV/purchase` com evento esgotado retorna `409` com "Ingressos esgotados" e não cria ingresso
- **Critérios PRD:** `CA-F04-03`
- **Comandos executados:**
  ```bash
  docker compose exec -T db psql -U catraca -d catraca -tAc "SELECT count(*) FROM tickets WHERE event_id = '$EV';"
  curl -sS -i -b "$TMP/p1.jar" -d "cardNumber=4000000000000001" "$WEB/events/$EV/purchase"
  docker compose exec -T db psql -U catraca -d catraca -tAc "SELECT count(*) FROM tickets WHERE event_id = '$EV';"
  ```
- **Evidência observada:**
  ```text
  DB count EV before: 2
  HTTP/1.1 409 Conflict
  Content-Type: text/html; charset=utf-8
  ...
  40:      <p class="warn">Ingressos esgotados</p>
  DB count EV after: 2
  ```
- **Veredito:** **APROVADO**

---

### F04-C08 — Visitante em `POST /events/$EV/purchase` redireciona para `/login` (`302`)
- **Critérios PRD:** `CA-F04-04`
- **Comandos executados:**
  ```bash
  curl -sS -i -d "cardNumber=4000000000000001" "$WEB/events/$EV/purchase"
  curl -sS -i -d "cardNumber=4000000000000001" "$WEB/events/$DR/purchase"
  ```
- **Evidência observada:**
  ```text
  --- Visitor POST /events/evt_vje6m0249d/purchase ---
  HTTP/1.1 302 Found
  Location: /login?next=%2Fevents%2Fevt_vje6m0249d%2Fpurchase

  --- Visitor POST /events/evt_ua64k4i89t/purchase ---
  HTTP/1.1 302 Found
  Location: /login?next=%2Fevents%2Fevt_ua64k4i89t%2Fpurchase
  ```
- **Veredito:** **APROVADO**

---

### F04-C09 — Cartão inválido (`cardNumber=123`) retorna `422` com "Número do cartão deve ter 16 dígitos" e não cria ingresso
- **Critérios PRD:** `CA-F04-04`
- **Comandos executados:**
  ```bash
  docker compose exec -T db psql -U catraca -d catraca -tAc "SELECT count(*) FROM tickets WHERE event_id = '$DR';"
  curl -sS -i -b "$TMP/p1.jar" -d "cardNumber=123" "$WEB/events/$DR/purchase"
  docker compose exec -T db psql -U catraca -d catraca -tAc "SELECT count(*) FROM tickets WHERE event_id = '$DR';"
  ```
- **Evidência observada:**
  ```text
  DB count DR before: 0
  HTTP/1.1 422 Unprocessable Entity
  Content-Type: text/html; charset=utf-8
  ...
  41:      <ul class="errors"><li>Número do cartão deve ter 16 dígitos</li></ul>
  DB count DR after: 0
  ```
- **Veredito:** **APROVADO**

---

### F04-C10 — `./scripts/gates.sh` verde com `test/storefront.test.js` passando
- **Critérios PRD:** `CX-07`
- **Comando executado:**
  ```bash
  ./scripts/gates.sh
  ```
- **Evidência observada:**
  ```text
  check-syntax: 42 arquivos OK
  ...
  ok 53 - CA-F04-01 / CX-06 (F04-C01, F04-C02): vitrine lista só publicados e não cancelados; publicar exibe com preço e vagas
  ok 54 - CA-F04-02 / CX-05 / CX-07 (F04-C03, F04-C04, F04-C05): participante compra na vitrine, vê pendente → confirmado e outro participante não vê
  ok 55 - CA-F04-03 / CX-07 (F04-C06, F04-C07): vagas ocupadas pelo canal partner esgotam vitrine e POST retorna 409
  ok 56 - CA-F04-04 (F04-C08, F04-C09): visitante redirecionado ao login, organizador bloqueado e cartão inválido retorna 422 sem criar ingresso
  1..56
  # tests 56
  # pass 56
  # fail 0
  GATES: OK
  ```
- **Veredito:** **APROVADO**

---

## Limpeza pós-avaliação

- `./scripts/down.sh --volumes` executado em `/tmp/eval-F04`: `catraca-app-1`, `catraca-db-1`, volume `catraca_pgdata` e rede `catraca_default` removidos (`Catraca derrubada.`).
- Diretório `/tmp/eval-F04` removido (`ls: cannot access '/tmp/eval-F04': No such file or directory`).
- `docker ps` confirmado sem containers residuais desta avaliação.
