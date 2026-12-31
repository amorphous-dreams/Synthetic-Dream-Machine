/**
 * kept-build — A VESSEL KEEPS THE CODE IT RUNS, AND A NEWER BUILD WAITS FOR THE PERSON.
 *
 * Once a vessel boots in this browser it stands as a node of its own: the peer that seeded it invited it and never becomes a
 * condition for its next waking, nor the hand that replaces its code (lar:///ha.ka.ba/lares/api/pono/local-first;
 * lar:///ha.ka.ba/kina/canon-arrives-before-its-code). The seed's blobs already rest in the browser's own CAS
 * (`browser-genesis`). This module keeps the code: the page and ceremony documents, the closure, and every file the closure names.
 *
 * ONE BUILD STANDS, named by a pointer (`lares-standing`). The broker (`public/ceremony-broker.js`) answers every page document
 * and code file from it first, always. The first build a vessel keeps stands at once: the vessel booted from that very code.
 *
 * A NEWER BUILD WAITS. `keepPeerBuild` asks the seeding peer past the broker (`X-Lares-Ask-Peer`). Where the peer serves another
 * build, it keeps that build BESIDE the standing one: each code file re-hashes against its closure line, each document names only
 * code the closure names, and the mark lands last, so a waiting build reads `verified` only once it rests whole. It never moves
 * the pointer. `takeWaitingBuild` moves it, and only the person's accept calls that (the one offer that moves canon); the next
 * load then runs the new build.
 *
 * A LEFT BUILD KEEPS ITS FILES WHILE A TAB RUNS IT. Each tab holds a shared lock named by its own code (`holdOwnCode`), a sleeping tab
 * too, and the broker answers that tab's code from the build it left. Once no tab holds one of its files, the build leaves
 * (`clearLeftBuilds`). Every tab hears the accept (`BUILD_TAKEN`) and turns once its own words rest (`vessel-boot.ts`).
 *
 * EACH BUILD CARRIES ITS OWN LINES (`/lares-build-lines`), which the broker weighs each kept file against: the broker's script
 * comes from the origin by the browser's own update check, so a newer script must still answer for the build that stands.
 *
 * THE SEED rests apart (`keepSeed`): the seed this vessel last stood on, which the broker hands back where the peer stays away.
 */
import { BUNDLE_CLOSURE_PATH, GENESIS_SEED_PATH, parseBundleClosure, readServedBundle, type ServedBundle } from "@lararium/browser/bundle-closure";

/** The broker spells each of these names again: a classic worker script imports nothing. */
export const KEPT_BUILD_PREFIX = "lares-build-";
export const KEPT_BUILD_MARK = "/lares-build-whole";
export const KEPT_BUILD_LINES = "/lares-build-lines";
/** Marks a build the person moved off: it answers the tabs that still run it, and waits for nobody. */
export const KEPT_BUILD_LEFT = "/lares-build-left";
/** The channel that carries an accept to every tab of this browser. */
export const BUILD_TAKEN = "lares-build-taken";
const RUNS_LOCK = "lares-runs:";
export const STANDING_CACHE = "lares-standing";
export const STANDING_AT = "/lares-standing";
export const SEED_CACHE = "lares-seed";
export const ASK_PEER_HEADER = "X-Lares-Ask-Peer";
/** The cache name of the era before a build stood by a pointer; a keep clears what it left. */
const OLD_PREFIX = "lares-visit-";

const DOCUMENTS = ["/", "/ceremony.html"] as const;
/** The headers a kept document answers under again: its type and the policies the peer served it with. */
const DOCUMENT_HEADERS = ["content-type", "content-security-policy", "cross-origin-opener-policy", "cross-origin-embedder-policy", "cross-origin-resource-policy", "referrer-policy", "permissions-policy", "x-frame-options", "x-content-type-options"] as const;

/** One kept file's line: what its bytes hash to, and the headers it answers under. */
export interface BuildLine { readonly sha256: string; readonly headers: Record<string, string> }

