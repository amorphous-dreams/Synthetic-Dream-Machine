/**
 * e2e/shared-keeper-doors — THE KEEPER HALF ALONE, on Chromium and Firefox.
 *
 * A default build served on the loopback. Each page speaks to the BUILT shared keeper over its own doors, with no vessel and no
 * face founded on any house: a scratch profile's keystore takes one place seal and one unnamed face.
 *
 *   held     page B stays connected while page A reloads; B reads the place open and the face held after it.
 *   admits   a session page A dials answers `session`: the keeper read the bundle's closure and admitted it and the floor.
 *   ward     the keeper mints a face's ward key, which spawns a ward worker from the keeper's own thread (`ward.key-mint`,
 *            a founding's act). Chromium's SharedWorker offers no `Worker`, so this reads red there.
 */
import assert from "node:assert/strict";
import { execFileSync, type ChildProcess } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { afterAll, beforeAll, test } from "vitest";
import { chromium, firefox, type Page } from "playwright";
import { KEEPER_PROTOCOL } from "@lararium/mesh/keeper-wire";
import { standPreview, vite } from "./preview.js";

const root = resolve(import.meta.dirname, "../../../..");
let baseUrl = "", walkOut = "", keeperAt: string | undefined;
let preview: ChildProcess | undefined;

beforeAll(async () => {
  walkOut = mkdtempSync(resolve(tmpdir(), "lar-keeper-doors-"));
  execFileSync(process.execPath, [vite, "build", "--outDir", walkOut, "--emptyOutDir"],
    { cwd: resolve(root, "packages/lararium-web"), stdio: "ignore" });
  const closure = JSON.parse(readFileSync(resolve(walkOut, "bundle-closure.json"), "utf8")) as { files: Array<{ path: string }> };
  keeperAt = closure.files.map((f) => f.path).find((p) => /^\/assets\/keeper\.shared-worker-[^/]*\.js$/.test(p));
  const stood = await standPreview(walkOut);
  preview = stood.child; baseUrl = stood.baseUrl;
});
afterAll(async () => { preview?.kill("SIGTERM"); if (walkOut) rmSync(walkOut, { recursive: true, force: true }); });

/** Stand this document's door to the keeper, with one vessel act door on it, as `window.__door`. */
const openDoor = (page: Page) => page.evaluate(async ([at, protocol]) => {
  const shared = new SharedWorker(at!, { type: "module", name: "lares-keeper" });
  shared.port.start();
  const acts = new MessageChannel();
  shared.port.postMessage({ t: "vessel", mounted: null }, [acts.port2]);
  const waiting = new Map<number, (v: unknown) => void>();
  let opened!: () => void;
  const answered = new Promise<void>((done) => { opened = done; });
  acts.port1.onmessage = (e) => { const m = e.data; if (m.t === "mirror") opened(); if (m.t === "done") waiting.get(m.id)?.(m); };
  const life = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
  acts.port1.postMessage({ t: "open", idbName: "lares:vessel", life });
  await answered;
  let next = 1;
  (window as any).__door = {
    act: (name: string, args: unknown[]) => new Promise((done) => { const id = next++; waiting.set(id, done); acts.port1.postMessage({ t: "act", id, name, args }); }),
    hand: (verb: string, args?: unknown) => new Promise((done) => { const { port1, port2 } = new MessageChannel(); port1.onmessage = (e) => done(e.data); shared.port.postMessage({ t: "hand", verb, args }, [port2]); }),
    /** Dial one session and answer the keeper's first frame. */
    session: () => new Promise((done) => {
      const { port1, port2 } = new MessageChannel();
      acts.port1.postMessage({ t: "dial" }, [port2]);
      port1.onmessage = (e) => done(JSON.parse(e.data));
      port1.postMessage(JSON.stringify({ t: "hello", protocol, offer: {}, life: { id: life } }));
    }),
  };
}, [keeperAt, KEEPER_PROTOCOL] as const);

