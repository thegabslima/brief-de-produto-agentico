# F02 — Contrato

## Pré-requisitos de ambiente
- Produto no ar com `./scripts/up.sh`; `WEB=http://localhost:3000`.
- Cookies por conta: `curl -c a.jar -d 'email=org.a@catraca.dev&password=catraca123' $WEB/login` (idem `b.jar` para `org.b@catraca.dev`, `p.jar` para `participante@catraca.dev`).
- `FUT` = data no mês seguinte no formato `YYYY-MM-DDTHH:MM`; `PAST` = ontem.

## Itens verificáveis

| Item | Como verificar | Esperado |
|---|---|---|
| F02-C01 | `curl -b a.jar -i -d "name=E1&startsAt=$FUT&venue=Bar&capacity=2&price=100,00" $WEB/organizer/events` | `302` para `/organizer/events/evt_…`; página mostra status Rascunho |
| F02-C02 | Mesmo POST com `capacity=0`, `price=0`, `name=` vazio | `422` com mensagens de erro; nenhum evento criado |
| F02-C03 | POST de criação com `startsAt=$PAST` | `422` "A data de início precisa estar no futuro" |
| F02-C04 | Editar evento existente com `startsAt=$PAST` (`POST /organizer/events/:id`) | `422`, mesma mensagem; dados não mudam |
| F02-C05 | Como visitante `curl -s $WEB/` (após F04) ou teste automatizado `listOnSale` | Rascunho ausente (teste `events.test.js` "draft is not on sale") |
| F02-C06 | `POST /organizer/events/:id/publish`; teste `listOnSale` | Status Publicado; evento passa a constar em `listOnSale` |
| F02-C07 | `GET /organizer/events/:id` como A | 200 com formulário de edição, botão publicar (se rascunho) e seções |
| F02-C08 | Teste automatizado "capacity below occupied is rejected": evento lotação 2 com 2 ingressos pendente/confirmado; editar para 1 | `422` "A lotação não pode ser menor que as vagas ocupadas (2)"; editar para 3 → `302` |
| F02-C09 | `GET /organizer` como B | Lista não contém E1 |
| F02-C10 | `GET /organizer/events/<id de A>` como B; também `POST` de edição e publicação | `404` "Evento não encontrado"; corpo não contém o nome do evento |
| F02-C11 | `GET /organizer/events/<id>` como participante (`p.jar`) e como visitante | `403` / `302 /login`, sem o nome do evento |
| F02-C12 | `./scripts/gates.sh` | testes de `test/events.test.js` passam |

## Mapeamento critério → itens

| Critério (PRD) | Itens |
|---|---|
| CA-F02-01 | F02-C01, F02-C02 |
| CA-F02-02 | F02-C03, F02-C04 |
| CA-F02-03 | F02-C05, F02-C06, F02-C12 |
| CA-F02-04 | F02-C07 |
| CA-F02-05 | F02-C08, F02-C12 |
| CA-F02-06 | F02-C09, F02-C10 |
| CX-01 (F01→F02) | F02-C01, F02-C11 |
