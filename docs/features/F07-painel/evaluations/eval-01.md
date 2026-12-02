# Avaliação Independente — F07 — Painel do evento

- **Feature:** F07 — Painel do evento
- **Data:** 2026-12-02T01:51:41-03:00
- **Commit avaliado:** `5b32a94` (`5b32a9420303cce4b02df345eeefb11ab16db190`)
- **Branch:** `main`
- **Ferramenta:** Antigravity — subagente isolado feature-evaluator
- **Modelo:** Gemini 4 Neon
- **Ambiente de avaliação:** Clone limpo em `/tmp/eval-F07`, stack isolada (`COMPOSE_PROJECT_NAME=catraca-eval-f07`, `CATRACA_PORT=3007`, `GATEWAY_DELAY_SCALE=1`)
- **Veredito geral:** **APROVADO** (9/9 itens aprovados)

---

## Tabela resumo dos itens do contrato

| Item | Critérios PRD | Veredito |
|---|---|---|
| F07-C01 | CA-F07-01, CX-13 | APROVADO |
| F07-C02 | CA-F07-01 | APROVADO |
| F07-C03 | CA-F07-01, CX-14 | APROVADO |
| F07-C04 | CA-F07-02, CX-13, CX-14 | APROVADO |
| F07-C05 | CA-F07-02, CX-14 | APROVADO |
| F07-C06 | CA-F07-01 | APROVADO |
| F07-C07 | CA-F07-01 | APROVADO |
| F07-C08 | CA-F07-03 | APROVADO |
| F07-C09 | CX-14 | APROVADO |

## Cobertura dos critérios do PRD

| Critério (PRD) | Itens verificados | Status |
|---|---|---|
| CA-F07-01 | F07-C01, F07-C02, F07-C03, F07-C06, F07-C07 | APROVADO |
| CA-F07-02 | F07-C04, F07-C05 | APROVADO |
| CA-F07-03 | F07-C08 | APROVADO |
| CX-13 (F02→F07) | F07-C01, F07-C04 | APROVADO |
| CX-14 (F03→F07) | F07-C03, F07-C04, F07-C05, F07-C09 | APROVADO |

---

## Detalhamento por item

### F07-C01 — Evento novo publicado (lotação 2, R$ 100,00) exibe painel zerado

**Comandos executados:**
```bash
curl -sS -c /tmp/f07_a.jar -X POST "$WEB/login" -d "email=org.a@catraca.dev&password=catraca123"
curl -sS -b /tmp/f07_a.jar -D - -o /dev/null -X POST "$WEB/organizer/events" \
  --data-urlencode "name=Show Painel Eval F07 v2" \
  --data-urlencode "startsAt=2027-06-15T20:00" \
  --data-urlencode "venue=Teatro Municipal" \
  --data-urlencode "capacity=2" \
  --data-urlencode "price=100,00"
curl -sS -b /tmp/f07_a.jar -X POST "$WEB/organizer/events/$EV/publish"
curl -sS -b /tmp/f07_a.jar "$WEB/organizer/events/$EV" | grep -oE 'data-metric="[a-z_]+">[^<]*'
```

**Evidência observada:**
```text
OrgA login HTTP: 302
HTTP/1.1 302 Found
Location: /organizer/events/evt_601h89qe8u
EV=evt_601h89qe8u
Publish HTTP: 302
--- Painel C01 ---
data-metric="confirmed">0
data-metric="pending">0
data-metric="checked_in">0
data-metric="available">2
data-metric="revenue">R$ 0,00
data-metric="refunded">0
```

**Veredito:** **APROVADO**

---

### F07-C02 — Compra 0001 e compra 0003; leitura em < 2 s

**Comandos executados:**
```bash
PUR1=$(docker compose exec -T app node src/cli/purchase.js "$EV" 4000000000000001 buyer1@catraca.dev)
PUR2=$(curl -sS -X POST "$API/api/partner/events/$EV/purchases" \
  -H "X-Api-Key: $KEY" \
  -H "Content-Type: application/json" \
  -d '{"cardNumber":"4000000000000003","buyerEmail":"buyer3@catraca.dev"}')
curl -sS -b /tmp/f07_a.jar "$WEB/organizer/events/$EV" | grep -oE 'data-metric="[a-z_]+">[^<]*'
```

