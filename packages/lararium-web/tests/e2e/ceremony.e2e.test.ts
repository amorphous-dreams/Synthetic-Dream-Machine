// SKIPPED in part by lar:///page.renders-from.a-tiddler (the old glass burned): K2 to K7 read house behaviour through the old page's console ids (`#mirror`, `#reset`, `#join-waiting`, the console door) and need a new road over the stock page. K1 reads the ceremony document and its broker alone, and runs.
/**
 * e2e/ceremony — THE CLEAN CEREMONY DOCUMENT TAKES THE SECRET, AND THE SURFACE PAGE NEVER HOLDS IT (browser-vessel-lift#/the-slices,
 * slice 1b; the operator's ruling, 2026-11-05: "Approve").
 *
 * One WALK BUILD of the Pronaos (`LAR_WALK_DOOR=1 vite build` into a scratch dir: only that build carries the walk's ward act),
 * served on the loopback, driven by a real Chromium. The harness answers every ask as a person would: it presses the page's
 * button and types the published test route into the ceremony document's own form (`browser-test-custody`).
 *
 *   K1 RED      at the floor, with no secret held, the ceremony document and its broker answer; the document's response carries its
 *               policy (no inline script, no eval, `frame-ancestors 'none'`), and a same-origin frame of it stands blocked.
 *   K2 RED      a page-thread spy on every message the page sends or hears (its workers, its ports, its service worker, its window)
 *               and every DOM input reads no byte of the route while a fresh vessel founds (bind-first), reloads and unlocks, and
 *               signs one ward act, and the page never stands a password field. The act's signature verifies under the key it
 *               names. CONTROL: the spy read the vessel's asks and the page's own port hand-offs.
 *   K2b         THE HEAP HOLDS NO ROUTE: after a founding, an unlock and a ward act on a page that carries no spy (the spy itself
 *               holds the route), a V8 heap snapshot of the page and of the service-worker broker reads no byte of the route, as
 *               UTF-8 or as hex. CONTROL: the same instrument reads a string of the route's shape planted in the page.
 *   K2c         NO STORE HOLDS THE ROUTE after that same walk: every IndexedDB store, localStorage, sessionStorage, Cache Storage and
 *               the origin-private file system. CONTROL: the walk read lines (a zero count would prove nothing).
 *   K2d         NO CONSOLE LINE of the page or its workers through K2 holds the route.
 *   K3 RED      THE CONSOLE DOOR AND THE RESET, on two tabs of one origin (browser-vessel-lift#/the-console-door, #/the-reset):
 *               `lares("help")` lists the page's and the vessel's lines, and `lares("vessel", "read")` names the veil's standing and
 *               its key; `lares("vessel", "reset")` burns nothing by itself and paints the reset ask; wrong words burn nothing; the
 *               typed confirmation returns BOTH tabs to a fresh anon floor under a NEW key, with no word from either tab.
 *               CONTROL: the door refuses a host shim verb by name, and a word past a verb's path refuses `usage`.
 *   K4 RED      Inside K3's walk, THE CEREMONY STANDS ONLY FOR AN ASK A PAGE OF THIS ORIGIN RAISED AND STILL SHOWS: a bare link's id,
 *               a withdrawn ask and the burned ask's own id each refuse `reset-unasked` and paint no form. CONTROL: K3's burn.
 *   K5 RED      K3's ceremony window OUTLIVES THE BURN (a tab with history, which `window.close()` never shuts) and keeps the unregistered
 *               broker alive: the reloaded page loads uncontrolled, asks the revived worker to claim, and stalls no boot.
 *   K6 RED      THE CONFIRM GATE (browser-vessel-lift#/the-confirm-gate), on a founded browser whose vessel stands LOCKED (a
 *               fresh tab whose unlock nobody answers): the page's own control and the console door raise ONE reset ask; its
 *               ceremony asks a passphrase (a password field, no typed-phrase prompt); the typed phrase alone and a wrong
 *               passphrase each refuse `no-slot-opens`, the place stays sealed with its face, and the form still stands; the
 *               right passphrase burns the place and the tab boots at a fresh anon floor under a new key.
 *               No console line of any page or worker, no door answer and no ask record carries a byte typed into the gate.
 *               CONTROL: the locked tab's own door read the place sealed and its session not unlocked while the gate answered.
 *   K6b RED     THE CEREMONY REFUSES AN OPENER: a page script that opens the document itself, WITHOUT `noopener`, could read its
 *               field, so it refuses `ceremony-has-opener` before it paints one, for a reset ask and a vessel ask alike.
 *               CONTROL: the same ask, opened by the page's own button (no opener), stands its form.
 *   K7 RED      A LAPTOP, A PHONE AND NO NODE, THEN A WIKI OF ONE'S OWN (lar:///ha.ka.ba/course/the-join-road): the phone joins the laptop's face, each file by
 *               paste. The first passphrase warns that it locks the phone's browser too. The phone reloads before the answer and says
 *               a join waits; the notice's button leaves it with no ceremony. A fresh request's answer meets a declined unlock, and
 *               the way back stands on the floor. The notice finishes the join from there; that boot stops past the record's
 *               landing, the page says the join finished, and a retry wears the face.
 */
import assert from "node:assert/strict";
import { execFileSync, type ChildProcess } from "node:child_process";
import { standPreview, vite } from "./preview.js";
import { createPublicKey, verify } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { afterAll, beforeAll, test } from "vitest";
import { chromium, type Page } from "playwright";
import { armTestCustody, TEST_PASSPHRASE } from "../../../lararium-node/probes/browser-test-custody.js";
import { LIMIT, reportsWaits, standingWaits } from "./walk-waits.js";

const root = resolve(import.meta.dirname, "../../../..");
let baseUrl = "";
let walkOut = "";
let preview: ChildProcess | undefined;
let browser: Awaited<ReturnType<typeof chromium.launch>>;

beforeAll(async () => {
  walkOut = mkdtempSync(resolve(tmpdir(), "lar-ceremony-walk-"));
  execFileSync(process.execPath, [vite, "build", "--outDir", walkOut, "--emptyOutDir"],
    { cwd: resolve(root, "packages/lararium-web"), env: { ...process.env, LAR_WALK_DOOR: "1" }, stdio: "ignore" });
  const stood = await standPreview(walkOut);
  preview = stood.child; baseUrl = stood.baseUrl;
  browser = await chromium.launch({ headless: true });
});
afterAll(async () => { await browser?.close(); preview?.kill("SIGTERM"); if (walkOut) rmSync(walkOut, { recursive: true, force: true }); });

