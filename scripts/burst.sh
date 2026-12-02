#!/usr/bin/env bash
# Rajada de compras simultâneas pela API de parceiros (R07).
# Uso: ./scripts/burst.sh <eventId> [n=30]
set -euo pipefail

EVENT_ID="${1:-}"
COUNT="${2:-30}"
API="${API:-http://localhost:3000}"
KEY="${KEY:-catraca-partner-dev-key}"

if [ -z "$EVENT_ID" ]; then
  echo "Uso: $0 <eventId> [n=30]" >&2
  exit 1
fi

export EVENT_ID API KEY

seq 1 "$COUNT" | xargs -I{} -P "$COUNT" sh -c '
  curl -s -o /dev/null -w "%{http_code}\n" \
    -X POST "$API/api/partner/events/$EVENT_ID/purchases" \
    -H "Content-Type: application/json" \
    -H "X-Api-Key: $KEY" \
    -d "{\"buyerEmail\":\"burst+{}@example.com\",\"cardNumber\":\"4000000000000001\"}"
' | sort | uniq -c
