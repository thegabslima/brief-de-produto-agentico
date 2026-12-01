# Avaliação Independente — F02 (Eventos do organizador e inventário)

- **Feature**: F02 — Eventos do organizador e inventário
- **Data**: 2026-12-01T19:18:00-03:00
- **Commit avaliado**: `5630e34` (`5630e3472f4cff352f3e14f18792192bb667fe26`)
- **Branch**: `main`
- **Ferramenta**: `Antigravity — subagente isolado feature-evaluator`
- **Modelo**: `Gemini 4 Carbon`
- **Ambiente de avaliação**: Clone limpo e isolado em `/tmp/eval-F02` (WSL Ubuntu + Docker Compose, `WEB=http://localhost:3000`, `GATEWAY_DELAY_SCALE=1`)
- **Veredito geral**: **APROVADO** (12/12 itens do contrato aprovados)

---

## Resumo dos itens do contrato

| Item | Critérios PRD | Descrição resumida | Veredito |
|---|---|---|---|
| `F02-C01` | `CA-F02-01`, `CX-01` | `POST /organizer/events` como Organizador A redireciona `302` para `/organizer/events/evt_…` e página exibe status `Rascunho` | **APROVADO** |
| `F02-C02` | `CA-F02-01` | `POST /organizer/events` com `capacity=0`, `price=0` e `name=` vazio (combinados e isolados) retorna `422` com erros e não cria evento | **APROVADO** |
| `F02-C03` | `CA-F02-02` | `POST /organizer/events` com `startsAt` no passado retorna `422` `"A data de início precisa estar no futuro"` | **APROVADO** |
| `F02-C04` | `CA-F02-02` | `POST /organizer/events/:id` com `startsAt` no passado retorna `422` com a mesma mensagem e preserva os dados originais | **APROVADO** |
| `F02-C05` | `CA-F02-03` | Evento em `draft` não aparece em `GET /` nem em `listOnSale()` / `getOnSaleEvent()` (e teste `"draft is not on sale"` passa) | **APROVADO** |
| `F02-C06` | `CA-F02-03` | `POST /organizer/events/:id/publish` muda status para `Publicado` e inclui o evento em `listOnSale()` | **APROVADO** |
| `F02-C07` | `CA-F02-04` | `GET /organizer/events/:id` como A retorna `200` com resumo, formulário de edição, botão publicar (em rascunho) e suporte a seções registradas | **APROVADO** |
| `F02-C08` | `CA-F02-05` | Reduzir lotação de 2 para 1 com 2 vagas ocupadas retorna `422` `"A lotação não pode ser menor que as vagas ocupadas (2)"`; aumentar para 3 retorna `302` | **APROVADO** |
| `F02-C09` | `CA-F02-06` | `GET /organizer` autenticado como Organizador B retorna `200` e não lista o evento `E1` de A | **APROVADO** |
| `F02-C10` | `CA-F02-06` | `GET`, `POST` de edição e `POST /publish` em `/organizer/events/<id de A>` como Organizador B retornam `404` `"Evento não encontrado"` sem vazar dados | **APROVADO** |
| `F02-C11` | `CX-01` | `GET /organizer/events/<id>` retorna `403` para participante (`p.jar`) e `302 /login` para visitante, sem expor o nome do evento | **APROVADO** |
| `F02-C12` | `CA-F02-03`, `CA-F02-05` | `./scripts/gates.sh` executa checagem de sintaxe + suíte automatizada completa (`test/events.test.js` incluso) e sai com `0` (`GATES: OK`) | **APROVADO** |

## Cobertura dos critérios do PRD (F02 + Cross-Feature)

