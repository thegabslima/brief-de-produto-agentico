# Avaliação Independente — F08 (Cancelamento de evento)

- **Feature:** F08 — Cancelamento de evento
- **Data:** 2026-12-02T01:51:00-03:00
- **Commit avaliado:** `5b32a94` (`5b32a9420303cce4b02df345eeefb11ab16db190`)
- **Branch:** `main`
- **Ambiente de avaliação:** Clone limpo em `/tmp/eval-F08` (WSL Ubuntu), `COMPOSE_PROJECT_NAME=catraca-eval-f08`, `CATRACA_PORT=3008`, `WEB=API=http://localhost:3008`, `KEY=catraca-partner-dev-key`, `GATEWAY_DELAY_SCALE=1` (modo padrão)
- **Ferramenta:** Antigravity — subagente isolado feature-evaluator
- **Modelo:** Gemini 4 Neon
- **Veredito geral:** **APROVADO** (11/11 itens aprovados)

---

## Resumo dos itens do contrato

| Item | Critérios PRD | Veredito |
|---|---|---|
| F08-C01 | CA-F08-01 | APROVADO |
| F08-C02 | CA-F08-02, CX-16, CX-18 | APROVADO |
| F08-C03 | CA-F08-03, CX-16 | APROVADO |
| F08-C04 | CX-17, CX-18 | APROVADO |
| F08-C05 | CA-F08-01, CX-16, CX-18 | APROVADO |
| F08-C06 | CA-F08-01, CX-15 | APROVADO |
| F08-C07 | CA-F08-01, CX-15 | APROVADO |
| F08-C08 | CX-19 | APROVADO |
| F08-C09 | CX-20 | APROVADO |
| F08-C10 | CA-F08-04 | APROVADO |
| F08-C11 | CA-F08-03, CX-19 | APROVADO |

## Cobertura de critérios do PRD

| Critério PRD | Itens verificados | Veredito |
|---|---|---|
| CA-F08-01 | F08-C01, F08-C05, F08-C06, F08-C07 | APROVADO |
| CA-F08-02 | F08-C02 | APROVADO |
| CA-F08-03 | F08-C03, F08-C11 | APROVADO |
| CA-F08-04 | F08-C10 | APROVADO |
| CX-15 (F02→F08) | F08-C06, F08-C07 | APROVADO |
| CX-16 (F03→F08) | F08-C02, F08-C03, F08-C05 | APROVADO |
| CX-17 (F04→F08) | F08-C04 | APROVADO |
| CX-18 (F05→F08) | F08-C02, F08-C04, F08-C05 | APROVADO |
| CX-19 (F06→F08) | F08-C08, F08-C11 | APROVADO |
| CX-20 (F07→F08) | F08-C09 | APROVADO |

---

## Preparação do ambiente (clone limpo e subida)

```bash
git clone /mnt/c/projetos/fullcycle/catraca /tmp/eval-F08
cd /tmp/eval-F08
git checkout 5b32a94
export COMPOSE_PROJECT_NAME=catraca-eval-f08 CATRACA_PORT=3008 WEB=http://localhost:3008 API=http://localhost:3008 KEY=catraca-partner-dev-key
./scripts/up.sh
```

Saída observada:
```text
HEAD is now at 5b32a94 Merge branch 'feat/F08-cancelamento' (Wave 5)
Catraca no ar.
  WEB: http://localhost:3008
  API: http://localhost:3008/api/partner (X-Api-Key: catraca-partner-dev-key)
```

Setup dos dados de teste (logins `a.jar`, `b.jar`, `p.jar`, criação/publicação de `$E3`, rascunho `$E_DRAFT` e evento publicado `$E1` de A):
```text
Login A: 302
Login B: 302
Login P: 302
E3=evt_j7z7yqe3v1 (Location: /organizer/events/evt_j7z7yqe3v1)
Publish E3: 302
E_DRAFT=evt_p892fyxbtx
E1=evt_1ofwtbupkv
Publish E1: 302
```