/** A build that waits beside the standing one. `verified` reads true only where it rests whole, each file re-hashed. */
export interface WaitingBuild { readonly build: string; readonly verified: boolean; readonly files: number }
/** What this browser keeps: the build that stands (null before the first keep), and one that waits (null where none does). */
export interface BuildReading { readonly standing: string | null; readonly waiting: WaitingBuild | null }

async function sha256Hex(bytes: ArrayBuffer): Promise<string> {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const buildOf = (cacheName: string): string => cacheName.slice(KEPT_BUILD_PREFIX.length);

/** The cache name the pointer names, or null where no build stands. */
async function standingName(): Promise<string | null> {
  const pointer = await (await caches.open(STANDING_CACHE)).match(STANDING_AT);
  const name = pointer ? (await pointer.text()).trim() : "";
  return name.startsWith(KEPT_BUILD_PREFIX) && await caches.has(name) ? name : null;
}

/** Read what this browser keeps. It writes nothing; a browser with no cache here reads as keeping nothing. */
export async function readBuilds(): Promise<BuildReading> {
  if (typeof caches === "undefined") return { standing: null, waiting: null };
  try {
    const standing = await standingName();
    let waiting: WaitingBuild | null = null;
    for (const name of await caches.keys()) {
      if (!name.startsWith(KEPT_BUILD_PREFIX) || name === standing) continue;
      const cache = await caches.open(name);
      if (await cache.match(KEPT_BUILD_LEFT)) continue;
      const verified = await cache.match(KEPT_BUILD_MARK) !== undefined;
      // One build waits: a whole one outranks one whose keep broke off.
      if (waiting === null || (verified && !waiting.verified)) waiting = { build: buildOf(name), verified, files: (await cache.keys()).length };
    }
    return { standing: standing ? buildOf(standing) : null, waiting };
  } catch { return { standing: null, waiting: null }; }
}

/**
 * Ask the seeding peer for its build and keep it. The first build this browser keeps stands; a later, differing one waits.
 * Answers what the browser keeps after, or why the keep broke off; it never throws, since a boot never waits on it.
 */
export async function keepPeerBuild(): Promise<BuildReading | { readonly why: string }> {
  if (typeof caches === "undefined") return { why: "this browser holds no cache here" };
  try {
    const ask = async (path: string, want?: string): Promise<{ response: Response; bytes: ArrayBuffer }> => {
      const response = await fetch(path, { cache: "no-store", headers: { [ASK_PEER_HEADER]: "1" } });
      if (!response.ok) throw new Error(`${path} answered ${response.status}`);
      const bytes = await response.clone().arrayBuffer();
      if (want !== undefined && await sha256Hex(bytes) !== want) throw new Error(`${path} hashes apart from the line its closure names`);
      return { response, bytes };
    };
    const documents = await Promise.all(DOCUMENTS.map(async (path) => ({ path, ...await ask(path) })));
    const closureRead = await ask(BUNDLE_CLOSURE_PATH);
    const digests = await Promise.all([closureRead, ...documents].map((d) => sha256Hex(d.bytes)));
    const name = `${KEPT_BUILD_PREFIX}${await sha256Hex(new TextEncoder().encode(digests.join("\n")).buffer as ArrayBuffer)}`;
    const standing = await standingName();
    const cache = await caches.open(name);
    if (!await cache.match(KEPT_BUILD_MARK)) {
      const closure = parseBundleClosure(new Uint8Array(closureRead.bytes));
      if (!closure) throw new Error(`${BUNDLE_CLOSURE_PATH} names no closure`);
      const named = new Set(closure.files.map((f) => f.path));
      for (const { path, bytes } of documents) {
        for (const [, asset] of new TextDecoder().decode(bytes).matchAll(/["'](\/assets\/[^"']+\.(?:m?js|css|wasm))["']/g)) {
          if (!named.has(asset!)) throw new Error(`${path} names ${asset}, which the closure names not`);
        }
      }
      const lines: Record<string, BuildLine> = {};
      const typeOf = (response: Response, fallback: string): string => response.headers.get("content-type") ?? fallback;
      documents.forEach(({ path, response }, i) => {
        const headers: Record<string, string> = {};
        for (const header of DOCUMENT_HEADERS) { const value = response.headers.get(header); if (value !== null) headers[header] = value; }
        lines[path] = { sha256: digests[i + 1]!, headers };
      });
      lines[BUNDLE_CLOSURE_PATH] = { sha256: digests[0]!, headers: { "content-type": "application/json" } };
      for (const { path, response } of documents) await cache.put(path, response);
      await cache.put(BUNDLE_CLOSURE_PATH, closureRead.response);
      for (const file of closure.files) {
        const read = await ask(file.path, file.sha256);
        lines[file.path] = { sha256: file.sha256, headers: { "content-type": typeOf(read.response, "application/javascript") } };
        await cache.put(file.path, read.response);
      }
      await cache.put(KEPT_BUILD_LINES, new Response(JSON.stringify(lines), { headers: { "content-type": "application/json" } }));
      await cache.put(KEPT_BUILD_MARK, new Response("whole"));
    }
    // A build the person once left, served afresh by the peer, waits like any other.
    if (name !== standing) await cache.delete(KEPT_BUILD_LEFT);
    // The first build this browser keeps stands: the vessel booted from that very code. A later one never moves the pointer here.
    if (standing === null) await (await caches.open(STANDING_CACHE)).put(STANDING_AT, new Response(name));
    // One build waits at most: an older waiting build, and every cache of the era before, leaves.
    for (const other of await caches.keys()) {
      const stale = other.startsWith(OLD_PREFIX) || (other.startsWith(KEPT_BUILD_PREFIX) && other !== name && other !== standing);
      if (stale && !(other.startsWith(KEPT_BUILD_PREFIX) && await (await caches.open(other)).match(KEPT_BUILD_LEFT))) await caches.delete(other);
    }
    return await readBuilds();
  } catch (error) {
    return { why: error instanceof Error ? error.message : String(error) };
  }
}

/**
 * THE PERSON'S ACCEPT MOVES THE POINTER. The waiting build stands from the next load, and the older one reads as left. A build that
 * waits unverified, or none, refuses by name and moves nothing.
 *
 * THE KEEPER ADMITS THE BUILD FIRST. It serves keys only to code this place admits, so `admit` asks the person's passphrase and answers the
 * image it admitted (the digest of the closure record), or null where this browser seals no key. Where it refuses, nothing moves.
 */
export async function takeWaitingBuild(admit: () => Promise<string | null>): Promise<{ readonly taken: string } | { readonly why: string }> {
  if (typeof caches === "undefined") return { why: "this browser holds no cache here" };
  try {
    const before = await readBuilds();
    if (before.waiting === null) return { why: "no build waits" };
    if (!before.waiting.verified) return { why: `the waiting build ${before.waiting.build.slice(0, 12)} rests unverified` };
    const admitted = await admit();
    // The person agreed to one build: another that came to wait meanwhile asks for a yes of its own.
    if (admitted !== null && admitted !== await imageOf(`${KEPT_BUILD_PREFIX}${before.waiting.build}`)) return { why: "another build waits than the one admitted" };
    // THE MARK LANDS BEFORE THE POINTER MOVES: a break between the two leaves the standing build on its feet, and no left build ever waits as an offer.
    if (before.standing !== null) await (await caches.open(`${KEPT_BUILD_PREFIX}${before.standing}`)).put(KEPT_BUILD_LEFT, new Response("left"));
    await (await caches.open(STANDING_CACHE)).put(STANDING_AT, new Response(`${KEPT_BUILD_PREFIX}${before.waiting.build}`));
    return { taken: before.waiting.build };
  } catch (error) {
    return { why: error instanceof Error ? error.message : String(error) };
  }
}

/** The image one kept build carries: its closure record's digest. */
async function imageOf(name: string): Promise<string | null> {
  const closure = await (await caches.open(name)).match(BUNDLE_CLOSURE_PATH);
  return closure ? sha256Hex(await closure.arrayBuffer()) : null;
}

/** The image of the build that waits whole, or null where none does. */
export async function waitingImage(): Promise<string | null> {
  const { waiting } = await readBuilds();
  return waiting?.verified ? imageOf(`${KEPT_BUILD_PREFIX}${waiting.build}`) : null;
}

/** Read the kept build that carries `image`, every file its closure names re-hashed from the cache; the origin answers nothing here. */
export async function readKeptBuild(image: string): Promise<ServedBundle> {
  for (const name of typeof caches === "undefined" ? [] : await caches.keys()) {
    if (!name.startsWith(KEPT_BUILD_PREFIX) || await imageOf(name) !== image) continue;
    const cache = await caches.open(name);
    return readServedBundle({ origin: "", fetchFn: (async (path: string) => await cache.match(path) ?? new Response(null, { status: 404 })) as typeof fetch });
  }
  return { ok: false, reading: "bundle-closure-absent", why: "this browser keeps no build of that image" };
}

/** Hold this tab's own code for the page's life, by the path of a file its build names. */
export function holdOwnCode(locks: Pick<LockManager, "request"> | undefined, path: string): void {
  void locks?.request(`${RUNS_LOCK}${path}`, { mode: "shared" }, () => new Promise<void>(() => {})).catch(() => { /* an engine that refuses the lock holds nothing */ });
}

/** The builds the person moved off, each with the paths its lines name. */
async function leftBuilds(): Promise<{ readonly name: string; readonly names: (path: string) => boolean }[]> {
  const standing = await standingName(), left = [];
  for (const name of await caches.keys()) {
    if (!name.startsWith(KEPT_BUILD_PREFIX) || name === standing) continue;
    const cache = await caches.open(name);
    if (!await cache.match(KEPT_BUILD_LEFT)) continue;
    const lines = await (await cache.match(KEPT_BUILD_LINES))?.json().catch(() => null) as Record<string, unknown> | null | undefined;
    left.push({ name, names: (path: string) => !!lines && Object.hasOwn(lines, path) });
  }
  return left;
}

/** Clear each left build no tab runs. A browser that cannot say which tabs run keeps them. */
export async function clearLeftBuilds(locks: Pick<LockManager, "query"> | undefined): Promise<void> {
  if (typeof caches === "undefined" || !locks) return;
  try {
    const left = await leftBuilds();
    const running = ((await locks.query()).held ?? []).flatMap((lock) => lock.name?.startsWith(RUNS_LOCK) ? [lock.name.slice(RUNS_LOCK.length)] : []);
    for (const { name, names } of left) if (!running.some(names)) await caches.delete(name);
  } catch { /* a left build rests until a later start clears it */ }
}

/** Whether the code at `path` belongs to a build the person moved off, and not to the one that stands. */
export async function ownCodeLeft(path: string): Promise<boolean> {
  if (typeof caches === "undefined") return false;
  try {
    const standing = await standingName();
    const lines = standing && await (await (await caches.open(standing)).match(KEPT_BUILD_LINES))?.json() as Record<string, unknown> | undefined;
    return !(lines && Object.hasOwn(lines, path)) && (await leftBuilds()).some(({ names }) => names(path));
  } catch { return false; }
}

/** Keep the seed this vessel stood on (`seedCid`: the sha256 of its bytes as served). It never throws. */
export async function keepSeed(seedCid: string): Promise<boolean> {
  if (typeof caches === "undefined") return false;
  try {
    const response = await fetch(GENESIS_SEED_PATH, { cache: "no-store", headers: { [ASK_PEER_HEADER]: "1" } });
    if (!response.ok || await sha256Hex(await response.clone().arrayBuffer()) !== seedCid) return false;
    await (await caches.open(SEED_CACHE)).put(GENESIS_SEED_PATH, response);
    return true;
  } catch { return false; }
}
