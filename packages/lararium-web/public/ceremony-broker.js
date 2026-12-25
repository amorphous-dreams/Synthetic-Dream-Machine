// ceremony-broker — THE SERVICE WORKER THAT BROKERS THE CEREMONY'S PORT (lar:///ha.ka.ba/lares/docs/pono/browser-vessel-lift#/the-ceremony).
//
// The surface page mints a MessageChannel per ask: one end goes to the vessel worker, the other comes here (`ceremony:offer`).
// The ceremony document claims it (`ceremony:claim`) and this worker transfers it on. It holds a port only between the offer
// and the claim, never starts it and never reads it, and keeps no state past that hand. A claim from any document but the
// ceremony's own, or an offer from the ceremony document, answers `ceremony:absent`.
//
// A page it controls not may ask it to claim (`broker:claim`); the claim grants the page nothing but this worker's own events.
//
// An unanswered vessel claim ends on its claimant’s withdraw or a later event that finds its client gone.
// It imports nothing and carries no content key.
//
// THE KEPT VISIT. A house that serves a page invites a peer; its silence never stops that peer's next waking. The page keeps one
// whole visit (`src/kept-visit.ts`: public bytes alone, each hashed, a mark landing last), and this worker answers from it where
// the house does not. The house speaks first: a page document waits HOUSE_PATIENCE_MS for it. A document answered from the kept
// visit turns the worker `alone`, and every file after it comes from that same visit, so no page mixes two; the next page
// document asks the house again.
//
// THE BUILD'S LINES WEIGH EVERY KEPT PAGE. Any script on this origin may write the cache, the passphrase document's own lines
// among them, so the cache vouches for nothing. The build writes each page and code file's sha256 and headers into `BUILT`, here in
// this worker's own script, which no page can rewrite; a kept file whose bytes hash apart answers as if nothing were kept. The
// seed, the closure and this file's own text cross as data, which the keeper and the vessel weigh for themselves.
//
// A KEPT ANSWER SAYS SO. Each answer from the kept visit carries `X-Lares-Kept-Visit`, so the page reads from its seed's own
// answer that the house stayed silent, and tells the person once the wiki paints (`src/page/house-silent.ts`).
//
// A NEWER PAGE WINS. The house speaks first for every page document; a document it answers turns `alone` off, and every file
// after comes from the house. The page keeps that newer visit under a new name and drops the older one once the newer stands
// whole. The browser re-reads this script by its own update check, and `BUILT` moves with every build, so no old broker stays.
const BUILT = /*built-lines*/{}/*built-lines*/;
const DATA = { "/bundle-closure.json": "application/json", "/genesis/seed.json": "application/json", "/ceremony-broker.js": "application/javascript" };
const VISIT_PREFIX = "lares-visit-";
const VISIT_MARK = "/lares-visit-whole";
const KEPT_HEADER = "X-Lares-Kept-Visit";
const HOUSE_PATIENCE_MS = 4000;
let alone = false;
const CEREMONY_PATH = "/ceremony.html";
const held = new Map();
const vesselClaims = new Map();
let nextVesselClaim = 0;

const pathOf = (client) => { try { const url = new URL(client.url); return url.origin === self.location.origin ? url.pathname : null; } catch { return null; } };

self.addEventListener("install", () => { void self.skipWaiting(); });
self.addEventListener("activate", (event) => { event.waitUntil(self.clients.claim()); });
self.addEventListener("message", (event) => {
  event.waitUntil(self.clients.matchAll({ type: "window" }).then((clients) => {
    const live = new Set(clients.map((client) => client.id));
    for (const [claimId, claim] of vesselClaims) {
      if (!live.has(claim.clientId)) { vesselClaims.delete(claimId); claim.release(); }
    }
    return route(event);
  }));
});