| Critério PRD | Itens verificados | Regras | Veredito |
|---|---|---|---|
| `CA-F02-01` | `F02-C01`, `F02-C02` | R01 | **APROVADO** |
| `CA-F02-02` | `F02-C03`, `F02-C04` | R01 | **APROVADO** |
| `CA-F02-03` | `F02-C05`, `F02-C06`, `F02-C12` | R02 | **APROVADO** |
| `CA-F02-04` | `F02-C07` | R04 | **APROVADO** |
| `CA-F02-05` | `F02-C08`, `F02-C12` | R03, R05 | **APROVADO** |
| `CA-F02-06` | `F02-C09`, `F02-C10` | R13 | **APROVADO** |
| `CX-01` (`F01→F02`) | `F02-C01`, `F02-C11` | R13 | **APROVADO** |

---

## Preparação do ambiente e pré-requisitos

Comandos executados no WSL Ubuntu:

```bash
rm -rf /tmp/eval-F02
git clone /mnt/c/projetos/fullcycle/catraca /tmp/eval-F02
cd /tmp/eval-F02
git checkout 5630e34
git rev-parse HEAD
export WEB="http://localhost:3000"
export GATEWAY_DELAY_SCALE=1
./scripts/up.sh
curl -s -i "$WEB/health"

FUT=$(TZ=America/Sao_Paulo date -d '+1 month' '+%Y-%m-%dT%H:%M')
PAST=$(TZ=America/Sao_Paulo date -d 'yesterday' '+%Y-%m-%dT%H:%M')

curl -s -i -c a.jar -d 'email=org.a@catraca.dev&password=catraca123' "$WEB/login"
curl -s -i -c b.jar -d 'email=org.b@catraca.dev&password=catraca123' "$WEB/login"
curl -s -i -c p.jar -d 'email=participante@catraca.dev&password=catraca123' "$WEB/login"
```

Saída literal observada:

```text
Cloning into '/tmp/eval-F02'...
done.
HEAD is now at 5630e34 Merge branch 'feat/F02-eventos' (Wave 2)
HEAD_SHA=5630e3472f4cff352f3e14f18792192bb667fe26
BRANCH_CONTAINS=  origin/HEAD -> origin/main   origin/main 

Catraca no ar.
  WEB: http://localhost:3000
  API: http://localhost:3000/api/partner (X-Api-Key: catraca-partner-dev-key)
UP_EXIT=0
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8
Content-Length: 11

{"ok":true}
FUT=2027-01-01T19:13
PAST=2026-11-30T19:13
--- Login org.a ---
HTTP/1.1 302 Found
Set-Cookie: sid=af55c1908cfbfbd81523c9d0acaed841ad5e5f0e061cbd07e90d8dd154638b01; Path=/; HttpOnly; SameSite=Lax
Location: /organizer
--- Login org.b ---
HTTP/1.1 302 Found
Set-Cookie: sid=8550eab2a509f6d84fdd99a5d5e1b3ecbfe56a07892710f988fca0016c7fbf8f; Path=/; HttpOnly; SameSite=Lax
Location: /organizer
--- Login participante ---
HTTP/1.1 302 Found
Set-Cookie: sid=37fc80673a73ff05887ac50b6ee6e12e06d1ab1f3a99d00c0324b8c8536b9b24; Path=/; HttpOnly; SameSite=Lax
Location: /
```

---

## Evidências detalhadas por item

### F02-C01 — Criação válida de evento pelo Organizador A e status inicial Rascunho

**Critérios PRD**: `CA-F02-01`, `CX-01`

Comandos executados:

```bash
curl -s -b a.jar -i -d "name=E1&startsAt=$FUT&venue=Bar&capacity=2&price=100,00" "$WEB/organizer/events"
curl -s -b a.jar -i "$WEB/organizer/events/evt_73jt91l927"
```

Saída observada:

```text
HTTP/1.1 302 Found
Location: /organizer/events/evt_73jt91l927
Vary: Accept
Content-Type: text/plain; charset=utf-8
Content-Length: 54
Date: Tue, 01 Dec 2026 22:13:49 GMT

Found. Redirecting to /organizer/events/evt_73jt91l927
```