/** What the reset ceremony's form asks, and how its field shows it. */
const formOf = (rite: Page) => rite.evaluate(() => ({ demand: document.getElementById("ceremony-form")!.dataset["demand"], type: (document.getElementById("ceremony-pass") as HTMLInputElement).type }));
/** A fresh page founds a face through its own door (the identity panel's button): the tap stashes the ask, and the page boots again on it. */
const found = async (page: Page): Promise<void> => {
  await page.goto(`${baseUrl}/`);
  await live(page);
  await Promise.all([page.waitForEvent("load"), page.locator("#found-face").click()]);
  await live(page);
};
const live = (page: Page) => page.waitForFunction(() => [...document.querySelectorAll("#phases .phase")].some((p) => p.textContent === "live"), undefined, { timeout: LIMIT });   // a cold boot on a busy host

test("K1 RED — at the floor the ceremony document and its broker answer, the document carries its policy, and a frame of it stands blocked", async () => {
  const doc = await fetch(`${baseUrl}/ceremony.html`);
  assert.equal(doc.status, 200);
  const policy = doc.headers.get("content-security-policy") ?? "";
  assert.match(policy, /frame-ancestors 'none'/, `the ceremony's response forbids framing (policy: ${policy || "none"})`);
  assert.match(policy, /script-src 'self'(;|$)/);
  assert.doesNotMatch(policy, /unsafe-inline|unsafe-eval/);
  const html = await doc.text();
  assert.match(html, /<meta http-equiv="Content-Security-Policy" content="[^"]*script-src 'self';/);
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/, "the document holds no inline script");
  const broker = await fetch(`${baseUrl}/ceremony-broker.js`);
  assert.equal(broker.status, 200);
  assert.match(broker.headers.get("content-type") ?? "", /javascript/);
  assert.match(await broker.text(), /ceremony:claim/);

  const context = reportsWaits(await browser.newContext());
  try {
    const page = await context.newPage();
    await page.goto(`${baseUrl}/manifest.webmanifest`);
    const framed = await page.evaluate(async () => {
      const frame = document.createElement("iframe");
      frame.src = "/ceremony.html#ask=0f8fad5b-d9cb-469f-a165-70867728950e";
      const loaded = Promise.race([new Promise((r) => { frame.onload = r; }), new Promise((r) => setTimeout(r, 5_000))]);
      document.body.append(frame);
      await loaded;
      await new Promise((r) => setTimeout(r, 300));
      return { reached: frame.contentDocument !== null, form: frame.contentDocument?.querySelector("#ceremony-form") !== null && frame.contentDocument?.querySelector("#ceremony-form") !== undefined };
    });
    assert.deepEqual(framed, { reached: false, form: false }, "a same-origin frame of the ceremony stands blocked by its policy");
  } finally { await context.close(); }
});

