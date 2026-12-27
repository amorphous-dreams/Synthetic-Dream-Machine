/**
 * browser-probe-events — the browser vessel probe waits on the page's own verdict, never on a boot deadline.
 *
 * The probe once polled `page.workers()` each second inside `LAR_FACE_BOOT_MS` and raced the browser's close against a
 * fifteen-second budget. Now the page's painted verdict (live, or a named boot failure), a crash or a close ends the
 * wait, an arbitrarily delayed island still arrives, and the shutdown awaits the real close.
 */
import { describe, expect, test, vi } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { awaitFaceIsland, type ProbePage } from "../probes/browser-probe-events.js";

type FakeWorker = { name: string; face: boolean };
function fakePage(workers: FakeWorker[]) {
  const listeners = new Map<string, Set<() => void>>();
  const waits: Array<{ options: { timeout: 0 }; answer(v: unknown): void; leave(why: string): void }> = [];
  const page: ProbePage<FakeWorker> = {
    workers: () => workers,
    on: (event, fn) => { (listeners.get(event) ?? listeners.set(event, new Set()).get(event)!).add(fn); },
    off: (event, fn) => { listeners.get(event)?.delete(fn); },
    waitForFunction: (_fn, _arg, options) => new Promise((resolve, reject) => {
      waits.push({ options, answer: (v) => resolve({ jsonValue: async () => v }), leave: (why) => reject(new Error(why)) });
    }),
  };
  return { page, waits, emit: (event: string) => { for (const fn of [...(listeners.get(event) ?? [])]) fn(); }, listening: () => [...listeners.values()].reduce((n, s) => n + s.size, 0) };
}
const holds = async (w: FakeWorker): Promise<boolean> => w.face;
const turns = async (n = 30): Promise<void> => { for (let i = 0; i < n; i++) await new Promise<void>((res) => setImmediate(res)); };