```html
HTTP/1.1 200 OK
Content-Type: text/html; charset=utf-8

    <p><a href="/organizer">← Meus eventos</a></p>
    <h1>E1</h1>
    <section data-section="summary">
      <p><strong>Status:</strong> <span data-status="draft">Rascunho</span></p>
      <p><strong>Data:</strong> 01/01/2027 19:13</p>
      <p><strong>Local:</strong> Bar</p>
      <p><strong>Preço:</strong> R$ 100,00</p>
      <p><strong>Lotação:</strong> 2 (ocupadas: 0, disponíveis: 2)</p>
      <form method="post" action="/organizer/events/evt_73jt91l927/publish" class="inline">
        <button type="submit">Publicar evento</button>
      </form>
    </section>
```

**Veredito**: **APROVADO**

---

### F02-C02 — Rejeição de campos inválidos na criação sem persistir evento

**Critério PRD**: `CA-F02-01`

Comandos executados:

```bash
docker compose exec -T db psql -U catraca -d catraca -tAc 'SELECT count(*) FROM events'
curl -s -b a.jar -i -d "name=&startsAt=$FUT&venue=Bar&capacity=0&price=0" "$WEB/organizer/events"
curl -s -b a.jar -i -d "name=E_Cap0&startsAt=$FUT&venue=Bar&capacity=0&price=100,00" "$WEB/organizer/events" | grep -E 'HTTP/1.1|<ul class="errors"'
curl -s -b a.jar -i -d "name=E_Price0&startsAt=$FUT&venue=Bar&capacity=2&price=0" "$WEB/organizer/events" | grep -E 'HTTP/1.1|<ul class="errors"'
curl -s -b a.jar -i -d "name=&startsAt=$FUT&venue=Bar&capacity=2&price=100,00" "$WEB/organizer/events" | grep -E 'HTTP/1.1|<ul class="errors"'
docker compose exec -T db psql -U catraca -d catraca -tAc 'SELECT count(*) FROM events'
```

Saída observada:

```text
DB_COUNT_BEFORE_C02=1
--- Combined: name=, capacity=0, price=0 ---
HTTP/1.1 422 Unprocessable Entity
Content-Type: text/html; charset=utf-8

    <h1>Novo evento</h1>
    <p><a href="/organizer">← Voltar para meus eventos</a></p>
    <ul class="errors"><li>Informe o nome do evento</li><li>A lotação deve ser um número inteiro maior ou igual a 1</li><li>O preço deve ser maior que zero</li></ul>

--- Individual: capacity=0 ---
HTTP/1.1 422 Unprocessable Entity
    <ul class="errors"><li>A lotação deve ser um número inteiro maior ou igual a 1</li></ul>
--- Individual: price=0 ---
HTTP/1.1 422 Unprocessable Entity
    <ul class="errors"><li>O preço deve ser maior que zero</li></ul>
--- Individual: name= vazio ---
HTTP/1.1 422 Unprocessable Entity
    <ul class="errors"><li>Informe o nome do evento</li></ul>
DB_COUNT_AFTER_C02=1
```

**Veredito**: **APROVADO**

---

### F02-C03 — Criação com `startsAt` no passado é rejeitada com 422

**Critério PRD**: `CA-F02-02`

Comandos executados:

```bash
curl -s -b a.jar -i -d "name=EventoPassado&startsAt=$PAST&venue=Bar&capacity=2&price=100,00" "$WEB/organizer/events"
docker compose exec -T db psql -U catraca -d catraca -tAc 'SELECT count(*) FROM events'
```

Saída observada:

```text
HTTP/1.1 422 Unprocessable Entity
Content-Type: text/html; charset=utf-8

    <h1>Novo evento</h1>
    <p><a href="/organizer">← Voltar para meus eventos</a></p>
    <ul class="errors"><li>A data de início precisa estar no futuro</li></ul>
...
DB_COUNT_AFTER_C03=1
```

**Veredito**: **APROVADO**

---

### F02-C04 — Edição de evento existente com `startsAt` no passado é rejeitada e preserva dados

**Critério PRD**: `CA-F02-02`

Comandos executados:

