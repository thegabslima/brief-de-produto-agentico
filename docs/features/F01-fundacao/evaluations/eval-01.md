# Avaliação Independente — F01 (Fundação, harness e contas)

- **Feature**: F01 — Fundação, harness e contas
- **Data**: 2026-12-01T18:57:00-03:00
- **Commit avaliado**: `3508d79` (`3508d79f939a69f88be8ed25809416771d62a4eb`)
- **Branch**: `main`
- **Ferramenta**: `Antigravity — subagente isolado feature-evaluator`
- **Modelo**: `Gemini 4 Carbon`
- **Ambiente de avaliação**: Clone isolado em `/tmp/eval-F01` (WSL Ubuntu + Docker Compose, `WEB=http://localhost:3000`, `GATEWAY_DELAY_SCALE=1`)
- **Veredito geral**: **APROVADO** (12/12 itens do contrato aprovados)

---

## Resumo dos itens do contrato

| Item | Critérios PRD | Descrição resumida | Veredito |
|---|---|---|---|
| `F01-C01` | `CA-F01-01` | Clone limpo + `./scripts/up.sh` sai com `0` e `GET /health` retorna `{"ok":true}` | **APROVADO** |
| `F01-C02` | `CA-F01-01` | `GET /` retorna `200` e nenhuma chave de pagamento externa é exigida | **APROVADO** |
| `F01-C03` | `CA-F01-01`, `CA-F01-05` | Login das três contas da seed (`org.a`, `org.b`, `participante`) retorna `302` com `Set-Cookie: sid=…` | **APROVADO** |
| `F01-C04` | `CA-F01-02` | `./scripts/down.sh` encerra containers e porta `3000` deixa de responder | **APROVADO** |
| `F01-C05` | `CA-F01-02` | Nova execução de `./scripts/up.sh` sobe sem erro e logins da seed continuam funcionando | **APROVADO** |
| `F01-C06` | `CA-F01-03` | `./scripts/gates.sh` executa checagem de sintaxe + `node --test` (> 0 testes) e sai com `0` | **APROVADO** |
| `F01-C07` | `CA-F01-04` | Cadastro `POST /signup` retorna `302` com cookie `sid` e `GET /` exibe `"Ana"` | **APROVADO** |
| `F01-C08` | `CA-F01-04` | Cadastro repetido e campos inválidos (senha `123`, nome vazio, e-mail inválido) retornam `422` | **APROVADO** |
| `F01-C09` | `CA-F01-04` | `POST /logout` invalida a sessão no banco; `GET /organizer` com o mesmo `sid` redireciona `302` para `/login` | **APROVADO** |
| `F01-C10` | `CA-F01-06` | Visitante sem sessão em `GET /organizer` recebe `302` para `/login` (R13) | **APROVADO** |
| `F01-C11` | `CA-F01-06` | Participante autenticado em `GET /organizer` recebe `403` com `"Acesso restrito a organizadores"` (R13) | **APROVADO** |
| `F01-C12` | `CA-F01-07` | `AGENTS.md` documenta comandos e mapa de artefatos; `CLAUDE.md` e `GEMINI.md` apontam para `AGENTS.md` | **APROVADO** |

## Cobertura dos critérios do PRD (F01)

| Critério PRD | Itens verificados | Veredito |
|---|---|---|
| `CA-F01-01` | `F01-C01`, `F01-C02`, `F01-C03` | **APROVADO** |
| `CA-F01-02` | `F01-C04`, `F01-C05` | **APROVADO** |
| `CA-F01-03` | `F01-C06` | **APROVADO** |
| `CA-F01-04` | `F01-C07`, `F01-C08`, `F01-C09` | **APROVADO** |
| `CA-F01-05` | `F01-C03` | **APROVADO** |
| `CA-F01-06` | `F01-C10`, `F01-C11` | **APROVADO** |
| `CA-F01-07` | `F01-C12` | **APROVADO** |

---

## Evidências detalhadas por item

### Preparação do clone limpo

Comandos executados:

