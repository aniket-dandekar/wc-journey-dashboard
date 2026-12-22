import "server-only";
import type postgres from "postgres";
import { db } from "./db";
import type { Filters } from "./filters";
import { netCase, pubCase, landingCase, INJECTOR_RX, CLICK_RX, OWN_SOURCES } from "./classify";

/* ------------------------------------------------------------------ */
/* One summary row per session, built from the events in the range.   */
/* ------------------------------------------------------------------ */

const SESSION_CTE = `
pp as (select $3::text[] as own, $4::text as net, $5::text as src, $6::text as actor, $7::text as q, $8::text as qlike),
ev as (
  select id, y, fr, u, e, ts_server, sid, vid,
    case when jsonb_typeof(e->'tg') = 'object' then e->'tg' end as tg,
    case when jsonb_typeof(e->'rq') = 'array' then e->'rq'
         when jsonb_typeof(e->'prev'->'rq') = 'array' then e->'prev'->'rq' end as rq
  from public.wj_events
  where ts_server >= $1 and ts_server < $2 and sid <> '' and sid <> 'TEST'
),
s0 as (
  select sid, min(vid) as vid, min(ts_server) as t0, max(ts_server) as t1, count(*)::int as n_ev,
    (array_agg(u order by ts_server, id) filter (where y = 'pv' and fr = 0 and e->>'ns' = '1'))[1] as landing,
    (array_agg(tg order by ts_server, id) filter (where y = 'pv' and fr = 0 and e->>'ns' = '1'))[1] as landing_tg,
    (array_agg(e->>'r' order by ts_server, id) filter (where y = 'pv' and fr = 0 and e->>'ns' = '1'))[1] as landing_ref,
    coalesce(bool_or(e->>'mob' = '1'), false) as mob,
    count(*) filter (where y = 'ckw')::int as n_wipe,
    count(*) filter (where y in ('ifr', 'ifl') or (y = 'pv' and fr > 0))::int as n_frame,
    count(*) filter (where y in ('net', 'scr') and (u ~* '${INJECTOR_RX}' or (u ~* 'failed\\.js' and u !~* 'id=undefined')))::int as n_injector,
    count(*) filter (where y = 'net' and u ~* '${CLICK_RX}')::int as n_click,
    count(*) filter (where y = 'cw' and e->>'act' = '1')::int as n_cartw,
    coalesce(bool_or(y in ('co', 'cos')), false) as checkout,
    (array_agg(e->'a' order by ts_server desc, id desc) filter (where y = 'cos'))[1] as co_attrs,
    (array_agg(e->>'tok' order by ts_server desc, id desc) filter (where y = 'cos'))[1] as cart_token,
    (array_agg(e->>'tok' order by ts_server, id) filter (where y = 'cs0'))[1] as start_token,
    (array_agg(tg order by ts_server desc, id desc) filter (where tg is not null and y = 'pv' and fr > 0))[1] as frame_tg,
    array_remove(array_agg(distinct case when y in ('net', 'scr') and not (u ~* 'failed\\.js' and u ~* 'id=undefined')
        then lower(substring(u from '^https?://([^/:?#]+)')) end), null) as actors
  from ev group by sid
),
-- tags on the top page, each compared with the tags seen just before it in the same session
tagev as (
  select sid, ts_server, id, y, e, tg, lag(tg) over (partition by sid order by ts_server, id) as ptg
  from ev where tg is not null and fr = 0 and y in ('pv', 'url')
),
-- a rewrite = tags ADDED or CHANGED (not just removed) without a real arrival:
-- not the landing, not back/forward, and not a page reached from another site (a genuine new ad or link click)
rw as (
  select sid, count(*)::int as n_rewrite, (array_agg(tg order by ts_server desc, id desc))[1] as rw_tg
  from tagev
  where not (y = 'pv' and e->>'ns' = '1')
    and coalesce(e->>'nt', '') <> 'back_forward'
    and not (y = 'pv' and coalesce(e->>'r', '') <> '' and e->>'r' !~* '^https?://([^/]*\.)?wonderchef\.com')
    and (ptg is null or not (tg <@ ptg))
  group by sid
),
-- outside hosts with requests in the 10 s before a suspicious event (sensor s0.2+)
sus as (
  select sid, array_agg(distinct lower(substring(x->>2 from '^https?://([^/:?#]+)'))) as suspects
  from ev cross join lateral jsonb_array_elements(rq) x
  where rq is not null group by sid
),
s1 as (
  select s0.*, coalesce(rw.n_rewrite, 0) as n_rewrite, coalesce(frame_tg, rw.rw_tg) as injected_tg,
    coalesce(sus.suspects, '{}') as suspects
  from s0 left join rw using (sid) left join sus using (sid)
),
s as (
  select s1.*,
    ${landingCase("landing", "landing_tg", "landing_ref")} as source,
    ${netCase("injected_tg")} as injected_net,
    ${pubCase("injected_tg")} as injected_pub,
    ${netCase("co_attrs")} as checkout_net,
    ${pubCase("co_attrs")} as checkout_pub,
    (n_wipe + n_rewrite + n_frame + n_injector + n_cartw) > 0 as injected
  from s1
),
sx as (
  select s.*,
    (checkout and checkout_net is not null and checkout_net <> all($3::text[])
      and checkout_net is distinct from source) as hijack
  from s
)`;

