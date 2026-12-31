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
// THE VESSEL STANDS ON ITS OWN CODE. Once a vessel boots in this browser it stands as a node of its own, and no origin replaces its
// code by itself. The page keeps the build it runs (`src/kept-build.ts`: public bytes alone, each hashed, a mark landing last),
// and ONE kept build STANDS, named by a pointer. This worker answers every page document and code file from the standing build
// first, always; the seeding peer answers only what no build here holds (a first arrival).
//
// A NEWER BUILD WAITS. The page asks the seeding peer for its build past this worker (`X-Lares-Ask-Peer`), verifies it whole and
// keeps it BESIDE the standing one. It takes over by the person's act alone, the same accept that moves canon
// (`takeWaitingBuild`): that act moves the pointer, and this worker answers from the new build at the next load.
//
// EACH KEPT BUILD CARRIES ITS OWN LINES (`/lares-build-lines`: the sha256 and headers of each file), since the browser re-reads
// this script from the origin by its own update check, and a newer script must still answer for the build that stands. A kept
// file whose bytes hash apart from its line answers as if nothing were kept. Any script of this origin may write a cache, and so
// may rewrite a build's bytes together with its lines: the lines weigh a torn or mixed build, never a page that turned thief.
// `BUILT` still carries this script's own build lines; where a kept file matches its `BUILT` line, the build's own headers answer.
//
// THE SEED CROSSES AS CANON, never as code: the seeding peer answers for it first, and the seed this vessel last stood on answers
// where the peer stays away (`X-Lares-Kept` marks every kept answer, so the page reads who answered).
const BUILT = /*built-lines*/{}/*built-lines*/;
const BUILD_PREFIX = "lares-build-";
const BUILD_MARK = "/lares-build-whole";
const BUILD_LINES = "/lares-build-lines";
const BUILD_LEFT = "/lares-build-left";
const STANDING_CACHE = "lares-standing";
const STANDING_AT = "/lares-standing";
const SEED_CACHE = "lares-seed";
const SEED_PATH = "/genesis/seed.json";
const KEPT_HEADER = "X-Lares-Kept";
const ASK_PEER_HEADER = "X-Lares-Ask-Peer";
const PEER_PATIENCE_MS = 4000;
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

/** The build that stands: the cache the pointer names, whole, with its own lines. Null where none stands yet. */
const standingBuild = async () => {
  try {
    const pointer = await (await self.caches.open(STANDING_CACHE)).match(STANDING_AT);
    if (!pointer) return null;
    const name = (await pointer.text()).trim();
    if (!name.startsWith(BUILD_PREFIX) || !(await self.caches.has(name))) return null;
    const cache = await self.caches.open(name);
    const lines = await cache.match(BUILD_LINES);
    if (!lines || !(await cache.match(BUILD_MARK))) return null;
    const read = JSON.parse(await lines.text());
    return read && typeof read === "object" ? { cache, lines: read } : null;
  } catch { return null; }
};
const ownPath = (pathname) => pathname === "/index.html" ? "/" : pathname;
const belongsToBuild = (pathname) => pathname === "/" || pathname === "/ceremony.html" || pathname === "/ceremony-broker.js"
  || pathname === "/bundle-closure.json" || pathname.startsWith("/assets/");

/** The builds the person moved off: a tab that still runs one asks for its code here. */
const leftBuildOf = async (path) => {
  try {
    for (const name of await self.caches.keys()) {
      if (!name.startsWith(BUILD_PREFIX)) continue;
      const cache = await self.caches.open(name);
      if (!(await cache.match(BUILD_LEFT)) || !(await cache.match(BUILD_MARK))) continue;
      const held = await cache.match(BUILD_LINES);
      const lines = held && JSON.parse(await held.text());
      if (lines && typeof lines === "object" && Object.hasOwn(lines, path)) return { cache, lines };
    }
  } catch { /* an unreadable left build answers nothing */ }
  return null;
};

const keptFile = async (path) => {
  const stands = await standingBuild();
  // A DOCUMENT COMES FROM THE STANDING BUILD ALONE; a code file, named by its own bytes, may come from one a tab still runs.
  const build = stands && !Object.hasOwn(stands.lines, path) && path.startsWith("/assets/") ? await leftBuildOf(path) : stands;
  const line = build && Object.hasOwn(build.lines, path) ? build.lines[path] : null;
  if (!line || typeof line.sha256 !== "string") return null;
  const held = await build.cache.match(path);
  if (!held) return null;
  const bytes = await held.arrayBuffer();
  const digest = [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const built = Object.hasOwn(BUILT, path) && BUILT[path].sha256 === digest ? BUILT[path].headers : line.headers;
  return digest === line.sha256 ? new Response(bytes, { headers: { ...built, [KEPT_HEADER]: "1" } }) : null;
};

/** The vessel's own code first; the seeding peer answers only what no standing build holds. */
const answerOwn = async (request, path) => (await keptFile(path)) ?? fetch(request);

/** The seed: the seeding peer first, and the seed this vessel last stood on where the peer stays away. */
const answerSeed = async (request) => {
  const peer = fetch(request).then((response) => response.status >= 500 ? null : response, () => null);
  const patience = new Promise((resolve) => { setTimeout(() => resolve(null), PEER_PATIENCE_MS); });
  const first = await Promise.race([peer, patience]);
  if (first) return first;
  const held = await (await self.caches.open(SEED_CACHE)).match(SEED_PATH).catch(() => undefined);
  if (held) return new Response(await held.arrayBuffer(), { headers: { "Content-Type": "application/json", [KEPT_HEADER]: "1" } });
  return (await peer) ?? Response.error();
};

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;
  // The page asks the seeding peer itself (a newer build, the seed it keeps): this worker stands aside.
  if (event.request.headers && event.request.headers.get(ASK_PEER_HEADER)) return;
  const path = ownPath(url.pathname);
  if (path === SEED_PATH) event.respondWith(answerSeed(event.request));
  else if (belongsToBuild(path)) event.respondWith(answerOwn(event.request, path));
});
