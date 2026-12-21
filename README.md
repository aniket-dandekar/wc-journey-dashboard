# Journey tracker dashboard

Read-only dashboard for Wonderchef's journey tracker (sensor v0). It shows each visit from landing to checkout, and flags signs of affiliate tag injection and cookie stuffing: cookie wipes, tags rewritten without a click, our site loaded in hidden frames, injector server calls, clicks minted on our page, and checkout tags that differ from the landing source.

- **Reads only.** It connects with a Postgres login that can only `SELECT` from `wj_events` (`supabase/dashboard_setup.sql`). It writes nothing anywhere.
- **No personal data.** The table holds random visitor IDs, page URLs, tags, cart attributes (personal-looking keys dropped by the sensor) and hashed IPs.
- **Password protected** with HTTP Basic auth (`src/proxy.ts`). Without a password set, it refuses all requests in production.

Stack: Next.js 16 (App Router, Cache Components), React 19, Tailwind CSS 4, `postgres` client. No chart library; charts are plain SVG.

## Pages

| Page | What it shows |
|---|---|
| Overview | Sessions, injection signs, checkouts, checkout tag ≠ landing; sessions over time; which networks/publishers the injected tags name; which scripts and servers acted; landing sources |
| Sessions | One row per visit with filters (time range, signal, network, landing source, script/server, device, search by session, visitor, cart token or URL) and CSV export |
| Session journey | Flow strip (landed → browsing → injection → checkout), full event timeline with plain-language titles and raw events, cart at start vs checkout, outside scripts seen, the visitor's other sessions |
| Checkouts | Sessions that opened Razorpay, with the cart token (matches the order's `cart_token` in Shopify) |
| How to read | What each signal means and what the tracker cannot see |

All filters live in the URL, so any view can be bookmarked or shared.

## Set up (once)

1. **Supabase**: open the tracker's project → SQL Editor → paste `supabase/dashboard_setup.sql`, change `CHOOSE_A_LONG_PASSWORD`, run.
2. **Connection string**: Supabase → Connect → *Transaction pooler*. Copy the URI and change the user to `wj_dashboard.<project-ref>` and the password to the one from step 1. It looks like `postgresql://wj_dashboard.<ref>:<password>@aws-1-<region>.pooler.supabase.com:6543/postgres`.
3. **Vercel**: import this repo, then add the environment variables `DATABASE_URL`, `DASHBOARD_USER` and `DASHBOARD_PASSWORD` (see `.env.example`). Deploy.

## Local development

```bash
npm install
npm run dev:db        # in-memory Postgres (PGlite) on :5433 with synthetic journeys
DATABASE_URL=postgresql://postgres@127.0.0.1:5433/postgres DB_POOL_MAX=1 npm run dev
```

Or point `DATABASE_URL` at the real read-only login in `.env.local`.

## How the signals are computed

`src/lib/queries.ts` builds one summary row per session from the events in the chosen range; `src/lib/classify.ts` holds the network and landing-source rules (SQL). Rules in short:

- **Landing source**: tags on the first page (affiliate network, our Google/Meta ads, CRM), else the referrer (search, social, AI assistant, referral, direct).
- **Tags rewritten / forced**: tags added or changed (not just removed) versus the tags seen just before, on a later page or a same-page link change, without a real arrival from another site (back/forward excluded).
- **Hidden frame**: a frame added with our site or a click/injector host, or our page reporting from inside a frame.
- **Injector call**: `save-log`, `error-log`, `log-success`, `failed.js` with a real ID (routine `id=undefined` loads ignored).
- **Click minted**: VCommission `click_pixel`, Trackier `/click?`, Offer18. Not proof on its own: VCommission's own script does this on genuine landings too.
- **Checkout tag ≠ landing**: the cart at checkout names an affiliate network different from the landing source.