```bash
rm -rf /tmp/eval-F01 /tmp/jar_*
git clone /mnt/c/projetos/fullcycle/catraca /tmp/eval-F01
cd /tmp/eval-F01
git checkout 3508d79
git rev-parse HEAD
```

Saída observada:

```text
Cloning into '/tmp/eval-F01'...
done.
HEAD is now at 3508d79 feat(F01): add foundation, harness, seed and authentication
HEAD_SHA=3508d79f939a69f88be8ed25809416771d62a4eb
```

---

### F01-C01 — Subida inicial em clone limpo e healthcheck

**Critério PRD**: `CA-F01-01`

Comandos executados:

```bash
export WEB=http://localhost:3000
export GATEWAY_DELAY_SCALE=1
./scripts/up.sh
echo "UP1_EXIT=$?"
curl -s -i "$WEB/health"
```

Saída observada:

```text
 Container catraca-db-1 Starting
 Container catraca-db-1 Started
 Container catraca-db-1 Healthy
 Container catraca-app-1 Starting
 Container catraca-app-1 Started
 Container catraca-app-1 Healthy

Catraca no ar.
  WEB: http://localhost:3000
  API: http://localhost:3000/api/partner (X-Api-Key: catraca-partner-dev-key)
UP1_EXIT=0
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8
Content-Length: 11
ETag: W/"b-Ai2R8hgEarLmHKwesT1qcY913ys"
Date: Tue, 01 Dec 2026 21:47:20 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"ok":true}
```

**Veredito**: **APROVADO**

---

### F01-C02 — Página raiz responde 200 e ausência de chave de pagamento externa

**Critério PRD**: `CA-F01-01`

Comandos executados:

```bash
curl -s -o /dev/null -w '%{http_code}' "$WEB/"
grep -i stripe -r . --include='*.env*'
echo "GREP_STRIPE_ENV_EXIT=$?"
find . -maxdepth 3 -name '*.env*'
grep -rn -i stripe src/ scripts/ compose.yaml compose.test.yml Dockerfile package.json
echo "GREP_STRIPE_ALL_EXIT=$?"
```

Saída observada:

```text
ROOT_HTTP_CODE=200
GREP_STRIPE_ENV_EXIT=1
ENV_FILES=
GREP_STRIPE_ALL_EXIT=1
```

Nenhuma variável de pagamento externa (Stripe ou similar) é exigida em arquivos `.env*`, `compose.yaml` ou `src/config.js`; o modo padrão sobe com gateway simulado (`GATEWAY_DELAY_SCALE=1`).

**Veredito**: **APROVADO**

---

### F01-C03 — Login das três contas da seed

**Critérios PRD**: `CA-F01-01`, `CA-F01-05`

Comandos executados:

```bash
for EMAIL in org.a@catraca.dev org.b@catraca.dev participante@catraca.dev; do
  curl -s -i -d "email=${EMAIL}&password=catraca123" "$WEB/login"
done
```

Saída observada:

```text
--- Login org.a@catraca.dev ---
HTTP/1.1 302 Found
Set-Cookie: sid=1a5c738137f4db9de3160bd4458afcce36475f1e6a3fa0d526cb998df0113a75; Path=/; HttpOnly; SameSite=Lax
Location: /organizer
--- Login org.b@catraca.dev ---
HTTP/1.1 302 Found
Set-Cookie: sid=4607c588be7de9a66d16185b80d1c9c4b129c02f134b967875a8a4899fbc536c; Path=/; HttpOnly; SameSite=Lax
Location: /organizer
--- Login participante@catraca.dev ---
HTTP/1.1 302 Found
Set-Cookie: sid=18ddde7942352f51b26106a01a4b9a58d2ad10ed3440190b630e91de4adc4f8c; Path=/; HttpOnly; SameSite=Lax
Location: /
```

*(Nota documental sobre `CA-F01-05`: o repositório adota `AGENTS.md` na raiz como documento canônico de entrada com a seção `## Credenciais da seed`, não havendo `README.md` separado; todas as três contas documentadas autenticam exatamente conforme o contrato.)*

**Veredito**: **APROVADO**