export type SessionRow = {
  sid: string; vid: string; t0: Date; t1: Date; n_ev: number;
  landing: string | null; landing_ref: string | null; source: string; mob: boolean;
  n_wipe: number; n_rewrite: number; n_frame: number; n_injector: number; n_click: number; n_cartw: number;
  injected: boolean; injected_net: string | null; injected_pub: string | null;
  checkout: boolean; cart_token: string | null; checkout_net: string | null; checkout_pub: string | null;
  hijack: boolean; actors: string[]; suspects: string[];
};

function where(f: Filters): string {
  // built only from fixed fragments; user values go in as parameters $4…$8
  const w: string[] = [];
  const flag: Record<string, string> = {
    any: "injected", wipe: "n_wipe > 0", rewrite: "n_rewrite > 0", frame: "n_frame > 0",
    injector: "n_injector > 0", click: "n_click > 0", checkout: "checkout", hijack: "hijack", clean: "not injected",
  };
  if (flag[f.flag]) w.push(flag[f.flag]);
  if (f.net) w.push("(injected_net = $4 or checkout_net = $4)");
  if (f.src) w.push("source = $5");
  if (f.actor) w.push("($6 = any(actors) or $6 = any(suspects))");
  if (f.device === "mobile") w.push("mob");
  if (f.device === "desktop") w.push("not mob");
  if (f.q) w.push("(sid = $7 or vid = $7 or cart_token = $7 or start_token = $7 or landing ilike $8)");
  return w.length ? "where " + w.join(" and ") : "";
}

function params(f: Filters) {
  return [f.from, f.to, OWN_SOURCES, f.net, f.src, f.actor.toLowerCase(), f.q, `%${f.q}%`];
}

async function run<T>(sql: postgres.Sql, text: string, f: Filters): Promise<T[]> {
  return (await sql.unsafe(text, params(f) as never[])) as unknown as T[];
}

/* ------------------------------------------------------------------ */

export type Overview = {
  sessions: number; injected: number; wipe: number; rewrite: number; frame: number; injector: number;
  click: number; checkouts: number; checkoutsInjected: number; hijack: number; visitors: number; mobile: number;
};

