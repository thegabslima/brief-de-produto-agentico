# PRD — Catraca MVP

> Fonte: brief da fundadora (regras R01–R13, gateway simulado e contrato fixo da API de parceiros).
> Este PRD divide o produto em features com ID, declara o que cada uma provê e consome, define o grafo de dependências, as waves e os critérios de aceite — inclusive os que atravessam features.

## 1. Visão

A Catraca vende ingressos para eventos pequenos. Organizadores (vindos da seed) criam e operam eventos; participantes criam conta e compram pela vitrine; parceiros compram pela API com chave. O pagamento passa por um gateway externo (simulado no modo padrão) que responde de forma assíncrona.

A primeira tentativa falhou porque as features só funcionavam isoladas. Por isso este PRD trata as **costuras** como requisito de primeira classe: toda dependência do grafo tem um critério cross-feature (seção 6) que só passa quando o que uma feature provê chega e funciona na que consome.

## 2. Personas

| Persona | Acesso |
|---|---|
| Visitante | Sem login. Vê a vitrine. |
| Participante | Cria conta (nome, e-mail, senha), entra, sai, compra e vê "Meus ingressos". |
| Organizador | Conta vinda da seed. Cria e opera só os próprios eventos. |
| Parceiro | Sistema externo; usa `/api/partner/*` com `X-Api-Key`. |

## 3. Modelo de domínio (compartilhado)

- **Evento**: `id` (`evt_…`), `owner_id`, `name`, `starts_at`, `venue`, `capacity` (≥1), `price_cents` (>0), `status` ∈ {`draft`, `published`, `cancelled`}.
- **Ingresso**: `id` (`tkt_…`), `code` (8 caracteres, único), `event_id`, `user_id` (nulo para API), `buyer_email`, `channel` ∈ {`web`, `partner`}, `status` ∈ {`pending`, `confirmed`, `declined`, `cancelled`, `refunded`}, `price_cents` (preço vigente na compra), `checked_in_at`.
- Rótulos de status na UI: pendente, confirmado, recusado, cancelado, estornado.
- **Vagas ocupadas** = pendentes + confirmados. **Vagas disponíveis** = lotação − ocupadas; em evento cancelado, 0 (R05).

## 4. Features

### F01 — Fundação, harness e contas
Esqueleto do app, banco, migrações, harness (subir/derrubar/gates), seed e autenticação.
- **Provê**: `scripts/up.sh`, `scripts/down.sh`, `scripts/gates.sh`; banco PostgreSQL com runner de migrações; seed idempotente (organizadores A e B, participante); cadastro/login/logout de participante e login de organizador; sessão por cookie; `currentUser(req)`, `requireOrganizer`, `requireParticipant`; layout HTML e helpers de formatação; configuração (`PARTNER_API_KEY`, `GATEWAY_DELAY_SCALE`); utilitários de teste.
- **Consome**: —
- **Regras**: R13 (participante e visitante fora da área de organizador).

### F02 — Eventos do organizador e inventário
Área do organizador: lista dos próprios eventos, criação, edição, publicação, página de gestão com URL própria e contagem de vagas.
- **Provê**: tabela `events` e tabela `tickets` (esquema); `listOnSale()` (publicados e não cancelados); `availableSeats(event)`/`occupiedSeats(eventId)` (R05); `lockEvent(client, id)` (bloqueio de linha usado por compra, edição e cancelamento); `loadOwnEvent` (posse, R13); página de gestão `/organizer/events/:id` com **pontos de extensão** (`registerManagementSection`) para check-in, painel e cancelamento.
- **Consome**: F01 (banco, sessão, `requireOrganizer`, layout).
- **Regras**: R01, R02, R03 (lotação), R04, R05 (definição), R13.

