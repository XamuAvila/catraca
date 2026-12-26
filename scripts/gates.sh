#!/usr/bin/env bash
# Roda todos os gates com um Postgres descartável, sem depender da stack no ar.
set -euo pipefail
cd "$(dirname "$0")/.."

npm ci --no-audit --no-fund

container="catraca-gates-$$"
docker run -d --rm --name "$container" -e POSTGRES_PASSWORD=catraca -p 127.0.0.1::5432 postgres:17-alpine >/dev/null
trap 'docker rm -f "$container" >/dev/null' EXIT

until docker exec "$container" pg_isready -h 127.0.0.1 -U postgres >/dev/null 2>&1; do sleep 0.5; done
address="$(docker port "$container" 5432/tcp | head -n 1)"
export TEST_DATABASE_URL="postgres://postgres:catraca@${address}/postgres"

npm run check
