import Link from "next/link";
import type { ReactNode } from "react";
import { fmtNum, pct } from "@/lib/format";

export function PageHead({ title, sub, right }: { title: string; sub?: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight">{title}</h1>
        {sub && <p className="mt-0.5 text-[13px] text-muted">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

export function Card({ title, sub, children, className = "", right }: { title?: string; sub?: ReactNode; children: ReactNode; className?: string; right?: ReactNode }) {
  return (
    <section className={`card p-4 ${className}`}>
      {(title || right) && (
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            {title && <h2 className="text-[14px] font-semibold">{title}</h2>}
            {sub && <p className="text-[12px] text-muted">{sub}</p>}
          </div>
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

/** A count, with its share of a total beside it. */
export function Kpi({ label, value, of, href, tone = "plain", hint }: { label: string; value: number; of?: number; href?: string; tone?: "plain" | "alert" | "good"; hint?: string }) {
  const body = (
    <div className={`card h-full p-4 transition-colors ${href ? "hover:border-accent" : ""}`} title={hint}>
      <div className="text-[12px] font-medium text-muted">{label}</div>
      <div className="mt-1 flex items-baseline gap-2">
        <span className={`tnum text-[26px] font-semibold tracking-tight ${tone === "alert" && value > 0 ? "text-[#c2410c] dark:text-[#fb923c]" : ""}`}>{fmtNum(value)}</span>
        {of !== undefined && <span className="tnum text-[13px] text-muted">{pct(value, of)}</span>}
      </div>
    </div>
  );
  return href ? <Link href={href} className="block">{body}</Link> : body;
}

const NET_COLOURS: Record<string, string> = {
  VCommission: "#7c3aed",
  AdsFlourish: "#0891b2",
  "Analytics Cloud": "#db2777",
  "Arka Media": "#b45309",
  "Anuroopi (MMA)": "#dc2626",
  Togethr: "#059669",
  Nitro: "#4f46e5",
  Icubeswire: "#0d9488",
  "Google / Bing ads": "#2563eb",
  "Meta ads": "#1d4ed8",
  "Our CRM": "#15803d",
};

/** Network name with a fixed colour dot (colour follows the network, never its rank). */
export function NetPill({ name, pub }: { name: string | null | undefined; pub?: string | null }) {
  if (!name) return <span className="text-faint">—</span>;
  const c = NET_COLOURS[name] ?? "#71717a";
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 whitespace-nowrap rounded-full border border-line px-2 py-0.5 text-[12px]">
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: c }} />
      <span className="truncate">{name}</span>
      {pub && <span className="text-muted">· {pub}</span>}
    </span>
  );
}

type Sign = { k: string; label: string; title: string };
export const SIGNS: Sign[] = [
  { k: "n_wipe", label: "Cookie wipe", title: "Several cookies deleted at once" },
  { k: "n_rewrite", label: "Tags rewritten", title: "Tracking tags changed without a click (link rewrite, forced redirect or reload)" },
  { k: "n_frame", label: "Hidden frame", title: "Our site or a click link loaded inside a frame (cookie stuffing)" },
  { k: "n_injector", label: "Injector call", title: "An injector script asked its server what to do (save-log / failed.js / error-log)" },
  { k: "n_cartw", label: "Cart write", title: "Cart attributes written right after an injector or click action" },
  { k: "n_click", label: "Click minted", title: "A tracking click was created from our page (VCommission click_pixel, Trackier click, Offer18)" },
];

export function SignChips({ row, compact = false }: { row: Record<string, unknown>; compact?: boolean }) {
  const on = SIGNS.filter((s) => Number(row[s.k] ?? 0) > 0);
  if (!on.length) return <span className="text-[12px] text-faint">{compact ? "—" : "No injection signs"}</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {on.map((s) => (
        <span
          key={s.k}
          title={s.title}
          className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium ${
            s.k === "n_click"
              ? "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200"
              : "bg-orange-100 text-orange-900 dark:bg-orange-900/40 dark:text-orange-200"
          }`}
        >
          {s.label}
        </span>
      ))}
    </span>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-dashed border-line p-8 text-center text-[13px] text-muted">{children}</div>;
}

export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-[86px]" />)}
      </div>
      {Array.from({ length: rows }).map((_, i) => <div key={i} className="skeleton h-40" />)}
    </div>
  );
}