const status = (page: Page) => page.evaluate(() => (window as any).__door.hand("status")) as Promise<any>;
const route = { kind: "passphrase", passphrase: "test-founding-passphrase" };
/** A scratch face's group: a name this throwaway profile alone holds. */
const GROUP = "ab".repeat(32);

for (const engine of [chromium, firefox]) {
  const stand = async () => {
    const browser = await engine.launch({ headless: true });
    const context = await browser.newContext();
    // A bare document of the preview's origin: no vessel boots in it.
    await context.route(`${baseUrl}/bare.html`, (r) => r.fulfill({ contentType: "text/html", body: "<!doctype html><title>bare</title>" }));
    const tab = async (): Promise<Page> => { const p = await context.newPage(); await p.goto(`${baseUrl}/bare.html`); await openDoor(p); return p; };
    return { tab, close: async () => { await context.close(); await browser.close(); } };
  };
  const step = (words: string) => process.stdout.write(`[keeper-doors ${engine.name()}] ${words}\n`);

  test(`held admits ${engine.name()} — the keys stand through a sibling's reload, and the keeper admitted the bundle`, async () => {
    assert.equal(keeperAt !== undefined, true, "the build emits a shared keeper");
    const run = await stand();
    try {
      const first = await run.tab(), second = await run.tab();
      const act = (name: string, args: unknown[]) => first.evaluate(([n, a]) => (window as any).__door.act(n, a), [name, args] as const) as Promise<any>;
      assert.equal((await act("seal", [route])).ok, true, "the place seals");
      assert.equal((await act("face.bind-first", [GROUP, route])).ok, true, "one scratch face stands");
      const answer = await first.evaluate(() => (window as any).__door.session()) as any;
      step(`session hello answers ${answer.t} ${answer.reading ?? ""}`);
      assert.equal(answer.t, "session", "the keeper serves a session for the built bundle");
      const before = await status(second);
      await first.reload();
      await openDoor(first);
      const after = await status(second);
      step(`before: place=${before.v.place} sessions=${before.v.sessions}; after the sibling's reload: place=${after.v.place} sessions=${after.v.sessions} lit=${after.v.faces.filter((f: any) => f.lit).length} images=${after.v.roots?.images?.length} floors=${after.v.roots?.floors?.length}`);
      assert.deepEqual([after.v.place, after.v.faces.filter((f: any) => f.lit).length], [true, 1], "the keys stand after the reload");
      // THE ENDED DOCUMENT'S SESSION: a close of the face tells every session that holds it lit and waits for each answer. The
      // reading prints for the design card; nothing here asserts it.
      const closing = await second.evaluate(() => (window as any).__door.hand("lock", { faces: [0] })) as any;
      step(`a face lock after the reload answers ${JSON.stringify(closing.v?.map?.((c: any) => ({ reading: c.reading, unanswered: c.unanswered })))}`);
    } finally { await run.close(); }
  });

  test(`ward ${engine.name()} — the keeper's thread spawns its ward worker`, async () => {
    const run = await stand();
    try {
      const first = await run.tab();
      const act = (name: string, args: unknown[]) => first.evaluate(([n, a]) => (window as any).__door.act(n, a), [name, args] as const) as Promise<any>;
      assert.equal((await act("seal", [route])).ok, true, "the place seals");
      assert.equal((await act("face.bind-first", [GROUP, route])).ok, true, "one scratch face stands");
      const minted = await first.evaluate(async ([group, r]) => {
        const done = await (window as any).__door.act("ward.key-mint", [group, "cd".repeat(32), r]);
        return { ok: done.ok as boolean, said: done.ok ? "minted" : `${done.err.name}: ${done.err.message}` };
      }, [GROUP, route] as const);
      step(`ward.key-mint: ${minted.said}`);
      assert.equal(minted.ok, true, minted.said);
    } finally { await run.close(); }
  });
}