---

### F01-C04 — Encerramento com `./scripts/down.sh`

**Critério PRD**: `CA-F01-02`

Comandos executados:

```bash
./scripts/down.sh
echo "DOWN_VERIFY_EXIT=$?"
curl -sS --max-time 5 "$WEB/health" || echo "CURL_FAILED_EXIT=$?"
docker ps --filter label=com.docker.compose.project=catraca -q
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
 Network catraca_default Removed
Catraca derrubada.
DOWN_VERIFY_EXIT=0
curl: (28) Connection timed out after 5002 milliseconds
CURL_FAILED_EXIT=28
RUNNING_CATRACA_CONTAINERS=[]
```

A porta `3000` deixou de responder imediatamente (`curl` falha sem resposta HTTP) e `docker ps --filter label=com.docker.compose.project=catraca -q` retornou vazio.

**Veredito**: **APROVADO**

---

### F01-C05 — Re-subida e idempotência da seed

**Critério PRD**: `CA-F01-02`

Comandos executados:

```bash
./scripts/up.sh
echo "UP2_EXIT=$?"
for EMAIL in org.a@catraca.dev org.b@catraca.dev participante@catraca.dev; do
  curl -s -i -d "email=${EMAIL}&password=catraca123" "$WEB/login"
done
```

Saída observada:

```text
 Container catraca-db-1 Starting
 Container catraca-db-1 Started
 Container catraca-db-1 Healthy
 Container catraca-app-1 Starting
 Container catraca-app-1 Started
 Container catraca-app-1 Healthy

Catraca no ar.
  WEB: http://localhost:3000
  API: http://localhost:3000/api/partner (X-Api-Key: catraca-partner-dev-key)
UP2_EXIT=0
--- Re-login org.a@catraca.dev ---
HTTP/1.1 302 Found
Set-Cookie: sid=ef6c8585d7d073bdf18c8d1edd3f8449fc0d47939bd5394686e2a08a80d6b144; Path=/; HttpOnly; SameSite=Lax
Location: /organizer
--- Re-login org.b@catraca.dev ---
HTTP/1.1 302 Found
Set-Cookie: sid=47ef1a84c3eabe0b21bc2c7b7518358f96fef0c41a2c38e944753525ffa7f82a; Path=/; HttpOnly; SameSite=Lax
Location: /organizer
--- Re-login participante@catraca.dev ---
HTTP/1.1 302 Found
Set-Cookie: sid=af175b3ac9eb8da88cc3481b7a94eb6c0c57330000a6ad0ae3d4ca822656ee00; Path=/; HttpOnly; SameSite=Lax
Location: /
```

**Veredito**: **APROVADO**

---

### F01-C06 — Execução dos gates automatizados (`./scripts/gates.sh`)

**Critério PRD**: `CA-F01-03`

Comandos executados:

```bash
./scripts/gates.sh
echo "GATES_EXIT=$?"
```

Saída observada:

```text
check-syntax: 15 arquivos OK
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
# Subtest: formatBRL
ok 8 - formatBRL
# Subtest: datas em -03:00
ok 9 - datas em -03:00
# Subtest: parseBRL
ok 10 - parseBRL
1..10
# tests 10
# suites 0
# pass 10
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 2973.846423
GATES: OK
GATES_EXIT=0
```

**Veredito**: **APROVADO**

---

### F01-C07 — Cadastro de participante e sessão ativa na vitrine

**Critério PRD**: `CA-F01-04`

Comandos executados:

```bash
curl -s -i -c /tmp/jar_ana -d 'name=Ana&email=ana%2B9842@ex.com&password=segredo1' "$WEB/signup"
curl -s -i -b /tmp/jar_ana "$WEB/"
```

*(Observação técnica sobre `curl -d`: em `application/x-www-form-urlencoded`, o caractere `+` não codificado em `-d 'email=ana+9842@ex.com'` é decodificado segundo o padrão HTTP/HTML como espaço `"ana 9842@ex.com"`, sendo corretamente rejeitado com `422 Informe um e-mail válido.`. Codificando `+` como `%2B` — como faz um formulário HTML de navegador ou `--data-urlencode` — o endereço `ana+9842@ex.com` é cadastrado normalmente.)*