### F03 — Motor de vendas e gateway simulado
Serviço único de compra usado pelos dois canais e o gateway assíncrono.
- **Provê**: `purchaseTicket({eventId, cardNumber, buyerEmail, userId, channel})` → ingresso `pending` com código único, preço congelado e vaga ocupada, sob bloqueio do evento (R07); erros tipados `InvalidRequest`, `EventNotAvailable`, `SoldOut`; gateway simulado (atraso/decisão pelo final do cartão, `GATEWAY_DELAY_SCALE`) persistido em `gateway_requests`; worker que aplica a resposta só se o ingresso ainda está `pending` (R08, R11); `getTicket(id)`, `ticketsByUser(userId)`.
- **Consome**: F01 (banco, config), F02 (`lockEvent`, `occupiedSeats`, tabelas).
- **Regras**: R03 (preço), R05, R06, R07, R08, R09 (código).

### F04 — Vitrine e "Meus ingressos"
- **Provê**: `/` (vitrine), `/events/:id` (detalhe + compra com cartão), mensagem **Ingressos esgotados**, `/my-tickets` (evento, status em rótulo, código).
- **Consome**: F01 (sessão de participante), F02 (`listOnSale`, `availableSeats`), F03 (`purchaseTicket`, `ticketsByUser`).
- **Regras**: R02, R06, R07, R09.

### F05 — API de parceiros
- **Provê**: `GET /api/partner/events`, `POST /api/partner/events/:id/purchases`, `GET /api/partner/tickets/:id` com o contrato fixo; autenticação `X-Api-Key` (401 `unauthorized`); ordem de erros 422 → 404 → 409.
- **Consome**: F01 (config `PARTNER_API_KEY`, app), F02 (`listOnSale`, `availableSeats`), F03 (`purchaseTicket`, `getTicket`).
- **Regras**: R02, R05, R06, R07.

### F06 — Check-in
- **Provê**: seção de check-in na página de gestão; `checkIn(eventId, code)` com as mensagens de R10 na ordem exata; marca `checked_in_at`.
- **Consome**: F02 (seção da página de gestão, `loadOwnEvent`, status do evento), F03 (ingressos e status vindos do gateway).
- **Regras**: R10, R13.

### F07 — Painel do evento
- **Provê**: seção de painel na página de gestão com Confirmados, Pendentes, Check-ins, Vagas disponíveis, Receita (R$, preço da compra) e Estornados.
- **Consome**: F02 (seção, `availableSeats`), F03 (ingressos com `price_cents` congelado, de ambos os canais).
- **Regras**: R03 (preço), R05, R12.

### F08 — Cancelamento de evento
- **Provê**: botão/rota de cancelamento na página de gestão; transação que marca o evento `cancelled` e, no mesmo commit, `confirmed → refunded` e `pending → cancelled`; bloqueio de edição/publicação de evento cancelado.
- **Consome**: F02 (status, edição, seção de gestão, `lockEvent`), F03 (guarda de resposta tardia do gateway), F04 (vitrine filtra por `listOnSale`), F05 (listagem e 404), F06 (mensagem Evento cancelado), F07 (Estornados, vagas 0, receita).
- **Regras**: R05 (cancelado = 0), R10, R11, R12.

## 5. Grafo de dependências e waves

```mermaid
flowchart LR
  F01 --> F02
  F01 --> F03
  F02 --> F03
  F01 --> F04
  F02 --> F04
  F03 --> F04
  F01 --> F05
  F02 --> F05
  F03 --> F05
  F02 --> F06
  F03 --> F06
  F02 --> F07
  F03 --> F07
  F02 --> F08
  F03 --> F08
  F04 --> F08
  F05 --> F08
  F06 --> F08
  F07 --> F08
```

Seta `A --> B` = B consome o que A provê.

| Wave | Features | Execução |
|---|---|---|
| W1 | F01 | sequencial |
| W2 | F02 | sequencial |
| W3 | F03 | sequencial |
| **W4** | **F04, F05, F06, F07** | **paralela** — uma branch/worktree por feature, integradas por PR |
| W5 | F08 | sequencial |

## 6. Critérios de aceite

Formato: `CA-Fxx-nn` (da feature) e `CX-nn` (cross-feature, um ou mais por aresta do grafo). Cada critério cita as regras que verifica.

