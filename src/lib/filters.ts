import { connection } from "next/server";

/** Filters shared by every page; all of them live in the URL (?range=24h&flag=wipe&net=VCommission…). */
export type SP = Record<string, string | string[] | undefined>;

export const RANGES = [
  { id: "1h", label: "Last hour", ms: 3600e3 },
  { id: "6h", label: "6 hours", ms: 6 * 3600e3 },
  { id: "24h", label: "24 hours", ms: 24 * 3600e3 },
  { id: "today", label: "Today (IST)", ms: 0 },
  { id: "7d", label: "7 days", ms: 7 * 24 * 3600e3 },
  { id: "14d", label: "14 days", ms: 14 * 24 * 3600e3 },
] as const;

export const FLAGS = [
  { id: "any", label: "Any injection sign" },
  { id: "wipe", label: "Cookie wipe" },
  { id: "rewrite", label: "Tags rewritten / forced" },
  { id: "frame", label: "Site in a hidden frame" },
  { id: "injector", label: "Injector server call" },
  { id: "click", label: "Click minted on our site" },
  { id: "checkout", label: "Reached checkout" },
  { id: "hijack", label: "Checkout tag ≠ landing" },
  { id: "clean", label: "No signs (clean)" },
] as const;

export type Filters = {
  range: string;
  from: Date;
  to: Date;
  flag: string;
  net: string; // network named by injected / checkout tags
  src: string; // landing source
  actor: string; // injector host
  device: string; // mobile | desktop
  q: string; // session / visitor / cart token / URL text
  page: number;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

function istMidnight(now: Date): Date {
  const ist = new Date(now.getTime() + 5.5 * 3600e3);
  ist.setUTCHours(0, 0, 0, 0);
  return new Date(ist.getTime() - 5.5 * 3600e3);
}

/** "2026-12-21T23:45" typed in IST → Date */
function parseIst(s: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(s)) return null;
  const d = new Date((s.length === 10 ? s + "T00:00" : s) + ":00+05:30");
  return isNaN(d.getTime()) ? null : d;
}

export function readFilters(sp: SP): Filters {
  const now = new Date();
  let range = one(sp.range) || "24h";
  let from: Date, to: Date = now;
  const cf = parseIst(one(sp.from)), ct = parseIst(one(sp.to));
  if (range === "custom" && cf) {
    from = cf;
    to = ct ?? now;
  } else {
    const r = RANGES.find((x) => x.id === range) ?? RANGES[2];
    range = r.id;
    from = r.id === "today" ? istMidnight(now) : new Date(now.getTime() - r.ms);
  }
  const page = Math.max(1, parseInt(one(sp.page) || "1", 10) || 1);
  return {
    range, from, to, page,
    flag: one(sp.flag), net: one(sp.net), src: one(sp.src), actor: one(sp.actor),
    device: one(sp.device), q: one(sp.q).trim().slice(0, 200),
  };
}

/** Build a link that keeps the current filters and changes some. */
export function withParams(base: string, f: Filters, change: Record<string, string | number | null>): string {
  const p = new URLSearchParams();
  const cur: Record<string, string> = {
    range: f.range === "24h" ? "" : f.range,
    flag: f.flag, net: f.net, src: f.src, actor: f.actor, device: f.device, q: f.q,
    page: f.page > 1 ? String(f.page) : "",
  };
  if (f.range === "custom") {
    cur.from = toIstInput(f.from);
    cur.to = toIstInput(f.to);
  }
  for (const [k, v] of Object.entries({ ...cur, ...change })) if (v !== null && v !== "" && v !== undefined) p.set(k, String(v));
  const s = p.toString();
  return s ? `${base}?${s}` : base;
}

export function toIstInput(d: Date): string {
  return new Date(d.getTime() + 5.5 * 3600e3).toISOString().slice(0, 16);
}

/** Read filters inside a request (the clock is read only after the request is known). */
export async function filtersFrom(sp: Promise<SP> | SP): Promise<Filters> {
  const v = await sp;
  await connection();
  return readFilters(v);
}
