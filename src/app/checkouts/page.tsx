import { Suspense } from "react";
import type { Metadata } from "next";
import { filtersFrom, withParams, type SP } from "@/lib/filters";
import { getSessions, getFacets } from "@/lib/queries";
import { FilterBar } from "@/components/filter-bar";
import { SessionsTable } from "@/components/sessions-table";
import { Pager } from "@/components/pager";
import { PageHead, Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Checkouts" };

export default function Page({ searchParams }: PageProps<"/checkouts">) {
  return (
    <>
      <PageHead
        title="Checkouts"
        sub="Sessions that opened the Razorpay checkout. The cart token matches the order's cart_token in Shopify; highlighted rows carry a checkout tag from a different source than the landing."
      />
      <Suspense fallback={<Skeleton rows={2} />}>
        <List sp={searchParams} />
      </Suspense>
    </>
  );
}

async function List({ sp }: { sp: Promise<SP> }) {
  const f = await filtersFrom(sp);
  const [{ rows, total }, facets] = await Promise.all([getSessions(f, true), getFacets(f)]);
  return (
    <>
      <FilterBar base="/checkouts" f={f} facets={facets} />
      <div className="mb-2 flex justify-end">
        <a href={withParams("/api/export", f, { page: null, only: "checkouts" })} className="text-[12px] text-accent hover:underline">Download CSV</a>
      </div>
      <SessionsTable rows={rows} mode="checkouts" />
      <Pager base="/checkouts" f={f} total={total} />
    </>
  );
}
