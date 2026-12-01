# F04 — Contrato

## Pré-requisitos de ambiente
- Produto no ar com `./scripts/up.sh` (modo padrão); `WEB=http://localhost:3000`.
- Jar do organizador A (`a.jar`) e de um participante novo criado por `POST /signup` (`p1.jar`) e de um segundo participante (`p2.jar`).
- Evento publicado `$EV` (lotação 2, R$ 100,00) e um rascunho `$DR`, criados por A.

## Itens verificáveis

| Item | Como verificar | Esperado |
|---|---|---|
| F04-C01 | Visitante `curl -s $WEB/` | Contém o nome de `$EV`, não contém o de `$DR`; `GET /events/$DR` → 404 |
| F04-C02 | Publicar `$DR` e repetir `GET /` | Agora aparece, com preço `R$` e vagas |
| F04-C03 | `curl -b p1.jar -i -d cardNumber=4000000000000001 $WEB/events/$EV/purchase` e `GET /my-tickets` imediatamente | `302 /my-tickets…`; linha com nome do evento, `pendente` e código de 8 caracteres |
| F04-C04 | Recarregar `/my-tickets` até 5 s | Mesmo código com `confirmado` |
| F04-C05 | `GET /my-tickets` com `p2.jar` | Não contém o código de p1 |
| F04-C06 | Ocupar a última vaga de `$EV` (outra compra, web ou CLI/API partner); `GET /events/$EV` com `p1.jar` | Texto "Ingressos esgotados" e nenhum formulário de compra; vitrine mostra "Ingressos esgotados" |
| F04-C07 | `POST /events/$EV/purchase` com o evento cheio | 409 com "Ingressos esgotados"; nenhum ingresso criado |
| F04-C08 | Visitante `POST /events/$EV/purchase` | `302 /login` |
| F04-C09 | `cardNumber=123` | 422 "Número do cartão deve ter 16 dígitos"; nenhum ingresso criado |
| F04-C10 | `./scripts/gates.sh` | `test/storefront.test.js` passa |

## Mapeamento critério → itens

| Critério (PRD) | Itens |
|---|---|
| CA-F04-01 | F04-C01 |
| CA-F04-02 | F04-C03 |
| CA-F04-03 | F04-C06, F04-C07 |
| CA-F04-04 | F04-C08, F04-C09 |
| CX-05 (F01→F04) | F04-C03, F04-C05 |
| CX-06 (F02→F04) | F04-C01, F04-C02 |
| CX-07 (F03→F04) | F04-C03, F04-C04, F04-C06, F04-C10 |
