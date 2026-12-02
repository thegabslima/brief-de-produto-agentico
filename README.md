# Catraca

MVP de venda de ingressos para eventos pequenos (shows em bar, workshops, meetups), construído em modo agente a partir do brief (regras R01–R13).

## Como rodar

**Pré-requisitos:** Linux ou macOS (no Windows, use WSL), Docker com Compose, Git e bash.

| Ação | Comando |
|---|---|
| Subir tudo (banco, migrações, seed e app) | `./scripts/up.sh` |
| Derrubar tudo | `./scripts/down.sh` (`--volumes` apaga os dados) |
| Rodar os gates (sintaxe + testes automatizados) | `./scripts/gates.sh` |
| Rajada de concorrência (R07) | `./scripts/burst.sh <eventId> [30]` |

No modo padrão o produto sobe com o gateway de pagamento simulado, sem exigir nenhuma chave externa.

## Endereços

- **Produto (`$WEB`):** `http://localhost:3000`
- **API de parceiros (`$API`):** `http://localhost:3000` (rotas em `/api/partner/*`)

## Credenciais da seed

| Perfil | E-mail | Senha |
|---|---|---|
| Organizador A | `org.a@catraca.dev` | `catraca123` |
| Organizador B | `org.b@catraca.dev` | `catraca123` |
| Participante | `participante@catraca.dev` | `catraca123` |

- **Chave de parceiro (`$KEY`, cabeçalho `X-Api-Key`):** `catraca-partner-dev-key`

## Mapa dos artefatos

- **Entrada dos agentes:** [AGENTS.md](AGENTS.md) ([CLAUDE.md](CLAUDE.md) e [GEMINI.md](GEMINI.md) apontam para ele)
- **PRD:** [docs/prd.md](docs/prd.md)
- **Estado do projeto:** [docs/state.json](docs/state.json)

| Feature | Wave | Spec, plano e contrato | Avaliação independente |
|---|---|---|---|
| F01 — Fundação, harness e contas | 1 | [docs/features/F01-fundacao/](docs/features/F01-fundacao/) | [eval-01.md](docs/features/F01-fundacao/evaluations/eval-01.md) |
| F02 — Eventos do organizador e inventário | 2 | [docs/features/F02-eventos/](docs/features/F02-eventos/) | [eval-01.md](docs/features/F02-eventos/evaluations/eval-01.md) |
| F03 — Motor de vendas e gateway simulado | 3 | [docs/features/F03-vendas/](docs/features/F03-vendas/) | [eval-01.md](docs/features/F03-vendas/evaluations/eval-01.md) |
| F04 — Vitrine e "Meus ingressos" | 4 | [docs/features/F04-vitrine/](docs/features/F04-vitrine/) | [eval-01.md](docs/features/F04-vitrine/evaluations/eval-01.md) |
| F05 — API de parceiros | 4 | [docs/features/F05-api-parceiros/](docs/features/F05-api-parceiros/) | [eval-01.md](docs/features/F05-api-parceiros/evaluations/eval-01.md) |
| F06 — Check-in | 4 | [docs/features/F06-checkin/](docs/features/F06-checkin/) | [eval-01.md](docs/features/F06-checkin/evaluations/eval-01.md) |
| F07 — Painel do evento | 4 | [docs/features/F07-painel/](docs/features/F07-painel/) | [eval-01.md](docs/features/F07-painel/evaluations/eval-01.md) |
| F08 — Cancelamento de evento | 5 | [docs/features/F08-cancelamento/](docs/features/F08-cancelamento/) | [eval-01.md](docs/features/F08-cancelamento/evaluations/eval-01.md) |

### PRs da wave paralela (Wave 4)

As quatro features da Wave 4 foram desenvolvidas ao mesmo tempo em worktrees e branches separadas e integradas à `main` por Pull Requests (com resolução de conflitos em `src/app.js`):

- F04 — Vitrine e "Meus ingressos": https://github.com/thegabslima/brief-de-produto-agentico/pull/1
- F05 — API de parceiros: https://github.com/thegabslima/brief-de-produto-agentico/pull/2
- F06 — Check-in: https://github.com/thegabslima/brief-de-produto-agentico/pull/3
- F07 — Painel do evento: https://github.com/thegabslima/brief-de-produto-agentico/pull/4

## Decisões

- **Stack:** Node.js 22 (ESM, sem etapa de build), Express, HTML server-rendered, PostgreSQL 16 e `node:test`. Tudo sobe em Docker Compose (`db` + `app`), exigindo no host apenas Docker, Git e bash. A simplicidade reduz pontos de falha e mantém os gates rápidos em container descartável (`compose.test.yml` com Postgres em `tmpfs`).
- **Concorrência na lotação (R07):** Toda operação que altera ou verifica vagas — compra (`purchaseTicket`), edição de lotação (`updateEvent`) e cancelamento (`cancelEvent`) — executa dentro de uma transação que bloqueia a linha do evento com `SELECT ... FOR UPDATE` (`lockEvent`). A contagem de vagas ocupadas (`pending + confirmed`) e a inserção do ingresso acontecem sob o mesmo lock, serializando compras simultâneas por evento e impedindo overbooking.
- **Gateway assíncrono simulado:** Na mesma transação em que o ingresso nasce `pending`, o motor grava a requisição em `gateway_requests` com a decisão e o instante `respond_at` definidos pelo final do cartão (`0001`/`0002`/outros: 2–5 s; `0003`/`0004`: 30–40 s). Um worker em segundo plano busca pendências vencidas com `FOR UPDATE SKIP LOCKED` e aplica `UPDATE tickets SET status = $2 WHERE id = $1 AND status = 'pending'`. A guarda `status = 'pending'` garante que respostas tardias nunca sobrescrevam ingressos `cancelled` ou `refunded` (R11). Nos testes automatizados, `GATEWAY_DELAY_SCALE=0.01` acelera o relógio; no modo padrão o valor é `1`.
- **Avaliação independente:** Cada feature foi avaliada por um subagente separado (`feature-evaluator`) com contexto vazio, sem acesso ao histórico do implementador. Cada avaliador clonou o repositório em pasta limpa no commit avaliado, executou todos os itens do `contract.md` contra a aplicação no ar e os gates, e gerou um relatório novo em `evaluations/eval-01.md` que não foi alterado após o commit.