describe("the browser probe waits on the page's verdict", () => {
  test("RED: an arbitrarily delayed island still arrives; no timer and no clock reading stands in the wait", async () => {
    const timers = vi.spyOn(globalThis, "setTimeout");
    const now = vi.spyOn(Date, "now");
    const workers: FakeWorker[] = [{ name: "vessel.worker", face: false }];
    const p = fakePage(workers);
    let got: unknown = null;
    const waiting = awaitFaceIsland(p.page, holds).then((r) => { got = r; return r; });
    await turns();
    expect(got, "a page that has not said stays pending").toBeNull();
    expect(p.waits[0]!.options).toEqual({ timeout: 0 });
    workers.push({ name: "daemon.worker", face: true });   // the island publishes, then the page reads live
    p.waits[0]!.answer({ live: true });
    expect(await waiting).toEqual({ island: { name: "daemon.worker", face: true } });
    expect(timers).not.toHaveBeenCalled();
    expect(now).not.toHaveBeenCalled();
    expect(p.listening()).toBe(0);
    vi.restoreAllMocks();
  });

  test("RED: a live page whose first worker arrives after its word waits for that worker", async () => {
    const workers: FakeWorker[] = [], p = fakePage(workers);
    let got: unknown = null;
    const waiting = awaitFaceIsland(p.page, holds).then((r) => { got = r; return r; });
    p.waits[0]!.answer({ live: true });
    await turns();
    expect(got).toBeNull();
    workers.push({ name: "daemon.worker", face: true }); p.emit("worker");
    expect(await waiting).toEqual({ island: { name: "daemon.worker", face: true } });
    expect(p.listening()).toBe(0);
  });

  test("RED: a live page whose first worker keeps the keys alone waits for the worker that publishes the face", async () => {
    const workers: FakeWorker[] = [{ name: "keeper.worker", face: false }], p = fakePage(workers);
    let got: unknown = null;
    const waiting = awaitFaceIsland(p.page, holds).then((r) => { got = r; return r; });
    p.waits[0]!.answer({ live: true });
    await turns();
    expect(got, "the keeper publishes no face, and the wiki's worker still travels").toBeNull();
    workers.push({ name: "daemon.worker", face: true }); p.emit("worker");
    expect(await waiting).toEqual({ island: { name: "daemon.worker", face: true } });
    expect(p.listening()).toBe(0);
  });

  test("RED: a worker that arrives while it still boots gets asked again once it speaks", async () => {
    const wiki: FakeWorker = { name: "wiki.worker", face: false }, p = fakePage([wiki]);
    let got: unknown = null;
    const waiting = awaitFaceIsland(p.page, holds).then((r) => { got = r; return r; });
    p.waits[0]!.answer({ live: true }); p.emit("worker");
    await turns();
    expect(got, "it stands and publishes no face yet, and no other worker comes").toBeNull();
    wiki.face = true; p.emit("console");
    expect(await waiting).toEqual({ island: { name: "wiki.worker", face: true } });
    expect(p.listening()).toBe(0);
  });

  test("RED: a worker that arrives while the others get asked counts as heard", async () => {
    const workers: FakeWorker[] = [{ name: "keeper.worker", face: false }], p = fakePage(workers);
    const waiting = awaitFaceIsland(p.page, async (w) => {
      if (workers.length === 1) queueMicrotask(() => { workers.push({ name: "daemon.worker", face: true }); p.emit("worker"); });
      await turns(2);
      return w.face;
    });
    p.waits[0]!.answer({ live: true });
    expect(await waiting).toEqual({ island: { name: "daemon.worker", face: true } });
  });

  test("a named boot failure, a live page with no face, a crash and a close each end the wait by name", async () => {
    const failed = fakePage([]);
    const a = awaitFaceIsland(failed.page, holds); await turns(3);
    failed.waits[0]!.answer({ failed: "boot failed: the gate refused" });
    expect(await a).toEqual({ island: null, why: "the page named a boot failure: boot failed: the gate refused" });

    const bare = fakePage([{ name: "vessel.worker", face: false }]);
    const b = awaitFaceIsland(bare.page, holds); await turns(3);
    bare.waits[0]!.answer({ live: true }); await turns(3);
    bare.emit("close");
    expect(await b).toEqual({ island: null, why: "the page closed after it read live, and no worker had published $tw.lares.meme" });

    for (const [event, words] of [["crash", /crashed before it read live/], ["close", /closed before it read live/]] as const) {
      const ended = fakePage([]);
      const c = awaitFaceIsland(ended.page, holds); await turns(3);
      ended.emit(event);
      const r = await c;
      expect(r.island).toBeNull();
      expect("why" in r && r.why).toMatch(words);
      expect(ended.listening()).toBe(0);
    }

    // The page said its word, then its workers left with it: the cause gets its name, never "no worker published".
    const gone = fakePage([{ name: "vessel.worker", face: false }]);
    const e = awaitFaceIsland(gone.page, async (w) => { gone.emit("crash"); return w.face; }); await turns(3);
    gone.waits[0]!.answer({ live: true });
    expect(await e).toMatchObject({ island: null, why: expect.stringMatching(/crashed after it read live, and no worker had published/) });

    const left = fakePage([]);
    const d = awaitFaceIsland(left.page, holds); await turns(3);
    left.waits[0]!.leave("Target page, context or browser has been closed");
    expect(await d).toMatchObject({ island: null, why: expect.stringMatching(/left before it read live/) });
  });

  test("RED: the probe and its custody door name no boot deadline, and the shutdown awaits the real close", () => {
    const read = (name: string): string => readFileSync(fileURLToPath(new URL(`../probes/${name}`, import.meta.url)), "utf8");
    const probe = read("browser-vessel.ts"), custody = read("browser-test-custody.ts");
    expect(probe).not.toMatch(/LAR_FACE_BOOT_MS|FACE_BOOT_MS|setTimeout|Date\.now\(\)/);
    expect(probe).toMatch(/await browser\?\.close\(\);/);
    expect(custody).not.toMatch(/timeout: [1-9]/);
  });
});
