# Avaliação Independente — F06 — Check-in

- **Feature:** F06 — Check-in
- **Data:** 2026-12-02T01:51:32-03:00
- **Commit avaliado:** `5b32a94` (`Merge branch 'feat/F08-cancelamento' (Wave 5)`)
- **Branch:** `main`
- **Ferramenta:** Antigravity — subagente isolado feature-evaluator
- **Modelo:** Gemini 4 Neon
- **Veredito geral:** **APROVADO**

## Ambiente de execução

- Clone limpo em `/tmp/eval-F06` no WSL Ubuntu com `git checkout 5b32a94`.
- Isolamento de portas/projeto: `COMPOSE_PROJECT_NAME=catraca-eval-f06`, `CATRACA_PORT=3006`, `GATEWAY_DELAY_SCALE=1`, `WEB=http://localhost:3006`, `API=http://localhost:3006`, `KEY=catraca-partner-dev-key`.
- Subida via `./scripts/up.sh` concluída com sucesso (`Catraca no ar.`).
- Eventos criados e publicados para o cenário ao vivo:
  - Organizador A (`org.a@catraca.dev`): `EV=evt_6ajsxjvj2v` (`Show Checkin Alpha`, lotação 20, R$ 100,00).
  - Organizador B (`org.b@catraca.dev`): `EVB=evt_325dubq628` (`Show Checkin Beta`, lotação 20, R$ 80,00).
- Ingressos gerados com `GATEWAY_DELAY_SCALE=1` (aguardando 7 s para respostas rápidas 0001/0002):
  - `C1` (`tkt_lmpocx2f56`, código `X8JZH8EC`, CLI, cartão `0001`) → `status: "confirmed"`.
  - `C2D` (`tkt_23rqqqxdst`, código `AKYGDL68`, CLI, cartão `0002`) → `status: "declined"`.
  - `C2P` (`tkt_yqql87widn`, código `RDVCETE2`, Partner API, cartão `0003`) → `status: "pending"`.
  - `C3` (`tkt_io7ayebvs3`, código `G52NK5UF`, CLI em `EVB`, cartão `0001`) → `status: "confirmed"`.
  - `C4` (`tkt_brloqo3wbc`, código `4UT4NPM7`, Partner API em `EV`, cartão `0001`) → `status: "confirmed"`.
  - `C5` (`tkt_pij3dmq34v`, código `HFAJ2W5C`, CLI em `EV`, cartão `0001`, não utilizado) → `status: "confirmed"`.

## Resumo dos itens do contrato

| Item | Critérios PRD | Veredito |
|---|---|---|
| F06-C01 | CX-11 | APROVADO |
| F06-C02 | CA-F06-01, CX-12 | APROVADO |
| F06-C03 | CA-F06-01 | APROVADO |
| F06-C04 | CA-F06-01, CX-12 | APROVADO |
| F06-C05 | CA-F06-01, CX-11 | APROVADO |
| F06-C06 | CA-F06-01 | APROVADO |
| F06-C07 | CA-F06-02, CX-12 | APROVADO |
| F06-C08 | CA-F06-03, CX-11 | APROVADO |
| F06-C09 | CA-F06-01 | APROVADO |

## Cobertura de critérios do PRD

| Critério (PRD) | Itens verificados | Situação |
|---|---|---|
| CA-F06-01 | F06-C02, F06-C03, F06-C04, F06-C05, F06-C06, F06-C09 | APROVADO |
| CA-F06-02 | F06-C07 | APROVADO |
| CA-F06-03 | F06-C08 | APROVADO |
| CX-11 (F02→F06) | F06-C01, F06-C05, F06-C08 | APROVADO |
| CX-12 (F03→F06) | F06-C02, F06-C04, F06-C07 | APROVADO |

---

## Evidências detalhadas por item

### F06-C01 — Seção de check-in na página de gestão com campo `code`

**Comando executado:**
```bash
curl -sS -b "$A_JAR" -w "\nHTTP_STATUS:%{http_code}" "$WEB/organizer/events/$EV"
```

**Evidência observada:**
```html
HTTP_STATUS:200
60:<section data-section="checkin">
61-      <h2>Check-in</h2>
62-      
63:      <form method="post" action="/organizer/events/evt_6ajsxjvj2v/checkin">
64-        <label>Código do ingresso <input name="code" required></label>
65-        <button type="submit">Fazer check-in</button>
66-      </form>
67-    </section>
```

**Veredito:** **APROVADO**

---

### F06-C02 — Check-in de ingresso confirmado (`C1`) retorna `"Entrada liberada"`

**Comando executado:**
```bash
curl -sS -b "$A_JAR" -w "\nHTTP_STATUS:%{http_code}" -d "code=X8JZH8EC" "$WEB/organizer/events/evt_6ajsxjvj2v/checkin"
```

