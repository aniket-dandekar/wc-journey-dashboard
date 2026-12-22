/**
 * The written summary at the top of the Overview: what the data says and what was done, in order.
 * Edited by hand after each analysis (times IST). Keep it short: the tables below hold the live numbers.
 */
export type Step = { t: string; what: string; kind: "site" | "tracker" | "data" | "finding" };

export const BRIEFING = {
  updated: "22 Dec 2026, 17:20 IST",
  headline:
    "Since the order webhook started (13:59, after two injectors were removed at 13:04), 5 of 64 orders carry an affiliate tag (8%), against 95 of 249 (38%) on 21 Dec. 4 are AdsFlourish, and in all 4 the tag was written into the visit by AdsFlourish's own loader scripts (fuarden or retagdad). The 5th is Anuroopi, which arrived with its tag.",
  points: [
    "AdsFlourish is now the main injector. Its loader (691d9bdc) brings in fuarden, which sends the whole page through AdsFlourish's click link for pub 889 (about 45 visits an hour), and retagdad, which does the same for pub 864 in a hidden frame (about 20 an hour). Both create real click IDs, so the order looks like a genuine click.",
    "AdsFlourish orders with the tag written in the visit: WDCN678067 (₹4,910), 678096 (₹1,889), 678099 (₹1,249) and 678109 (₹1,659). In 678099, fuarden pushed pub 889, retagdad then wrote pub 864 with a click ID through a hidden frame, and the order went through as AdsFlourish 864.",
    "Analytics Cloud's adzartz is still active through Customer Events pixel 168591537 (kept on). At 16:34, in the same 678099 visit, it opened a hidden Offer18 frame and wrote VCom 117795 and 130241 into hidden frames after checkout had opened. It is the only thing on our site still writing VCom tags.",
    "VCommission without Anuroopi's script: a few visits open VCom links in Anuroopi's format from outside our page, and VCom's own app then records a click. No order since 13:59 carries a VCom tag.",
    "Arka stopped switching pages at 07:59:45 this morning, on its side, and has not restarted (0 switches since 16:00). Its loader is still on the site and still loads.",
  ],
  steps: [
    { t: "21 Dec 23:45", what: "Journey tracker went live on the site", kind: "tracker" },
    { t: "22 Dec 00:04", what: "Tracker fix: pages with no referrer (set by injectors) are no longer dropped", kind: "tracker" },
    { t: "22 Dec 01:19", what: "Tracker s0.2: records which outside hosts were active just before a forced change", kind: "tracker" },
    { t: "22 Dec 07:59", what: "Arka's page switching stopped (931 switches overnight, then none)", kind: "finding" },
    { t: "22 Dec 12:45", what: "All data so far (103,878 events) saved locally; Supabase cleared", kind: "data" },
    { t: "22 Dec 13:04", what: "Removed from the theme: xpdgremote (Anuroopi) and the adzartz tag (Analytics Cloud). Pixel 168591537 kept on", kind: "site" },
    { t: "22 Dec 13:30", what: "Tracker s0.3: names the script that sends the page to a tagged link", kind: "tracker" },
    { t: "22 Dec 13:32", what: "First catch: fuarden (AdsFlourish loader) sending the page through AdsFlourish's click link, pub 889", kind: "finding" },
    { t: "22 Dec 13:59", what: "Order webhooks live (created + cancelled): each order is matched to its visit by cart token", kind: "tracker" },
    { t: "22 Dec 14:02", what: "Our Shopify pixel (wj-witness) live as a second witness", kind: "tracker" },
    { t: "22 Dec 14:08", what: "Webhook fix: Razorpay Magic Checkout orders now carry their cart token", kind: "tracker" },
    { t: "22 Dec 14:18", what: "Test order WDCN678057 from a fresh phone browser: clean end to end; cancelled 14:21, cancel webhook worked", kind: "finding" },
    { t: "22 Dec 14:40", what: "WDCN678067 placed with an AdsFlourish tag written by fuarden", kind: "finding" },
    { t: "22 Dec 16:20", what: "WDCN678096 placed with an AdsFlourish tag written by fuarden", kind: "finding" },
    { t: "22 Dec 16:36", what: "WDCN678099 placed with AdsFlourish 864 written by retagdad; adzartz also wrote VCom tags in that visit", kind: "finding" },
    { t: "22 Dec 16:49", what: "WDCN678109 placed with an AdsFlourish 889 tag written by fuarden", kind: "finding" },
    { t: "22 Dec 17:00", what: "WDCN678113 placed with an Anuroopi (MMA) tag it arrived with; nothing wrote it during the visit", kind: "finding" },
  ] as Step[],
};
