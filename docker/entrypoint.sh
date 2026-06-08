#!/bin/sh
set -eu

mkdir -p /app/data

if [ ! -f /app/data/market-symbols.json ] && [ -f /app/seed/market-symbols.json ]; then
  cp /app/seed/market-symbols.json /app/data/market-symbols.json
fi

exec "$@"