### F01 — Fundação, harness e contas
- **CA-F01-01** Em clone limpo, `./scripts/up.sh` sobe o produto em `http://localhost:3000` com a seed carregada, sem outro passo e sem chave de pagamento.
- **CA-F01-02** `./scripts/down.sh` encerra tudo: porta 3000 não responde e nenhum container do projeto fica rodando; subir de novo funciona e a seed roda de novo sem erro.
- **CA-F01-03** `./scripts/gates.sh` roda testes automatizados em container e sai com código 0.
- **CA-F01-04** Participante cria conta (nome, e-mail, senha), entra e sai; e-mail duplicado e campos inválidos são rejeitados.
- **CA-F01-05** Organizadores A e B e o participante da seed entram com as credenciais do README.
- **CA-F01-06** Visitante e participante não acessam `/organizer` (R13): visitante vai para o login, participante recebe 403.
- **CA-F01-07** `AGENTS.md` na raiz tem os comandos e o mapa dos artefatos; `CLAUDE.md`/`GEMINI.md` apontam para ele.

### F02 — Eventos do organizador e inventário
- **CA-F02-01** Organizador cria evento com nome, data/hora, local, lotação ≥ 1 e preço > 0; valores inválidos são rejeitados (R01).
- **CA-F02-02** Data de início no passado é rejeitada ao criar e ao editar (R01).
- **CA-F02-03** Evento nasce rascunho e pode ser publicado; `listOnSale()` só devolve publicados e não cancelados (R02).
- **CA-F02-04** Cada evento tem página de gestão `/organizer/events/:id` onde é editado e publicado (R04).
- **CA-F02-05** Reduzir a lotação abaixo das vagas ocupadas é rejeitado; aumentar é aceito (R03, R05).
- **CA-F02-06** Organizador só vê os próprios eventos na lista; a página de gestão de evento alheio responde 404 sem nenhum dado do evento (R13).

### F03 — Motor de vendas e gateway simulado
- **CA-F03-01** Compra cria ingresso `pending` com código único de 8 caracteres e responde sem esperar o gateway (R06, R09).
- **CA-F03-02** Cartão final 0001 → `confirmed` em 2–5 s; 0002/outros → `declined` em 2–5 s; 0003 → `confirmed` em 30–40 s; 0004 → `declined` em 30–40 s (R08).
- **CA-F03-03** Cartão sem 16 dígitos é rejeitado antes de criar ingresso.
- **CA-F03-04** Pendente ocupa vaga; recusado libera a vaga (R05, R08).
- **CA-F03-05** Sem vaga, `SoldOut`; com 30 compras simultâneas em evento de lotação 5, exatamente 5 sucessos, repetido em várias rodadas (R07).
- **CA-F03-06** Ingresso guarda o preço vigente na compra; mudança de preço só afeta compras seguintes (R03).
- **CA-F03-07** Resposta do gateway para ingresso que não está mais `pending` não altera o status (R11).

### F04 — Vitrine e "Meus ingressos"
- **CA-F04-01** Visitante vê na vitrine só eventos publicados e não cancelados (R02).
- **CA-F04-02** Participante compra com cartão; ingresso aparece pendente em "Meus ingressos" com evento, status e código (R06, R09).
- **CA-F04-03** Sem vaga, a vitrine exibe "Ingressos esgotados" no lugar da compra e em resposta à tentativa (R07).
- **CA-F04-04** Visitante não compra (é levado ao login); cartão inválido mostra erro e não cria ingresso.

### F05 — API de parceiros
- **CA-F05-01** As três rotas sem `X-Api-Key` ou com chave inválida → 401 `{"error":"unauthorized"}`.
- **CA-F05-02** `GET /api/partner/events` devolve só publicados e não cancelados com `id`, `name`, `startsAt`, `priceCents`, `availableSeats` (R02, R05).
- **CA-F05-03** `POST …/purchases` válido → 202 `{ticketId, code, status:"pending"}` (R06).
- **CA-F05-04** Erros na ordem: 422 `invalid_request` → 404 `event_not_available` → 409 `sold_out` (R07).
- **CA-F05-05** `GET /api/partner/tickets/:id` → 200 com `ticketId, code, eventId, status, checkedIn`; inexistente → 404 `ticket_not_found`.

