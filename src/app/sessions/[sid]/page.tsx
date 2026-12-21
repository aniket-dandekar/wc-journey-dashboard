import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSession, type EventRow } from "@/lib/queries";
import { describe, CAT_STYLE, isTrackingHost, type Cat } from "@/lib/events";
import { Card, PageHead, Skeleton } from "@/components/ui";
import { fmtDur, fmtTime, hostOf, shortUrl } from "@/lib/format";

export default function Page({ params }: PageProps<"/sessions/[sid]">) {
  return (
    <>
      <div className="mb-2 text-[12px]"><Link href="/sessions" className="text-muted hover:text-ink">← Sessions</Link></div>
      <Suspense fallback={<Skeleton rows={3} />}>
        <Journey params={params} />
      </Suspense>
    </>
  );
}

type Step = EventRow & ReturnType<typeof describe> & { off: number };

async function Journey({ params }: { params: Promise<{ sid: string }> }) {
  const { sid } = await params;
  const data = await getSession(decodeURIComponent(sid));
  if (!data) notFound();
  const { events, others, vid } = data;
  const t0 = new Date(events[0].ts_server).getTime();
  const steps: Step[] = events.map((ev) => ({ ...ev, ...describe(ev.y, ev.fr, ev.u, ev.e ?? {}), off: new Date(ev.ts_server).getTime() - t0 }));
  const last = steps[steps.length - 1];
  const landing = steps.find((s) => s.cat === "landing");
  const start = steps.find((s) => s.y === "cs0");
  const end = [...steps].reverse().find((s) => s.y === "cos");
  const bad = steps.filter((s) => s.cat === "inject" || s.cat === "frame" || s.cat === "wipe");
  const clicks = steps.filter((s) => s.cat === "click");
  const mobile = steps.some((s) => s.e?.mob === 1 || s.e?.mob === "1");
  const hosts = new Set<string>();
  for (const ev of events) for (const h of ev.inv ?? []) hosts.add(String(h).split(":")[0]);

  return (
    <>
      <PageHead
        title="Customer journey"
        sub={<span className="break-all font-mono text-[12px]">session {data.sid} · visitor {vid}</span>}
        right={bad.length ? (
          <span className="rounded-full bg-orange-100 px-3 py-1 text-[12px] font-semibold text-orange-900 dark:bg-orange-900/40 dark:text-orange-200">{bad.length} injection signs</span>
        ) : (
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-[12px] font-semibold text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200">No injection signs</span>
        )}
      />

      {/* flow strip: landing → browsing → what happened → checkout */}
      <div className="card mb-4 p-4">
        <ol className="flex flex-col items-stretch md:flex-row">
          <FlowNode tone="landing" title="Landed" main={landing ? shortUrl(landing.u, 48) : "Landing not seen"} sub={landing ? `${fmtTime(landing.ts_server)} · ${landing.detail ?? ""}` : "session started before the tracker loaded"} tags={landing?.tags} />
          <FlowArrow />
          <FlowNode tone="page" title="Browsing" main={steps.some((s) => s.cat === "page") ? `${steps.filter((s) => s.cat === "page").length} page events stored` : "Only key pages stored"} sub={`${mobile ? "Mobile" : "Desktop"} · ${fmtDur(last.off)} total`} />
          <FlowArrow />
          <FlowNode
            tone={bad.length ? "inject" : "page"}
            title={bad.length ? "Injection" : "Nothing injected"}
            main={bad.length ? `${bad.length} sign${bad.length > 1 ? "s" : ""} · ${clicks.length} click${clicks.length === 1 ? "" : "s"}` : clicks.length ? `${clicks.length} click request${clicks.length > 1 ? "s" : ""}` : "No suspicious activity"}
            sub={bad.length ? `first at +${fmtDur(bad[0].off)}` : undefined}
            tags={[...bad].reverse().find((s) => s.tags)?.tags}
          />
          <FlowArrow />
          <FlowNode tone={end ? "checkout" : "page"} title={end ? "Checkout" : "No checkout"} main={end ? `${end.e?.n ?? 0} items in cart` : "Visitor did not open checkout"} sub={end ? `at +${fmtDur(end.off)}` : undefined} tags={end?.attrs ? pickTags(end.attrs) : undefined} />
        </ol>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="min-w-0" title="Timeline" sub="Every event stored for this session, in the order our server received it (IST). Ordinary in-between pages are kept only in the raw server files.">
          <ol className="relative">
            {steps.map((s, i) => <TimelineItem key={s.id} s={s} prev={steps[i - 1]} />)}
          </ol>
        </Card>
        <div className="min-w-0 space-y-4">
          <Card title="Cart: start vs checkout" sub="Attributes in the cart (the tags Shopify and Razorpay pass on to the order)">
            <CartDiff a={start?.attrs ?? null} b={end?.attrs ?? null} />
          </Card>
          <Card title="Outside scripts on these pages" sub="Third-party hosts the pages talked to; tracking hosts first">
            <ul className="flex flex-wrap gap-1.5">
              {[...hosts].sort((x, y) => Number(isTrackingHost(y)) - Number(isTrackingHost(x)) || x.localeCompare(y)).map((h) => (
                <li key={h} className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] ${isTrackingHost(h) ? "bg-orange-100 text-orange-900 dark:bg-orange-900/40 dark:text-orange-200" : "bg-line/60 text-muted"}`}>{h}</li>
              ))}
              {!hosts.size && <li className="text-[12px] text-muted">None recorded.</li>}
            </ul>
          </Card>
          <Card title="This visitor's other sessions">
            {others.length ? (
              <ul className="space-y-1.5 text-[13px]">
                {others.map((o) => (
                  <li key={o.sid} className="flex items-center justify-between gap-2">
                    <Link href={`/sessions/${encodeURIComponent(o.sid)}`} className="text-accent hover:underline">{fmtTime(o.t0)}</Link>
                    <span className="text-[11px] text-muted">{o.n} events{o.wipe ? " · wipe" : ""}{o.checkout ? " · checkout" : ""}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="text-[12px] text-muted">None stored.</p>}
          </Card>
          <Card title="Technical">
            <dl className="grid grid-cols-[90px_1fr] gap-x-2 gap-y-1 text-[12px]">
              <dt className="text-muted">Browser</dt><dd className="break-words">{events[0].ua}</dd>
              <dt className="text-muted">Country</dt><dd>{events[0].cc || "—"}</dd>
              <dt className="text-muted">Sensor</dt><dd>v{events[0].sv}</dd>
              <dt className="text-muted">Cart token</dt><dd className="break-all font-mono">{String(end?.e?.tok ?? start?.e?.tok ?? "—")}</dd>
            </dl>
          </Card>
        </div>
      </div>
    </>
  );
}

const TONE: Record<string, string> = {
  landing: "border-sky-300 dark:border-sky-800",
  page: "border-line",
  inject: "border-orange-400 bg-orange-50/60 dark:border-orange-700 dark:bg-orange-950/30",
  checkout: "border-emerald-400 dark:border-emerald-800",
};

function FlowNode({ tone, title, main, sub, tags }: { tone: string; title: string; main: string; sub?: string; tags?: Record<string, string> | null }) {
  return (
    <li className={`min-w-0 flex-1 rounded-xl border-2 p-3 ${TONE[tone] ?? TONE.page}`}>
      <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">{title}</div>
      <div className="mt-1 break-words font-medium">{main}</div>
      {sub && <div className="text-[12px] text-muted">{sub}</div>}
      {tags && Object.keys(tags).length > 0 && <TagList tags={tags} max={4} />}
    </li>
  );
}

function FlowArrow() {
  return <li aria-hidden className="flex h-6 shrink-0 items-center justify-center text-faint max-md:rotate-90 md:h-auto md:w-8">→</li>;
}

function TagList({ tags, max = 20 }: { tags: Record<string, string>; max?: number }) {
  const entries = Object.entries(tags).filter(([, v]) => v !== "" && v !== null && v !== undefined).slice(0, max);
  return (
    <div className="mt-1.5 flex flex-wrap gap-1">
      {entries.map(([k, v]) => (
        <span key={k} className="max-w-full truncate rounded bg-line/60 px-1.5 py-0.5 font-mono text-[11px]" title={`${k}=${v}`}>
          <span className="text-muted">{k}=</span>{String(v)}
        </span>
      ))}
    </div>
  );
}

function pickTags(a: Record<string, string>): Record<string, string> {
  const keep = /^(utm_|click_id|tr_click_id|_gotrack|pub_id|campaign_id|landing_page_url|rzp)/;
  return Object.fromEntries(Object.entries(a).filter(([k]) => keep.test(k)));
}

function TimelineItem({ s, prev }: { s: Step; prev?: Step }) {
  const st = CAT_STYLE[s.cat as Cat];
  const gap = prev ? s.off - prev.off : 0;
  return (
    <li className="relative border-l border-line pb-4 pl-5 last:pb-0">
      <span className={`absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-card ${st.dot}`} />
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className="tnum text-[12px] text-muted">{fmtTime(s.ts_server, false)}</span>
        <span className="tnum text-[11px] text-faint">+{fmtDur(s.off)}{gap > 60000 ? ` · ${fmtDur(gap)} later` : ""}</span>
        <span className="text-[11px] font-medium text-muted">{st.label}</span>
        {s.fr > 0 && <span className="rounded bg-rose-100 px-1 text-[10px] font-semibold text-rose-900 dark:bg-rose-900/40 dark:text-rose-200">IN FRAME</span>}
        {s.org === "null" && <span className="rounded bg-line px-1 text-[10px] font-semibold text-muted" title="The page had its referrer switched off (an injector does this)">NO-REFERRER PAGE</span>}
      </div>
      <div className={`mt-0.5 font-medium ${s.cat === "inject" || s.cat === "wipe" || s.cat === "frame" ? "text-orange-800 dark:text-orange-300" : ""}`}>{s.title}</div>
      {s.detail && <div className="text-[12px] text-muted">{s.detail}</div>}
      {s.url && <div className="mt-0.5 break-all font-mono text-[12px] text-muted">{shortUrl(s.url, 400)}</div>}
      {s.tags && <TagList tags={s.tags} />}
      {s.list && s.list.length > 0 && <div className="mt-1 break-words font-mono text-[11px] text-faint">{s.list.join(", ")}</div>}
      {s.attrs && <TagList tags={pickTags(s.attrs)} />}
      {s.reqs && <Reqs reqs={s.reqs} pageSwitch={s.y === "pv"} />}
      <details className="mt-1">
        <summary className="cursor-pointer text-[11px] text-faint hover:text-muted">Raw event</summary>
        <pre className="mt-1 max-h-64 overflow-auto rounded-lg bg-bg p-2 text-[11px]">{JSON.stringify(s.e, null, 2)}</pre>
      </details>
    </li>
  );
}

function CartDiff({ a, b }: { a: Record<string, string> | null; b: Record<string, string> | null }) {
  if (!a && !b) return <p className="text-[12px] text-muted">No cart snapshot stored.</p>;
  const keys = [...new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})])].sort();
  if (!keys.length) return <p className="text-[12px] text-muted">The cart had no attributes.</p>;
  return (
    <table className="w-full table-fixed text-[12px]">
      <thead className="text-[11px] text-muted"><tr><th className="w-1/3 pb-1 text-left font-medium">Key</th><th className="pb-1 text-left font-medium">Start</th><th className="pb-1 text-left font-medium">Checkout</th></tr></thead>
      <tbody>
        {keys.map((k) => {
          const x = a?.[k], y = b?.[k];
          const changed = (x ?? "") !== (y ?? "");
          return (
            <tr key={k} className={`border-t border-line/60 align-top ${changed ? "bg-orange-50/70 dark:bg-orange-950/30" : ""}`}>
              <td className="break-all py-1 pr-1 font-mono">{k}</td>
              <td className="break-all py-1 pr-1 font-mono text-muted">{x ?? "—"}</td>
              <td className={`break-all py-1 font-mono ${changed ? "font-semibold" : "text-muted"}`}>{y ?? "—"}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Reqs({ reqs, pageSwitch }: { reqs: [number, number, string][]; pageSwitch: boolean }) {
  return (
    <div className="mt-2 rounded-lg border border-orange-200 bg-orange-50/50 p-2 dark:border-orange-900 dark:bg-orange-950/20">
      <div className="mb-1 text-[11px] font-semibold text-orange-900 dark:text-orange-200">
        Outside requests in the 10 s before {pageSwitch ? "the page switched" : "this"} (most recent first)
      </div>
      <ul className="space-y-0.5">
        {reqs.map(([b, , u], i) => {
          const h = hostOf(u);
          return (
            <li key={i} className="flex gap-2 font-mono text-[11px]">
              <span className="w-14 shrink-0 text-right tnum text-muted">{(b / 1000).toFixed(1)} s</span>
              <span className="min-w-0 break-all"><b className="font-semibold">{h}</b>{u.slice(u.indexOf(h) + h.length)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
