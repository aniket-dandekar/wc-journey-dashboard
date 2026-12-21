// Local test database (PGlite, in memory) with the tracker schema and synthetic journeys.
// npm run dev:db   then   DATABASE_URL=postgresql://postgres@127.0.0.1:5433/postgres DB_POOL_MAX=1 npm run dev
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { readFileSync } from "node:fs";

const db = await PGlite.create();
await db.exec(readFileSync(new URL("../supabase/schema.sql", import.meta.url), "utf8"));

let seq = 0;
const rows = [];
const hex = (n) => [...Array(n)].map(() => "0123456789abcdef"[Math.floor(Math.random() * 16)]).join("");
const now = Date.now();
const add = (t, s, y, fr, u, e, inv) => rows.push({ f: "ev-dev.jsonl", ln: ++seq, ix: 0, ts: new Date(t).toISOString(), vid: s.vid, sid: s.sid, pid: hex(8), y, fr, u, e: { y, ...e }, inv, ua: s.mob ? "Mozilla/5.0 (Linux; Android 14) Chrome/159 Mobile" : "Mozilla/5.0 (Windows NT 10.0) Chrome/159", org: e.__null ? "null" : "https://www.wonderchef.com" });
const W = "https://www.wonderchef.com";
const INV = ["static-cdn.trackier.com:script", "xpdgremote.com:script", "cdn.shopify.com:script", "checkout.razorpay.com:script", "connect.facebook.net:script"];
const landings = [
  { u: `${W}/collections/cookers?utm_source=facebook&utm_medium=ig&utm_campaign=BOFU_Perf&fbclid=x1`, tg: { utm_source: "facebook", utm_medium: "ig", utm_campaign: "BOFU_Perf", fbclid: "x1" }, r: "https://l.instagram.com/" },
  { u: `${W}/products/roti-magic?gclid=g1&gad_source=1`, tg: { gclid: "g1", gad_source: "1" }, r: "https://www.google.com/" },
  { u: `${W}/`, tg: null, r: "" },
  { u: `${W}/products/nutri-blend`, tg: null, r: "https://www.google.com/" },
  { u: `${W}/?utm_source=adsflourish&utm_medium=affiliate&utm_campaign=trackier_993__889&click_id=6b2a${hex(20)}`, tg: { utm_source: "adsflourish", utm_medium: "affiliate", utm_campaign: "trackier_993__889" }, r: "" },
  { u: `${W}/collections/otgs?utm_source=webengage&utm_medium=whatsapp`, tg: { utm_source: "webengage", utm_medium: "whatsapp" }, r: "" },
];
for (let i = 0; i < 400; i++) {
  const s = { sid: hex(16), vid: hex(24), mob: Math.random() < 0.75 };
  let t = now - Math.random() * 30 * 3600e3;
  const L = landings[Math.floor(Math.random() * landings.length)];
  add(t, s, "pv", 0, L.u, { ns: 1, nt: "navigate", tg: L.tg, r: L.r, mob: s.mob ? 1 : 0, prev: null }, INV);
  add(t + 3500, s, "cs0", 0, null, { tok: "c1-" + hex(24), n: 0, a: { _wcf_vid: hex(10) } });
  const roll = Math.random();
  let cart = { _wcf_vid: hex(10) };
  if (roll < 0.12) {
    // xpdgremote: save-log, cookie wipe, forced navigation with VCom tags, click_pixel, cart writes
    const pub = ["118876", "117795", "131438"][i % 3];
    const tg = { utm_source: "vcommission", utm_medium: `affiliate_${pub}_`, utm_campaign: "trackier_12979", click_id: "", pub_id: pub, campaign_id: "12979", source: "4467716" };
    t += 20000 + Math.random() * 60000;
    add(t, s, "net", 0, `https://xpdgremote.com/data/failed.js?id=${hex(10).toUpperCase()}&s=true`, { k: "script" });
    add(t + 50, s, "net", 0, `https://xpdgremote.com/save-log/?id=${hex(10).toUpperCase()}`, { k: "fetch" });
    add(t + 400, s, "ckw", 0, null, { n: ["_fbp", "_ga", "__tr_luptv", "vc-source", "_clck", "_clsk", "WE_ID"], left: 9, __null: 1 });
    add(t + 9000, s, "pv", 0, `${W}/products/nigella-tawa?${new URLSearchParams(tg)}`, { ns: 0, nt: "navigate", tg, r: "", mob: s.mob ? 1 : 0, prev: { u: L.u } });
    add(t + 16000, s, "net", 0, `https://track.vcommission.com/click_pixel?campaign_id=12979&pub_id=${pub}&source=766`, { k: "script" });
    add(t + 16100, s, "cw", 0, "/cart/update.js", { by: ["track.vcommission.com", "xpdgremote.com"], act: 1 });
    cart = { ...cart, utm_source: "vcommission", utm_medium: `affiliate_${pub}_`, utm_campaign: "trackier_12979", tr_click_id: "6b2c" + hex(20), pub_id: pub };
  } else if (roll < 0.17) {
    // retagdad-style hidden frame with AdsFlourish tags
    const tg = { utm_source: "adsflourish", utm_medium: "affiliate", utm_campaign: "trackier_993__864", click_id: "6b28" + hex(20) };
    t += 30000;
    add(t, s, "net", 0, `https://retagdad.com/error-log/${hex(20).toUpperCase()}`, { k: "script" });
    add(t + 300, s, "net", 0, "https://lucrative.gotrackier.com/click?campaign_id=993&pub_id=864", { k: "iframe" });
    add(t + 900, s, "ifr", 0, `${W}/?${new URLSearchParams(tg)}`, { s: `${W}/?…`, n: "error_script", w: 0, h: 0, hid: 1, by: ["retagdad.com"] });
    add(t + 1500, s, "pv", 1, `${W}/?${new URLSearchParams(tg)}`, { ns: 0, nt: "navigate", tg, prev: null });
    cart = { ...cart, utm_source: "adsflourish", utm_campaign: "trackier_993__864", click_id: tg.click_id };
  }
  if (Math.random() < 0.3) {
    t += 60000 + Math.random() * 300000;
    add(t, s, "co", 0, null, { why: "rzp" });
    add(t + 200, s, "cos", 0, null, { tok: "c1-" + hex(24), n: 1 + Math.floor(Math.random() * 3), tp: 249900, a: cart });
  }
}
for (const r of rows) {
  await db.query(
    `insert into wj_events (f, ln, ix, ts_server, vid, sid, pid, hst, fr, y, u, ua, org, sv, e, inv) values ($1,$2,$3,$4,$5,$6,$7,'www.wonderchef.com',$8,$9,$10,$11,$12,'1',$13,$14)`,
    [r.f, r.ln, r.ix, r.ts, r.vid, r.sid, r.pid, r.fr, r.y, r.u, r.ua, r.org, JSON.stringify(r.e), r.inv ? JSON.stringify(r.inv) : null],
  );
}
const server = new PGLiteSocketServer({ db, port: 5433, host: "127.0.0.1" });
await server.start();
console.log(`dev db ready on 127.0.0.1:5433 with ${rows.length} events`);