### F06 — Check-in
- **CA-F06-01** Na página de gestão, o código informado gera a mensagem da primeira situação verdadeira de R10: "Ingresso inválido para este evento", "Evento cancelado", "Ingresso não confirmado", "Ingresso já utilizado", "Entrada liberada" (R10).
- **CA-F06-02** Check-in liberado marca o ingresso (`checkedIn: true`) sem mudar o status.
- **CA-F06-03** Organizador não faz check-in em evento de outro organizador (R13).

### F07 — Painel do evento
- **CA-F07-01** Painel mostra Confirmados (inclui check-in), Pendentes, Check-ins, Vagas disponíveis, Receita e Estornados conforme as definições de R12.
- **CA-F07-02** Receita soma o preço vigente em cada compra confirmada (R03, R12).
- **CA-F07-03** Organizador não vê o painel de evento alheio (R13).

### F08 — Cancelamento de evento
- **CA-F08-01** Organizador cancela evento publicado; cancelamento é irreversível: não edita, não republica, não vende (R11).
- **CA-F08-02** Em até 10 s após cancelar, confirmados → `refunded` e pendentes → `cancelled` (R11).
- **CA-F08-03** Resposta do gateway que chega depois do cancelamento não muda o status (R11).
- **CA-F08-04** Rascunho não pode ser cancelado; organizador não cancela evento alheio (R13).

### Critérios cross-feature (um ou mais por aresta)

| ID | Aresta | Critério | Regras |
|---|---|---|---|
| CX-01 | F01→F02 | A área `/organizer` usa a sessão de F01: organizador da seed cria evento; participante logado recebe 403 e visitante é redirecionado ao login ao abrir a página de gestão. | R13 |
| CX-02 | F01→F03 | O gateway simulado roda no modo padrão subido por `up.sh` sem chave de pagamento e confirma compra final 0001 em até 5 s. | R08 |
| CX-03 | F02→F03 | Compra só é aceita para evento publicado (rascunho → `EventNotAvailable`) e respeita a lotação editada em F02; após aumentar a lotação, novas compras são aceitas. | R02, R03, R05 |
| CX-04 | F02→F03 | Lotação não pode ser reduzida abaixo de pendentes + confirmados criados pelo motor de vendas, nem sob compras concorrentes. | R03, R05, R07 |
| CX-05 | F01→F04 | Participante criado pelo cadastro de F01 compra na vitrine e vê o ingresso em "Meus ingressos"; outro participante não vê esse ingresso. | R09 |
| CX-06 | F02→F04 | Evento rascunho não aparece na vitrine; após publicar em F02, aparece com preço e vagas. | R02 |
| CX-07 | F03→F04 | Compra pela vitrine com 0001 aparece pendente e, em até 5 s, confirmada em "Meus ingressos"; com vagas ocupadas por compras da API, a vitrine exibe "Ingressos esgotados". | R06, R07, R08, R09 |
| CX-08 | F01→F05 | A chave de parceiro documentada no README (config de F01) é aceita após `up.sh`; outra chave → 401. | — |
| CX-09 | F02→F05 | Listagem da API reflete publicação e edição de F02: rascunho fora, publicado dentro com `priceCents` e `availableSeats` corretos. | R02, R05 |
| CX-10 | F03→F05 | Compra pela API ocupa vaga no mesmo inventário da vitrine; 30 compras simultâneas em lotação 5 → exatamente 5×202 e 25×409, em duas rodadas; ingresso recusado (0004) libera vaga. | R05, R06, R07, R08 |
| CX-11 | F02→F06 | Check-in roda na página de gestão de F02 e só no evento do próprio organizador; código de ingresso de outro evento → "Ingresso inválido para este evento". | R04, R10, R13 |
| CX-12 | F03→F06 | Ingresso confirmado pelo gateway (vitrine ou API) → "Entrada liberada"; pendente/recusado → "Ingresso não confirmado"; o check-in aparece como `checkedIn: true` na API. | R08, R10 |
| CX-13 | F02→F07 | Painel aparece na página de gestão de F02, com Vagas disponíveis igual à lotação editada menos ocupadas. | R03, R05, R12 |
| CX-14 | F03→F07 | Painel conta vendas da vitrine e da API; após mudar o preço de R$ 100 para R$ 150, receita de 2×100 + 1×150 = R$ 350,00. | R03, R12 |
| CX-15 | F02→F08 | Evento cancelado não pode ser editado nem republicado pela página de gestão (formulário some e POST direto é rejeitado). | R11 |
| CX-16 | F03→F08 | Após cancelar com um ingresso lento (0003) pendente e um confirmado, em até 10 s ficam `cancelled` e `refunded` e continuam assim depois do tempo de resposta do gateway; nova compra → `EventNotAvailable`. | R08, R11 |
| CX-17 | F04→F08 | Evento cancelado sai da vitrine e sua página não aceita compra. | R02, R11 |
| CX-18 | F05→F08 | Evento cancelado sai de `GET /api/partner/events` e compra pela API → 404 `event_not_available`; ingressos consultados pela API mostram `refunded`/`cancelled`. | R02, R11 |
| CX-19 | F06→F08 | Check-in de ingresso de evento cancelado → "Evento cancelado" (ou a mensagem no lugar do campo); código de outro evento continua "Ingresso inválido para este evento". | R10, R11 |
| CX-20 | F07→F08 | Painel de evento cancelado: Confirmados 0, Pendentes 0, Vagas disponíveis 0, Receita R$ 0,00, Estornados = confirmados anteriores. | R05, R12 |

