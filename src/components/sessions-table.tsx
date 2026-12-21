import Link from "next/link";
import { NetPill, SignChips, Empty } from "./ui";
import { fmtTime, fmtDur, shortUrl } from "@/lib/format";
import type { SessionRow } from "@/lib/queries";

export function SessionsTable({ rows, mode = "sessions" }: { rows: SessionRow[]; mode?: "sessions" | "checkouts" }) {
  if (!rows.length) return <Empty>No sessions match these filters.</Empty>;
  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[960px] text-left text-[13px]">
        <thead className="sticky top-0 border-b border-line bg-card text-[11px] uppercase tracking-wide text-muted">
          <tr>
            <th className="px-3 py-2.5 font-medium">Started (IST)</th>
            <th className="px-3 py-2.5 font-medium">Landed via</th>
            <th className="px-3 py-2.5 font-medium">Landing page</th>
            <th className="px-3 py-2.5 font-medium">Signals</th>
            <th className="px-3 py-2.5 font-medium">Tags injected</th>
            <th className="px-3 py-2.5 font-medium">{mode === "checkouts" ? "Cart tag at checkout" : "Checkout"}</th>
            {mode === "checkouts" && <th className="px-3 py-2.5 font-medium">Cart token</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.sid} className={`border-b border-line/70 last:border-0 hover:bg-line/30 ${r.hijack ? "bg-orange-50/60 dark:bg-orange-950/20" : ""}`}>
              <td className="whitespace-nowrap px-3 py-2.5">
                <Link href={`/sessions/${encodeURIComponent(r.sid)}`} className="font-medium text-accent hover:underline">{fmtTime(r.t0)}</Link>
                <div className="text-[11px] text-faint">{r.mob ? "Mobile" : "Desktop"} · {fmtDur(new Date(r.t1).getTime() - new Date(r.t0).getTime())}</div>
              </td>
              <td className="px-3 py-2.5"><NetPill name={r.source} /></td>
              <td className="max-w-[260px] truncate px-3 py-2.5 font-mono text-[12px] text-muted" title={r.landing ?? ""}>{shortUrl(r.landing, 60) || <span className="text-faint">not seen</span>}</td>
              <td className="px-3 py-2.5"><SignChips row={r as unknown as Record<string, unknown>} compact /></td>
              <td className="px-3 py-2.5"><NetPill name={r.injected_net} pub={r.injected_pub} /></td>
              <td className="px-3 py-2.5">
                {r.checkout ? (
                  <span className="flex flex-col gap-1">
                    {mode === "checkouts" ? <NetPill name={r.checkout_net ?? "No tag"} pub={r.checkout_pub} /> : <span className="text-[12px] font-medium text-emerald-700 dark:text-emerald-400">Yes</span>}
                    {r.hijack && <span className="text-[11px] font-medium text-orange-700 dark:text-orange-300">≠ landing source</span>}
                  </span>
                ) : <span className="text-faint">—</span>}
              </td>
              {mode === "checkouts" && <td className="px-3 py-2.5 font-mono text-[11px] text-muted">{r.cart_token ?? "—"}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