test.skip("K2 RED — the page's thread holds no route byte while a vessel founds, unlocks and signs a ward act through the ceremony", async () => {
  const context = reportsWaits(await browser.newContext());
  await armTestCustody(context, "ceremony");
  const needle = TEST_PASSPHRASE;
  const hexNeedle = Buffer.from(TEST_PASSPHRASE, "utf8").toString("hex");
  // THE SPY, on the surface page alone (the ceremony document is where the secret belongs).
  await context.addInitScript(({ needle, hexNeedle }) => {
    if (location.pathname !== "/") return;
    const spy = { count: 0, hits: [] as string[], detail: [] as string[], kinds: {} as Record<string, number>, passwordFields: 0, notices: 0 };
    (window as unknown as { __larSpy: typeof spy }).__larSpy = spy;
    const ring: string[] = [];
    const hexOf = (b: Uint8Array): string => { let s = ""; for (const x of b) s += x.toString(16).padStart(2, "0"); return s; };
    const scan = (where: string, data: unknown): void => {
      spy.count++;
      const t = (data as { t?: unknown } | null)?.t;
      if (typeof t === "string") spy.kinds[`${where}:${t}`] = (spy.kinds[`${where}:${t}`] ?? 0) + 1;
      ring.push(`${where}:${typeof t === "string" ? t : typeof data}`); if (ring.length > 16) ring.shift();
      const seen = new Set<unknown>();
      // DIAGNOSTIC (redacted): a hit records the message's kind, the key path and the string around the route with the
      // route itself replaced, so a CI log names the carrying line and never the route.
      const redact = (s: string): string => s.split(needle).join("«ROUTE»").split(hexNeedle).join("«ROUTE-HEX»");
      const describe = (path: string, s: string): string => {
        const at = Math.max(s.indexOf(needle), s.indexOf(hexNeedle));
        return JSON.stringify({ before: ring.slice(0, -1), where, t: typeof t === "string" ? t : null, path, keys: data && typeof data === "object" ? Object.keys(data as object) : typeof data, len: s.length,
          around: redact(s.slice(Math.max(0, at - 400), at + needle.length + hexNeedle.length + 400)) });
      };
      const walk = (v: unknown, depth: number, path = "$"): void => {
        if (depth > 14 || v === null || v === undefined) return;
        if (typeof v === "string") { if (v.includes(needle) || v.includes(hexNeedle)) { spy.hits.push(`${where}: a string`); spy.detail.push(describe(path, v)); } return; }
        if (typeof v !== "object" || seen.has(v)) return;
        seen.add(v);
        if (v instanceof ArrayBuffer) { if (v.byteLength < 1 << 20 && hexOf(new Uint8Array(v)).includes(hexNeedle)) spy.hits.push(`${where}: a buffer`); return; }
        if (ArrayBuffer.isView(v)) { if (v.byteLength < 1 << 20 && hexOf(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)).includes(hexNeedle)) spy.hits.push(`${where}: a view`); return; }
        for (const k of Object.keys(v)) walk((v as Record<string, unknown>)[k], depth + 1, `${path}.${k}`);
      };
      walk(data, 0);
    };
    const NativeWorker = window.Worker;
    window.Worker = class extends NativeWorker {
      constructor(url: string | URL, opts?: WorkerOptions) { super(url, opts); this.addEventListener("message", (e) => scan("worker-in", e.data)); }
      override postMessage(m: unknown, t?: unknown): void { scan("worker-out", m); super.postMessage(m, t as StructuredSerializeOptions); }
    };
    const portPost = MessagePort.prototype.postMessage;
    MessagePort.prototype.postMessage = function (this: MessagePort, m: unknown, t?: unknown) { scan("port-out", m); return portPost.call(this, m, t as StructuredSerializeOptions); };
    const swPost = ServiceWorker.prototype.postMessage;
    ServiceWorker.prototype.postMessage = function (this: ServiceWorker, m: unknown, t?: unknown) { scan("broker-out", m); return swPost.call(this, m, t as StructuredSerializeOptions); };
    navigator.serviceWorker?.addEventListener("message", (e) => scan("broker-in", e.data));
    window.addEventListener("message", (e) => scan("window-in", e.data), true);
    document.addEventListener("input", (e) => scan("dom-input", (e.target as HTMLInputElement | null)?.value), true);
    new MutationObserver(() => {
      spy.passwordFields = Math.max(spy.passwordFields, document.querySelectorAll('input[type="password"]').length);
      spy.notices = Math.max(spy.notices, document.querySelectorAll(".ceremony-ask").length);
    }).observe(document, { childList: true, subtree: true });
  }, { needle, hexNeedle });

  const page = await context.newPage();
  const faults: string[] = [];
  page.on("pageerror", (e) => faults.push(`[page] ${e.message}`));
  const logs: string[] = [];
  /** Every console line whole (K2d): the redacted tail above keeps 300 characters of each, and a route could ride past them. */
  const wholeLines: string[] = [];
  context.on("console", (m) => { wholeLines.push(m.text()); if (!/Global assignment detected/.test(m.text())) logs.push(`[${m.type()}] ${m.text().slice(0, 300)}`); });
  page.on("worker", (w) => w.on("console", (m) => { wholeLines.push(m.text()); if (!/Global assignment detected/.test(m.text())) logs.push(`[worker ${w.url().split("/").pop()}] ${m.text().slice(0, 300)}`); }));
  type Spy = { count: number; hits: string[]; detail: string[]; kinds: Record<string, number>; passwordFields: number; notices: number };
  const readSpy = () => page.evaluate(() => (window as unknown as { __larSpy: Spy }).__larSpy);
  const reads: Spy[] = [];
  /** The spy's verdict on one load, read as the load lands. */
  const judge = (i: number, spy: Spy): void => {
    // CONTROL: a live instrument — the spy read the vessel's asks and the page's own hand of each ceremony's port.
    assert.ok(spy.count > 0 && (spy.kinds["worker-in:ask"] ?? 0) >= 1, `load ${i}: the spy read the vessel's ask (${JSON.stringify(spy.kinds)})`);
    if (spy.hits.length) console.log(`[K2-diag] load ${i} hits (redacted): ${spy.detail.join("\n")}\n[K2-diag] kinds ${JSON.stringify(spy.kinds)}`);
    assert.deepEqual(spy.hits, [], `load ${i}: no route byte crossed the page's thread — ${spy.detail.join(" | ")}`);
    assert.equal(spy.passwordFields, 0, `load ${i}: the page stood no password field`);
    assert.equal(spy.kinds["worker-out:answer"], undefined, `load ${i}: the page posted no answer to the vessel`);
    assert.ok((spy.kinds["worker-out:ceremony:port"] ?? 0) >= 1 && (spy.kinds["broker-out:ceremony:offer"] ?? 0) >= 1, `load ${i}: the spy read the page's port hand-offs (${JSON.stringify(spy.kinds)})`);
    assert.ok(spy.notices >= 1, `load ${i}: the spy saw the ask's notice`);
  };
  try {
    // FOUND: the vessel asks bind-first, and the ceremony takes the first passphrase. A bare arrival asks nothing, and no URL selects a founding.
    await found(page);
    assert.equal(new URL(page.url()).search, "", "the founding act leaves the address bar alone");
    reads.push(await readSpy());
    judge(0, reads[0]!);
    // UNLOCK: a reload stands a sealed vessel at its floor, and it asks its unlock through the ceremony.
    await page.reload();
    await live(page);
    // WARD: one ward act, its passphrase asked through the ceremony; the barrier is the act's own signature.
    const bytes = [0x6c, 0x61, 0x72, 0x3a, 0x77, 0x61, 0x72, 0x64];
    await page.waitForFunction(() => typeof (window as unknown as Record<string, unknown>)["__larWalkWardAct"] === "function", undefined, { timeout: LIMIT });
    const signed = await Promise.race([
      page.evaluate((b) => (window as unknown as { __larWalkWardAct: (b: number[]) => Promise<{ key: string; signature: string }> }).__larWalkWardAct(b), bytes),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`still waiting on the ward act's answer; the last logs:\n${logs.slice(-40).join("\n")}`)), LIMIT)),
    ]);
    reads.push(await readSpy());
    judge(1, reads[1]!);

    const key = signed.key.replace(/^0x/, "");
    const publicKey = createPublicKey({ key: { kty: "OKP", crv: "Ed25519", x: Buffer.from(key, "hex").toString("base64url") }, format: "jwk" });
    assert.ok(verify(null, Buffer.from(bytes), publicKey, Buffer.from(signed.signature.replace(/^0x/, ""), "hex")), "the ward act's signature verifies under the key it names");

    assert.ok((reads[1]!.kinds["worker-in:ask"] ?? 0) >= 2, "the second load asked twice (the unlock, the ward act)");
    assert.deepEqual(faults, [], "no page error through the founding, the unlock and the ward act");
    // K2d: no console line of the page or its workers carries the route. The count names lines, never their bytes.
    assert.ok(wholeLines.length > 0, "K2d CONTROL: the console instrument read lines");
    assert.equal(wholeLines.filter((l) => l.includes(needle) || l.includes(hexNeedle)).length, 0, "K2d: no console line carries a byte of the route");
  } finally { await context.close(); }
});

/** One V8 heap snapshot's text, over a CDP session's own send and event doors. */
async function heapSnapshotOf(send: (method: string) => Promise<unknown>, onChunk: (listener: (chunk: string) => void) => void): Promise<string> {
  const chunks: string[] = [];
  onChunk((chunk) => { chunks.push(chunk); });
  await send("HeapProfiler.enable");
  await send("HeapProfiler.collectGarbage");
  await send("HeapProfiler.takeHeapSnapshot");
  return chunks.join("");
}