export async function getOverview(f: Filters) {
  const sql = await db();
  const w = where(f);
  const [kpi] = await run<Overview>(sql, `with ${SESSION_CTE}
    select count(*)::int as sessions, count(*) filter (where injected)::int as injected,
      count(*) filter (where n_wipe > 0)::int as wipe, count(*) filter (where n_rewrite > 0)::int as rewrite,
      count(*) filter (where n_frame > 0)::int as frame, count(*) filter (where n_injector > 0)::int as injector,
      count(*) filter (where n_click > 0)::int as click, count(*) filter (where checkout)::int as checkouts,
      count(*) filter (where checkout and injected)::int as "checkoutsInjected",
      count(*) filter (where hijack)::int as hijack, count(distinct vid)::int as visitors,
      count(*) filter (where mob)::int as mobile
    from sx ${w}`, f);

  const spanH = (f.to.getTime() - f.from.getTime()) / 3600e3;
  const unit = spanH > 72 ? "day" : "hour";
  const series = await run<{ b: string; sessions: number; injected: number; checkouts: number }>(sql, `with ${SESSION_CTE}
    select to_char(date_trunc('${unit}', t0 at time zone 'Asia/Kolkata'), 'YYYY-MM-DD"T"HH24:MI') as b, count(*)::int as sessions,
      count(*) filter (where injected)::int as injected, count(*) filter (where checkout)::int as checkouts
    from sx ${w} group by 1 order by 1`, f);

  const byNet = await run<{ net: string; pub: string | null; sessions: number; checkouts: number; hijacks: number }>(sql, `with ${SESSION_CTE}
    select injected_net as net, injected_pub as pub, count(*)::int as sessions,
      count(*) filter (where checkout)::int as checkouts, count(*) filter (where hijack)::int as hijacks
    from sx ${w ? w + " and" : "where"} injected and injected_net is not null
    group by 1, 2 order by 3 desc limit 25`, f);

  const actors = await run<{ actor: string; sessions: number; wipes: number; checkouts: number }>(sql, `with ${SESSION_CTE}
    select a as actor, count(*)::int as sessions, count(*) filter (where n_wipe > 0)::int as wipes,
      count(*) filter (where checkout)::int as checkouts
    from sx cross join lateral unnest(actors) a ${w} group by 1 order by 2 desc limit 25`, f);

  const sources = await run<{ source: string; sessions: number; injected: number; checkouts: number; hijacks: number }>(sql, `with ${SESSION_CTE}
    select source, count(*)::int as sessions, count(*) filter (where injected)::int as injected,
      count(*) filter (where checkout)::int as checkouts, count(*) filter (where hijack)::int as hijacks
    from sx ${w} group by 1 order by 2 desc limit 20`, f);

  const suspects = await run<{ host: string; sessions: number; rewrites: number; wipes: number }>(sql, `with ${SESSION_CTE}
    select h as host, count(*)::int as sessions, count(*) filter (where n_rewrite > 0)::int as rewrites,
      count(*) filter (where n_wipe > 0)::int as wipes
    from sx cross join lateral unnest(suspects) h ${w} group by 1 order by 2 desc limit 25`, f);

  // sensor s0.3+: the script URLs on the call stack when the page was sent to a tagged URL (Navigation API)
  const navScripts = await run<{ script: string; network: string; sessions: number; events: number }>(sql, `with ${SESSION_CTE},
    nv as (
      select n.sid, n.id, case when jsonb_typeof(n.e->'tg') = 'object' then n.e->'tg' end as tg, x.s as script
      from public.wj_events n cross join lateral jsonb_array_elements_text(case when jsonb_typeof(n.e->'s') = 'array' then n.e->'s' else '[]'::jsonb end) x(s)
      where n.y = 'nav' and n.ts_server >= $1 and n.ts_server < $2
        and lower(substring(x.s from '^https?://([^/:?#]+)')) !~ '(^|\\.)wonderchef\\.com$'
    )
    select regexp_replace(script, '[?#].*$', '') as script, ${netCase("tg")} as network,
      count(distinct nv.sid)::int as sessions, count(distinct nv.id)::int as events
    from nv join sx using (sid) ${w} group by 1, 2 order by 3 desc limit 30`, f);

  return { kpi, series, unit, byNet, actors, sources, suspects, navScripts };
}

export const PAGE_SIZE = 50;