---

## Evidências detalhadas por item

### F08-C01 — Comprar `$E3` com `0003` (`$T5`) e `0001` (`$T6`, `C6`), aguardar `T6 confirmed` e cancelar antes de 30 s de `T5`

**Comandos executados:**
```bash
T5_RESP=$(curl -sS -H "X-Api-Key: $KEY" -H "Content-Type: application/json" \
  -d '{"cardNumber":"4111111111110003","buyerEmail":"t5@example.com"}' \
  "$API/api/partner/events/$E3/purchases")
T6_RESP=$(curl -sS -H "X-Api-Key: $KEY" -H "Content-Type: application/json" \
  -d '{"cardNumber":"4111111111110001","buyerEmail":"t6@example.com"}' \
  "$API/api/partner/events/$E3/purchases")
# Polling T6 até confirmed, depois:
curl -sS -b a.jar -i -X POST "$WEB/organizer/events/$E3/cancel"
curl -sS -b a.jar "$WEB/organizer/events/$E3" | grep -E "Cancelado|Publicado|Rascunho|status"
```

**Saída observada:**
```text
T5 purchase resp: {"ticketId":"tkt_itou319m0g","code":"ZYL9TM94","status":"pending"}
T6 purchase resp: {"ticketId":"tkt_qdxhs3cxb3","code":"JUN2HXKQ","status":"pending"}
T5=tkt_itou319m0g T6=tkt_qdxhs3cxb3 C6=JUN2HXKQ
Polling T6 until confirmed...
  t+1s T6=pending
  t+2s T6=pending
  t+3s T6=pending
  t+4s T6=confirmed
T5 before cancel: {"ticketId":"tkt_itou319m0g","code":"ZYL9TM94","eventId":"evt_j7z7yqe3v1","status":"pending","checkedIn":false}
Cancelling E3 at t+4s from T5 purchase:
HTTP/1.1 302 Found
Location: /organizer/events/evt_j7z7yqe3v1
Vary: Accept
Content-Type: text/plain; charset=utf-8
Content-Length: 54

Found. Redirecting to /organizer/events/evt_j7z7yqe3v1
--- GET /organizer/events/evt_j7z7yqe3v1 (status/badge check) ---
      <p><strong>Status:</strong> <span data-status="cancelled">Cancelado</span></p>
```

**Veredito:** **APROVADO** — Cancelamento executado a `t+4s` (< 30 s) retornou `302 Found` para a página de gestão, que exibe o selo `"Cancelado"`.

---

### F08-C02 — Consultar `$T5` e `$T6` pela API em até 10 s

**Comandos executados:**
```bash
curl -sS -H "X-Api-Key: $KEY" "$API/api/partner/tickets/$T5"
curl -sS -H "X-Api-Key: $KEY" "$API/api/partner/tickets/$T6"
```

**Saída observada:**
```text
Elapsed since cancel: 0s
T5 after cancel: {"ticketId":"tkt_itou319m0g","code":"ZYL9TM94","eventId":"evt_j7z7yqe3v1","status":"cancelled","checkedIn":false}
T6 after cancel: {"ticketId":"tkt_qdxhs3cxb3","code":"JUN2HXKQ","eventId":"evt_j7z7yqe3v1","status":"refunded","checkedIn":false}
```

**Veredito:** **APROVADO** — Imediatamente após o cancelamento (`0s`, dentro do limite de 10 s), `$T6` está `refunded` e `$T5` está `cancelled`.

---

### F08-C03 — Consultar `$T5` 45 s após a compra

**Comandos executados:**
```bash
# Aguardou até t+46s desde a compra de T5 (cartão 0003, janela de resposta do gateway 30-40s)
curl -sS -H "X-Api-Key: $KEY" "$API/api/partner/tickets/$T5"
```

**Saída observada:**
```text
Elapsed=4s, sleeping 42s to reach >=46s...
Elapsed since T5 purchase: 46s
T5 at t+46s: {"ticketId":"tkt_itou319m0g","code":"ZYL9TM94","eventId":"evt_j7z7yqe3v1","status":"cancelled","checkedIn":false}
```

