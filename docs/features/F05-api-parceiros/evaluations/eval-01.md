# Avaliação F05 — API de parceiros (eval-01)

- **Feature:** F05 — API de parceiros
- **Data:** 2026-12-02T01:51:15-03:00
- **Commit avaliado:** `5b32a94` (`Merge branch 'feat/F08-cancelamento' (Wave 5)`)
- **Branch:** `main`
- **Ferramenta:** Antigravity — subagente isolado feature-evaluator
- **Modelo:** Gemini 4 Neon
- **Ambiente de execução:** Clone limpo em `/tmp/eval-F05` (WSL Ubuntu), `COMPOSE_PROJECT_NAME=catraca-eval-f05`, `CATRACA_PORT=3005`, `API=http://localhost:3005`, `WEB=http://localhost:3005`, `KEY=catraca-partner-dev-key`, `GATEWAY_DELAY_SCALE=1`
- **Veredito geral:** **APROVADO** (13/13 itens do contrato aprovados)

---

## Resumo por item do contrato

| Item | Critérios PRD | Veredito |
|---|---|---|
| F05-C01 | CA-F05-01, CX-08 | **APROVADO** |
| F05-C02 | CA-F05-01, CX-08 | **APROVADO** |
| F05-C03 | CA-F05-02, CX-08, CX-09 | **APROVADO** |
| F05-C04 | CA-F05-03, CX-10 | **APROVADO** |
| F05-C05 | CA-F05-05 | **APROVADO** |
| F05-C06 | CA-F05-04 | **APROVADO** |
| F05-C07 | CA-F05-04, CX-09 | **APROVADO** |
| F05-C08 | CA-F05-04 | **APROVADO** |
| F05-C09 | CA-F05-05 | **APROVADO** |
| F05-C10 | CX-10 | **APROVADO** |
| F05-C11 | CX-10 | **APROVADO** |
| F05-C12 | CA-F05-05 | **APROVADO** |
| F05-C13 | CX-10 | **APROVADO** |

## Cobertura dos critérios do PRD

| Critério PRD | Itens verificados | Status |
|---|---|---|
| CA-F05-01 | F05-C01, F05-C02 | **APROVADO** |
| CA-F05-02 | F05-C03 | **APROVADO** |
| CA-F05-03 | F05-C04 | **APROVADO** |
| CA-F05-04 | F05-C06, F05-C07, F05-C08 | **APROVADO** |
| CA-F05-05 | F05-C05, F05-C09, F05-C12 | **APROVADO** |
| CX-08 (F01→F05) | F05-C01, F05-C02, F05-C03 | **APROVADO** |
| CX-09 (F02→F05) | F05-C03, F05-C07 | **APROVADO** |
| CX-10 (F03→F05) | F05-C04, F05-C10, F05-C11, F05-C13 | **APROVADO** |

---

## Preparação do ambiente isolado

```bash
rm -rf /tmp/eval-F05 && git clone /mnt/c/projetos/fullcycle/catraca /tmp/eval-F05
cd /tmp/eval-F05 && git checkout 5b32a94
export COMPOSE_PROJECT_NAME=catraca-eval-f05 CATRACA_PORT=3005 API=http://localhost:3005 WEB=http://localhost:3005 KEY=catraca-partner-dev-key GATEWAY_DELAY_SCALE=1
./scripts/up.sh
```

Saída observada:
```text
HEAD is now at 5b32a94 Merge branch 'feat/F08-cancelamento' (Wave 5)
...
 Container catraca-eval-f05-db-1 Healthy
 Container catraca-eval-f05-app-1 Healthy

Catraca no ar.
  WEB: http://localhost:3005
  API: http://localhost:3005/api/partner (X-Api-Key: catraca-partner-dev-key)
```

---

## Evidências detalhadas por item

### F05-C01 — Três rotas sem cabeçalho `X-Api-Key` → `401 {"error":"unauthorized"}`

**Comandos executados:**
```bash
curl -s -i "$API/api/partner/events"
curl -s -i -X POST "$API/api/partner/events/x/purchases"
curl -s -i "$API/api/partner/tickets/x"
```

