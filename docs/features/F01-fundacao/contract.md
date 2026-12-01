# F01 — Contrato

## Pré-requisitos de ambiente
- Linux/macOS (ou WSL) com Docker, Git e bash; `curl`.
- Variáveis: `WEB=http://localhost:3000`.
- Nenhum outro processo na porta 3000.

## Itens verificáveis

| Item | Como verificar | Esperado |
|---|---|---|
| F01-C01 | Clonar o repo numa pasta vazia; `./scripts/up.sh` | Sai com código 0; `curl -s $WEB/health` → `{"ok":true}` |
| F01-C02 | `curl -s -o /dev/null -w '%{http_code}' $WEB/` e `grep -i stripe -r . --include=*.env*` | 200; nenhuma chave de pagamento exigida (gateway simulado padrão) |
| F01-C03 | Login das três contas da seed: `curl -s -i -d 'email=org.a@catraca.dev&password=catraca123' $WEB/login` (idem `org.b@…`, `participante@…`) | `302` com `Set-Cookie: sid=…` para as três |
| F01-C04 | `./scripts/down.sh`; `curl -s $WEB/health`; `docker ps --filter label=com.docker.compose.project=catraca -q` | curl falha (conexão recusada); lista vazia |
| F01-C05 | `./scripts/up.sh` de novo; repetir F01-C03 | Sobe sem erro; logins da seed funcionam |
| F01-C06 | `./scripts/gates.sh; echo $?` | Testes `node --test` executados (contagem > 0), `0` |
| F01-C07 | Cadastro: `curl -s -i -d 'name=Ana&email=ana+<rand>@ex.com&password=segredo1' $WEB/signup` | `302` com cookie `sid`; `GET /` com cookie mostra "Ana" |
| F01-C08 | Cadastro repetido com o mesmo e-mail; cadastro com senha `123` | `422` com "E-mail já cadastrado" / mensagem de senha |
| F01-C09 | Login como organizador A; `POST /logout` com o cookie; depois `GET /organizer` com o mesmo cookie | Sessão encerrada: `302` para `/login` |
| F01-C10 | Visitante `curl -s -i $WEB/organizer` | `302` para `/login` |
| F01-C11 | Participante logado `curl -s -i -b jar $WEB/organizer` | `403` com "Acesso restrito a organizadores" |
| F01-C12 | `cat AGENTS.md CLAUDE.md GEMINI.md` | AGENTS.md tem up/down/gates e mapa de artefatos; CLAUDE.md e GEMINI.md apontam para AGENTS.md |

## Mapeamento critério → itens

| Critério (PRD) | Itens |
|---|---|
| CA-F01-01 | F01-C01, F01-C02, F01-C03 |
| CA-F01-02 | F01-C04, F01-C05 |
| CA-F01-03 | F01-C06 |
| CA-F01-04 | F01-C07, F01-C08, F01-C09 |
| CA-F01-05 | F01-C03 |
| CA-F01-06 | F01-C10, F01-C11 |
| CA-F01-07 | F01-C12 |