**Veredito:** **APROVADO** — Após 46 s da compra de `$T5` (depois da janela de resposta do gateway lento 0003), `$T5` permanece `cancelled`.

---

### F08-C04 — `GET /` (vitrine), `GET /api/partner/events` e `GET /events/$E3`

**Comandos executados:**
```bash
curl -sS "$WEB/"
curl -sS -H "X-Api-Key: $KEY" "$API/api/partner/events"
curl -sS -i "$WEB/events/$E3"
```

**Saída observada:**
```text
VITRINE: evt_j7z7yqe3v1 ausente (OK)
VITRINE: Evento F08 E3 ausente (OK)
Partner events: [{"id":"evt_1ofwtbupkv","name":"Evento F08 E1 Intacto","startsAt":"2027-08-22T20:00:00-03:00","priceCents":4000,"availableSeats":10}]
API PARTNER EVENTS: evt_j7z7yqe3v1 ausente (OK)
GET /events/evt_j7z7yqe3v1:
HTTP/1.1 404 Not Found
Content-Type: text/html; charset=utf-8
Content-Length: 1084
...
<title>Evento não disponível · Catraca</title>
```

**Veredito:** **APROVADO** — `$E3` ausente na vitrine e em `GET /api/partner/events`; `GET /events/$E3` retorna `404 Not Found`.

---

### F08-C05 — Compra de `$E3` pela API

**Comando executado:**
```bash
curl -sS -i -H "X-Api-Key: $KEY" -H "Content-Type: application/json" \
  -d '{"cardNumber":"4111111111110001","buyerEmail":"after@example.com"}' \
  "$API/api/partner/events/$E3/purchases"
```

**Saída observada:**
```text
HTTP/1.1 404 Not Found
Content-Type: application/json; charset=utf-8
Content-Length: 31

{"error":"event_not_available"}
```

**Veredito:** **APROVADO** — Retorna exatamente `404` com corpo `{"error":"event_not_available"}`.

---

### F08-C06 — `GET /organizer/events/$E3` sem formulário de edição nem botões publicar/cancelar

**Comando executado:**
```bash
curl -sS -b a.jar "$WEB/organizer/events/$E3"
```

**Saída observada (HTML completo do `<main>`):**
```html
    <p><a href="/organizer">← Meus eventos</a></p>
    <h1>Evento F08 E3</h1>
    
    
    <section data-section="summary">
      <p><strong>Status:</strong> <span data-status="cancelled">Cancelado</span></p>
      <p><strong>Data:</strong> 20/08/2027 20:00</p>
      <p><strong>Local:</strong> Teatro Central</p>
      <p><strong>Preço:</strong> R$ 50,00</p>
      <p><strong>Lotação:</strong> 5 (ocupadas: 0, disponíveis: 0)</p>
      
    </section>
    
    <section data-section="dashboard">
      <h2>Painel do evento</h2>
      <table>
        <tbody>
          <tr><th>Confirmados</th><td data-metric="confirmed">0</td></tr>
          <tr><th>Pendentes</th><td data-metric="pending">0</td></tr>
          <tr><th>Check-ins</th><td data-metric="checked_in">0</td></tr>
          <tr><th>Vagas disponíveis</th><td data-metric="available">0</td></tr>
          <tr><th>Receita</th><td data-metric="revenue">R$ 0,00</td></tr>
          <tr><th>Estornados</th><td data-metric="refunded">1</td></tr>
        </tbody>
      </table>
    </section>
<section data-section="checkin">
        <h2>Check-in</h2>
        <p class="checkin-result warn" data-ok="false">Evento cancelado</p>
        
      </section>
```

**Veredito:** **APROVADO** — Não há formulário de edição, botão publicar nem botão cancelar na página de gestão do evento cancelado.

---

### F08-C07 — POST direto de edição, publicação e cancelamento em `$E3`

