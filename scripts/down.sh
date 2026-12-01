#!/usr/bin/env bash
# Derruba tudo que ./scripts/up.sh iniciou. Os dados ficam no volume; a seed é idempotente.
# Para apagar também os dados: ./scripts/down.sh --volumes
set -euo pipefail
cd "$(dirname "$0")/.."
export COMPOSE_PROJECT_NAME="${COMPOSE_PROJECT_NAME:-catraca}"
if [ "${1:-}" = "--volumes" ]; then
  docker compose down --remove-orphans --volumes
else
  docker compose down --remove-orphans
fi
echo "Catraca derrubada."