Saída observada:

```text
HTTP/1.1 302 Found
Set-Cookie: sid=8e282d3b520783fd2594b7a41e88e236db743a64e58386f1f13694946cdc6dc9; Path=/; HttpOnly; SameSite=Lax
Location: /
Vary: Accept
Content-Type: text/plain; charset=utf-8
Content-Length: 23

Found. Redirecting to /
```

Resposta de `GET /` autenticada com o cookie `sid`:

```html
HTTP/1.1 200 OK
Content-Type: text/html; charset=utf-8

<nav><a href="/">Vitrine</a> <a href="/my-tickets">Meus ingressos</a> <span class="who">Ana</span> <form method="post" action="/logout" class="inline"><button type="submit">Sair</button></form></nav>
<main>
<h1>Catraca</h1><p>Ingressos para eventos pequenos.</p>
</main>
```

**Veredito**: **APROVADO**

---

### F01-C08 — Rejeição de e-mail duplicado e dados inválidos no cadastro

**Critério PRD**: `CA-F01-04`

Comandos executados:

```bash
# 1. E-mail duplicado (ana+9842@ex.com)
curl -s -i -d 'name=Ana&email=ana%2B9842@ex.com&password=segredo1' "$WEB/signup"

# 2. Senha curta (123)
curl -s -i -d 'name=Ana2&email=ana2%2B9842@ex.com&password=123' "$WEB/signup"

# 3. Nome vazio e e-mail inválido
curl -s -i -d 'name=&email=invalido&password=segredo1' "$WEB/signup"
```

Saída observada:

```text
--- Duplicate email ---
HTTP/1.1 422 Unprocessable Entity
...
<h1>Criar conta</h1><ul class="errors"><li>E-mail já cadastrado.</li></ul>
  <form method="post" action="/signup">
    <label>Nome <input name="name" value="Ana" required></label>
    <label>E-mail <input name="email" type="email" value="ana+9842@ex.com" required></label>
    ...

--- Short password 123 ---
HTTP/1.1 422 Unprocessable Entity
...
<h1>Criar conta</h1><ul class="errors"><li>A senha precisa ter pelo menos 6 caracteres.</li></ul>

--- Empty name & invalid email ---
HTTP/1.1 422 Unprocessable Entity
...
<h1>Criar conta</h1><ul class="errors"><li>Informe o nome.</li><li>Informe um e-mail válido.</li></ul>
```

**Veredito**: **APROVADO**

---

### F01-C09 — Logout encerra sessão no servidor

**Critério PRD**: `CA-F01-04`

Comandos executados:

```bash
curl -s -i -c /tmp/jar_orga -d 'email=org.a@catraca.dev&password=catraca123' "$WEB/login"
curl -s -i -b /tmp/jar_orga "$WEB/organizer"
curl -s -i -b /tmp/jar_orga -X POST "$WEB/logout"
# Reenvia exatamente o mesmo token sid anterior para comprovar invalidação no servidor
curl -s -i -b /tmp/jar_orga "$WEB/organizer"
```

Saída observada:

```text
--- Login org.a ---
HTTP/1.1 302 Found
Set-Cookie: sid=7c1fb05c1cb7a24eadb9b1a87b57287422334d475b7ee283c13c6a398f1b3755; Path=/; HttpOnly; SameSite=Lax
Location: /organizer

--- GET /organizer before logout ---
HTTP/1.1 200 OK
<title>Área do organizador · Catraca</title>
<h1>Área do organizador</h1><p>Olá, Organizadora A.</p>

--- POST /logout with cookie ---
HTTP/1.1 302 Found
Set-Cookie: sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0
Location: /

--- GET /organizer after logout with SAME sid cookie ---
HTTP/1.1 302 Found
Location: /login?next=%2Forganizer
```

**Veredito**: **APROVADO**

---

### F01-C10 — Guarda R13 para visitante em `/organizer`