export async function getSessions(f: Filters, onlyCheckouts = false) {
  const sql = await db();
  let w = where(f);
  if (onlyCheckouts) w = w ? w + " and checkout" : "where checkout";
  const rows = await run<SessionRow & { total: number }>(sql, `with ${SESSION_CTE}
    select sid, vid, t0, t1, n_ev, landing, landing_ref, source, mob, n_wipe, n_rewrite, n_frame, n_injector, n_click,
      n_cartw, injected, injected_net, injected_pub, checkout, cart_token, checkout_net, checkout_pub, hijack, actors, suspects,
      count(*) over ()::int as total
    from sx ${w} order by t0 desc limit ${PAGE_SIZE} offset ${(f.page - 1) * PAGE_SIZE}`, f);
  return { rows, total: rows[0]?.total ?? 0 };
}

/** Options for the filter dropdowns (what exists in the range). */
export async function getFacets(f: Filters) {
  const sql = await db();
  const [r] = await run<{ nets: string[]; sources: string[]; actors: string[] }>(sql, `with ${SESSION_CTE}
    select
      coalesce((select array_agg(distinct n order by n) from (select injected_net n from sx union select checkout_net from sx) z where n is not null), '{}') as nets,
      coalesce((select array_agg(distinct source order by source) from sx), '{}') as sources,
      coalesce((select array_agg(distinct a order by a) from (select unnest(actors) a from sx union select unnest(suspects) from sx) z), '{}') as actors`, f);
  return r ?? { nets: [], sources: [], actors: [] };
}

/** Everything for an export (no paging; capped). */
export async function getSessionsAll(f: Filters, onlyCheckouts: boolean) {
  const sql = await db();
  let w = where(f);
  if (onlyCheckouts) w = w ? w + " and checkout" : "where checkout";
  return run<SessionRow>(sql, `with ${SESSION_CTE}
    select sid, vid, t0, t1, n_ev, landing, landing_ref, source, mob, n_wipe, n_rewrite, n_frame, n_injector, n_click,
      n_cartw, injected, injected_net, injected_pub, checkout, cart_token, checkout_net, checkout_pub, hijack, actors, suspects
    from sx ${w} order by t0 desc limit 20000`, f);
}

/* ------------------------------------------------------------------ */
/* One session: every stored event in order.                          */
/* ------------------------------------------------------------------ */

export type EventRow = {
  id: string; ts_server: Date; t_client: string | null; y: string; fr: number; u: string | null;
  pid: string; org: string; ua: string; cc: string; sv: string; e: Record<string, unknown>; inv: string[] | null;
};

export async function getSession(sid: string) {
  const sql = await db();
  const events = (await sql`
    select id::text, ts_server, t_client::text, y, fr, u, pid, org, ua, cc, sv, e, inv
    from public.wj_events where sid = ${sid} order by ts_server, f, ln, ix limit 2000`) as unknown as EventRow[];
  if (!events.length) return null;
  const vid = (await sql`select vid from public.wj_events where sid = ${sid} limit 1`)[0]?.vid as string;
  const others = (await sql`
    select sid, min(ts_server) as t0, count(*)::int as n, bool_or(y = 'cos') as checkout, bool_or(y = 'ckw') as wipe
    from public.wj_events where vid = ${vid} and sid <> ${sid} group by sid order by 2 desc limit 30`) as unknown as
    { sid: string; t0: Date; n: number; checkout: boolean; wipe: boolean }[];
  return { sid, vid, events, others };
}

/* ------------------------------------------------------------------ */
/* Overview: orders first (webhook wj_orders joined to tracked visits) */
/* ------------------------------------------------------------------ */

/** Hosts we know write tags, mint clicks or stuff cookies. */
const INJECTOR_HOSTS = `xpdgremote|adzartz|retagdad|fuarden|dspcdn|clixrift|tracktiksolu|o18a|gotrackier|vcommission`;

export type OrderRow = {
  order_id: string; name: string; created_at: Date; total: number; cancelled: boolean;
  tag_net: string | null; tag_pub: string | null; sid: string | null;
  injected_net: string | null; injected_pub: string | null; by: string | null; signs: boolean;
};

export type InjectorRow = { net: string; pub: string | null; by: string | null; visits: number; checkouts: number; orders: number };

