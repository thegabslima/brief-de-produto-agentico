# Avaliação — F03: Motor de vendas e gateway simulado

- **Feature**: F03 — Motor de vendas e gateway simulado
- **Data**: 2026-12-02T01:29:19-03:00
- **Commit avaliado**: `f5fe209` (`f5fe20908c39b131160ab8a95ac314b3dc5f5b71`)
- **Branch**: `main`
- **Ferramenta**: Antigravity — subagente isolado feature-evaluator
- **Modelo**: Gemini 4 Neon
- **Veredito geral**: **APROVADO**

## Resumo executivo

A avaliação foi executada em clone limpo (`/tmp/eval-F03`) no commit exato `f5fe209`, utilizando o ambiente padrão subido por `./scripts/up.sh` (`GATEWAY_DELAY_SCALE=1`, `http://localhost:3000`) para todos os itens ao vivo (incluindo os atrasos reais de 2–5 s para cartões `0001`/`0002`/`9999` e ~30–40 s para o cartão `0004`) e `./scripts/gates.sh` para a suíte automatizada (`check-syntax: 32 arquivos OK`, `33/33` testes passando, `GATES: OK`). Todos os 13 itens verificáveis do contrato (`F03-C01` até `F03-C13`) foram aprovados sem ressalvas.

## Tabela resumo dos itens do contrato

| Item | Critérios PRD | Veredito |
|---|---|---|
| F03-C01 | CA-F03-01 | APROVADO |
| F03-C02 | CA-F03-02, CX-02 | APROVADO |
| F03-C03 | CA-F03-02 | APROVADO |
| F03-C04 | CA-F03-02 | APROVADO |
| F03-C05 | CA-F03-03 | APROVADO |
| F03-C06 | CA-F03-04, CA-F03-05 | APROVADO |
| F03-C07 | CA-F03-05 | APROVADO |
| F03-C08 | CA-F03-06 | APROVADO |
| F03-C09 | CA-F03-07 | APROVADO |
| F03-C10 | CX-03 | APROVADO |
| F03-C11 | CX-03, CX-04 | APROVADO |
| F03-C12 | CX-04 | APROVADO |
| F03-C13 | CX-02 | APROVADO |

## Preparação do ambiente

Clone limpo e subida do produto com `./scripts/up.sh`:

```text
HEAD is now at f5fe209 Merge branch 'feat/F03-vendas' (Wave 3)
f5fe20908c39b131160ab8a95ac314b3dc5f5b71

Catraca no ar.
  WEB: http://localhost:3000
  API: http://localhost:3000/api/partner (X-Api-Key: catraca-partner-dev-key)
```

Eventos criados via HTTP como Organizador A (`org.a@catraca.dev` / `catraca123`):

```text
Login Organizer A HTTP 302
Publish EV1 (evt_uwgp1bb93h) HTTP 302      # publicado, lotação 10, R$ 100,00
Draft EV_DRAFT=evt_ig6ljdni50              # rascunho, lotação 5, R$ 50,00
Publish EV_CAP1 (evt_z2pvn12gb2) HTTP 302  # publicado, lotação 1, R$ 80,00
```

---

## Evidências detalhadas por item

### F03-C01 — Compra retorna ingresso `pending` imediato com código de 8 caracteres `[A-Z2-9]`

- **Critérios PRD**: `CA-F03-01`
- **Comando executado**:
  ```bash
  docker compose exec -T app node src/cli/purchase.js evt_uwgp1bb93h 4000000000000001
  ```
- **Saída observada**:
  ```json
  {"ticketId":"tkt_trwtxtgbv4","id":"tkt_trwtxtgbv4","code":"AC2N3SUZ","eventId":"evt_uwgp1bb93h","status":"pending","price_cents":10000}
  ```
  - Tempo total medido (incluindo `docker compose exec`): **0,652 s** (< 1 s).
  - `status`: `"pending"`.
  - `code`: `"AC2N3SUZ"` (8 caracteres em `[A-Z2-9]`, sem caracteres ambíguos `0/O/1/I`).
- **Veredito**: **APROVADO**

---

### F03-C02 — Cartão final `0001` confirma entre 2 e 5 s no modo padrão

- **Critérios PRD**: `CA-F03-02`, `CX-02`
- **Comando executado** (polling a cada 1 s):
  ```bash
  docker compose exec -T app node src/cli/ticket.js tkt_trwtxtgbv4
  ```