**Evidência observada:**
```http
--- 1) GET /api/partner/events ---
HTTP/1.1 401 Unauthorized
Content-Type: application/json; charset=utf-8
Content-Length: 24

{"error":"unauthorized"}

--- 2) POST /api/partner/events/x/purchases ---
HTTP/1.1 401 Unauthorized
Content-Type: application/json; charset=utf-8
Content-Length: 24

{"error":"unauthorized"}

--- 3) GET /api/partner/tickets/x ---
HTTP/1.1 401 Unauthorized
Content-Type: application/json; charset=utf-8
Content-Length: 24

{"error":"unauthorized"}
```

**Veredito:** **APROVADO**

---

### F05-C02 — Três rotas com `X-Api-Key: errada` → `401 {"error":"unauthorized"}`

**Comandos executados:**
```bash
curl -s -i -H "X-Api-Key: errada" "$API/api/partner/events"
curl -s -i -X POST -H "X-Api-Key: errada" "$API/api/partner/events/x/purchases"
curl -s -i -H "X-Api-Key: errada" "$API/api/partner/tickets/x"
```

**Evidência observada:**
```http
--- 1) GET /api/partner/events ---
HTTP/1.1 401 Unauthorized
Content-Type: application/json; charset=utf-8
Content-Length: 24

{"error":"unauthorized"}

--- 2) POST /api/partner/events/x/purchases ---
HTTP/1.1 401 Unauthorized
Content-Type: application/json; charset=utf-8
Content-Length: 24

{"error":"unauthorized"}

--- 3) GET /api/partner/tickets/x ---
HTTP/1.1 401 Unauthorized
Content-Type: application/json; charset=utf-8
Content-Length: 24

{"error":"unauthorized"}
```

**Veredito:** **APROVADO**

---

### F05-C03 — Listagem `GET /api/partner/events` (rascunho fora, publicado dentro com contrato fixo)

**Comandos executados:**
```bash
# Login como Organizador A e criação de rascunho ($DR) e evento publicado ($EV, lotação 2, R$ 100,00)
curl -s -c /tmp/a.jar -X POST "$WEB/login" -d "email=org.a@catraca.dev&password=catraca123" -o /dev/null
# DR=evt_t00d105qr5 (rascunho)
# EV=evt_t8otdputa7 (publicado, capacity=2, price=100,00)
curl -s -i -H "X-Api-Key: $KEY" "$API/api/partner/events"
```

**Evidência observada:**
```http
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8
Content-Length: 132

[{"id":"evt_t8otdputa7","name":"Evento Publicado F05","startsAt":"2027-06-20T21:00:00-03:00","priceCents":10000,"availableSeats":2}]
```

O rascunho `evt_t00d105qr5` não aparece na listagem; o publicado `evt_t8otdputa7` aparece com `id`, `name`, `startsAt` em ISO-8601 com offset `-03:00`, `priceCents: 10000` e `availableSeats: 2`.

**Veredito:** **APROVADO**

---

### F05-C04 — `POST /api/partner/events/$EV/purchases` válido → `202` e `availableSeats` cai para `1`

**Comandos executados:**
```bash
curl -s -i -X POST "$API/api/partner/events/$EV/purchases" \
  -H "X-Api-Key: $KEY" \
  -H "Content-Type: application/json" \
  -d '{"buyerEmail":"t@example.com","cardNumber":"4000000000000001"}'

curl -s -H "X-Api-Key: $KEY" "$API/api/partner/events"
```

**Evidência observada:**
```http
HTTP/1.1 202 Accepted
Content-Type: application/json; charset=utf-8
Content-Length: 66

{"ticketId":"tkt_9c88infxhi","code":"2WPKF4X7","status":"pending"}
```

Listagem logo após a compra:
```json
[{"id":"evt_t8otdputa7","name":"Evento Publicado F05","startsAt":"2027-06-20T21:00:00-03:00","priceCents":10000,"availableSeats":1}]
```

**Veredito:** **APROVADO**