**Evidência observada:**
```html
HTTP_STATUS:200
62:      <p class="checkin-result ok" data-ok="true">Entrada liberada</p>
```

**Veredito:** **APROVADO**

---

### F06-C03 — Repetição de check-in com `C1` retorna `"Ingresso já utilizado"`

**Comando executado:**
```bash
curl -sS -b "$A_JAR" -w "\nHTTP_STATUS:%{http_code}" -d "code=X8JZH8EC" "$WEB/organizer/events/evt_6ajsxjvj2v/checkin"
```

**Evidência observada:**
```html
HTTP_STATUS:200
62:      <p class="checkin-result errors" data-ok="false">Ingresso já utilizado</p>
64:        <label>Código do ingresso <input name="code" required></label>
```

**Veredito:** **APROVADO**

---

### F06-C04 — Ingresso recusado (`C2D`) e ingresso pendente (`C2P`) retornam `"Ingresso não confirmado"`

**Comandos executados:**
```bash
# C2D (status=declined, cartão 0002)
curl -sS -b "$A_JAR" -w "\nHTTP_STATUS:%{http_code}" -d "code=AKYGDL68" "$WEB/organizer/events/evt_6ajsxjvj2v/checkin"

# C2P (status=pending, cartão 0003)
curl -sS -b "$A_JAR" -w "\nHTTP_STATUS:%{http_code}" -d "code=RDVCETE2" "$WEB/organizer/events/evt_6ajsxjvj2v/checkin"
```

**Evidência observada:**
```html
--- C2D (declined: AKYGDL68) ---
HTTP_STATUS:200
62:      <p class="checkin-result errors" data-ok="false">Ingresso não confirmado</p>
64:        <label>Código do ingresso <input name="code" required></label>
--- C2P (pending: RDVCETE2) ---
HTTP_STATUS:200
62:      <p class="checkin-result errors" data-ok="false">Ingresso não confirmado</p>
64:        <label>Código do ingresso <input name="code" required></label>
```

**Veredito:** **APROVADO**

---

### F06-C05 — Código inexistente (`ZZZZZZZZ`) e código de outro evento (`C3` de `EVB`) retornam `"Ingresso inválido para este evento"`

**Comandos executados:**
```bash
curl -sS -b "$A_JAR" -w "\nHTTP_STATUS:%{http_code}" -d "code=ZZZZZZZZ" "$WEB/organizer/events/evt_6ajsxjvj2v/checkin"
curl -sS -b "$A_JAR" -w "\nHTTP_STATUS:%{http_code}" -d "code=G52NK5UF" "$WEB/organizer/events/evt_6ajsxjvj2v/checkin"
```

**Evidência observada:**
```html
--- ZZZZZZZZ ---
HTTP_STATUS:200
62:      <p class="checkin-result errors" data-ok="false">Ingresso inválido para este evento</p>
64:        <label>Código do ingresso <input name="code" required></label>
--- C3 (G52NK5UF from EVB) ---
HTTP_STATUS:200
62:      <p class="checkin-result errors" data-ok="false">Ingresso inválido para este evento</p>
64:        <label>Código do ingresso <input name="code" required></label>
```

**Veredito:** **APROVADO**

---

### F06-C06 — Normalização de código minúsculo com espaços (`"  4ut4npm7  "`) libera entrada

**Comando executado:**
```bash
curl -sS -b "$A_JAR" -w "\nHTTP_STATUS:%{http_code}" --data-urlencode "code=  4ut4npm7  " "$WEB/organizer/events/evt_6ajsxjvj2v/checkin"
```

**Evidência observada:**
```html
Sending code='  4ut4npm7  ' (original: 4UT4NPM7)
HTTP_STATUS:200
62:      <p class="checkin-result ok" data-ok="true">Entrada liberada</p>
```

**Veredito:** **APROVADO**

---

### F06-C07 — `src/cli/ticket.js` e `GET /api/partner/tickets/:id` mostram `status: "confirmed"` e check-in registrado (`checked_in_at` / `checkedIn: true`)

**Comandos executados:**
```bash
docker compose exec -T app node src/cli/ticket.js tkt_lmpocx2f56
curl -sS -i -H "X-Api-Key: $KEY" "$API/api/partner/tickets/tkt_lmpocx2f56"
curl -sS -i -H "X-Api-Key: $KEY" "$API/api/partner/tickets/tkt_brloqo3wbc"
```

**Evidência observada:**
```text
--- CLI ticket.js tkt_lmpocx2f56 ---
{"ticketId":"tkt_lmpocx2f56","id":"tkt_lmpocx2f56","code":"X8JZH8EC","eventId":"evt_6ajsxjvj2v","status":"confirmed","price_cents":10000,"checkedIn":true,"checked_in_at":"2026-12-02T04:49:45.808Z"}

--- Partner API GET /api/partner/tickets/tkt_lmpocx2f56 ---
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8
Content-Length: 112

{"ticketId":"tkt_lmpocx2f56","code":"X8JZH8EC","eventId":"evt_6ajsxjvj2v","status":"confirmed","checkedIn":true}

--- Partner API GET /api/partner/tickets/tkt_brloqo3wbc ---
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8
Content-Length: 112

{"ticketId":"tkt_brloqo3wbc","code":"4UT4NPM7","eventId":"evt_6ajsxjvj2v","status":"confirmed","checkedIn":true}
```

