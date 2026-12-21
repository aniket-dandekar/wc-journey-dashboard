import { filtersFrom } from "@/lib/filters";
import { getSessionsAll } from "@/lib/queries";

const COLS = [
  "sid", "vid", "t0", "t1", "source", "landing", "landing_ref", "mob", "injected", "n_wipe", "n_rewrite", "n_frame",
  "n_injector", "n_click", "n_cartw", "injected_net", "injected_pub", "checkout", "cart_token", "checkout_net", "checkout_pub", "hijack", "actors", "suspects",
] as const;

function cell(v: unknown): string {
  const s = v instanceof Date ? v.toISOString() : Array.isArray(v) ? v.join(" ") : v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET(req: Request) {
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const f = await filtersFrom(sp);
  const rows = await getSessionsAll(f, sp.only === "checkouts");
  const body = [COLS.join(","), ...rows.map((r) => COLS.map((c) => cell((r as Record<string, unknown>)[c])).join(","))].join("\n");
  return new Response(body, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="journeys-${f.from.toISOString().slice(0, 13)}.csv"`,
      "cache-control": "no-store",
    },
  });
}