```bash
docker compose exec -T db psql -U catraca -d catraca -tAc "SELECT id, name, starts_at, venue, capacity, price_cents, status FROM events WHERE id = 'evt_73jt91l927'"
curl -s -b a.jar -i -d "name=NomeIndevido&startsAt=$PAST&venue=LocalIndevido&capacity=9&price=250,00" "$WEB/organizer/events/evt_73jt91l927"
docker compose exec -T db psql -U catraca -d catraca -tAc "SELECT id, name, starts_at, venue, capacity, price_cents, status FROM events WHERE id = 'evt_73jt91l927'"
```

Saída observada:

```text
DB_ROW_BEFORE_C04=evt_73jt91l927|E1|2027-01-01 22:13:00+00|Bar|2|10000|draft
HTTP/1.1 422 Unprocessable Entity
Content-Type: text/html; charset=utf-8

    <p><a href="/organizer">← Meus eventos</a></p>
    <h1>E1</h1>
    <ul class="errors"><li>A data de início precisa estar no futuro</li></ul>
    <section data-section="summary">
      <p><strong>Status:</strong> <span data-status="draft">Rascunho</span></p>
      <p><strong>Data:</strong> 01/01/2027 19:13</p>
      <p><strong>Local:</strong> Bar</p>
      <p><strong>Preço:</strong> R$ 100,00</p>
      <p><strong>Lotação:</strong> 2 (ocupadas: 0, disponíveis: 2)</p>
...
DB_ROW_AFTER_C04=evt_73jt91l927|E1|2027-01-01 22:13:00+00|Bar|2|10000|draft
```

**Veredito**: **APROVADO**

---

### F02-C05 — Evento em rascunho ausente da vitrine e de `listOnSale()`

**Critério PRD**: `CA-F02-03`

Comandos executados:

```bash
curl -s -i "$WEB/"
docker compose exec -T -e E1_ID="evt_73jt91l927" app node --input-type=module -e '
import { listOnSale, getOnSaleEvent } from "./src/events/service.js";
import { pool } from "./src/db/pool.js";
const list = await listOnSale();
const single = await getOnSaleEvent(process.env.E1_ID);
console.log(JSON.stringify({ onSaleCount: list.length, onSaleIds: list.map(e => e.id), singleForE1: single }));
await pool.end();
'
```

Saída observada:

```text
--- Visitor GET / ---
HTTP/1.1 200 OK
Content-Type: text/html; charset=utf-8

<main>
<h1>Catraca</h1><p>Ingressos para eventos pequenos.</p>
</main>

--- Service listOnSale() while E1 is draft ---
{"onSaleCount":0,"onSaleIds":[],"singleForE1":null}
```

Além disso, o teste automatizado `CA-F02-03: draft is not on sale; publicar expõe em listOnSale e cancelado sai` em `test/events.test.js` passou integralmente (`ok 12` no `gates.sh`).

**Veredito**: **APROVADO**

---

### F02-C06 — Publicação via `POST /organizer/events/:id/publish` atualiza status e expõe em `listOnSale()`

**Critério PRD**: `CA-F02-03`

Comandos executados:

```bash
curl -s -b a.jar -i -X POST "$WEB/organizer/events/evt_73jt91l927/publish"
curl -s -b a.jar -i "$WEB/organizer/events/evt_73jt91l927"
docker compose exec -T -e E1_ID="evt_73jt91l927" app node --input-type=module -e '
import { listOnSale, getOnSaleEvent } from "./src/events/service.js";
import { pool } from "./src/db/pool.js";
const list = await listOnSale();
const single = await getOnSaleEvent(process.env.E1_ID);
console.log(JSON.stringify({ onSaleCount: list.length, list, singleForE1: single }, null, 2));
await pool.end();
'
```

Saída observada:

