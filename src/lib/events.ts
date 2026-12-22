import { hostOf, shortUrl } from "./format";

export type Cat = "landing" | "page" | "inject" | "click" | "frame" | "wipe" | "cart" | "checkout";

export type Described = {
  cat: Cat;
  title: string;
  detail?: string;
  url?: string | null;
  tags?: Record<string, string> | null;
  hosts?: string[];
  list?: string[];
  attrs?: Record<string, string> | null;
  /** outside requests in the 10 s before: [ms before start, ms before end, url] */
  reqs?: [number, number, string][];
};

const INJ = /save-log|error-log|log-success|add_audience|track_event|permissions\.js|failed\.js/i;
const TRACK_HOSTS = /trackier|gotrackier|vcommission|o18a|offer18|clixrift|adzartz|retagdad|fuarden|dspcdn|xpdgremote|tracktiksolu|rollmetrix|makehook|nitro|togethr|bixgrow|icubeswire/i;

export function isTrackingHost(h: string): boolean {
  return TRACK_HOSTS.test(h);
}

function tagObj(v: unknown): Record<string, string> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, string>) : null;
}

/** Plain-language title for one stored event, plus the outside requests that came just before it. */
export function describe(y: string, fr: number, u: string | null, e: Record<string, unknown>): Described {
  const d = describeOnly(y, fr, u, e);
  const prev = e.prev as { rq?: unknown } | null | undefined;
  const raw = Array.isArray(e.rq) ? e.rq : Array.isArray(prev?.rq) ? prev?.rq : null;
  if (Array.isArray(raw) && raw.length) d.reqs = (raw as [number, number, string][]).slice().sort((a, b) => a[0] - b[0]);
  return d;
}