**Veredito:** **APROVADO**

---

### F06-C08 — Organizador B recebe `404` sem dados do evento e sem alterar ingressos de A

**Comandos executados:**
```bash
# Tentativa com C1 (já utilizado) e com C5 (confirmado e não utilizado)
curl -sS -b "$B_JAR" -i -d "code=X8JZH8EC" "$WEB/organizer/events/evt_6ajsxjvj2v/checkin"
curl -sS -b "$B_JAR" -i -d "code=HFAJ2W5C" "$WEB/organizer/events/evt_6ajsxjvj2v/checkin"
docker compose exec -T app node src/cli/ticket.js tkt_lmpocx2f56
docker compose exec -T app node src/cli/ticket.js tkt_pij3dmq34v
```

**Evidência observada:**
```text
--- Org B POST checkin with C1 (X8JZH8EC) ---
HTTP/1.1 404 Not Found
Content-Type: text/html; charset=utf-8
Content-Length: 1144
...
<title>Evento não encontrado · Catraca</title>
...
<main>
<h1>Evento não encontrado</h1>
</main>
Contains event name Show Checkin Alpha? 0

--- Org B POST checkin with unused C5 (HFAJ2W5C) ---
HTTP/1.1 404 Not Found
Content-Type: text/html; charset=utf-8
Content-Length: 1144
...
<title>Evento não encontrado · Catraca</title>
Contains event name Show Checkin Alpha? 0

--- T1 after Org B attempt ---
{"ticketId":"tkt_lmpocx2f56","id":"tkt_lmpocx2f56","code":"X8JZH8EC","eventId":"evt_6ajsxjvj2v","status":"confirmed","price_cents":10000,"checkedIn":true,"checked_in_at":"2026-12-02T04:49:45.808Z"}

--- T5 after Org B attempt (checked_in_at must remain null) ---
{"ticketId":"tkt_pij3dmq34v","id":"tkt_pij3dmq34v","code":"HFAJ2W5C","eventId":"evt_6ajsxjvj2v","status":"confirmed","price_cents":10000,"checkedIn":false,"checked_in_at":null}
```

**Veredito:** **APROVADO**

---

### F06-C09 — `./scripts/gates.sh` passa integralmente, incluindo `test/checkin.test.js`

**Comando executado:**
```bash
cd /tmp/eval-F06 && ./scripts/gates.sh
```

**Evidência observada:**
```text
check-syntax: 45 arquivos OK
TAP version 13
...
ok 11 - CX-11 / F06-C01: página de gestão exibe seção de check-in com campo code
ok 12 - CA-F06-01 / CA-F06-02 / CX-12: check-in libera ingressos web e partner, não muda status e bloqueia duplicado
ok 13 - CA-F06-01 / CX-12: ingresso pendente ou recusado retorna Ingresso não confirmado
ok 14 - CA-F06-01 / CX-11: código inexistente, vazio ou de outro evento retorna Ingresso inválido para este evento
ok 15 - CA-F06-01 / F06-C06: normalização de código minúsculo com espaços libera entrada
ok 16 - CA-F06-01 / F06-C09: evento cancelado exibe Evento cancelado e preserva ordem R10 para código alheio
ok 17 - CA-F06-03 / CX-11 (R13): organizador B recebe 404, participante 403 e visitante 302 sem alterar ingresso
...
1..59
# tests 59
# suites 0
# pass 59
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 29049.083434
GATES: OK
```

Inspecionado `test/checkin.test.js`, confirmado que o teste `ok 16` valida explicitamente a renderização de `"Evento cancelado"` sem `<input name="code"` na seção de check-in, a resposta `"Evento cancelado"` para ingresso do próprio evento cancelado, e a precedência de R10 retornando `"Ingresso inválido para este evento"` para código de outro evento enviado contra o evento cancelado.

**Veredito:** **APROVADO**

---

## Limpeza do ambiente

Executado `COMPOSE_PROJECT_NAME=catraca-eval-f06 ./scripts/down.sh --volumes` e remoção de `/tmp/eval-F06` e `/tmp/eval-f06-work`:

```text
Catraca derrubada.
=== DOCKER PS FILTER ===
CONTAINER ID   IMAGE     COMMAND   CREATED   STATUS    PORTS     NAMES
```

Nenhum container residual de `catraca-eval-f06` ou `catraca-gates-eval-f06` permaneceu ativo.
