#!/usr/bin/env bash
# Gates do projeto: checagem de sintaxe + testes automatizados (node:test) contra
# um Postgres descartável. Não usa portas do host. Uso: ./scripts/gates.sh
set -uo pipefail
cd "$(dirname "$0")/.."
DIR_NAME="$(basename "$PWD" | tr '[:upper:]' '[:lower:]' | tr -c 'a-z0-9\n' '-')"
PROJECT="catraca-gates-${DIR_NAME}"
cleanup() { docker compose -p "$PROJECT" -f compose.test.yml down -v --remove-orphans >/dev/null 2>&1; }
trap cleanup EXIT
docker compose -p "$PROJECT" -f compose.test.yml build tests || exit 1
docker compose -p "$PROJECT" -f compose.test.yml run --rm tests
STATUS=$?
if [ "$STATUS" -eq 0 ]; then echo "GATES: OK"; else echo "GATES: FALHOU ($STATUS)"; fi
exit "$STATUS"
