-- The hosted demo's database holds only the marts (the analytics schema) and one read-only role.
-- Run as the project's admin user, with the password passed as a variable (never stored here):
--   psql -v ON_ERROR_STOP=1 -v bi_reader_password=... -f deploy/cloud/roles_cloud.sql "$ADMIN_URL"
-- Synthetic data only. Nothing goes in `public` (PLAN.md Section 2A, rule 3).

set client_min_messages = warning;

select 'create role bi_reader login'
where not exists (select 1 from pg_roles where rolname = 'bi_reader')
\gexec
alter role bi_reader with login password :'bi_reader_password';
alter role bi_reader set timezone to 'UTC';
alter role bi_reader set default_transaction_read_only to on;
-- Hyperdrive cannot send session settings, so the limits live on the role (as in proxy/src/postgres.ts).
alter role bi_reader set statement_timeout to '30s';
alter role bi_reader set jit to off;

grant usage on schema analytics to bi_reader;
grant select on all tables in schema analytics to bi_reader;
-- The dashboard never reads anything else.
revoke all on schema public from bi_reader;