**Evidência observada:**
```text
PUR1 (CLI 0001): {"ticketId":"tkt_4dm51cz2s6","id":"tkt_4dm51cz2s6","code":"QSQCLGAF","eventId":"evt_601h89qe8u","status":"pending","price_cents":10000}
PUR2 (API 0003): {"ticketId":"tkt_2khpvep083","code":"HNZT7UBH","status":"pending"}
--- Painel C02 (< 2s) ---
data-metric="confirmed">0
data-metric="pending">2
data-metric="checked_in">0
data-metric="available">0
data-metric="revenue">R$ 0,00
data-metric="refunded">0
```

**Veredito:** **APROVADO**

---

### F07-C03 — Após 5 s (gateway confirma 0001, 0003 permanece pendente)

**Comandos executados:**
```bash
sleep 5.5
curl -sS -b /tmp/f07_a.jar "$WEB/organizer/events/$EV" | grep -oE 'data-metric="[a-z_]+">[^<]*'
```

**Evidência observada:**
```text
--- Painel C03 (apos 5.5s) ---
data-metric="confirmed">1
data-metric="pending">1
data-metric="checked_in">0
data-metric="available">0
data-metric="revenue">R$ 100,00
data-metric="refunded">0
```

**Veredito:** **APROVADO**

---

### F07-C04 — Mudar preço para R$ 150,00 e lotação para 3; comprar 0001; esperar 5 s

**Comandos executados:**
```bash
curl -sS -b /tmp/f07_a.jar -X POST "$WEB/organizer/events/$EV" \
  --data-urlencode "name=Show Painel Eval F07 v2" \
  --data-urlencode "startsAt=2027-06-15T20:00" \
  --data-urlencode "venue=Teatro Municipal" \
  --data-urlencode "capacity=3" \
  --data-urlencode "price=150,00"
PUR3=$(docker compose exec -T app node src/cli/purchase.js "$EV" 4000000000000001 buyer4@catraca.dev)
sleep 5.5
curl -sS -b /tmp/f07_a.jar "$WEB/organizer/events/$EV" | grep -oE 'data-metric="[a-z_]+">[^<]*'
```

**Evidência observada:**
```text
Edit HTTP: 302
PUR3 (CLI 0001 @ R$150): {"ticketId":"tkt_25vus747ww","id":"tkt_25vus747ww","code":"SBPK5RDQ","eventId":"evt_601h89qe8u","status":"pending","price_cents":15000}
--- Painel C04 (apos 5.5s) ---
data-metric="confirmed">2
data-metric="pending">1
data-metric="checked_in">0
data-metric="available">0
data-metric="revenue">R$ 250,00
data-metric="refunded">0
```

**Veredito:** **APROVADO**

---

### F07-C05 — Receita soma preço vigente em cada compra (2×R$ 100,00 + 1×R$ 150,00 = R$ 350,00)

**Comandos executados:**
- Teste automatizado via `./scripts/gates.sh` (`test/dashboard.test.js` — `revenue uses price at purchase`).
- Verificação adicional ao vivo após a confirmação tardia do ingresso `0003` (~43 s após a compra).

**Evidência observada (teste automatizado):**
```text
# Subtest: CA-F07-02 / CX-13 / CX-14: revenue uses price at purchase
ok 19 - CA-F07-02 / CX-13 / CX-14: revenue uses price at purchase
  ---
  duration_ms: 814.27677
  type: 'test'
  ...
```

**Evidência observada (ao vivo, após confirmação do cartão 0003):**
```text
--- Painel apos ~43s da compra 0003 ---
data-metric="confirmed">3
data-metric="pending">0
data-metric="checked_in">1
data-metric="available">0
data-metric="revenue">R$ 350,00
data-metric="refunded">0
```

**Veredito:** **APROVADO**

---

### F07-C06 — Check-in de confirmado aumenta Check-ins para 1 sem diminuir Confirmados

**Comandos executados:**
```bash
curl -sS -b /tmp/f07_a.jar -i -X POST "$WEB/organizer/events/$EV/checkin" --data-urlencode "code=QSQCLGAF"
curl -sS -b /tmp/f07_a.jar "$WEB/organizer/events/$EV" | grep -oE 'data-metric="[a-z_]+">[^<]*'
```

