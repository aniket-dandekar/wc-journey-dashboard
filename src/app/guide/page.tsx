import type { Metadata } from "next";
import { Card, PageHead } from "@/components/ui";

export const metadata: Metadata = { title: "How to read" };

const ROWS: [string, string][] = [
  ["Session", "One visit: a new one starts after 30 minutes without activity. The visitor ID is a random number in a first-party cookie; no names, emails or phone numbers are stored."],
  ["Landed via", "Where the first page came from: tracking tags in its link (affiliate network, our Google or Meta ads, CRM) or, without tags, the referrer (search, social, direct)."],
  ["Cookie wipe", "Three or more cookies deleted at the same moment. Injectors do this to remove other networks' tracking before writing their own."],
  ["Tags rewritten / forced", "Tracking tags changed without the visitor clicking a link: the address bar was rewritten, the page was redirected or reloaded with new tags, or a later page suddenly carried tags."],
  ["Hidden frame", "Our own site (or a click link) loaded inside a frame. A hidden frame with tags writes those tags into the cart: classic cookie stuffing."],
  ["Injector call", "A known injector script asked its server what to do (save-log, failed.js with an ID, error-log). Routine loads with id=undefined are not counted."],
  ["Click minted", "A tracking click was created from our page, e.g. VCommission's click_pixel or a Trackier click. On a genuine affiliate landing VCommission's own script does this too, so on its own it is not proof."],
  ["Cart write", "Cart attributes were written within 3 seconds of an injector or click action."],
  ["Checkout tag ≠ landing", "The cart at checkout carries an affiliate tag from a different source than the one the visitor landed from. These are the orders most worth checking against partner claims."],
  ["Cart token", "Matches the order's cart_token in Shopify, so a session can be linked to its order."],
];

export default function Page() {
  return (
    <>
      <PageHead title="How to read this dashboard" sub="What each signal means and where it comes from." />
      <Card>
        <dl className="divide-y divide-line">
          {ROWS.map(([k, v]) => (
            <div key={k} className="grid gap-1 py-3 sm:grid-cols-[220px_1fr]">
              <dt className="font-semibold">{k}</dt>
              <dd className="text-muted">{v}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <Card title="What is not visible here" className="mt-4">
        <ul className="list-disc space-y-1 pl-5 text-muted">
          <li>Inside the Razorpay popup (where Razorpay writes its own checkout tag) and Shopify Customer Events pixels: both run in sealed frames.</li>
          <li>Partners&apos; own servers and postbacks.</li>
          <li>Ordinary in-between pages: kept only in the raw files on our server to save database space.</li>
          <li>Visitors who block scripts, and bots (skipped on purpose).</li>
        </ul>
      </Card>
    </>
  );
}
