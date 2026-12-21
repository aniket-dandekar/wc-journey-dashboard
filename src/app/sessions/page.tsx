import { Suspense } from "react";
import type { Metadata } from "next";
import { filtersFrom, withParams, type SP } from "@/lib/filters";
import { getSessions, getFacets } from "@/lib/queries";
import { FilterBar } from "@/components/filter-bar";
import { SessionsTable } from "@/components/sessions-table";
import { Pager } from "@/components/pager";
import { PageHead, Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Sessions" };

export default function Page({ searchParams }: PageProps<"/sessions">) {
  return (
    <>
      <PageHead title="Sessions" sub="One row per visit. Open a row for the full journey from landing to checkout." />
      <Suspense fallback={<Skeleton rows={2} />}>
        <List sp={searchParams} />
      </Suspense>
    </>
  );
}

async function List({ sp }: { sp: Promise<SP> }) {
  const f = await filtersFrom(sp);
  const [{ rows, total }, facets] = await Promise.all([getSessions(f), getFacets(f)]);
  return (
    <>
      <FilterBar base="/sessions" f={f} facets={facets} />
      <div className="mb-2 flex justify-end">
        <a href={withParams("/api/export", f, { page: null })} className="text-[12px] text-accent hover:underline">Download CSV</a>
      </div>
      <SessionsTable rows={rows} />
      <Pager base="/sessions" f={f} total={total} />
    </>
  );
}