---

### F05-C05 — `GET /api/partner/tickets/<ticketId>` após >5 s → `200` com `status: "confirmed"` e `checkedIn: false`

**Comando executado (após aguardar janela do gateway em `GATEWAY_DELAY_SCALE=1`):**
```bash
curl -s -i -H "X-Api-Key: $KEY" "$API/api/partner/tickets/tkt_9c88infxhi"
```

**Evidência observada:**
```http
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8
Content-Length: 113

{"ticketId":"tkt_9c88infxhi","code":"2WPKF4X7","eventId":"evt_t8otdputa7","status":"confirmed","checkedIn":false}
```

**Veredito:** **APROVADO**

---

### F05-C06 — Erros `422 {"error":"invalid_request"}` antes de 404 (inclusive em evento inexistente)

**Comandos executados:**
```bash
# 1) cardNumber: "123" em $EV
curl -s -i -X POST "$API/api/partner/events/$EV/purchases" -H "X-Api-Key: $KEY" -H "Content-Type: application/json" -d '{"buyerEmail":"t@example.com","cardNumber":"123"}'
# 2) buyerEmail: "x" em $EV
curl -s -i -X POST "$API/api/partner/events/$EV/purchases" -H "X-Api-Key: $KEY" -H "Content-Type: application/json" -d '{"buyerEmail":"x","cardNumber":"4000000000000001"}'
# 3) sem buyerEmail em evento inexistente
curl -s -i -X POST "$API/api/partner/events/evt_naoexiste/purchases" -H "X-Api-Key: $KEY" -H "Content-Type: application/json" -d '{"cardNumber":"4000000000000001"}'
# 4) JSON malformado em evento inexistente
curl -s -i -X POST "$API/api/partner/events/evt_naoexiste/purchases" -H "X-Api-Key: $KEY" -H "Content-Type: application/json" -d '{invalid json'
```

**Evidência observada:**
```http
--- 1) cardNumber: 123 (evento existente) ---
HTTP/1.1 422 Unprocessable Entity
Content-Type: application/json; charset=utf-8
{"error":"invalid_request"}

--- 2) buyerEmail: x (evento existente) ---
HTTP/1.1 422 Unprocessable Entity
Content-Type: application/json; charset=utf-8
{"error":"invalid_request"}

--- 3) sem buyerEmail (evento inexistente) ---
HTTP/1.1 422 Unprocessable Entity
Content-Type: application/json; charset=utf-8
{"error":"invalid_request"}

--- 4) JSON malformado (evento inexistente) ---
HTTP/1.1 422 Unprocessable Entity
Content-Type: application/json; charset=utf-8
{"error":"invalid_request"}
```

**Veredito:** **APROVADO**

---

### F05-C07 — Corpo válido em evento inexistente e em `$DR` (rascunho) → `404 {"error":"event_not_available"}`

**Comandos executados:**
```bash
curl -s -i -X POST "$API/api/partner/events/evt_naoexiste/purchases" \
  -H "X-Api-Key: $KEY" -H "Content-Type: application/json" \
  -d '{"buyerEmail":"t@example.com","cardNumber":"4000000000000001"}'

curl -s -i -X POST "$API/api/partner/events/$DR/purchases" \
  -H "X-Api-Key: $KEY" -H "Content-Type: application/json" \
  -d '{"buyerEmail":"t@example.com","cardNumber":"4000000000000001"}'
```

**Evidência observada:**
```http
--- 1) evento inexistente ---
HTTP/1.1 404 Not Found
Content-Type: application/json; charset=utf-8
{"error":"event_not_available"}

--- 2) evento rascunho evt_t00d105qr5 ---
HTTP/1.1 404 Not Found
Content-Type: application/json; charset=utf-8
{"error":"event_not_available"}
```

**Veredito:** **APROVADO**

---

### F05-C08 — Corpo válido em evento esgotado → `409 {"error":"sold_out"}`