```text
HTTP/1.1 302 Found
Location: /organizer/events/evt_73jt91l927
Vary: Accept
Content-Type: text/plain; charset=utf-8

Found. Redirecting to /organizer/events/evt_73jt91l927

--- GET /organizer/events/evt_73jt91l927 after publish ---
HTTP/1.1 200 OK
Content-Type: text/html; charset=utf-8

    <section data-section="summary">
      <p><strong>Status:</strong> <span data-status="published">Publicado</span></p>
      <p><strong>Data:</strong> 01/01/2027 19:13</p>
      <p><strong>Local:</strong> Bar</p>
      <p><strong>Preço:</strong> R$ 100,00</p>
      <p><strong>Lotação:</strong> 2 (ocupadas: 0, disponíveis: 2)</p>
    </section>

--- Service listOnSale() after publish ---
{
  "onSaleCount": 1,
  "list": [
    {
      "id": "evt_73jt91l927",
      "owner_id": 1,
      "name": "E1",
      "starts_at": "2027-01-01T22:13:00.000Z",
      "venue": "Bar",
      "capacity": 2,
      "price_cents": 10000,
      "status": "published",
      "created_at": "2026-12-01T22:13:49.652Z",
      "updated_at": "2026-12-01T22:13:54.307Z",
      "published_at": "2026-12-01T22:13:54.307Z",
      "cancelled_at": null,
      "occupied_seats": 0,
      "available_seats": 2
    }
  ],
  "singleForE1": {
    "id": "evt_73jt91l927",
    "owner_id": 1,
    "name": "E1",
    "starts_at": "2027-01-01T22:13:00.000Z",
    "venue": "Bar",
    "capacity": 2,
    "price_cents": 10000,
    "status": "published",
    "created_at": "2026-12-01T22:13:49.652Z",
    "updated_at": "2026-12-01T22:13:54.307Z",
    "published_at": "2026-12-01T22:13:54.307Z",
    "cancelled_at": null,
    "occupied_seats": 0,
    "available_seats": 2
  }
}
```

**Veredito**: **APROVADO**

---

### F02-C07 — Página de gestão `GET /organizer/events/:id` como Organizador A

**Critério PRD**: `CA-F02-04`

Comandos executados:

```bash
curl -s -b a.jar -i "$WEB/organizer/events/evt_73jt91l927"
```

Saída observada (com o evento em rascunho):

```html
HTTP/1.1 200 OK
Content-Type: text/html; charset=utf-8

    <p><a href="/organizer">← Meus eventos</a></p>
    <h1>E1</h1>
    <section data-section="summary">
      <p><strong>Status:</strong> <span data-status="draft">Rascunho</span></p>
      <p><strong>Data:</strong> 01/01/2027 19:13</p>
      <p><strong>Local:</strong> Bar</p>
      <p><strong>Preço:</strong> R$ 100,00</p>
      <p><strong>Lotação:</strong> 2 (ocupadas: 0, disponíveis: 2)</p>
      <form method="post" action="/organizer/events/evt_73jt91l927/publish" class="inline">
        <button type="submit">Publicar evento</button>
      </form>
    </section>
    <section data-section="edit">
        <h2>Editar evento</h2>
        <form method="post" action="/organizer/events/evt_73jt91l927">
    <label>Nome do evento <input name="name" value="E1" required></label>
    <label>Data e hora de início <input name="startsAt" type="datetime-local" value="2027-01-01T19:13" required></label>
    <label>Local <input name="venue" value="Bar" required></label>
    <label>Lotação <input name="capacity" type="number" min="1" step="1" value="2" required></label>
    <label>Preço (R$) <input name="price" value="100,00" placeholder="100,00" required></label>
          <button type="submit">Salvar alterações</button>
        </form>
      </section>
```

Adicionalmente, a renderização ordenada e substituição idempotente das seções plugáveis (`registerManagementSection({ id, order, render(ctx) })`) foi validada pelo subteste `ok 13 - CA-F02-04: edição atualiza dados do evento e renderiza seções registradas em ordem` em `./scripts/gates.sh`.

**Veredito**: **APROVADO**

---