export async function getOrderOverview(f: Filters) {
  const sql = await db();
  // the order's own tags: Razorpay's checkout tag (rzp_3p_utm) first, then the order UTM
  const rzp = (k: string) => `nullif(substring(o.attrs->>'rzp_3p_utm' from '${k}:([^|]+)'), '')`;
  const rzpObj = `jsonb_strip_nulls(jsonb_build_object('utm_source', ${rzp("utm_source")}, 'utm_medium', ${rzp("utm_medium")}, 'utm_campaign', ${rzp("utm_campaign")}))`;
  const own = `$3::text[]`;
  // exact: the script on the call stack when the page was switched (tracker s0.3); else the tag-writing host seen in the visit, marked "(seen)"
  const byExpr = `coalesce(
      (select regexp_replace(lower(substring(x from '^https?://([^/:?#]+)')), '^(static-cdn|www|engage|rtb)\\.', '')
         from public.wj_events n cross join lateral jsonb_array_elements_text(case when jsonb_typeof(n.e->'s') = 'array' then n.e->'s' else '[]'::jsonb end) x
         where n.sid = sx.sid and n.y = 'nav' and x ~* '${INJECTOR_HOSTS}' limit 1),
      (select h || ' (seen)' from unnest(array['xpdgremote.com', 'adzartz.com', 'retagdad.com', 'fuarden.pro']) with ordinality as p(h, i)
         where exists (select 1 from unnest(sx.actors) a where a like '%' || p.h) order by p.i limit 1))`;

  const orders = await run<OrderRow>(sql, `with ${SESSION_CTE},
    o as (
      select o.order_id::text, o.name, o.created_at, o.total::float8 as total, o.cancelled_at is not null as cancelled, o.attrs, j.sid
      from public.wj_orders o left join public.wj_order_journeys j using (order_id)
      where o.created_at >= $1 and o.created_at < $2
    ),
    t as (
      select o.*, ${netCase(rzpObj)} as rzp_net, ${pubCase(rzpObj)} as rzp_pub, ${netCase("o.attrs")} as utm_net, ${pubCase("o.attrs")} as utm_pub from o
    )
    select t.order_id, t.name, t.created_at, t.total, t.cancelled, t.sid,
      case when rzp_net is not null and rzp_net <> all(${own}) and rzp_net !~ '^Other' then rzp_net
           when utm_net is not null and utm_net <> all(${own}) and utm_net !~ '^Other' then utm_net end as tag_net,
      case when rzp_net is not null and rzp_net <> all(${own}) and rzp_net !~ '^Other' then rzp_pub
           when utm_net is not null and utm_net <> all(${own}) and utm_net !~ '^Other' then utm_pub end as tag_pub,
      sx.injected_net, sx.injected_pub, coalesce(sx.injected, false) as signs,
      case when sx.sid is not null then ${byExpr} end as by
    from t left join sx on sx.sid = t.sid
    order by t.created_at desc`, f);

  const injectors = await run<InjectorRow>(sql, `with ${SESSION_CTE},
    k as (
      select sx.sid, sx.injected_net as net, sx.injected_pub as pub, sx.checkout, ${byExpr} as by,
        exists (select 1 from public.wj_order_journeys j where j.sid = sx.sid) as ordered
      from sx where injected_net is not null and injected_net <> all($3::text[]) and injected_net !~ '^Other'
    )
    select net, pub, by, count(*)::int as visits, count(*) filter (where checkout)::int as checkouts,
      count(*) filter (where ordered)::int as orders
    from k group by 1, 2, 3 order by 4 desc limit 10`, f);

  const [v] = await run<{ visits: number; injected: number }>(sql, `with ${SESSION_CTE}
    select count(*)::int as visits, count(*) filter (where injected_net is not null and injected_net <> all($3::text[]) and injected_net !~ '^Other')::int as injected from sx`, f);

  return { orders, injectors, visits: v?.visits ?? 0, injectedVisits: v?.injected ?? 0 };
}