**Comandos executados:**
```bash
# Ocupa a 2ª e última vaga de $EV (lotação 2)
curl -s -i -X POST "$API/api/partner/events/$EV/purchases" \
  -H "X-Api-Key: $KEY" -H "Content-Type: application/json" \
  -d '{"buyerEmail":"t2@example.com","cardNumber":"4000000000000001"}'

# 3ª compra em $EV esgotado
curl -s -i -X POST "$API/api/partner/events/$EV/purchases" \
  -H "X-Api-Key: $KEY" -H "Content-Type: application/json" \
  -d '{"buyerEmail":"t3@example.com","cardNumber":"4000000000000001"}'
```

**Evidência observada:**
```http
--- ocupando a 2a vaga de evt_t8otdputa7 ---
HTTP/1.1 202 Accepted
{"ticketId":"tkt_i6arya9k5m","code":"6SCXQ432","status":"pending"}

--- 3a tentativa em evt_t8otdputa7 (esgotado) ---
HTTP/1.1 409 Conflict
Content-Type: application/json; charset=utf-8
{"error":"sold_out"}
```

**Veredito:** **APROVADO**

---

### F05-C09 — `GET /api/partner/tickets/tkt_naoexiste` → `404 {"error":"ticket_not_found"}`

**Comando executado:**
```bash
curl -s -i -H "X-Api-Key: $KEY" "$API/api/partner/tickets/tkt_naoexiste"
```

**Evidência observada:**
```http
HTTP/1.1 404 Not Found
Content-Type: application/json; charset=utf-8
Content-Length: 28

{"error":"ticket_not_found"}
```

**Veredito:** **APROVADO**

---

### F05-C10 — Ciclo real (~45 s) de recusa `0004` em evento lotação 1 libera a vaga

**Comandos executados (com `GATEWAY_DELAY_SCALE=1`):**
```bash
# Evento publicado E10=evt_2n2b9x370c (lotação 1, R$ 90,00)
# T0: compra 1 com 4000000000000004
curl -s -i -X POST "$API/api/partner/events/$E10/purchases" \
  -H "X-Api-Key: $KEY" -H "Content-Type: application/json" \
  -d '{"buyerEmail":"slowdecline@example.com","cardNumber":"4000000000000004"}'
# Compra 2 imediata (evento lotado pelo pendente)
curl -s -i -X POST "$API/api/partner/events/$E10/purchases" \
  -H "X-Api-Key: $KEY" -H "Content-Type: application/json" \
  -d '{"buyerEmail":"blocked@example.com","cardNumber":"4000000000000001"}'
# Aguarda 45s e consulta ingresso e listagem
sleep 45
curl -s -i -H "X-Api-Key: $KEY" "$API/api/partner/tickets/$TKT10"
curl -s -H "X-Api-Key: $KEY" "$API/api/partner/events" | grep -oE "\{\"id\":\"$E10\"[^}]+\}"
```

**Evidência observada:**
```http
--- T0: 2026-12-02T01:48:30-03:00 - Compra 1 com 4000000000000004 ---
HTTP/1.1 202 Accepted
{"ticketId":"tkt_lu1hhyrlgn","code":"UGNWU36X","status":"pending"}

--- Compra 2 imediata (esperado 409 sold_out) ---
HTTP/1.1 409 Conflict
{"error":"sold_out"}

--- Listagem enquanto pendente ---
{"id":"evt_2n2b9x370c","name":"Evento Recusa 0004 F05","startsAt":"2027-07-10T20:00:00-03:00","priceCents":9000,"availableSeats":0}

--- T1: 2026-12-02T01:49:15-03:00 (45s depois) - Consulta ticket tkt_lu1hhyrlgn ---
HTTP/1.1 200 OK
{"ticketId":"tkt_lu1hhyrlgn","code":"UGNWU36X","eventId":"evt_2n2b9x370c","status":"declined","checkedIn":false}

--- Listagem apos recusa ---
{"id":"evt_2n2b9x370c","name":"Evento Recusa 0004 F05","startsAt":"2027-07-10T20:00:00-03:00","priceCents":9000,"availableSeats":1}
```

**Veredito:** **APROVADO**

---

