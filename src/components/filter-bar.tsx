import Link from "next/link";
import { AutoSubmit } from "./auto-submit";
import { FLAGS, RANGES, toIstInput, withParams, type Filters } from "@/lib/filters";
import { fmtTime } from "@/lib/format";

type Facets = { nets: string[]; sources: string[]; actors: string[] };

export function FilterBar({ base, f, facets, show = ["flag", "net", "src", "actor", "device", "q"] }: { base: string; f: Filters; facets: Facets; show?: string[] }) {
  const sel = (name: keyof Filters, label: string, opts: { v: string; l: string }[]) =>
    show.includes(name) && (
      <label className="flex flex-col gap-1 text-[11px] font-medium text-muted">
        {label}
        <select name={name} defaultValue={String(f[name] ?? "")} className="min-w-36">
          <option value="">All</option>
          {opts.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
        </select>
      </label>
    );
  const active = [f.flag, f.net, f.src, f.actor, f.device, f.q].some(Boolean);
  return (
    <div className="card mb-4 p-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {RANGES.map((r) => (
          <Link
            key={r.id}
            href={withParams(base, f, { range: r.id, from: null, to: null, page: null })}
            className={`rounded-full px-3 py-1 text-[12px] font-medium ${f.range === r.id ? "bg-ink text-bg" : "text-muted hover:bg-line/60 hover:text-ink"}`}
          >
            {r.label}
          </Link>
        ))}
        <details className="relative">
          <summary className={`cursor-pointer list-none rounded-full px-3 py-1 text-[12px] font-medium ${f.range === "custom" ? "bg-ink text-bg" : "text-muted hover:bg-line/60 hover:text-ink"}`}>
            Custom…
          </summary>
          <form method="get" action={base} className="card absolute left-0 z-30 mt-2 flex flex-wrap items-end gap-2 p-3 shadow-lg">
            <input type="hidden" name="range" value="custom" />
            {(["flag", "net", "src", "actor", "device", "q"] as const).map((k) => f[k] ? <input key={k} type="hidden" name={k} value={f[k]} /> : null)}
            <label className="flex flex-col gap-1 text-[11px] text-muted">From (IST)<input type="datetime-local" name="from" defaultValue={toIstInput(f.from)} /></label>
            <label className="flex flex-col gap-1 text-[11px] text-muted">To (IST)<input type="datetime-local" name="to" defaultValue={toIstInput(f.to)} /></label>
            <button className="rounded-lg bg-ink px-3 py-1.5 text-[12px] font-medium text-bg">Apply</button>
          </form>
        </details>
        <span className="ml-auto text-[12px] text-faint tnum">{fmtTime(f.from)} → {fmtTime(f.to)} IST</span>
      </div>
      {show.length > 0 && <form method="get" action={base} className="mt-3 flex flex-wrap items-end gap-2 border-t border-line pt-3">
        <AutoSubmit />
        {f.range !== "24h" && <input type="hidden" name="range" value={f.range} />}
        {f.range === "custom" && <><input type="hidden" name="from" value={toIstInput(f.from)} /><input type="hidden" name="to" value={toIstInput(f.to)} /></>}
        {sel("flag", "Signal", FLAGS.map((x) => ({ v: x.id, l: x.label })))}
        {sel("net", "Network in tags", facets.nets.map((n) => ({ v: n, l: n })))}
        {sel("src", "Landing source", facets.sources.map((n) => ({ v: n, l: n })))}
        {sel("actor", "Script / server", facets.actors.map((n) => ({ v: n, l: n })))}
        {sel("device", "Device", [{ v: "mobile", l: "Mobile" }, { v: "desktop", l: "Desktop" }])}
        {show.includes("q") && (
          <label className="flex flex-col gap-1 text-[11px] font-medium text-muted">
            Search
            <input name="q" defaultValue={f.q} placeholder="Session, visitor, cart token or URL" className="w-64" />
          </label>
        )}
        <button className="rounded-lg border border-line px-3 py-1.5 text-[12px] font-medium hover:border-accent">Apply</button>
        {active && <Link href={withParams(base, f, { flag: null, net: null, src: null, actor: null, device: null, q: null, page: null })} className="px-2 py-1.5 text-[12px] text-muted underline-offset-2 hover:underline">Clear filters</Link>}
      </form>}
    </div>
  );
}