function describeOnly(y: string, fr: number, u: string | null, e: Record<string, unknown>): Described {
  const tg = tagObj(e.tg);
  const by = Array.isArray(e.by) ? (e.by as string[]).filter(Boolean) : undefined;
  const inFrame = fr > 0 ? " (inside a frame)" : "";
  switch (y) {
    case "pv": {
      const nt = String(e.nt ?? "");
      if (fr > 0) return { cat: "frame", title: "Our site loaded inside a frame", detail: tg ? "With tracking tags: this is how a hidden frame writes tags into the cart" : undefined, url: u, tags: tg };
      if (e.ns === 1 || e.ns === "1") {
        const ref = String(e.r ?? "");
        return { cat: "landing", title: "Landed", detail: ref ? `Referrer ${hostOf(ref) || ref}` : "No referrer (typed, bookmark, app or stripped)", url: u, tags: tg };
      }
      if (nt === "reload") return { cat: tg ? "inject" : "page", title: tg ? "Page reloaded with tracking tags" : "Page reloaded", detail: "Reloads right after an injector acts are its way of making the new tags stick", url: u, tags: tg };
      if (tg) return { cat: "inject", title: "Page opened with tracking tags mid-visit", detail: nt === "back_forward" ? "Back / forward navigation" : "Tags appeared on a later page, not on the landing", url: u, tags: tg };
      const ref = String(e.r ?? "");
      return { cat: "page", title: nt === "back_forward" ? "Went back / forward" : "Opened a page", detail: ref && !/wonderchef\.com/i.test(hostOf(ref)) ? `Arrived from ${hostOf(ref)}` : undefined, url: u };
    }
    case "url": {
      const changed = e.ch === 1 || e.ch === "1";
      return {
        cat: tg && changed ? "inject" : "page",
        title: tg && changed ? "Link rewritten: tracking tags changed without a new page" : "Link changed on the same page",
        detail: by?.length ? `Outside hosts active just before: ${by.join(", ")}` : undefined, url: u, tags: tg, hosts: by,
      };
    }
    case "net": {
      const x = u ?? "";
      const h = hostOf(x);
      if (/save-log/i.test(x)) return { cat: "inject", title: `Injector asked its server for a link (${h})`, url: x, hosts: [h] };
      if (/failed\.js|error-log/i.test(x)) return { cat: "inject", title: `Injector payload loaded (${h})`, detail: /id=undefined/i.test(x) ? "No payload assigned on this request (routine load)" : "The server chose a payload for this visit", url: x, hosts: [h] };
      if (/click_pixel/i.test(x)) return { cat: "click", title: "VCommission click created from our page", detail: "VCommission's own script turns campaign_id + pub_id in the page link into a click ID", url: x, hosts: [h] };
      if (/o18a|offer18|tracktiksolu/i.test(x)) return { cat: "click", title: "Offer18 click fired in the background (cookie stuffing)", url: x, hosts: [h] };
      if (/\/click(\.php)?\?/i.test(x)) return { cat: "click", title: `Tracking click fired from our page (${h})`, url: x, hosts: [h] };
      return { cat: INJ.test(x) ? "inject" : "click", title: `Request to ${h}${inFrame}`, url: x, hosts: [h] };
    }
    case "nav": {
      const scripts = (Array.isArray(e.s) ? (e.s as string[]) : []).filter((x) => !/wonderchef\.com/i.test(hostOf(x)));
      const how = e.sd === 1 || e.sd === "1" ? "link rewritten in place" : "page sent to a new link";
      return {
        cat: "inject",
        title: e.ui === 1 || e.ui === "1" ? `Shopper opened a tagged link (${how})` : `Script ${how} with tracking tags`,
        detail: scripts.length ? `Scripts on the call stack: ${scripts.map(hostOf).join(", ")}` : "No outside script on the call stack (inline code or a browser-level navigation)",
        url: u, tags: tg, list: scripts,
      };
    }
    case "scr":
      return { cat: "inject", title: `Injector script added (${hostOf(u)})`, url: u, hosts: [hostOf(u)] };
    case "ifr": {
      const hid = e.hid === 1 || e.hid === "1";
      const name = e.n ? ` named "${e.n}"` : "";
      return { cat: "frame", title: `${hid ? "Hidden" : "Visible"} frame added${name} (${e.w ?? "?"}×${e.h ?? "?"})`, url: u, hosts: by, detail: by?.length ? `Outside hosts active just before: ${by.join(", ")}` : undefined };
    }
    case "ifl":
      return { cat: "frame", title: "A frame loaded a tagged link", url: u };
    case "ckw": {
      const n = Array.isArray(e.n) ? (e.n as string[]) : [];
      return { cat: "wipe", title: `Cookies wiped (${n.length}${n.length >= 40 ? "+" : ""} deleted at once${inFrame})`, detail: `${e.left ?? "?"} cookies left. Names only; values are never recorded.`, list: n };
    }
    case "cw":
      return {
        cat: "cart", title: `Cart attributes written (${shortUrl(u, 40)})`,
        detail: by?.length ? `Outside hosts active in the 3 s before: ${by.join(", ")}` : undefined, hosts: by,
      };
    case "cs0":
      return { cat: "cart", title: `Cart at session start (${e.n ?? 0} items)`, attrs: tagObj(e.a) };
    case "co":
      return { cat: "checkout", title: e.why === "btn" ? "Checkout button pressed" : "Razorpay checkout opened" };
    case "cos":
      return { cat: "checkout", title: `Cart at checkout (${e.n ?? 0} items)`, detail: e.tok ? `Cart token ${e.tok}` : undefined, attrs: tagObj(e.a) };
    default:
      return { cat: "page", title: y, url: u };
  }
}

export const CAT_STYLE: Record<Cat, { dot: string; label: string }> = {
  landing: { dot: "bg-sky-500", label: "Landing" },
  page: { dot: "bg-zinc-400", label: "Browsing" },
  inject: { dot: "bg-orange-500", label: "Injection" },
  click: { dot: "bg-amber-500", label: "Click" },
  frame: { dot: "bg-rose-500", label: "Frame" },
  wipe: { dot: "bg-red-600", label: "Cookie wipe" },
  cart: { dot: "bg-violet-500", label: "Cart" },
  checkout: { dot: "bg-emerald-500", label: "Checkout" },
};