### F02-C08 — Lotação abaixo das vagas ocupadas é rejeitada (422) e aumento de lotação é aceito (302)

**Critério PRD**: `CA-F02-05`

Comandos executados (tanto via HTTP real com ingressos `pending`, `confirmed` e `declined` inseridos no banco quanto via teste automatizado):

```bash
docker compose exec -T db psql -U catraca -d catraca -c "
INSERT INTO tickets (id, code, event_id, buyer_email, channel, status, price_cents) VALUES
  ('tkt_eval000001', 'EVAL0001', 'evt_73jt91l927', 'u1@example.com', 'web', 'pending', 10000),
  ('tkt_eval000002', 'EVAL0002', 'evt_73jt91l927', 'u2@example.com', 'partner', 'confirmed', 10000),
  ('tkt_eval000003', 'EVAL0003', 'evt_73jt91l927', 'u3@example.com', 'web', 'declined', 10000);
"
curl -s -b a.jar -i -d "name=E1&startsAt=$FUT&venue=Bar&capacity=1&price=100,00" "$WEB/organizer/events/evt_73jt91l927"
curl -s -b a.jar -i -d "name=E1&startsAt=$FUT&venue=Bar&capacity=3&price=100,00" "$WEB/organizer/events/evt_73jt91l927"
curl -s -b a.jar -i "$WEB/organizer/events/evt_73jt91l927" | grep -E 'HTTP/1.1|Lotação:'
```

Saída observada:

```text
INSERT 0 3
--- Reduce capacity from 2 to 1 (with 2 occupied seats) ---
HTTP/1.1 422 Unprocessable Entity
Content-Type: text/html; charset=utf-8

    <p><a href="/organizer">← Meus eventos</a></p>
    <h1>E1</h1>
    <ul class="errors"><li>A lotação não pode ser menor que as vagas ocupadas (2)</li></ul>
    <section data-section="summary">
      <p><strong>Status:</strong> <span data-status="published">Publicado</span></p>
      <p><strong>Data:</strong> 01/01/2027 19:13</p>
      <p><strong>Local:</strong> Bar</p>
      <p><strong>Preço:</strong> R$ 100,00</p>
      <p><strong>Lotação:</strong> 2 (ocupadas: 2, disponíveis: 0)</p>
    </section>
DB_CAP_AFTER_REDUCE=2

--- Increase capacity from 2 to 3 ---
HTTP/1.1 302 Found
Location: /organizer/events/evt_73jt91l927

--- GET management page after capacity=3 ---
HTTP/1.1 200 OK
      <p><strong>Lotação:</strong> 3 (ocupadas: 2, disponíveis: 1)</p>
DB_CAP_AFTER_INCREASE=3
```

E na suíte automatizada (`gates.sh`): `ok 14 - CA-F02-05: capacity below occupied is rejected e aumentar lotação funciona`.

**Veredito**: **APROVADO**

---

### F02-C09 — Lista de eventos de Organizador B não exibe eventos de Organizador A

**Critério PRD**: `CA-F02-06`

Comandos executados:

```bash
curl -s -b a.jar -i "$WEB/organizer"
curl -s -b b.jar -i "$WEB/organizer"
```

Saída observada:

```html
--- GET /organizer as Org A ---
HTTP/1.1 200 OK
...
    <tr>
      <td><a href="/organizer/events/evt_73jt91l927">E1</a></td>
      <td>01/01/2027 19:13</td>
      <td>Bar</td>
      <td>R$ 100,00</td>
      <td>2 / 2</td>
      <td>Rascunho</td>
      <td><a href="/organizer/events/evt_73jt91l927">Gerenciar</a></td>
    </tr>

--- GET /organizer as Org B ---
HTTP/1.1 200 OK
Content-Type: text/html; charset=utf-8

<nav><a href="/">Vitrine</a> <a href="/organizer">Meus eventos</a> <span class="who">Organizador B</span> <form method="post" action="/logout" class="inline"><button type="submit">Sair</button></form></nav>
<main>

    <h1>Área do organizador</h1>
    <p>Olá, Organizador B. <a href="/organizer/events/new">Novo evento</a></p>
    <p>Nenhum evento cadastrado ainda.</p>
  
</main>
```