### F05-C11 — Duas rodadas de `./scripts/burst.sh $E 30` em dois eventos novos (lotação 5) → exatamente `5 202` e `25 409`

**Comandos executados:**
```bash
# Evento E1=evt_a0v6sp0s65 (lotação 5, publicado)
./scripts/burst.sh "$E1" 30

# Evento E2=evt_kr4kjbfu67 (lotação 5, publicado)
./scripts/burst.sh "$E2" 30
```

**Evidência observada:**
```text
Rodada 1 - E1=evt_a0v6sp0s65
      5 202
     25 409
Rodada 2 - E2=evt_kr4kjbfu67
      5 202
     25 409
```

**Veredito:** **APROVADO**

---

### F05-C12 — Ingresso comprado pela vitrine (F04, canal `web`) consultado via `GET /api/partner/tickets/:id`

**Comandos executados:**
```bash
# Login como participante da seed e compra pela vitrine em EW=evt_tgad83u30r
curl -s -c /tmp/p.jar -X POST "$WEB/login" -d "email=participante@catraca.dev&password=catraca123" -o /dev/null
curl -s -b /tmp/p.jar -i -X POST "$WEB/events/$EW/purchase" -d "cardNumber=4000000000000001"
# Consulta pela API de parceiros
curl -s -i -H "X-Api-Key: $KEY" "$API/api/partner/tickets/tkt_lpyr6nwbjb"
```

**Evidência observada:**
```http
--- Resposta da compra pela vitrine ---
HTTP/1.1 302 Found
Location: /my-tickets?ok=tkt_lpyr6nwbjb

--- Consulta via GET /api/partner/tickets/tkt_lpyr6nwbjb ---
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8
Content-Length: 113

{"ticketId":"tkt_lpyr6nwbjb","code":"A6C93HL2","eventId":"evt_tgad83u30r","status":"confirmed","checkedIn":false}
```

**Veredito:** **APROVADO**

---

### F05-C13 — `./scripts/gates.sh` passa (incluindo `test/partner.test.js`)

**Comando executado:**
```bash
cd /tmp/eval-F05 && ./scripts/gates.sh
```

**Evidência observada (trecho relevante de `test/partner.test.js` e sumário final):**
```text
check-syntax: 45 arquivos OK
TAP version 13
...
ok 38 - CA-F05-01 / CX-08: rotas de parceiro exigem X-Api-Key válida (401 unauthorized)
ok 39 - CA-F05-02 / CX-09: GET /api/partner/events lista apenas publicados não cancelados com formato fixo e reflete edições
ok 40 - CA-F05-03 / CA-F05-05 / CX-10: POST compra retorna 202 pending, reduz availableSeats e GET ticket reflete confirmação
ok 41 - CA-F05-04 / CX-09: ordem de erros 422 invalid_request -> 404 event_not_available -> 409 sold_out
ok 42 - CA-F05-05: GET /api/partner/tickets/:id consulta ingresso de qualquer canal (web e partner) e retorna 404 para inexistente
ok 43 - CX-10: ingresso recusado pelo gateway (0004) libera vaga na API
ok 44 - CX-10 / R07: concorrência HTTP — 2 rodadas de 30 requisições simultâneas em lotação 5 -> exatamente 5x202 e 25x409
...
1..59
# tests 59
# suites 0
# pass 59
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 49059.217318
GATES: OK
```

**Veredito:** **APROVADO**

---

## Limpeza do ambiente

```bash
cd /tmp/eval-F05 && COMPOSE_PROJECT_NAME=catraca-eval-f05 ./scripts/down.sh --volumes
rm -rf /tmp/eval-F05 /tmp/a.jar /tmp/p.jar
docker ps --filter name=catraca-eval-f05 --filter name=catraca-gates-eval-f05 --format '{{.Names}} {{.Status}}'
```

Saída observada:
```text
Catraca derrubada.
=== docker ps (eval-f05) ===
CLEANUP_DONE
```

Nenhum container ou volume da avaliação permaneceu ativo e o diretório `/tmp/eval-F05` foi removido.
