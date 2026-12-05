#!/usr/bin/env bash
# Copy the local synthetic marts (analytics schema) to the hosted demo database.
#
#   ADMIN_URL='postgresql://...'  BI_READER_PASSWORD='...'  deploy/cloud/load_analytics.sh
#
# ADMIN_URL is the hosted project's admin connection (session-mode or direct, not the transaction
# pooler). Keep both values in your own shell: they are not stored in the repo and nobody else
# needs to see them. Needs the local stack up (make up) with the marts built (make transform).
# Rerunnable: it replaces the analytics schema each time.
set -euo pipefail
cd "$(dirname "$0")/../.."
: "${ADMIN_URL:?set ADMIN_URL to the hosted database's admin connection string}"
: "${BI_READER_PASSWORD:?set BI_READER_PASSWORD (the password the Worker will use)}"
set -a; . ./.env; set +a
[ "${DATA_DB_SSLMODE:-}" = "disable" ] || { echo "run against the local database (.env)"; exit 1; }

# Only the marts, no owners or grants from the local database.
docker compose exec -T postgres-data pg_dump -U "$DATA_DB_ADMIN_USER" -d "$DATA_DB_NAME" \
  --schema=analytics --no-owner --no-privileges --clean --if-exists \
  | docker run --rm -i postgres:17 psql -v ON_ERROR_STOP=1 -q "$ADMIN_URL"

docker run --rm -i postgres:17 psql -v ON_ERROR_STOP=1 -q \
  -v bi_reader_password="$BI_READER_PASSWORD" "$ADMIN_URL" < deploy/cloud/roles_cloud.sql
echo "analytics loaded; bi_reader ready."