**Veredito**: **APROVADO**

---

### F02-C10 — Acesso e mutações em evento de A autenticado como B retornam 404 sem vazar dados

**Critério PRD**: `CA-F02-06`

Comandos executados (enquanto `evt_73jt91l927` estava em `draft`, comprovando também que `POST /publish` é barrado por posse antes de alterar o estado):

```bash
curl -s -b b.jar -i "$WEB/organizer/events/evt_73jt91l927"
curl -s -b b.jar -i -d "name=HackB&startsAt=$FUT&venue=X&capacity=50&price=10,00" "$WEB/organizer/events/evt_73jt91l927"
curl -s -b b.jar -i -X POST "$WEB/organizer/events/evt_73jt91l927/publish"
docker compose exec -T db psql -U catraca -d catraca -tAc "SELECT id, name, venue, status FROM events WHERE id = 'evt_73jt91l927'"
```

Saída observada:

```text
--- GET /organizer/events/evt_73jt91l927 as Org B ---
HTTP/1.1 404 Not Found
Content-Type: text/html; charset=utf-8
...
<title>Evento não encontrado · Catraca</title>
...
<main>
<h1>Evento não encontrado</h1>
</main>

--- POST edit /organizer/events/evt_73jt91l927 as Org B ---
HTTP/1.1 404 Not Found
Content-Type: text/html; charset=utf-8
...
<main>
<h1>Evento não encontrado</h1>
</main>

--- POST publish /organizer/events/evt_73jt91l927/publish as Org B ---
HTTP/1.1 404 Not Found
Content-Type: text/html; charset=utf-8
...
<main>
<h1>Evento não encontrado</h1>
</main>

DB_ROW_AFTER_C10=evt_73jt91l927|E1|Bar|draft
```

Nenhum dado do evento (`E1`, `Bar`, preço ou lotação) constou nas respostas `404`, e o registro permaneceu intacto no banco.

**Veredito**: **APROVADO**

---

### F02-C11 — Participante recebe 403 e visitante recebe 302 `/login` na página de gestão, sem dados do evento

**Critério PRD**: `CX-01` (`F01→F02`, regra R13)

Comandos executados:

```bash
curl -s -b p.jar -i "$WEB/organizer/events/evt_73jt91l927"
curl -s -i "$WEB/organizer/events/evt_73jt91l927"
```

Saída observada:

```text
--- As Participant (p.jar) ---
HTTP/1.1 403 Forbidden
Content-Type: text/html; charset=utf-8

<title>Acesso negado · Catraca</title>
...
<main>
<h1>Acesso negado</h1><p>Acesso restrito a organizadores.</p>
</main>

--- As Visitor (no cookie) ---
HTTP/1.1 302 Found
Location: /login?next=%2Forganizer%2Fevents%2Fevt_73jt91l927
Vary: Accept
Content-Type: text/plain; charset=utf-8
Content-Length: 72

Found. Redirecting to /login?next=%2Forganizer%2Fevents%2Fevt_73jt91l927
```

Nenhum dado do evento (`E1`) foi exposto em nenhuma das duas respostas.

**Veredito**: **APROVADO**

---

### F02-C12 — Execução de `./scripts/gates.sh`

**Critérios PRD**: `CA-F02-03`, `CA-F02-05` (e regressão integral de F01 + F02)

Comando executado:

```bash
./scripts/gates.sh
echo "GATES_EXIT=$?"
```

Saída observada:

