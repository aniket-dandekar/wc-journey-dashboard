import Link from "next/link";
import { withParams, type Filters } from "@/lib/filters";
import { fmtNum } from "@/lib/format";
import { PAGE_SIZE } from "@/lib/queries";

export function Pager({ base, f, total }: { base: string; f: Filters; total: number }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const a = (f.page - 1) * PAGE_SIZE + 1, b = Math.min(total, f.page * PAGE_SIZE);
  return (
    <div className="mt-3 flex items-center justify-between text-[12px] text-muted">
      <span className="tnum">{total ? `${fmtNum(a)}–${fmtNum(b)} of ${fmtNum(total)}` : ""}</span>
      <span className="flex gap-2">
        {f.page > 1 && <Link className="rounded-lg border border-line px-3 py-1.5 hover:border-accent" href={withParams(base, f, { page: f.page - 1 })}>← Newer</Link>}
        {f.page < pages && <Link className="rounded-lg border border-line px-3 py-1.5 hover:border-accent" href={withParams(base, f, { page: f.page + 1 })}>Older →</Link>}
      </span>
    </div>
  );
}