**Evidência observada:**
```text
CODE1=QSQCLGAF
HTTP/1.1 200 OK
      <p class="checkin-result ok" data-ok="true">Entrada liberada</p>
--- Painel C06 (apos check-in) ---
data-metric="confirmed">2
data-metric="pending">1
data-metric="checked_in">1
data-metric="available">0
data-metric="revenue">R$ 250,00
data-metric="refunded">0
```

(Confirmado também no teste automatizado `ok 20 - CA-F07-01 / CX-14: estados mistos (confirmado, check-in, pendente, recusado, estornado) nos canais web e partner`.)

**Veredito:** **APROVADO**

---

### F07-C07 — Estados `refunded`, `declined` e evento cancelado

**Comando executado:**
```bash
./scripts/gates.sh
```

**Evidência observada (`test/dashboard.test.js`):**
```text
# Subtest: CA-F07-01 / CX-14: estados mistos (confirmado, check-in, pendente, recusado, estornado) nos canais web e partner
ok 20 - CA-F07-01 / CX-14: estados mistos (confirmado, check-in, pendente, recusado, estornado) nos canais web e partner
  ---
  duration_ms: 479.448171
  type: 'test'
  ...
# Subtest: CA-F07-01: evento cancelado exibe vagas disponíveis 0, estornados corretos e receita apenas de confirmados
ok 21 - CA-F07-01: evento cancelado exibe vagas disponíveis 0, estornados corretos e receita apenas de confirmados
  ---
  duration_ms: 447.889052
  type: 'test'
  ...
```
Verificado no teste: recusado fora de todas as métricas, `refunded: '1'`, `available: '0'` em evento cancelado e `revenue` contabilizando somente ingressos com `status = 'confirmed'`.

**Veredito:** **APROVADO**

---

### F07-C08 — Organizador B recebe 404 sem `data-metric` nem nome do evento

**Comando executado:**
```bash
curl -sS -b /tmp/f07_b.jar -i "$WEB/organizer/events/$EV"
```

**Evidência observada:**
```text
HTTP/1.1 404 Not Found
Content-Type: text/html; charset=utf-8
Content-Length: 1144
ETag: W/"478-wHdzAY5HWsrh4iGNEy7zhMPUEbc"
Date: Wed, 02 Dec 2026 04:49:03 GMT
Connection: keep-alive
Keep-Alive: timeout=5

<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Evento não encontrado · Catraca</title>
<style>
Contains data-metric? 0
Contains event name? 0
```

**Veredito:** **APROVADO**

---

### F07-C09 — `./scripts/gates.sh` completo (incluindo `dashboard.test.js` com canais `web` e `partner`)

**Comando executado:**
```bash
cd /tmp/eval-F07 && ./scripts/gates.sh
```

**Evidência observada:**
```text
check-syntax: 45 arquivos OK
...
ok 18 - CA-F07-01 / CX-13: evento novo publicado exibe painel zerado com vagas disponíveis iguais à lotação
ok 19 - CA-F07-02 / CX-13 / CX-14: revenue uses price at purchase
ok 20 - CA-F07-01 / CX-14: estados mistos (confirmado, check-in, pendente, recusado, estornado) nos canais web e partner
ok 21 - CA-F07-01: evento cancelado exibe vagas disponíveis 0, estornados corretos e receita apenas de confirmados
ok 22 - CA-F07-03 (R13): organizador B recebe 404 ao acessar painel de evento de A sem vazar dados
...
1..59
# tests 59
# suites 0
# pass 59
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 41035.69733
GATES: OK
```

**Veredito:** **APROVADO**

---

## Limpeza pós-avaliação

- Executado `COMPOSE_PROJECT_NAME=catraca-eval-f07 ./scripts/down.sh --volumes` em `/tmp/eval-F07` → `Catraca derrubada.`
- Removidos `/tmp/eval-F07`, `/tmp/f07_live.sh`, `/tmp/f07_a.jar` e `/tmp/f07_b.jar`.
- Verificado `docker ps`: nenhum container `catraca-eval-f07` ou `catraca-gates-eval-f07` em execução (`NONE_RUNNING`).
