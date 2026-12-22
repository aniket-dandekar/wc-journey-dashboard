import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { filtersFrom, RANGES, withParams, type SP } from "@/lib/filters";
import { getOrderOverview } from "@/lib/queries";
import { FilterBar } from "@/components/filter-bar";
import { Card, NetPill, PageHead, Skeleton, Empty } from "@/components/ui";
import { fmtNum, fmtTime, pct } from "@/lib/format";
import { BRIEFING } from "@/lib/briefing";

export default function Page({ searchParams }: PageProps<"/">) {
  return (
    <>
      <PageHead title="Overview" sub="Orders, and whether an affiliate tag on them was written into the visit by a script." />
      <Briefing />
      <Suspense fallback={<Skeleton rows={2} />}>
        <Overview sp={searchParams} />
      </Suspense>
    </>
  );
}

const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");

async function Overview({ sp }: { sp: Promise<SP> }) {
  const f = await filtersFrom(sp);
  const { orders, injectors, visits, injectedVisits } = await getOrderOverview(f);
  const tagged = orders.filter((o) => o.tag_net);
  const injectedOrders = tagged.filter((o) => o.injected_net && o.injected_net === o.tag_net);
  const matched = orders.filter((o) => o.sid).length;
  const value = orders.reduce((a, o) => a + o.total, 0);
  const rangeLabel = f.range === "custom" ? "In this period" : (RANGES.find((r) => r.id === f.range)?.label ?? "In this period");

  return (
    <>
      <FilterBar base="/" f={f} facets={{ nets: [], sources: [], actors: [] }} show={[]} />

      <Card>
        <p className="text-[15px] leading-relaxed">
          <span className="text-muted">{rangeLabel}:</span>{" "}
          <b className="tnum">{fmtNum(orders.length)}</b> orders ({inr(value)}).{" "}
          <b className="tnum">{fmtNum(tagged.length)}</b> ({pct(tagged.length, orders.length)}) carry an affiliate tag
          {tagged.length > 0 && (
            <>
              , and <b className={`tnum ${injectedOrders.length ? "text-[#c2410c] dark:text-[#fb923c]" : ""}`}>{fmtNum(injectedOrders.length)}</b> of
              those had the tag written into the visit by a script
            </>
          )}
          .
        </p>
        <p className="mt-1 text-[12px] text-muted">
          {fmtNum(matched)} of {fmtNum(orders.length)} orders ({pct(matched, orders.length)}) are matched to a tracked visit.
          Tags were written by a script in {fmtNum(injectedVisits)} of {fmtNum(visits)} visits ({pct(injectedVisits, visits)}).
        </p>
      </Card>

      <Card title="Orders with an affiliate tag" className="mt-4">
        {tagged.length ? (
          <Table
            head={["Order", "Value", "Tag on the order", "How the tag got there"]}
            rows={tagged.map((o) => [
              <span key="o" className="whitespace-nowrap">
                <span className="font-medium">{o.name}</span>{" "}
                <span className="text-[12px] text-muted">{fmtTime(o.created_at)}{o.cancelled ? " · cancelled" : ""}</span>
              </span>,
              inr(o.total),
              <NetPill key="t" name={o.tag_net} pub={o.tag_pub} />,
              <How key="h" o={o} />,
            ])}
          />
        ) : <Empty>No order in this period carries an affiliate tag.</Empty>}
      </Card>

      <Card title="Who wrote tags into visits" sub="Tag written without a click, and the script or server seen doing it" className="mt-4">
        {injectors.length ? (
          <Table
            head={["Tag written", "By", "Visits", "Visits that ordered"]}
            rows={injectors.map((r) => [
              <Link key="n" href={withParams("/sessions", { ...f, page: 1 }, { flag: "any", net: r.net })}><NetPill name={r.net} pub={r.pub} /></Link>,
              <span key="b" className="font-mono text-[12px]">{r.by ?? <span className="text-muted">not seen</span>}</span>,
              fmtNum(r.visits),
              <span key="o" className={r.orders ? "font-semibold text-[#c2410c] dark:text-[#fb923c]" : "text-muted"}>{fmtNum(r.orders)}</span>,
            ])}
          />
        ) : <Empty>No tags written into visits in this period.</Empty>}
        <p className="mt-3 text-[12px] text-muted">
          All counts by sign, source and host are on <Link href={withParams("/details", f, { page: null })} className="text-accent hover:underline">Details</Link>.
        </p>
      </Card>
    </>
  );
}

function How({ o }: { o: { sid: string | null; injected_net: string | null; tag_net: string | null; by: string | null; signs: boolean } }) {
  if (!o.sid) return <span className="text-[12px] text-muted">Visit not tracked</span>;
  const link = (t: ReactNode) => <Link href={`/sessions/${o.sid}`} className="hover:underline">{t}</Link>;
  if (o.injected_net && o.injected_net === o.tag_net)
    return link(<span className="text-[12px] font-medium text-[#c2410c] dark:text-[#fb923c]">Written by {o.by ?? "a script"} during the visit</span>);
  if (o.signs) return link(<span className="text-[12px]">Not written in this visit (other injection seen{o.by ? `: ${o.by}` : ""})</span>);
  return link(<span className="text-[12px] text-muted">Not written in this visit (arrived with it or stored earlier)</span>);
}

function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <table className="w-full text-left text-[13px]">
      <thead className="border-b border-line text-[11px] uppercase tracking-wide text-muted">
        <tr>{head.map((h) => <th key={h} className="py-2 pr-3 font-medium">{h}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className="border-b border-line/60 last:border-0">
            {r.map((c, j) => <td key={j} className="py-2 pr-3 align-top">{c}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const KIND: Record<string, string> = { site: "Site change", tracker: "Tracker", data: "Data", finding: "Finding" };

function Briefing() {
  const b = BRIEFING;
  return (
    <Card title="Where things stand" sub={`Analysis by Claude · ${b.updated}`} className="mb-4">
      <p className="text-[15px] font-medium leading-relaxed">{b.headline}</p>
      <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[13px] leading-relaxed">
        {b.points.map((p) => <li key={p}>{p}</li>)}
      </ul>
      <details className="mt-4 border-t border-line pt-3">
        <summary className="cursor-pointer text-[13px] font-semibold">What we did today ({b.steps.length} steps)</summary>
        <ol className="mt-3 space-y-1.5">
          {b.steps.map((s) => (
            <li key={s.t + s.what} className="grid grid-cols-[110px_88px_1fr] gap-2 text-[13px] max-sm:grid-cols-[96px_1fr]">
              <span className="tnum text-muted">{s.t}</span>
              <span className={`text-[11px] font-medium max-sm:hidden ${s.kind === "site" ? "text-[#c2410c] dark:text-[#fb923c]" : s.kind === "finding" ? "text-accent" : "text-muted"}`}>{KIND[s.kind]}</span>
              <span>{s.what}</span>
            </li>
          ))}
        </ol>
      </details>
    </Card>
  );
}