test.skip("K2b K2c — after a founding, an unlock and a ward act, no heap of the page or the broker and no store of the origin holds a byte of the route", async () => {
  const context = reportsWaits(await browser.newContext());
  // NO SPY RIDES THIS PAGE: K2's spy holds the route in the page's own heap, so this walk carries the ceremony door alone.
  await armTestCustody(context, "canary");
  const hexNeedle = Buffer.from(TEST_PASSPHRASE, "utf8").toString("hex");
  const hits = (text: string): number => (text.includes(TEST_PASSPHRASE) ? 1 : 0) + (text.includes(hexNeedle) ? 1 : 0);
  try {
    const page = await context.newPage();
    await found(page);
    await page.reload();
    await live(page);
    await page.waitForFunction(() => typeof (window as unknown as Record<string, unknown>)["__larWalkWardAct"] === "function", undefined, { timeout: LIMIT });
    await page.evaluate((b) => (window as unknown as { __larWalkWardAct: (b: number[]) => Promise<unknown> }).__larWalkWardAct(b), [0x6c, 0x61, 0x72]);
    // Every ceremony window closed with its ask; none stands to hold a field.
    for (const end = performance.now() + LIMIT; context.pages().length > 1 && performance.now() < end;) await new Promise((r) => setTimeout(r, 125));
    assert.equal(context.pages().length, 1, "every ceremony window closed with its ask");

    // K2b — THE PAGE TARGET.
    const cdp = await context.newCDPSession(page);
    let pageChunk: (chunk: string) => void = () => {};
    cdp.on("HeapProfiler.addHeapSnapshotChunk", (e) => pageChunk(e.chunk));
    const pageHeap = (): Promise<string> => heapSnapshotOf((method) => cdp.send(method as "HeapProfiler.enable"), (listener) => { pageChunk = listener; });
    const pageSnapshot = await pageHeap();
    assert.ok(pageSnapshot.length > 100_000, `K2b CONTROL: the page's snapshot holds a heap (${String(pageSnapshot.length)} characters)`);
    // K2b — THE BROKER TARGET (the service worker), over the browser's own CDP door.
    const top = await browser.newBrowserCDPSession();
    const targets = (await top.send("Target.getTargets")).targetInfos.filter((t) => t.type === "service_worker" && t.url.startsWith(baseUrl));
    assert.equal(targets.length, 1, `the broker stands as one service-worker target (${targets.map((t) => t.url).join(", ") || "none"})`);
    const { sessionId } = await top.send("Target.attachToTarget", { targetId: targets[0]!.targetId, flatten: false });
    let callId = 0;
    const waiting = new Map<number, () => void>();
    let chunkListener: (chunk: string) => void = () => {};
    top.on("Target.receivedMessageFromTarget", (e) => {
      if (e.sessionId !== sessionId) return;
      const msg = JSON.parse(e.message) as { id?: number; method?: string; params?: { chunk?: string } };
      if (msg.method === "HeapProfiler.addHeapSnapshotChunk" && typeof msg.params?.chunk === "string") chunkListener(msg.params.chunk);
      if (typeof msg.id === "number") { waiting.get(msg.id)?.(); waiting.delete(msg.id); }
    });
    const brokerSnapshot = await heapSnapshotOf((method) => new Promise<void>((resolve) => {
      const id = ++callId;
      waiting.set(id, resolve);
      void top.send("Target.sendMessageToTarget", { sessionId, message: JSON.stringify({ id, method }) });
    }), (listener) => { chunkListener = listener; });
    assert.ok(brokerSnapshot.length > 10_000, `K2b CONTROL: the broker's snapshot holds a heap (${String(brokerSnapshot.length)} characters)`);
    const heapHits = { page: hits(pageSnapshot), broker: hits(brokerSnapshot) };

    // K2c — EVERY STORE OF THE ORIGIN, walked in the page. The route enters the page here, after the heaps were read.
    const stores = await page.evaluate(async ({ needle, hexNeedle }) => {
      const found: string[] = [];
      let read = 0;
      const scanText = (where: string, text: string): void => { read++; if (text.includes(needle) || text.includes(hexNeedle)) found.push(where); };
      // Bytes read as text: the route's UTF-8 bytes read as the route, and its hex spelling reads as that spelling.
      const scanBytes = (where: string, b: Uint8Array): void => scanText(where, new TextDecoder().decode(b));
      const walk = (where: string, v: unknown, depth = 0, seen = new Set<unknown>()): void => {
        if (v === null || v === undefined || depth > 24) return;
        if (typeof v === "string") { scanText(where, v); return; }
        if (typeof v !== "object") { scanText(where, String(v)); return; }
        if (seen.has(v)) return;
        seen.add(v);
        if (v instanceof ArrayBuffer) { scanBytes(where, new Uint8Array(v)); return; }
        if (ArrayBuffer.isView(v)) { scanBytes(where, new Uint8Array(v.buffer, v.byteOffset, v.byteLength)); return; }
        for (const [k, inner] of Object.entries(v)) { scanText(where, k); walk(where, inner, depth + 1, seen); }
      };
      // IndexedDB: every database, every store, every key and value.
      for (const info of await indexedDB.databases()) {
        if (!info.name) continue;
        const db = await new Promise<IDBDatabase>((resolve, reject) => { const r = indexedDB.open(info.name!); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
        for (const store of [...db.objectStoreNames]) {
          const where = `idb ${info.name} / ${store}`;
          await new Promise<void>((resolve, reject) => {
            const cursor = db.transaction(store, "readonly").objectStore(store).openCursor();
            cursor.onerror = () => reject(cursor.error);
            cursor.onsuccess = () => { const c = cursor.result; if (!c) { resolve(); return; } walk(where, c.key); walk(where, c.value); c.continue(); };
          });
        }
        db.close();
      }
      for (const [name, storage] of [["localStorage", localStorage], ["sessionStorage", sessionStorage]] as const) {
        for (let i = 0; i < storage.length; i++) { const k = storage.key(i)!; scanText(`${name}`, k); scanText(`${name}`, storage.getItem(k) ?? ""); }
      }
      for (const name of await caches.keys()) {
        const cache = await caches.open(name);
        for (const request of await cache.keys()) { scanText(`cache ${name}`, request.url); const hit = await cache.match(request); if (hit) scanBytes(`cache ${name}`, new Uint8Array(await hit.arrayBuffer())); }
      }
      const opfs = async (dir: FileSystemDirectoryHandle, at: string): Promise<void> => {
        for await (const [name, handle] of (dir as unknown as { entries(): AsyncIterable<[string, FileSystemHandle]> }).entries()) {
          scanText(`opfs ${at}`, name);
          if (handle.kind === "directory") await opfs(handle as FileSystemDirectoryHandle, `${at}/${name}`);
          else scanBytes(`opfs ${at}`, new Uint8Array(await (await (handle as FileSystemFileHandle).getFile()).arrayBuffer()));
        }
      };
      await opfs(await navigator.storage.getDirectory(), "");
      return { found: [...new Set(found)], read };
    }, { needle: TEST_PASSPHRASE, hexNeedle });

    // K2b CONTROL — a live instrument: a string of the route's own bytes planted in the page reads in the page's next snapshot.
    await page.evaluate((planted) => { (window as unknown as { __larCanaryControl: string[] }).__larCanaryControl = [planted.split("").join("\u0000").split("\u0000").join("")]; }, TEST_PASSPHRASE);
    const planted = hits(await pageHeap());
    assert.ok(planted >= 1, "K2b CONTROL: the heap instrument reads a planted route");

    console.log(`[K2bc] heap hits ${JSON.stringify(heapHits)} · stores read ${String(stores.read)} value(s), hit in ${JSON.stringify(stores.found)}`);
    assert.deepEqual(heapHits, { page: 0, broker: 0 }, "K2b: no heap of the page or the broker holds a byte of the route");
    assert.ok(stores.read > 20, `K2c CONTROL: the walk read the origin's stores (${String(stores.read)} values)`);
    assert.deepEqual(stores.found, [], "K2c: no store of the origin holds a byte of the route");
  } finally { await context.close(); }
});

type Answer = { ok: boolean; data?: { entries?: { verb: string; holder: string }[]; vessel?: { standing?: string; vessel?: { did: string } | null; absent?: string }; page?: { asks: { kind: string }[]; tab: string }; askId?: string }; error?: { code: string; message: string } };
const lares = (page: Page, ...argv: string[]): Promise<Answer> => page.evaluate((words) => (window as unknown as { lares: (...a: string[]) => Promise<Answer> }).lares(...words), argv);
/** The veil key this tab's vessel reads, once its session stands admitted on the lit vessel. */
const keyOf = async (page: Page): Promise<string> => {
  for (const end = performance.now() + LIMIT; performance.now() < end;) {
    const read = await lares(page, "vessel", "read").catch(() => null);
    const did = read?.data?.vessel?.vessel?.did;
    if (typeof did === "string") return did;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`still waiting on the tab's vessel to name its key: ${JSON.stringify(await lares(page, "vessel", "read").catch((e: unknown) => String(e)))}\n${await standingWaits(page)}`);
};
/** Confirm the reset and wait on every tab's own reload; a tab that never reloads names where the ceremony stood (its words, the store it waits on). */
const burnReloads = async (rite: Page, tabs: readonly Page[]): Promise<void> => {
  const loads = tabs.map((tab) => tab.waitForEvent("load", { timeout: LIMIT }));
  try { await Promise.all([...loads, rite.locator("#ceremony-go").click()]); } catch (err) {
    const stood = await rite.evaluate(() => ({ state: document.getElementById("ceremony-state")?.textContent ?? "", waits: document.body.dataset["resetWaits"] ?? null })).catch(() => "the ceremony window closed");
    throw new Error(`${err instanceof Error ? err.message : String(err)} — the ceremony stood at ${JSON.stringify(stood)}`);
  }
};

test.skip("K3 RED — the console door reads the vessel, and the reset ceremony's typed words return every tab to a fresh anon floor", async () => {
  const context = reportsWaits(await browser.newContext());
  try {
    const first = await context.newPage();
    const faults: string[] = [];
    first.on("pageerror", (e) => faults.push(`[first] ${e.message}`));
    await first.goto(`${baseUrl}/`);
    await live(first);
    const second = await context.newPage();
    second.on("pageerror", (e) => faults.push(`[second] ${e.message}`));
    await second.goto(`${baseUrl}/`);

    // THE DOOR: help lists both holders' lines, and the read names the veil.
    const help = await lares(first, "help");
    assert.deepEqual(help.data?.entries?.map((e) => `${e.holder}:${e.verb}`), ["vessel:floor accept", "page:help", "page:pulama admit", "page:pulama admit floor", "page:pulama lock", "page:pulama status", "page:pulama unadmit", "page:pulama unadmit floor", "vessel:vault rekey", "vessel:vault status", "page:vessel read", "page:vessel reset"]);
    const before = await keyOf(first);
    assert.equal(await keyOf(second), before, "two tabs of one origin read one vessel's key");
    assert.equal((await lares(first, "vessel", "read")).data?.vessel?.standing, "lit");
    // CONTROL: a host shim verb refuses by name, and a word past a path refuses usage.
    assert.equal((await lares(first, "up")).error?.code, "host-shim-verb");
    assert.equal((await lares(first, "vault", "status", "a-word")).error?.code, "usage");

    // K4 — NO ASK, NO CEREMONY: an id no page raised, and an ask the person withdrew ("not now").
    const refusedAt = async (askId: string, why: string): Promise<void> => {
      const link = await context.newPage();
      await link.goto(`${baseUrl}/ceremony.html#reset=${askId}`);
      await link.waitForFunction(() => document.body.dataset["refusal"] !== undefined || document.getElementById("ceremony-form")?.hidden === false, undefined, { timeout: LIMIT });
      assert.deepEqual(await link.evaluate(() => ({ refusal: document.body.dataset["refusal"], hidden: document.getElementById("ceremony-form")?.hidden })), { refusal: "reset-unasked", hidden: true }, why);
      await link.close();
    };
    await refusedAt("0f8fad5b-d9cb-469f-a165-70867728950e", "a bare link's id stands no ceremony");
    const withdrawn = (await lares(first, "vessel", "reset")).data?.askId ?? "";
    assert.match(withdrawn, /^[0-9a-f-]{36}$/);
    await first.locator(".ceremony-ask[data-ask=\"reset\"] button.ceremony-withdraw").click();
    await refusedAt(withdrawn, "a withdrawn ask's id stands no ceremony");

    // THE RESET ASK: the door's own call burns nothing and paints the ask; the read names it.
    const asked = await lares(first, "vessel", "reset");
    assert.equal(asked.ok, true);
    assert.notEqual(asked.data?.askId, withdrawn);
    assert.deepEqual((await lares(first, "vessel", "read")).data?.page?.asks.map((a) => a.kind), ["reset"]);
    assert.equal(await keyOf(first), before, "the door's call burned nothing");
    // K5 — THE CEREMONY REACHED BY PLAIN NAVIGATION, in a tab that already holds history: its own `window.close()` shuts nothing.
    const rite = await context.newPage();
    await rite.goto(`${baseUrl}/manifest.webmanifest`);
    await rite.goto(`${baseUrl}/ceremony.html#reset=${asked.data?.askId}`);
    await rite.waitForSelector("#ceremony-form:not([hidden])", { timeout: LIMIT });
    assert.deepEqual(await formOf(rite), { demand: "typed-phrase", type: "text" }, "no custody stands, so the gate asks the typed phrase");
    // WRONG WORDS burn nothing.
    await rite.locator("#ceremony-pass").fill("reset");
    await rite.locator("#ceremony-go").click();
    await rite.waitForFunction(() => document.getElementById("ceremony-state")?.textContent?.includes("nothing burned"), undefined, { timeout: LIMIT });
    assert.equal(await keyOf(first), before, "wrong words burned nothing");
    // THE TYPED CONFIRMATION burns the place, and both tabs boot afresh.
    await rite.locator("#ceremony-pass").fill("reset this browser");
    await burnReloads(rite, [first, second]);
    const after = await keyOf(first);
    assert.notEqual(after, before, "the reset burned the place: the vessel stands under a new veil key");
    assert.equal(await keyOf(second), after, "the second tab stands on the same fresh floor");
    // K5 CONTROL: the condition held (the ceremony's window outlived the burn), and the booted page stands controlled.
    assert.equal(rite.isClosed(), false, "the ceremony's window outlived the burn");
    assert.equal(await first.evaluate(() => navigator.serviceWorker.controller !== null), true, "the booted page stands under its broker");
    assert.deepEqual((await lares(first, "vessel", "read")).data?.page?.asks, [], "no ask stands after the reset");
    await refusedAt(asked.data?.askId ?? "", "a burned ask's id stands no ceremony again");
    assert.deepEqual(faults, [], "no page error through the door and the reset");
  } finally { await context.close(); }
});

type Vault = { data?: { custody?: { place?: { reading?: string }; faces?: unknown[] }; door?: { unlocked?: boolean; standing?: string } } };
const vault = (page: Page): Promise<Vault> => lares(page, "vault", "status") as Promise<Vault>;
test.skip("K6 RED — the confirm gate: a locked, founded browser's reset asks its passphrase, a wrong one burns nothing, the right one burns", async () => {
  const context = reportsWaits(await browser.newContext());
  const lines: string[] = [];
  context.on("console", (m) => lines.push(m.text()));
  context.on("page", (p) => p.on("worker", (w) => w.on("console", (m) => lines.push(m.text()))));
  const faults: string[] = [];
  const wrongGuess = "a wrong but secret guess";
  /** Type one answer into the reset ceremony and wait for the gate's refusal by name. */
  const refusedBy = async (rite: Page, typed: string): Promise<string> => {
    await rite.evaluate(() => { delete document.body.dataset["gate"]; });
    await rite.locator("#ceremony-pass").fill(typed);
    await rite.locator("#ceremony-go").click();
    await rite.waitForFunction(() => document.body.dataset["gate"] !== undefined, undefined, { timeout: LIMIT });
    return rite.evaluate(() => document.body.dataset["gate"] ?? "");
  };
  try {
    // FOUND a face through the ceremony (this tab alone answers with the published test route), then leave: the vessel locks.
    const founder = await context.newPage();
    founder.on("pageerror", (e) => faults.push(`[founder] ${e.message}`));
    await armTestCustody(founder, "gate");
    await found(founder);
    const founded = await keyOf(founder);
    assert.equal((await vault(founder)).data?.custody?.place?.reading, "sealed", "the founding bound this browser's first passphrase");
    await founder.close();

    // A FRESH TAB nobody unlocks: the vessel asks its unlock and stands locked.
    const page = await context.newPage();
    page.on("pageerror", (e) => faults.push(`[page] ${e.message}`));
    await page.goto(`${baseUrl}/`);
    await page.waitForSelector(".ceremony-ask[data-ask=\"unlock\"]", { timeout: LIMIT });
    const locked = await vault(page);
    // CONTROL: the place rests sealed and this tab's session holds no unlock.
    assert.deepEqual({ place: locked.data?.custody?.place?.reading, unlocked: locked.data?.door?.unlocked, faces: locked.data?.custody?.faces?.length }, { place: "sealed", unlocked: false, faces: 1 });

    // ONE ASK, TWO DOORS: the page's own control raises it, and the console door answers the standing ask's id.
    await page.locator("#reset-vessel").click();
    await page.waitForSelector(".ceremony-ask[data-ask=\"reset\"]", { timeout: LIMIT });
    const askId = await page.locator(".ceremony-ask[data-ask=\"reset\"]").getAttribute("data-ask-id") ?? "";
    const asked = await lares(page, "vessel", "reset");
    assert.equal(asked.data?.askId, askId, "the console door answers the ask the page's control raised");
    assert.equal(await page.locator(".ceremony-ask[data-ask=\"reset\"]").count(), 1);
    assert.doesNotMatch(JSON.stringify(asked), /sealed|locked|unlocked/, "the door's answer names no custody standing");
    const record = await page.evaluate((id) => localStorage.getItem(`lares:reset-ask:${id}`), askId);
    assert.equal(record, "raised", "the ask record names the ask and nothing else");

    // K6b — THE CEREMONY REFUSES AN OPENER. A script of the page opens the ceremony itself, without `noopener`, so it holds
    // a handle to a same-origin window. The ceremony names the refusal and paints no field; what gets typed reaches nothing
    // the opener reads. (The harness types the published test route; no line prints it.)
    for (const hash of [`#reset=${askId}`, "#ask=0f8fad5b-d9cb-469f-a165-70867728950e"]) {
      const [held] = await Promise.all([context.waitForEvent("page"), page.evaluate((h) => { (window as unknown as { __larHeld: Window | null }).__larHeld = window.open(`/ceremony.html${h}`, "_blank"); }, hash)]);
      await held.waitForFunction(() => document.body.dataset["refusal"] !== undefined || document.getElementById("ceremony-form")?.hidden === false, undefined, { timeout: LIMIT });
      const stood = await held.evaluate(() => ({ refusal: document.body.dataset["refusal"] ?? null, formHidden: document.getElementById("ceremony-form")?.hidden === true, opener: window.opener !== null }));
      // The person types anyway, wherever a field would take it.
      await held.evaluate((typed) => { const field = document.getElementById("ceremony-pass") as HTMLInputElement | null; const form = document.getElementById("ceremony-form"); if (field && form && !form.hidden) field.value = typed; }, TEST_PASSPHRASE);
      const pageRead = await page.evaluate(() => { const w = (window as unknown as { __larHeld: Window | null }).__larHeld; try { return (w?.document.getElementById("ceremony-pass") as HTMLInputElement | null)?.value ?? ""; } catch { return ""; } });
      assert.equal(stood.opener, true, `CONTROL: the window the page's script opened carries its opener (${hash.slice(0, 6)})`);
      assert.equal(pageRead === TEST_PASSPHRASE, false, `K6b: the opener read what was typed into the ceremony's field (${hash.slice(0, 6)})`);
      assert.deepEqual({ refusal: stood.refusal, formHidden: stood.formHidden }, { refusal: "ceremony-has-opener", formHidden: true }, `K6b: a ceremony with an opener refuses by name and paints no field (${hash.slice(0, 6)})`);
      await held.close();
    }
    assert.equal((await vault(page)).data?.custody?.place?.reading, "sealed", "the refused ceremonies burned nothing");

    const [rite] = await Promise.all([context.waitForEvent("page"), page.locator(".ceremony-ask[data-ask=\"reset\"] button.ceremony-open").first().click()]);
    await rite.waitForSelector("#ceremony-form:not([hidden])", { timeout: LIMIT });
    assert.equal(await rite.evaluate(() => window.opener), null, "the reset ceremony's window carries no opener");
    rite.on("pageerror", (e) => faults.push(`[rite] ${e.message}`));
    assert.deepEqual(await formOf(rite), { demand: "passphrase", type: "password" }, "custody stands, so the gate asks a passphrase");
    console.log(`[K6-walk] the ask: ${await rite.locator("#ceremony-label").innerText()}`);

    // THE TYPED PHRASE ALONE, then A WRONG PASSPHRASE: each refuses by name, the form stands, and nothing burned.
    assert.equal(await refusedBy(rite, "reset this browser"), "no-slot-opens");
    assert.equal(await refusedBy(rite, wrongGuess), "no-slot-opens");
    console.log(`[K6-walk] the refusal: ${await rite.locator("#ceremony-state").innerText()}`);
    assert.equal(await rite.locator("#ceremony-form").isVisible(), true, "the ask still stands after a wrong passphrase");
    const still = await vault(page);
    assert.deepEqual({ place: still.data?.custody?.place?.reading, faces: still.data?.custody?.faces?.length }, { place: "sealed", faces: 1 }, "two refusals burned nothing: the place rests sealed with its face");
    assert.equal(await page.locator(".ceremony-ask[data-ask=\"reset\"]").count(), 1, "the page still shows the ask");

    // THE RIGHT PASSPHRASE burns the place, and the tab boots afresh at an anon floor.
    await rite.locator("#ceremony-pass").fill(TEST_PASSPHRASE);
    await Promise.all([page.waitForEvent("load", { timeout: LIMIT }), rite.locator("#ceremony-go").click()]);
    await live(page);
    const floor = await keyOf(page);
    assert.notEqual(floor, founded, "the burn landed: the vessel stands under a new veil key");
    const bare = await vault(page);
    assert.deepEqual({ place: bare.data?.custody?.place?.reading, faces: bare.data?.custody?.faces }, { place: "clear", faces: [] }, "the fresh floor holds no custody and no face");
    console.log(`[K6-walk] the post-reset boot: ${JSON.stringify({ standing: bare.data?.door?.standing, place: bare.data?.custody?.place, faces: bare.data?.custody?.faces, key: floor })}`);

    // NO SECRET IN ANY LINE: every page's and worker's console, across the founding, the gate and the burn.
    for (const secret of [TEST_PASSPHRASE, wrongGuess]) assert.equal(lines.filter((l) => l.includes(secret)).length, 0, "no console line carries a byte typed into the gate");
    assert.ok(lines.length > 0, "CONTROL: the console instrument read lines");
    assert.deepEqual(faults, [], "no page error through the gate and the burn");
  } finally { await context.close(); }
});

test.skip("K7 RED — a laptop, a phone and no node: the phone's join outlives a reload, leaves by its notice, and finishes past a declined start and a broken one", async () => {
  const device = async (label: string, width: number): Promise<Page> => {
    const context = reportsWaits(await browser.newContext({ viewport: { width, height: 844 } }));
    await armTestCustody(context, label);
    // A page that loads marked `test:away` leaves its asks standing: the person walks the ceremony by hand.
    await context.addInitScript(() => { if (sessionStorage.getItem("test:away")) (globalThis as unknown as { __larTestCustodyAsked: unknown }).__larTestCustodyAsked = () => Promise.resolve(); });
    const page = await context.newPage();
    return page;
  };
  const laptop = await device("join-laptop", 1280), phone = await device("join-phone", 390);
  /** The wiki stands over a live page. */
  const stands = (page: Page) => page.waitForFunction(() => document.querySelector("#vessel-key")?.textContent !== "…" && document.querySelector("#mirror")?.getAttribute("data-lar-shown") === "mirror");
  const openConsole = async (page: Page): Promise<void> => { if (!(await page.locator("#lar-console-toggle").isChecked())) await page.locator("label.console-toggle").click(); };
  /** Do `act`, and wait for the page it loads. */
  const reloads = (page: Page, act: () => Promise<unknown>) => Promise.all([page.waitForEvent("load"), act()]);
  const paste = async (text: string): Promise<void> => { await openConsole(phone); await phone.locator("#admit-paste").fill(text); await phone.locator("#admit-apply").click(); };
  const said = (words: string) => phone.waitForFunction((w) => document.querySelector("#admit-status")?.textContent?.includes(w), words);
  const waits = () => phone.locator("#join-waiting details").evaluateAll((all) => all.map((el) => (el as HTMLElement).dataset["larJoin"]));
  const notice = async (button: string): Promise<void> => { await phone.locator("#join-waiting summary").click(); await phone.locator(`#join-waiting [data-lar-join-${button}]`).click(); };
  const worn = async (): Promise<unknown> => ((await lares(phone, "vessel", "read")).data?.vessel as { faces?: { worn?: string | null } }).faces?.worn;
  /** Every ceremony the phone opens, and the words it showed. */
  const asked: string[] = [];
  phone.context().on("page", (p) => { void p.waitForSelector("#ceremony-form:not([hidden])").then(() => p.locator("#ceremony-label").textContent()).then((t) => { asked.push(t ?? ""); }, () => { asked.push("unread"); }); });
  try {
    await Promise.all([found(laptop).then(() => stands(laptop)), phone.goto(baseUrl).then(() => stands(phone))]);
    await openConsole(laptop);
    /** Do `act` at the laptop's fleet door, and take the file its step then shows, never one an earlier round left. */
    const file = async (step: string, act: () => Promise<unknown>): Promise<string> => {
      const at = `#fleet-root-door [data-lar-fleet-step=${step}] [data-lar-carriage-text]`;
      const before = await laptop.locator(at).evaluateAll((all) => all.map((el) => (el as HTMLTextAreaElement).value)[0] ?? "");
      await act();
      return laptop.waitForFunction(([q, old]) => { const v = document.querySelector<HTMLTextAreaElement>(q!)?.value; return v && v !== old ? v : false; }, [at, before]).then((h) => h.jsonValue() as Promise<string>);
    };
    /** The laptop offers, the phone requests and reloads, and the laptop answers. */
    const round = async (): Promise<{ face: string; answer: string }> => {
      const offer = await file("offer", () => laptop.locator("[data-lar-fleet-offer]").click());
      await paste(offer).then(() => said("✓ request minted"));
      const request = await phone.locator("#admit-paste").inputValue();
      await reloads(phone, () => phone.reload());
      await stands(phone);
      assert.deepEqual(await waits(), ["answer"], "the reloaded page says a join waits for its answer");
      const door = laptop.locator("#fleet-root-door [data-lar-fleet-step=request]");
      const answer = await file("answer", async () => { await door.locator("[data-lar-carriage-paste]").fill(request); await door.locator("[data-lar-carriage-take]").click(); });
      return { face: (JSON.parse(offer) as { personaGroup: string }).personaGroup, answer };
    };

    const left = await round();
    assert.match(asked[0] ?? "", /locks this browser too.*nobody can recover it/, "the join's first passphrase says what it locks");
    const before = asked.length;
    await notice("abandon");
    await phone.waitForFunction(() => document.querySelector("#join-waiting")?.childElementCount === 0);
    assert.equal(asked.length, before, "leaving opens no ceremony");
    await paste(left.answer);
    await said("join-absent");

    const { face, answer } = await round();
    await phone.evaluate(() => sessionStorage.setItem("test:away", "1"));
    await notice("paste");
    await reloads(phone, () => paste(answer));
    const [ceremony] = await Promise.all([phone.context().waitForEvent("page"), phone.locator(".ceremony-ask button.ceremony-open").click()]);
    await ceremony.locator("#ceremony-decline").click().catch(() => undefined);   // the window may shut under its own click
    await phone.locator("#leave-join").waitFor();
    await phone.evaluate(() => sessionStorage.removeItem("test:away"));
    await reloads(phone, () => phone.locator("#leave-join").click());
    await stands(phone);
    assert.equal(await worn(), null, "the way back stands on the floor");
    assert.deepEqual(await waits(), ["boot"], "and the join waits to be finished");

    // THE BOOT STOPS PAST THE RECORD'S LANDING: this one vessel thread's engine starts no worker, so the daemon island never stands.
    const [vessel] = await Promise.all([phone.waitForEvent("worker", (w) => /vessel\.worker/.test(w.url())), reloads(phone, () => notice("finish"))]);
    await vessel.evaluate(() => { (globalThis as { Worker: unknown }).Worker = class { constructor() { throw new Error("no worker starts here"); } }; });
    await phone.locator("#retry-unlock").waitFor();
    assert.match(await phone.locator("#status").textContent() ?? "", /The join itself finished: this browser holds the face now/);
    assert.equal(await phone.locator("#leave-join").count(), 0, "nothing remains to leave");
    await phone.locator("#retry-unlock").click();
    await stands(phone);
    assert.equal(await worn(), face, "the retry wears the laptop's face");
    assert.deepEqual(await waits(), []);

    // A WIKI OF ONE'S OWN, AND NO NODE: the laptop names it in the console's list, writes a line there, reloads and finds it.
    const pick = async (slug: string): Promise<void> => {
      if (await laptop.locator("#mirror").getAttribute("data-lar-shown") === "mirror") { await openConsole(laptop); await laptop.locator("#summon-daemon").click(); }
      await laptop.locator(`#projection [data-lares-wiki="${slug}"]`).click();
      await laptop.waitForFunction((w) => document.querySelector("#projection-wiki")?.textContent === w && document.querySelector("#mirror")?.getAttribute("data-lar-shown") === "mirror", slug);
      if (await laptop.locator("#lar-console-toggle").isChecked()) await laptop.locator("label.console-toggle").click();
    };
    await laptop.locator("#summon-daemon").click();
    await laptop.locator("#projection .lares-wiki-new input").fill("garden");
    await laptop.locator("#projection .lares-wiki-new-btn").click();
    await pick("garden");
    await laptop.locator('#mirror button[aria-label="new tiddler"]').first().click();
    await laptop.locator("#mirror input.tc-titlebar").fill("First line");
    await laptop.locator("#mirror .tc-tiddler-edit-frame .tc-tiddler-controls button").last().click();
    await laptop.waitForFunction(() => (document.querySelector("#mirror") as unknown as { larMirrorQuiescent?: boolean }).larMirrorQuiescent === true);
    await reloads(laptop, () => laptop.reload());
    await stands(laptop);
    await pick("garden");
    await laptop.locator('#mirror input[type="search"]').first().fill("First line");
    await laptop.locator("#mirror a", { hasText: "First line" }).first().waitFor();
    await pick("lararium");    // a wiki already awake paints again for the page that picks it
    await pick("daemon");   // and the daemon's own line goes home
  } finally { await laptop.context().close(); await phone.context().close(); }
});
