# F08 — Contrato

## Pré-requisitos de ambiente
- Produto no ar com `./scripts/up.sh` (modo padrão); `WEB=API=http://localhost:3000`; `KEY=catraca-partner-dev-key`.
- Jars `a.jar` (organizador A), `b.jar` (organizador B), `p.jar` (participante).
- Evento `$E3` publicado por A (lotação 5, R$ 50,00).

## Itens verificáveis

| Item | Como verificar | Esperado |
|---|---|---|
| F08-C01 | Comprar `$E3` pela API com 0003 (`$T5`) e logo com 0001 (`$T6`, código C6); esperar T6 `confirmed`; `curl -b a.jar -i -X POST $WEB/organizer/events/$E3/cancel` antes de 30 s de T5 | `302`; página de gestão mostra "Cancelado" |
| F08-C02 | Consultar `$T5` e `$T6` pela API em até 10 s | `T6 refunded`, `T5 cancelled` |
| F08-C03 | Consultar `$T5` 45 s após a compra | continua `cancelled` |
| F08-C04 | `GET /` (vitrine) e `GET /api/partner/events` | `$E3` ausente nos dois; `GET /events/$E3` → 404 |
| F08-C05 | Compra de `$E3` pela API | `404 {"error":"event_not_available"}` |
| F08-C06 | `GET /organizer/events/$E3` | sem formulário de edição, sem botões publicar/cancelar |
| F08-C07 | POST direto de edição, publicação e cancelamento em `$E3` | `409`, evento inalterado |
| F08-C08 | `curl -b a.jar -d code=C6 $WEB/organizer/events/$E3/checkin` e a página de gestão | "Evento cancelado" (no resultado e/ou no lugar do campo) |
| F08-C09 | Painel de `$E3` | Confirmados 0, Pendentes 0, Check-ins 0, Vagas disponíveis 0, Receita R$ 0,00, Estornados 1 |
| F08-C10 | Cancelar rascunho de A; `curl -b b.jar -X POST …/$E1/cancel` (evento de A) | rascunho → `409` "Só eventos publicados podem ser cancelados"; B → `404`, evento de A intacto |
| F08-C11 | `./scripts/gates.sh` — `cancellation.test.js` | passa |

## Mapeamento critério → itens

| Critério (PRD) | Itens |
|---|---|
| CA-F08-01 | F08-C01, F08-C05, F08-C06, F08-C07 |
| CA-F08-02 | F08-C02 |
| CA-F08-03 | F08-C03, F08-C11 |
| CA-F08-04 | F08-C10 |
| CX-15 (F02→F08) | F08-C06, F08-C07 |
| CX-16 (F03→F08) | F08-C02, F08-C03, F08-C05 |
| CX-17 (F04→F08) | F08-C04 |
| CX-18 (F05→F08) | F08-C02, F08-C04, F08-C05 |
| CX-19 (F06→F08) | F08-C08, F08-C11 |
| CX-20 (F07→F08) | F08-C09 |
