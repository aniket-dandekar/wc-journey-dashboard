const TZ = "Asia/Kolkata";

export function fmtTime(d: Date | string, withDate = true): string {
  const x = typeof d === "string" ? new Date(d) : d;
  return x.toLocaleString("en-IN", {
    timeZone: TZ,
    ...(withDate ? { day: "2-digit", month: "short" } : {}),
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

export function fmtNum(n: number): string {
  return n.toLocaleString("en-IN");
}

export function pct(part: number, total: number): string {
  if (!total) return "0%";
  const p = (part / total) * 100;
  return (p > 0 && p < 1 ? p.toFixed(1) : Math.round(p).toString()) + "%";
}

export function fmtDur(ms: number): string {
  if (ms < 1000) return `${Math.max(0, Math.round(ms))} ms`;
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${s % 60}s`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

/** Path + query of a URL on our site; full URL elsewhere. */
export function shortUrl(u: string | null | undefined, max = 120): string {
  if (!u) return "";
  let s = u;
  try {
    const x = new URL(u);
    s = /(^|\.)wonderchef\.com$/i.test(x.hostname) ? x.pathname + x.search : x.host + x.pathname + x.search;
  } catch {}
  return s.length > max ? s.slice(0, max - 1) + "…" : s;
}

export function hostOf(u: string | null | undefined): string {
  if (!u) return "";
  try {
    return new URL(u).host;
  } catch {
    return "";
  }
}
