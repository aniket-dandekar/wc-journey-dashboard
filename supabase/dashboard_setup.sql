-- Run ONCE in the tracker's Supabase project: SQL Editor -> New query -> paste -> Run.
-- Creates a login that can only READ the tracker table. The dashboard uses this login, never the secret key.
-- 1) Replace CHOOSE_A_LONG_PASSWORD below with a long random password (letters and digits only) before running.

create role wj_dashboard with login password 'CHOOSE_A_LONG_PASSWORD';

grant usage on schema public to wj_dashboard;
grant select on public.wj_events to wj_dashboard;
grant select on public.wj_checkouts to wj_dashboard;

-- the table has row level security on: allow this login to read every row (read only)
create policy wj_dashboard_read on public.wj_events for select to wj_dashboard using (true);

-- every session of this login is read-only and stops a query after 25 s
alter role wj_dashboard set default_transaction_read_only = on;
alter role wj_dashboard set statement_timeout = '25s';

-- the dashboard filters by time; this index keeps that fast
create index if not exists wj_events_ts on public.wj_events (ts_server);
