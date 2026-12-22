import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { filtersFrom, withParams, type SP } from "@/lib/filters";
import { getOverview, getFacets } from "@/lib/queries";
import { FilterBar } from "@/components/filter-bar";
import { TimeChart } from "@/components/time-chart";
import { Card, Kpi, NetPill, PageHead, Skeleton, Empty } from "@/components/ui";
import { fmtNum, pct } from "@/lib/format";

export default function Page({ searchParams }: PageProps<"/">) {
  return (
    <>
      <PageHead title="Overview" sub="Every visit the tracker saw, and which ones show signs of tag injection or cookie stuffing." />
      <Suspense fallback={<Skeleton />}>
        <Overview sp={searchParams} />
      </Suspense>
    </>
  );
}

async function Overview({ sp }: { sp: Promise<SP> }) {
  const f = await filtersFrom(sp);
  const [o, facets] = await Promise.all([getOverview(f), getFacets(f)]);
  const k = o.kpi;
  const link = (change: Record<string, string | null>) => withParams("/sessions", { ...f, page: 1 }, change);
  return (
    <>
      <FilterBar base="/" f={f} facets={facets} show={["net", "src", "actor", "device"]} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Sessions" value={k.sessions} href={link({})} hint={`${fmtNum(k.visitors)} visitors · ${pct(k.mobile, k.sessions)} on mobile`} />
        <Kpi label="With injection signs" value={k.injected} of={k.sessions} tone="alert" href={link({ flag: "any" })} />
        <Kpi label="Reached checkout" value={k.checkouts} of={k.sessions} href={withParams("/checkouts", { ...f, page: 1 }, {})} />
        <Kpi label="Checkouts with injection signs" value={k.checkoutsInjected} of={k.checkouts} tone="alert" href={withParams("/checkouts", { ...f, page: 1 }, { flag: "any" })} />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Kpi label="Cookie wipes" value={k.wipe} of={k.sessions} tone="alert" href={link({ flag: "wipe" })} />
        <Kpi label="Tags rewritten / forced" value={k.rewrite} of={k.sessions} tone="alert" href={link({ flag: "rewrite" })} />
        <Kpi label="Site in hidden frame" value={k.frame} of={k.sessions} tone="alert" href={link({ flag: "frame" })} />
        <Kpi label="Injector server calls" value={k.injector} of={k.sessions} tone="alert" href={link({ flag: "injector" })} />
        <Kpi label="Clicks minted on site" value={k.click} of={k.sessions} href={link({ flag: "click" })} />
        <Kpi label="Checkout tag ≠ landing" value={k.hijack} of={k.checkouts} tone="alert" href={withParams("/checkouts", { ...f, page: 1 }, { flag: "hijack" })} hint="Checkout cart carries an affiliate tag from a different source than the one the visitor landed from" />
      </div>

      <Card title="Sessions over time" className="mt-4">
        <TimeChart data={o.series} unit={o.unit as "hour" | "day"} />
      </Card>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Card title="Who the injected tags name" sub="Network and publisher in tags that appeared without a click">
          {o.byNet.length ? (
            <Table
              head={["Network · publisher", "Sessions", "Checkouts", "≠ landing"]}
              rows={o.byNet.map((r) => [
                <Link key="n" href={link({ flag: "any", net: r.net })}><NetPill name={r.net} pub={r.pub} /></Link>,
                fmtNum(r.sessions), fmtNum(r.checkouts), fmtNum(r.hijacks),
              ])}
            />
          ) : <Empty>No injected tags in this range.</Empty>}
        </Card>
        <Card title="Scripts and servers that acted" sub="Hosts behind injector calls, click requests and injected scripts">
          {o.actors.length ? (
            <Table
              head={["Host", "Sessions", "With cookie wipe", "Checkouts"]}
              rows={o.actors.map((r) => [
                <Link key="a" href={link({ actor: r.actor })} className="font-mono text-[12px] text-accent hover:underline">{r.actor}</Link>,
                fmtNum(r.sessions), fmtNum(r.wipes), fmtNum(r.checkouts),
              ])}
            />
          ) : <Empty>No injector or click activity in this range.</Empty>}
        </Card>
      </div>

      <Card title="Who was active just before a forced change" sub="Outside hosts with requests in the 10 s before a page switch, link rewrite, cookie wipe, hidden frame or cart write (tracker v0.2 onwards)" className="mt-4">
        {o.suspects.length ? (
          <Table
            head={["Host", "Sessions", "With tag rewrite", "With cookie wipe"]}
            rows={o.suspects.map((r) => [
              <Link key="h" href={link({ actor: r.host })} className="font-mono text-[12px] text-accent hover:underline">{r.host}</Link>,
              fmtNum(r.sessions), fmtNum(r.rewrites), fmtNum(r.wipes),
            ])}
          />
        ) : <Empty>No data yet: this needs the updated tracker snippet on the site.</Empty>}
      </Card>

      <Card title="Script that switched the page to a tagged link" sub="Outside scripts on the call stack when the page was sent to a URL with new tracking tags (tracker s0.3 onwards). This names the script, not just who was nearby." className="mt-4">
        {o.navScripts.length ? (
          <Table
            head={["Script", "Tag it wrote", "Sessions", "Times"]}
            rows={o.navScripts.map((r) => [
              <span key="s" className="font-mono text-[12px] break-all">{r.script}</span>,
              r.network ? <NetPill key="n" name={r.network} /> : <span key="n" className="text-muted">–</span>,
              fmtNum(r.sessions), fmtNum(r.events),
            ])}
          />
        ) : <Empty>No data yet: this needs tracker snippet s0.3 on the site.</Empty>}
      </Card>

      <Card title="Where visitors landed from" sub="Source of the first page of each session (tags, else referrer)" className="mt-4">
        <Table
          head={["Landing source", "Sessions", "With injection signs", "Checkouts", "Checkout tag ≠ landing"]}
          rows={o.sources.map((r) => [
            <Link key="s" href={link({ src: r.source })}><NetPill name={r.source} /></Link>,
            fmtNum(r.sessions),
            <span key="i" className="tnum">{fmtNum(r.injected)} <span className="text-muted">({pct(r.injected, r.sessions)})</span></span>,
            fmtNum(r.checkouts), fmtNum(r.hijacks),
          ])}
        />
      </Card>
    </>
  );
}

function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <table className="w-full text-left text-[13px]">
      <thead className="border-b border-line text-[11px] uppercase tracking-wide text-muted">
        <tr>{head.map((h, i) => <th key={h} className={`py-2 font-medium ${i ? "text-right" : ""}`}>{h}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className="border-b border-line/60 last:border-0">
            {r.map((c, j) => <td key={j} className={`py-2 ${j ? "tnum text-right" : ""}`}>{c}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