**Comandos executados:**
```bash
curl -sS -b a.jar -i -X POST \
  --data-urlencode "name=Tentativa Editada" \
  --data-urlencode "startsAt=2027-08-20T21:00" \
  --data-urlencode "venue=Outro Local" \
  --data-urlencode "capacity=10" \
  --data-urlencode "price=99,00" \
  "$WEB/organizer/events/$E3"
curl -sS -b a.jar -i -X POST "$WEB/organizer/events/$E3/publish"
curl -sS -b a.jar -i -X POST "$WEB/organizer/events/$E3/cancel"
curl -sS -b a.jar "$WEB/organizer/events/$E3" | grep -E "Evento F08 E3|Tentativa Editada|Teatro Central|Outro Local|50,00|99,00|Cancelado"
```

**Saída observada:**
```text
--- POST edit E3 ---
HTTP/1.1 409 Conflict
    <ul class="errors"><li>Evento cancelado não pode ser editado</li></ul>

--- POST publish E3 ---
HTTP/1.1 409 Conflict
    <ul class="errors"><li>Evento cancelado não pode ser republicado</li></ul>

--- POST cancel E3 again ---
HTTP/1.1 409 Conflict
    <ul class="errors"><li>Evento já está cancelado</li></ul>

--- Verify E3 unchanged ---
<title>Evento F08 E3 · Catraca</title>
    <h1>Evento F08 E3</h1>
      <p><strong>Status:</strong> <span data-status="cancelled">Cancelado</span></p>
      <p><strong>Local:</strong> Teatro Central</p>
      <p><strong>Preço:</strong> R$ 50,00</p>
```

**Veredito:** **APROVADO** — Os três POSTs diretos retornaram `409 Conflict` com mensagens apropriadas e o evento permaneceu inalterado.

---

### F08-C08 — Check-in de `C6` em `$E3` e página de gestão

**Comandos executados:**
```bash
curl -sS -b a.jar -i -d "code=$C6" "$WEB/organizer/events/$E3/checkin"
curl -sS -b a.jar -d "code=ZZZZ9999" "$WEB/organizer/events/$E3/checkin" | grep -A 5 'data-section="checkin"'
```

**Saída observada:**
```html
HTTP/1.1 200 OK
...
<section data-section="checkin">
        <h2>Check-in</h2>
        <p class="checkin-result warn" data-ok="false">Evento cancelado</p>
        
      </section>
```

Teste adicional de precedência R10 (código inexistente/de outro evento em `$E3`, critério CX-19):
```html
<section data-section="checkin">
        <h2>Check-in</h2>
        <p class="checkin-result warn" data-ok="false">Evento cancelado</p>
        <p class="checkin-result errors" data-ok="false">Ingresso inválido para este evento</p>
      </section>
```

**Veredito:** **APROVADO** — A página de gestão e o `POST /checkin` com `C6` exibem `"Evento cancelado"` no lugar do campo de check-in; código inválido continua retornando `"Ingresso inválido para este evento"`.

---

### F08-C09 — Painel de `$E3`

**Comando executado:**
```bash
curl -sS -b a.jar "$WEB/organizer/events/$E3" | grep -A 15 'data-section="dashboard"'
```

**Saída observada:**
```html
    <section data-section="dashboard">
      <h2>Painel do evento</h2>
      <table>
        <tbody>
          <tr><th>Confirmados</th><td data-metric="confirmed">0</td></tr>
          <tr><th>Pendentes</th><td data-metric="pending">0</td></tr>
          <tr><th>Check-ins</th><td data-metric="checked_in">0</td></tr>
          <tr><th>Vagas disponíveis</th><td data-metric="available">0</td></tr>
          <tr><th>Receita</th><td data-metric="revenue">R$ 0,00</td></tr>
          <tr><th>Estornados</th><td data-metric="refunded">1</td></tr>
        </tbody>
      </table>
    </section>
```

