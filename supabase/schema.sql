-- Journey tracker v0 (temporary project). One row per sensor event.
-- Rows arrive only through push.php with the service_role key; RLS is on with no policies,
-- so the public (anon) key can read or write nothing.
create table if not exists public.wj_events (
  id          bigint generated always as identity primary key,
  f           text   not null,          -- source file on the server (ev-YYYYMMDD.jsonl)
  ln          int    not null,          -- line in that file (= one beacon)
  ix          int    not null,          -- event index inside the beacon
  ts_server   timestamptz not null,     -- when our server received the beacon (use this for ordering)
  t_client    bigint,                   -- browser clock (diagnostic only)
  vid         text, sid text, pid text, -- visitor, session, page load
  hst         text,                     -- page host
  fr          smallint,                 -- 0 top page, 1 same-site iframe, 2 cross-site iframe
  y           text,                     -- event type: pv url cw net ifl ifr scr ckw cs0 co cos
  u           text,                     -- main URL of the event
  ip_h        text, net_h text,         -- HMAC of IP / network (no raw IP stored)
  ua          text, org text, sfs text, cc text, sv text,
  e           jsonb,                    -- the full raw event
  inv         jsonb,                    -- third-party host inventory of that page (first event of a beacon)
  inserted_at timestamptz not null default now(),
  unique (f, ln, ix)
);
alter table public.wj_events enable row level security;

create index if not exists wj_events_vid_ts on public.wj_events (vid, ts_server);
create index if not exists wj_events_sid on public.wj_events (sid);
create index if not exists wj_events_y_ts on public.wj_events (y, ts_server);
create index if not exists wj_events_tok on public.wj_events ((e->>'tok')) where e ? 'tok';

-- Checkout snapshots: cart token -> visitor (order link: orders carry cart_token as a custom attribute)
create or replace view public.wj_checkouts with (security_invoker = true) as
select ts_server, vid, sid, pid, e->>'tok' as cart_token, (e->>'n')::int as items, e->'a' as cart_attributes
from public.wj_events where y = 'cos';