const route = (event) => {
  const msg = event.data;
  const source = event.source;
  // A PAGE THIS WORKER CONTROLS NOT ASKS FOR THE CLAIM. A registration revived after a reset's unregister (a window that outlived
  // the burn kept this worker alive) activates no second time, so the claim `activate` makes never reaches the reloaded page.
  if (msg && source && msg.t === "broker:claim") {
    if (pathOf(source) === CEREMONY_PATH || pathOf(source) === null) return;
    return self.clients.claim();
  }
  if (msg && source && msg.t === "vessel:claim" && typeof msg.tabSession === "string") {
    const from = pathOf(source);
    if (from === CEREMONY_PATH) { source.postMessage({ t: "vessel:absent", tabSession: msg.tabSession }); return; }
    if (from === null || typeof source.id !== "string") return;
    const claimId = String(++nextVesselClaim);
    let release = () => {};
    const kept = new Promise((resolve) => { release = resolve; });
    vesselClaims.set(claimId, { clientId: source.id, tabSession: msg.tabSession, release });
    return Promise.all([kept, self.clients.matchAll({ type: "window" }).then((clients) => {
      for (const client of clients) {
        const path = pathOf(client);
        if (client.id !== source.id && path !== null && path !== CEREMONY_PATH) {
          client.postMessage({ t: "vessel:want", claimId, tabSession: msg.tabSession });
        }
      }
    })]);
  }
  if (msg && source && msg.t === "vessel:withdraw" && typeof msg.tabSession === "string") {
    for (const [claimId, claim] of vesselClaims) {
      if (claim.clientId === source.id && claim.tabSession === msg.tabSession) {
        vesselClaims.delete(claimId);
        claim.release();
      }
    }
    return;
  }
  if (msg && source && msg.t === "vessel:offer" && typeof msg.claimId === "string") {
    const from = pathOf(source);
    if (from === CEREMONY_PATH) { source.postMessage({ t: "vessel:absent", claimId: msg.claimId }); return; }
    const port = event.ports[0];
    const claim = vesselClaims.get(msg.claimId);
    if (from === null || !port || !claim) return;
    vesselClaims.delete(msg.claimId);
    return self.clients.get(claim.clientId).then((client) => {
      if (client) client.postMessage({ t: "vessel:port", tabSession: claim.tabSession }, [port]);
    }).finally(claim.release);
  }
  if (!msg || typeof msg.askId !== "string" || !source) return;
  const from = pathOf(source);
  if (msg.t === "ceremony:offer") {
    const port = event.ports[0];
    if (!port || from === null || from === CEREMONY_PATH) return;
    let release = () => {};
    const kept = new Promise((resolve) => { release = resolve; });
    held.set(msg.askId, { port, release });
    // The offer keeps this worker standing until the ceremony claims its port; the platform's own cap ends a wait nobody claims.
    return kept;
  }
  if (msg.t === "ceremony:claim") {
    const hand = from === CEREMONY_PATH ? held.get(msg.askId) : undefined;
    if (!hand) { source.postMessage({ t: "ceremony:absent", askId: msg.askId }); return; }
    held.delete(msg.askId);
    source.postMessage({ t: "ceremony:port", askId: msg.askId }, [hand.port]);
    hand.release();
  }
};

const visitOf = async () => {
  for (const name of await self.caches.keys()) {
    if (!name.startsWith(VISIT_PREFIX)) continue;
    const cache = await self.caches.open(name);
    if (await cache.match(VISIT_MARK)) return cache;
  }
  return null;
};
const visitPath = (pathname) => pathname === "/index.html" ? "/" : pathname;
const belongsToVisit = (pathname) => pathname === "/" || pathname === "/ceremony.html" || pathname === "/ceremony-broker.js"
  || pathname === "/bundle-closure.json" || pathname === "/genesis/seed.json" || pathname.startsWith("/assets/");

const keptFile = async (path) => {
  const line = Object.hasOwn(BUILT, path) ? BUILT[path] : null;
  if (!line && !Object.hasOwn(DATA, path)) return null;
  const held = await (await visitOf())?.match(path);
  if (!held) return null;
  const bytes = await held.arrayBuffer();
  if (!line) return new Response(bytes, { headers: { "Content-Type": DATA[path], [KEPT_HEADER]: "1" } });
  const digest = [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
  return digest === line.sha256 ? new Response(bytes, { headers: { ...line.headers, [KEPT_HEADER]: "1" } }) : null;
};

const answerPage = async (request, path) => {
  const document = request.mode === "navigate";
  const kept = () => keptFile(path);
  if (alone && !document) { const held = await kept(); if (held) return held; }
  const house = fetch(request).then((response) => response.status >= 500 ? null : response, () => null);
  const patience = document ? new Promise((resolve) => { setTimeout(() => resolve(null), HOUSE_PATIENCE_MS); }) : null;
  const first = await (patience ? Promise.race([house, patience]) : house);
  if (first) { if (document) alone = false; return first; }
  const held = await kept();
  if (held) { if (document) alone = true; return held; }
  return (await house) ?? Response.error();
};

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;
  // While the page stands alone nobody waits on the house's arrival word: the probe hears at once that none answers.
  if (alone && url.pathname === "/.well-known/lar") { event.respondWith(Response.error()); return; }
  const path = visitPath(url.pathname);
  if (belongsToVisit(path)) event.respondWith(answerPage(event.request, path));
});