```text
check-syntax: 21 arquivos OK
TAP version 13
# Subtest: health responde ok
ok 1 - health responde ok
# Subtest: seed é idempotente e as três contas entram
ok 2 - seed é idempotente e as três contas entram
# Subtest: cadastro de participante, sessão e logout
ok 3 - cadastro de participante, sessão e logout
# Subtest: cadastro rejeita e-mail duplicado e dados inválidos
ok 4 - cadastro rejeita e-mail duplicado e dados inválidos
# Subtest: cadastro não permite virar organizador
ok 5 - cadastro não permite virar organizador
# Subtest: login inválido é recusado
ok 6 - login inválido é recusado
# Subtest: R13: visitante vai ao login e participante recebe 403 na área de organizador
ok 7 - R13: visitante vai ao login e participante recebe 403 na área de organizador
# Subtest: IDs newEventId e newTicketId geram formato esperado
ok 8 - IDs newEventId e newTicketId geram formato esperado
# Subtest: CA-F02-01 / CX-01: organizador cria evento rascunho e acessa página de gestão
ok 9 - CA-F02-01 / CX-01: organizador cria evento rascunho e acessa página de gestão
# Subtest: CA-F02-01: criação rejeita campos inválidos com 422 sem criar evento
ok 10 - CA-F02-01: criação rejeita campos inválidos com 422 sem criar evento
# Subtest: CA-F02-02: data de início no passado é rejeitada ao criar e ao editar
ok 11 - CA-F02-02: data de início no passado é rejeitada ao criar e ao editar
# Subtest: CA-F02-03: draft is not on sale; publicar expõe em listOnSale e cancelado sai
ok 12 - CA-F02-03: draft is not on sale; publicar expõe em listOnSale e cancelado sai
# Subtest: CA-F02-04: edição atualiza dados do evento e renderiza seções registradas em ordem
ok 13 - CA-F02-04: edição atualiza dados do evento e renderiza seções registradas em ordem
# Subtest: CA-F02-05: capacity below occupied is rejected e aumentar lotação funciona
ok 14 - CA-F02-05: capacity below occupied is rejected e aumentar lotação funciona
# Subtest: CA-F02-06 / CX-01 (R13): posse entre organizadores, participante 403 e visitante 302 sem vazar dados
ok 15 - CA-F02-06 / CX-01 (R13): posse entre organizadores, participante 403 e visitante 302 sem vazar dados
# Subtest: formatBRL
ok 16 - formatBRL
# Subtest: datas em -03:00
ok 17 - datas em -03:00
# Subtest: parseBRL
ok 18 - parseBRL
1..18
# tests 18
# suites 0
# pass 18
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 4459.801462
GATES: OK
GATES_EXIT=0
```

**Veredito**: **APROVADO**

---

## Limpeza do ambiente isolado

Comandos executados ao término da avaliação:

```bash
cd /tmp/eval-F02 && ./scripts/down.sh --volumes
rm -rf /tmp/eval-F02
curl -s -o /dev/null -w '%{http_code}' http://localhost:3000/health || true
docker ps -a --filter "name=catraca" --format "table {{.Names}}\t{{.Image}}\t{{.Status}}"
```

Saída observada:

```text
 Container catraca-app-1 Stopping 
 Container catraca-app-1 Stopped 
 Container catraca-app-1 Removing 
 Container catraca-app-1 Removed 
 Container catraca-db-1 Stopping 
 Container catraca-db-1 Stopped 
 Container catraca-db-1 Removing 
 Container catraca-db-1 Removed 
 Network catraca_default Removing 
 Volume catraca_pgdata Removing 
 Volume catraca_pgdata Removed 
 Network catraca_default Removed 
Catraca derrubada.
DIR_EXISTS=no
PORT_3000_HTTP=000
--- docker ps -a (catraca filter) ---
NAMES     IMAGE     STATUS
```

---

## Conclusão

A feature **F02 — Eventos do organizador e inventário** cumpre integralmente os 12 itens verificáveis de `docs/features/F02-eventos/contract.md`, cobrindo todos os critérios de aceite de F02 (`CA-F02-01` a `CA-F02-06`) e a costura cross-feature `CX-01` (`F01→F02`), além das regras de negócio `R01`, `R02`, `R03` (lotação), `R04`, `R05` e `R13`. Veredito final: **APROVADO**.