- **Saída observada**:
  ```text
  poll #1 (~1.04 s): status=pending
  poll #2 (~2.6 s):  status=pending
  poll #3 (+4.28 s): status=confirmed
  Final JSON: {"ticketId":"tkt_trwtxtgbv4","id":"tkt_trwtxtgbv4","code":"AC2N3SUZ","eventId":"evt_uwgp1bb93h","status":"confirmed","price_cents":10000,"checkedIn":false,"checked_in_at":null}
  ```
  - Transição `pending → confirmed` observada em **4,28 s** (dentro da faixa 2–5 s com `GATEWAY_DELAY_SCALE=1`).
- **Veredito**: **APROVADO**

---

### F03-C03 — Cartões finais `0002` e `9999` recusam entre 2 e 5 s

- **Critérios PRD**: `CA-F03-02`
- **Comandos executados**:
  ```bash
  docker compose exec -T app node src/cli/purchase.js evt_uwgp1bb93h 4000000000000002
  docker compose exec -T app node src/cli/purchase.js evt_uwgp1bb93h 4000000000009999
  ```
  seguidos de polling a cada 1 s com `node src/cli/ticket.js <ticketId>`.
- **Saída observada**:
  ```text
  # Cartão 4000000000000002
  {"ticketId":"tkt_dl2d4as44n","id":"tkt_dl2d4as44n","code":"J6BQU7XW","eventId":"evt_uwgp1bb93h","status":"pending","price_cents":10000}
  0002 poll #1 (+1.03 s): status=pending
  0002 poll #2 (+2.82 s): status=pending
  0002 poll #3 (+4.39 s): status=declined
  Final JSON: {"ticketId":"tkt_dl2d4as44n","id":"tkt_dl2d4as44n","code":"J6BQU7XW","eventId":"evt_uwgp1bb93h","status":"declined","price_cents":10000,"checkedIn":false,"checked_in_at":null}

  # Cartão 4000000000009999
  {"ticketId":"tkt_73lwau3hcy","id":"tkt_73lwau3hcy","code":"9MV42V55","eventId":"evt_uwgp1bb93h","status":"pending","price_cents":10000}
  9999 poll #1 (+1.03 s): status=pending
  9999 poll #2 (~2.6 s):  status=pending
  9999 poll #3 (+4.29 s): status=declined
  Final JSON: {"ticketId":"tkt_73lwau3hcy","id":"tkt_73lwau3hcy","code":"9MV42V55","eventId":"evt_uwgp1bb93h","status":"declined","price_cents":10000,"checkedIn":false,"checked_in_at":null}
  ```
  - Ambos passaram para `declined` dentro da janela de 2–5 s (**4,39 s** e **4,29 s**).
- **Veredito**: **APROVADO**

---

### F03-C04 — Teste automatizado `gateway.test.js` verifica limites de `simulate` na escala real (`scale = 1`)

- **Critérios PRD**: `CA-F03-02`
- **Comando executado**: `./scripts/gates.sh` (e inspeção de `test/gateway.test.js`).
- **Saída observada**:
  ```text
  # Subtest: CA-F03-02 / F03-C04: simulate na escala real (scale = 1) respeita tabela de finais e faixas de atraso
  ok 19 - CA-F03-02 / F03-C04: simulate na escala real (scale = 1) respeita tabela de finais e faixas de atraso
    ---
    duration_ms: 5.744317
    type: 'test'
    ...
  # Subtest: simulate aplica escala customizada (GATEWAY_DELAY_SCALE)
  ok 20 - simulate aplica escala customizada (GATEWAY_DELAY_SCALE)
  # Subtest: simulate rejeita número de cartão inválido
  ok 21 - simulate rejeita número de cartão inválido
  # Subtest: CA-F03-01: generateTicketCode gera 8 caracteres [A-Z2-9] sem ambíguos e ticketStatusLabel traduz status
  ok 22 - CA-F03-01: generateTicketCode gera 8 caracteres [A-Z2-9] sem ambíguos e ticketStatusLabel traduz status
  ```
  - O teste executa 200 iterações com `scale = 1` validando `0001` aprovado (2–5 s), `0002` recusado (2–5 s), `0003` aprovado (30–40 s), `0004` recusado (30–40 s) e demais finais recusados (2–5 s).
- **Veredito**: **APROVADO**

---

### F03-C05 — Cartão inválido retorna `invalid_request` sem criar ingresso no banco

- **Critérios PRD**: `CA-F03-03`
- **Comandos executados**:
  ```bash
  docker compose exec -T db psql -U catraca -d catraca -tAc "SELECT count(*) FROM tickets;"
  docker compose exec -T app node src/cli/purchase.js evt_uwgp1bb93h 123
  docker compose exec -T db psql -U catraca -d catraca -tAc "SELECT count(*) FROM tickets;"
  ```