### Rastreabilidade das regras

| Regra | Critérios |
|---|---|
| R01 | CA-F02-01, CA-F02-02 |
| R02 | CA-F02-03, CA-F04-01, CA-F05-02, CX-03, CX-06, CX-09, CX-17, CX-18 |
| R03 | CA-F02-05, CA-F03-06, CA-F07-02, CX-03, CX-04, CX-13, CX-14 |
| R04 | CA-F02-04, CX-11 |
| R05 | CA-F02-05, CA-F03-04, CA-F05-02, CX-03, CX-04, CX-09, CX-10, CX-13, CX-20 |
| R06 | CA-F03-01, CA-F04-02, CA-F05-03, CX-07, CX-10 |
| R07 | CA-F03-05, CA-F04-03, CA-F05-04, CX-04, CX-07, CX-10 |
| R08 | CA-F03-02, CA-F03-04, CX-02, CX-07, CX-10, CX-12, CX-16 |
| R09 | CA-F03-01, CA-F04-02, CX-05, CX-07 |
| R10 | CA-F06-01, CX-11, CX-12, CX-19 |
| R11 | CA-F03-07, CA-F08-01, CA-F08-02, CA-F08-03, CX-15, CX-16, CX-17, CX-18, CX-19 |
| R12 | CA-F07-01, CA-F07-02, CX-13, CX-14, CX-20 |
| R13 | CA-F01-06, CA-F02-06, CA-F06-03, CA-F07-03, CA-F08-04, CX-01, CX-11 |

### Cobertura dos cross-feature nos contratos

| Critério | Contrato que cobre |
|---|---|
| CX-01 | F02 |
| CX-02 | F03 |
| CX-03, CX-04 | F03 |
| CX-05, CX-06, CX-07 | F04 |
| CX-08, CX-09, CX-10 | F05 |
| CX-11, CX-12 | F06 |
| CX-13, CX-14 | F07 |
| CX-15 … CX-20 | F08 |

## 7. Fora de escopo

- Deploy e qualquer ambiente além do local.
- Gateway de pagamento real, e-mail e notificações.
- App mobile e qualidade visual.
- Cadastro de organizador pelo produto (só seed).
- Mais de um ingresso por compra, mapa de assentos, cancelamento ou transferência de ingresso pelo participante.
- Atualização em tempo real (recarregar a página basta).
- Fuso horário configurável: o produto usa `America/Sao_Paulo` (−03:00) fixo.
- Recuperação de senha, edição de perfil, CSRF e rate limiting.
- Despublicar evento ou excluir evento.
