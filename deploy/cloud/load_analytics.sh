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
: "${ADMIN_URL:?set ADMIN_URL to the admin connection string of the hosted database}"
: "${BI_READER_PASSWORD:?set BI_READER_PASSWORD (the password the Worker will use)}"
set -a; . ./.env; set +a
[ "${DATA_DB_SSLMODE:-}" = "disable" ] || { echo "run against the local database (.env)"; exit 1; }

local_psql() { docker compose exec -T postgres-data psql -U "$DATA_DB_ADMIN_USER" -d "$DATA_DB_NAME" -v ON_ERROR_STOP=1 -q "$@"; }
remote_psql() { docker run --rm -i postgres:17 psql -v ON_ERROR_STOP=1 -q "$ADMIN_URL" "$@"; }

# A few marts are views over the intermediate schema, which is not hosted. Their rows are copied
# as ordinary tables: first into a scratch schema locally, then moved into analytics there.
views=$(local_psql -At -c "select table_name from information_schema.views where table_schema = 'analytics' order by 1")
local_psql -c "drop schema if exists load_export cascade; create schema load_export"
exclude=()
for v in $views; do
  local_psql -c "create table load_export.$v as select * from analytics.$v"
  exclude+=(--exclude-table "analytics.$v")
done

dump() { docker compose exec -T postgres-data pg_dump -U "$DATA_DB_ADMIN_USER" -d "$DATA_DB_NAME" \
  --no-owner --no-privileges --clean --if-exists "$@"; }

# The marts that are tables, then the copied views; no owners or grants from the local database.
dump --schema=analytics ${exclude[@]+"${exclude[@]}"} | remote_psql
dump --schema=load_export | remote_psql
for v in $views; do echo "alter table load_export.$v set schema analytics;"; done | remote_psql
echo "drop schema load_export;" | remote_psql
local_psql -c "drop schema load_export cascade"

docker run --rm -i postgres:17 psql -v ON_ERROR_STOP=1 -q \
  -v bi_reader_password="$BI_READER_PASSWORD" "$ADMIN_URL" < deploy/cloud/roles_cloud.sql
echo "analytics loaded; bi_reader ready."