- **Saída observada**:
  ```text
  tickets_before=3
  rc=1 output={"error":"invalid_request"}
  tickets_after=3
  ```
  - Complementado pelo teste automatizado em `./scripts/gates.sh`:
    ```text
    ok 26 - CA-F03-03 / F03-C05: cartão inválido, e-mail inválido e canal inválido rejeitam antes de criar ingresso
    ```
- **Veredito**: **APROVADO**

---

### F03-C06 — Pendente ocupa vaga (`sold_out` na segunda compra) e recusa do cartão `0004` (~30–40 s) libera a vaga

- **Critérios PRD**: `CA-F03-04`, `CA-F03-05`
- **Comandos executados** (evento `evt_z2pvn12gb2`, lotação 1, `GATEWAY_DELAY_SCALE=1`):
  ```bash
  docker compose exec -T app node src/cli/purchase.js evt_z2pvn12gb2 4000000000000004
  docker compose exec -T app node src/cli/purchase.js evt_z2pvn12gb2 4000000000000001
  # polling em ticket.js tkt_qcprjbje71 a cada 2 s até status != pending
  docker compose exec -T app node src/cli/purchase.js evt_z2pvn12gb2 4000000000000001
  ```
- **Saída observada**:
  ```text
  First purchase (0004): {"ticketId":"tkt_qcprjbje71","id":"tkt_qcprjbje71","code":"5FPZ8KLG","eventId":"evt_z2pvn12gb2","status":"pending","price_cents":8000}
  Second purchase while pending (rc=1): {"error":"sold_out"}
  0004 poll #1 (+2.67 s): status=pending
  0004 poll #2 (+5.19 s): status=pending
  ...
  0004 poll #12 (+31.09 s): status=pending
  0004 poll #13 (+33.90 s): status=pending
  0004 poll #14 (+36.42 s): status=declined
  Final 0004 JSON: {"ticketId":"tkt_qcprjbje71","id":"tkt_qcprjbje71","code":"5FPZ8KLG","eventId":"evt_z2pvn12gb2","status":"declined","price_cents":8000,"checkedIn":false,"checked_in_at":null}
  Third purchase after decline: {"ticketId":"tkt_j1bw92he6j","id":"tkt_j1bw92he6j","code":"JA56Q2GG","eventId":"evt_z2pvn12gb2","status":"pending","price_cents":8000}
  ```
  - Segunda compra rejeitada com `sold_out` enquanto o primeiro ingresso permanecia `pending`.
  - Após a recusa real do cartão `0004` em **36,42 s** (dentro da faixa 30–40 s), a terceira compra foi aceita imediatamente (`status: "pending"`).
  - Complementado pelo teste automatizado `ok 27 - CA-F03-04 / CA-F03-05 / F03-C06`.
- **Veredito**: **APROVADO**

---

### F03-C07 — Concorrência R07 (`sales.concurrency.test.js`): 5 rodadas de 30 compras simultâneas em lotação 5

- **Critérios PRD**: `CA-F03-05`
- **Comando executado**: `./scripts/gates.sh`
- **Saída observada**:
  ```text
  # Subtest: CA-F03-05 / F03-C07 (R07): 5 rodadas de 30 compras simultâneas em evento de lotação 5 → exatamente 5 sucessos e 25 SoldOut
  ok 23 - CA-F03-05 / F03-C07 (R07): 5 rodadas de 30 compras simultâneas em evento de lotação 5 → exatamente 5 sucessos e 25 SoldOut
    ---
    duration_ms: 736.485245
    type: 'test'
    ...
  ```
  - Verificado em `test/sales.concurrency.test.js` que cada uma das 5 rodadas dispara 30 `purchaseTicket` concorrentes em evento novo de lotação 5, afirmando exatamente 5 sucessos com códigos únicos, 25 `SoldOutError` (`sold_out`, 409), `occupiedSeats === 5` e `SELECT count(*) FROM tickets = 5`.
- **Veredito**: **APROVADO**

---

### F03-C08 — Preço congelado por compra (`price is frozen per purchase`)

- **Critérios PRD**: `CA-F03-06`
- **Comando executado**: `./scripts/gates.sh`
- **Saída observada**:
  ```text
  # Subtest: CA-F03-06 / F03-C08: price is frozen per purchase
  ok 28 - CA-F03-06 / F03-C08: price is frozen per purchase
    ---
    duration_ms: 85.067441
    type: 'test'
    ...
  ```
  - Verificado em `test/sales.test.js`: compra inicial a R$ 100,00 registra `price_cents = 10000`; alteração do evento para R$ 150,00 via `updateEvent`; nova compra registra `price_cents = 15000`; após confirmação de ambos pelo gateway, `price_cents` permanece `10000` e `15000`.