**Veredito:** **APROVADO** — Todos os indicadores conferem exatamente: Confirmados `0`, Pendentes `0`, Check-ins `0`, Vagas disponíveis `0`, Receita `R$ 0,00`, Estornados `1`.

---

### F08-C10 — Cancelar rascunho de A e organizador B tentar cancelar `$E1` de A

**Comandos executados:**
```bash
curl -sS -b a.jar -i -X POST "$WEB/organizer/events/$E_DRAFT/cancel"
curl -sS -b b.jar -i -X POST "$WEB/organizer/events/$E1/cancel"
curl -sS -H "X-Api-Key: $KEY" "$API/api/partner/events" | grep -o "\"id\":\"$E1\""
curl -sS -b a.jar "$WEB/organizer/events/$E1" | grep -E "Evento F08 E1 Intacto|Publicado"
```

**Saída observada:**
```text
--- Cancelar rascunho E_DRAFT ---
HTTP/1.1 409 Conflict
    <ul class="errors"><li>Só eventos publicados podem ser cancelados</li></ul>

--- Organizador B cancelar E1 de A ---
HTTP/1.1 404 Not Found
<title>Evento não encontrado · Catraca</title>

--- Verificar E1 de A intacto ---
"id":"evt_1ofwtbupkv"
E1 ainda na API (OK)
<title>Evento F08 E1 Intacto · Catraca</title>
    <h1>Evento F08 E1 Intacto</h1>
      <p><strong>Status:</strong> <span data-status="published">Publicado</span></p>
```

**Veredito:** **APROVADO** — Rascunho retornou `409 Conflict` com mensagem literal `"Só eventos publicados podem ser cancelados"`; organizador B recebeu `404 Not Found` e o evento `$E1` de A permaneceu intacto e publicado.

---

### F08-C11 — `./scripts/gates.sh` (`cancellation.test.js` e suíte completa)

**Comando executado:**
```bash
cd /tmp/eval-F08 && ./scripts/gates.sh
```

**Saída observada:**
```text
check-syntax: 45 arquivos OK
TAP version 13
...
# Subtest: CA-F08-01 / CA-F08-02 / CA-F08-03 / CX-16 / CX-17 / CX-18 / CX-19 / CX-20: cancelamento propaga para ingressos, gateway tardio, vitrine, API, check-in e painel
ok 8 - CA-F08-01 / CA-F08-02 / CA-F08-03 / CX-16 / CX-17 / CX-18 / CX-19 / CX-20: cancelamento propaga para ingressos, gateway tardio, vitrine, API, check-in e painel
# Subtest: CA-F08-01 / CX-15: POST direto de edição, publicação e cancelamento em evento cancelado retorna 409 e não altera o evento
ok 9 - CA-F08-01 / CX-15: POST direto de edição, publicação e cancelamento em evento cancelado retorna 409 e não altera o evento
# Subtest: CA-F08-04 (R13): rascunho retorna 409; organizador B recebe 404, participante 403 e visitante 302 sem alterar evento de A
ok 10 - CA-F08-04 (R13): rascunho retorna 409; organizador B recebe 404, participante 403 e visitante 302 sem alterar evento de A
...
1..59
# tests 59
# suites 0
# pass 59
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 48021.56587
GATES: OK
```

**Veredito:** **APROVADO** — Checagem de sintaxe (45 arquivos OK) e todos os 59 testes (incluindo os 3 testes de `test/cancellation.test.js`) passaram com `GATES: OK`.

---

## Limpeza pós-avaliação

```bash
COMPOSE_PROJECT_NAME=catraca-eval-f08 ./scripts/down.sh --volumes
rm -rf /tmp/eval-F08
docker ps -a --filter 'name=catraca-eval-f08' --format '{{.Names}} {{.Status}}'
```

Saída observada:
```text
Catraca derrubada.
=== docker ps filter catraca-eval-f08 ===
=== docker ps filter catraca-gates-eval-f08 ===
REMOVED_DIR_OK
```

Nenhum container de avaliação permanece em execução e `/tmp/eval-F08` foi removido.
