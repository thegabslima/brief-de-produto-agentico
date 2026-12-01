#!/usr/bin/env bash
# Sobe o produto (banco + app) com a seed carregada. Uso: ./scripts/up.sh
set -euo pipefail
cd "$(dirname "$0")/.."
export COMPOSE_PROJECT_NAME="${COMPOSE_PROJECT_NAME:-catraca}"
docker compose up -d --build --wait
PORT="${CATRACA_PORT:-3000}"
echo ""
echo "Catraca no ar."
echo "  WEB: http://localhost:${PORT}"
echo "  API: http://localhost:${PORT}/api/partner (X-Api-Key: ${PARTNER_API_KEY:-catraca-partner-dev-key})"