- **Veredito**: **APROVADO**

---

### F03-C09 — Resposta tardia do gateway não altera ingresso fora de `pending` (`late gateway response is ignored`)

- **Critérios PRD**: `CA-F03-07`
- **Comando executado**: `./scripts/gates.sh`
- **Saída observada**:
  ```text
  # Subtest: CA-F03-07 / F03-C09: late gateway response is ignored
  ok 29 - CA-F03-07 / F03-C09: late gateway response is ignored
    ---
    duration_ms: 46.887821
    type: 'test'
    ...
  ```
  - Verificado em `test/sales.test.js`: ingressos marcados `cancelled` e `refunded` antes da entrega do gateway mantêm o status inalterado tanto na chamada direta a `applyGatewayResult` quanto após `processDueGatewayRequests()` marcar `delivered_at`.
- **Veredito**: **APROVADO**

---

### F03-C10 — Compra em evento rascunho retorna `event_not_available`

- **Critérios PRD**: `CX-03`
- **Comando executado**:
  ```bash
  docker compose exec -T app node src/cli/purchase.js evt_ig6ljdni50 4000000000000001
  ```
- **Saída observada**:
  ```text
  rc=1 output={"error":"event_not_available"}
  ```
  - Complementado pelo teste automatizado `ok 30 - CX-03 / F03-C10: rascunho, inexistente e cancelado rejeitam compra com EventNotAvailableError`.
- **Veredito**: **APROVADO**

---

### F03-C11 — Edição de lotação em F02 se aplica às vendas (`capacity edit applies to sales`)

- **Critérios PRD**: `CX-03`, `CX-04`
- **Comando executado**: `./scripts/gates.sh`
- **Saída observada**:
  ```text
  # Subtest: CX-03 / CX-04 / F03-C11: capacity edit applies to sales
  ok 31 - CX-03 / CX-04 / F03-C11: capacity edit applies to sales
    ---
    duration_ms: 19.67199
    type: 'test'
    ...
  ```
  - Verificado em `test/sales.test.js`: evento de lotação 1 esgota (`SoldOutError`), edição para 2 em F02 (`updateEvent`) libera nova compra (`occupiedSeats === 2`), e tentativa de reduzir para 1 (`ocupadas - 1`) é rejeitada com `EventValidationError` (422) preservando lotação 2.
- **Veredito**: **APROVADO**

---

### F03-C12 — Corrida entre redução de lotação e compras simultâneas (`capacity reduction races purchases`)

- **Critérios PRD**: `CX-04`
- **Comando executado**: `./scripts/gates.sh`
- **Saída observada**:
  ```text
  # Subtest: CX-04 / F03-C12: capacity reduction races purchases
  ok 32 - CX-04 / F03-C12: capacity reduction races purchases
    ---
    duration_ms: 351.426702
    type: 'test'
    ...
  ```
  - Verificado em `test/sales.test.js`: 5 rodadas com reduções concorrentes de lotação (para 4 e 3) disputando com 15 compras simultâneas mantêm `occupiedSeats <= finalEvent.capacity` em todas as rodadas.
- **Veredito**: **APROVADO**

---

### F03-C13 — Gateway simulado roda no modo padrão sem chave externa de pagamento

- **Critérios PRD**: `CX-02`
- **Comandos executados**:
  ```bash
  docker compose exec -T app printenv GATEWAY_DELAY_SCALE
  docker compose exec -T app env | grep -i -E 'stripe|secret|gateway_key'
  ```
- **Saída observada**:
  ```text
  GATEWAY_DELAY_SCALE=1
  grep_exit_code=1 match=''
  ```
  - Nenhuma variável de segredo ou chave de gateway externo configurada; gateway simulado opera nativamente na escala padrão `1`.
- **Veredito**: **APROVADO**

---

## Resultado completo de `./scripts/gates.sh`

```text
check-syntax: 32 arquivos OK
1..33
# tests 33
# suites 0
# pass 33
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 8147.879906
GATES: OK
```

## Limpeza do ambiente de avaliação

```text
./scripts/down.sh --volumes
Catraca derrubada.
Checking docker ps for catraca:
CONTAINER ID   IMAGE     COMMAND   CREATED   STATUS    PORTS     NAMES
Checking /tmp/eval-F03:
ls: cannot access '/tmp/eval-F03': No such file or directory
```
