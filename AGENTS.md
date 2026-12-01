# AGENTS.md — porta de entrada dos agentes

Catraca: venda de ingressos para eventos pequenos. Este arquivo é lido primeiro por qualquer agente (implementador ou avaliador).

## Comandos

| Ação | Comando |
|---|---|
| Subir tudo (banco + app + seed) | `./scripts/up.sh` → http://localhost:3000 |
| Derrubar tudo | `./scripts/down.sh` (`--volumes` apaga os dados) |
| Gates (sintaxe + testes) | `./scripts/gates.sh` — precisa sair com `GATES: OK` |
| Rajada de concorrência (R07) | `./scripts/burst.sh <eventId> [n]` com o produto no ar |
| Compra/consulta pela linha de comando | `docker compose exec -T app node src/cli/purchase.js <eventId> <cartão> [email]` / `… src/cli/ticket.js <ticketId>` |

Tudo roda em Docker; no host basta Docker, Git e bash. No Windows, rode os scripts no WSL.

## Regras do projeto

1. **Spec antes de código.** Leia o PRD e a spec/contrato da feature antes de editar. Mudou uma decisão? Atualize a spec no mesmo commit.
2. **Inventário tem dono único.** Vagas (R05) só via `occupiedSeats`/`availableSeats` (`src/events/service.js`). Compra só via `purchaseTicket` (`src/sales/service.js`). Ninguém conta ingressos “na mão” em outra feature.
3. **Toda mudança de vagas pega o lock do evento** (`lockEvent`, `SELECT … FOR UPDATE`): compra, edição de lotação, cancelamento.
4. **Resposta do gateway só altera ingresso `pending`.** Nunca escreva `UPDATE tickets SET status` sem condição de status de origem.
5. **Página de gestão é extensível**: features novas registram seções com `registerManagementSection`; não editam o template da página.
6. **Mensagens e códigos do brief são literais** (ex.: `Ingressos esgotados`, `Entrada liberada`, `sold_out`). Não traduza nem reescreva.
7. **Gates verdes antes de commit.** Testes novos para cada critério da feature. Atrasos do gateway nos testes via `GATEWAY_DELAY_SCALE` (o modo padrão é sempre `1`).
8. **Quem implementa não avalia.** A avaliação é feita por um agente de contexto novo, contra `contract.md`, gerando um relatório novo em `evaluations/` que nunca é editado depois do commit.
9. **Estado**: ao concluir/avaliar uma feature, atualize `docs/state.json`.
10. Commits só com o autor do repositório; não adicione `Co-authored-by`.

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

## Credenciais da seed

- Organizador A: `org.a@catraca.dev` / `catraca123`
- Organizador B: `org.b@catraca.dev` / `catraca123`
- Participante: `participante@catraca.dev` / `catraca123`
- Chave de parceiro: `catraca-partner-dev-key` (cabeçalho `X-Api-Key`)