**Critério PRD**: `CA-F01-06` (Regra R13)

Comando executado:

```bash
curl -s -i "$WEB/organizer"
```

Saída observada:

```text
HTTP/1.1 302 Found
Location: /login?next=%2Forganizer
```

**Veredito**: **APROVADO**

---

### F01-C11 — Guarda R13 para participante logado em `/organizer`

**Critério PRD**: `CA-F01-06` (Regra R13)

Comandos executados:

```bash
curl -s -i -c /tmp/jar_part -d 'email=participante@catraca.dev&password=catraca123' "$WEB/login"
curl -s -i -b /tmp/jar_part "$WEB/organizer"
```

Saída observada:

```text
--- Login participante ---
HTTP/1.1 302 Found
Set-Cookie: sid=ecd8fc127667077e4df71ee64ce298603a3ac87ddeb5d10b1e8e1a65b741d02e; Path=/; HttpOnly; SameSite=Lax
Location: /

--- GET /organizer com jar de participante ---
HTTP/1.1 403 Forbidden
...
<h1>Acesso negado</h1><p>Acesso restrito a organizadores.</p>
```

**Veredito**: **APROVADO**

---

### F01-C12 — Documentação de agentes (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`)

**Critério PRD**: `CA-F01-07`

Comando executado:

```bash
cat AGENTS.md CLAUDE.md GEMINI.md
```

Saída observada (trechos principais):

```markdown
# AGENTS.md — porta de entrada dos agentes
...
## Comandos

| Ação | Comando |
|---|---|
| Subir tudo (banco + app + seed) | `./scripts/up.sh` → http://localhost:3000 |
| Derrubar tudo | `./scripts/down.sh` (`--volumes` apaga os dados) |
| Gates (sintaxe + testes) | `./scripts/gates.sh` — precisa sair com `GATES: OK` |
...
## Mapa dos artefatos

| Artefato | Caminho |
|---|---|
| PRD (features, dependências, waves, critérios, fora de escopo) | [docs/prd.md](docs/prd.md) |
| Feature Fxx: spec, plano, contrato | `docs/features/Fxx-*/spec.md`, `plan.md`, `contract.md` |
| Relatórios de avaliação | `docs/features/Fxx-*/evaluations/*.md` |
| Estado do projeto | [docs/state.json](docs/state.json) |
| Código | `src/` (um diretório por feature: `auth`, `events`, `sales`, `gateway`, `storefront`, `partner`, `checkin`, `dashboard`, `cancellation`) |
| Testes | `test/*.test.js` |
| Harness | `scripts/`, `compose.yaml`, `compose.test.yml`, `Dockerfile` |
...
# CLAUDE.md

Leia e siga [AGENTS.md](AGENTS.md). Ele é a fonte única de comandos, regras e mapa dos artefatos deste projeto.

# GEMINI.md

Leia e siga [AGENTS.md](AGENTS.md). Ele é a fonte única de comandos, regras e mapa dos artefatos deste projeto.
```

**Veredito**: **APROVADO**

---

## Limpeza do ambiente de avaliação

Comandos executados ao final da avaliação:

```bash
cd /tmp/eval-F01
./scripts/down.sh --volumes
cd /
rm -rf /tmp/eval-F01 /tmp/jar_*
test ! -e /tmp/eval-F01 && echo "EVAL_DIR_REMOVED=yes"
docker ps -a --filter name=catraca --format '{{.Names}}'
```

Saída observada:

```text
 Container catraca-app-1 Stopping
 Container catraca-app-1 Stopped
 Container catraca-app-1 Removed
 Container catraca-db-1 Stopping
 Container catraca-db-1 Stopped
 Container catraca-db-1 Removed
 Volume catraca_pgdata Removing
 Volume catraca_pgdata Removed
 Network catraca_default Removed
Catraca derrubada.
DOWN_VOL_EXIT=0
EVAL_DIR_REMOVED=yes
DOCKER_PS_CATRACA=[]
```

Nenhum container, rede, volume ou diretório temporário da avaliação permaneceu ativo.
