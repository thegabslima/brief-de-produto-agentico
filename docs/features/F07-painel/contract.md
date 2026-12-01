# F07 — Contrato

## Pré-requisitos de ambiente
- Produto no ar com `./scripts/up.sh`; `WEB=http://localhost:3000`.
- Jars `a.jar` (organizador A) e `b.jar` (organizador B).
- Compras pela CLI de F03 (`docker compose exec -T app node src/cli/purchase.js $EV <cartão> [email]`), pela vitrine ou pela API quando disponíveis.
- Leitura do painel: `curl -s -b a.jar $WEB/organizer/events/$EV | grep -o 'data-metric="[a-z_]*">[^<]*'`.

## Itens verificáveis

| Item | Como verificar | Esperado |
|---|---|---|
| F07-C01 | Evento novo publicado lotação 2, R$ 100,00; abrir gestão | Painel com Confirmados 0, Pendentes 0, Check-ins 0, Vagas disponíveis 2, Receita R$ 0,00, Estornados 0 |
| F07-C02 | Compra 0001 e compra 0003; ler painel em < 2 s | Pendentes 2, Vagas disponíveis 0 |
| F07-C03 | Após 5 s | Confirmados 1, Pendentes 1, Receita R$ 100,00 |
| F07-C04 | Mudar preço para R$ 150,00 e lotação para 3; comprar 0001; esperar 5 s | Receita R$ 250,00 (100 + 150), Vagas disponíveis 0 |
| F07-C05 | Teste automatizado `dashboard.test.js` "revenue uses price at purchase" (2×100 + 1×150) | Receita R$ 350,00 |
| F07-C06 | Check-in de um confirmado (F06, se presente) ou teste automatizado com `checked_in_at` | Check-ins 1; Confirmados não diminui |
| F07-C07 | Teste automatizado com ingresso `refunded` e `declined` e evento cancelado | Estornados 1, recusado fora de tudo, Vagas 0, Receita só de confirmados |
| F07-C08 | `curl -b b.jar -i $WEB/organizer/events/$EV` | `404`, sem `data-metric` nem nome do evento |
| F07-C09 | `./scripts/gates.sh` | `dashboard.test.js` passa (inclui compras canal partner e web) |

## Mapeamento critério → itens

| Critério (PRD) | Itens |
|---|---|
| CA-F07-01 | F07-C01, F07-C02, F07-C03, F07-C06, F07-C07 |
| CA-F07-02 | F07-C04, F07-C05 |
| CA-F07-03 | F07-C08 |
| CX-13 (F02→F07) | F07-C01, F07-C04 |
| CX-14 (F03→F07) | F07-C03, F07-C04, F07-C05, F07-C09 |
