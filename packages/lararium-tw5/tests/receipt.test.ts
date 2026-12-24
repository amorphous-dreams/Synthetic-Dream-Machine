/**
 * receipt — a save act's result waits for the vessel's receipt over what the act wrote (dreamdom#/what-a-sink-keeps, "the
 * edit that unloads before it rests"). The island names its heads; the vessel answers `receipt:issued`; nothing runs on
 * a timer.
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { createRequire } from "node:module";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { replicaHeads } from "@lararium/mesh/island-repo-door";
import { type IslandToVesselMsg } from "@lararium/mesh/island-protocol";
import { type Repo as RepoType } from "@lararium/mesh/automerge";
import { makeReceiptCapability, type ReceiptCapability } from "../src/receipt.js";
import { mountSurface, settle, type Surface } from "./projection-surface.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

const meshRequire = createRequire(import.meta.resolve("@lararium/mesh"));
const Repo = meshRequire("@automerge/automerge-repo").Repo as new (options: { network: unknown[] }) => RepoType;
const SLOT = "lar:///ha.ka.ba/wikis/lararium/working";
function receiptRig(opts: { flushOwn?: () => Promise<void> } = {}) {
  const handle = new Repo({ network: [] }).create<LarDoc>(emptyLarDoc());
  const posts: IslandToVesselMsg[] = [];
  const handles = new Map([[SLOT, handle]]);
  const receipt = makeReceiptCapability({ post: (m) => posts.push(m), handles: () => handles, mintId: (() => { let i = 0; return () => `r${++i}`; })(), ...opts });
  return { receipt, posts, handle, edit: () => { handle.change((doc) => { doc.tiddlers["lar:///t/x"] = { tiddler: { title: "lar:///t/x", text: String(Math.random()) } } as never; }); }, heads: () => replicaHeads(handle) };
}

describe("the island's receipt capability", () => {
  test("asked() waits while an act stands begun or a request waits on its own flush, and answers once the ask has posted — never on the vessel's answer; close answers it too", async () => {
    let flushed!: () => void;
    const d = receiptRig({ flushOwn: () => new Promise<void>((resolve) => { flushed = resolve; }) });
    d.edit();
    await expect(d.receipt.asked(), "control: nothing asking answers at once").resolves.toBeUndefined();
    const act = d.receipt.begin();
    let asked = false;
    void d.receipt.asked().then(() => { asked = true; });
    await settle();
    expect(asked, "an act begun without done still has to ask").toBe(false);
    act.done([SLOT]);
    await settle();
    expect(asked, "the request still waits on the island's own flush").toBe(false);
    flushed();
    await settle();
    expect(d.posts).toHaveLength(1);
    expect(asked, "the ask left; the vessel's answer is not awaited").toBe(true);
    const stuck = d.receipt.begin();
    let released = false;
    void d.receipt.asked().then(() => { released = true; });
    d.receipt.close();
    await settle();
    expect(released, "close answers asked() over an act that never finished").toBe(true);
    stuck.done(null);
  });

  test("RED: an act that wrote waits for receipt:issued, which names the document and its heads — CONTROL: an act that wrote nothing waits for nothing", async () => {
    const d = receiptRig();
    d.edit();
    const quiet = d.receipt.begin();
    quiet.done(null);
    expect(d.receipt.held(), "an act that wrote nothing holds nothing").toBeNull();
    const act = d.receipt.begin();
    expect(d.receipt.held(), "an act that began holds its result").not.toBeNull();
    let released = false;
    void d.receipt.held()!.then(() => { released = true; });
    act.done([SLOT]);
    await settle();
    expect(d.posts).toEqual([{ type: "receipt:request", requestId: "r1", documentIds: [d.handle.documentId], heads: { [d.handle.documentId]: d.heads() } }]);
    expect(released, "the result still waits: the vessel has not answered").toBe(false);
    expect(d.receipt.answer({ type: "receipt:issued", requestId: "r1", issued: true })).toBe(true);
    await settle();
    expect(released).toBe(true);
    expect(d.receipt.held()).toBeNull();
  });

  test("RED: the receipt capability names which bags it holds a replica of — a bag it holds none of has no heads to compare, and `ack` still refuses it by name", async () => {
    const d = receiptRig();
    expect(d.receipt.holds(SLOT)).toBe(true);
    expect(d.receipt.holds("lar:///ha.ka.ba/wikis/lararium/temp")).toBe(false);
    await expect(d.receipt.ack(["lar:///ha.ka.ba/wikis/lararium/temp"])).rejects.toThrow();
  });

  test("an answer that issues no receipt still releases the act (the write itself stood), and an answer nobody waits for is consumed", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const d = receiptRig();
    const act = d.receipt.begin();
    act.done([SLOT]);
    await settle();
    expect(d.receipt.answer({ type: "receipt:issued", requestId: "r1", issued: false, why: "the vessel holds no copy of the document" })).toBe(true);
    await d.receipt.idle();
    expect(d.receipt.answer({ type: "receipt:issued", requestId: "stranger", issued: true })).toBe(true);
    expect(d.receipt.answer({ type: "wiki:verb-result", requestId: "r1" })).toBe(false);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("issued no receipt"));
    warn.mockRestore();
  });

  test("RED: a stalled answer reads by name in stalledAsks and still releases the act — CONTROL: an issued answer counts none", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const d = receiptRig();
    const ok = d.receipt.begin(); ok.done([SLOT]); await settle();
    d.receipt.answer({ type: "receipt:issued", requestId: "r1", issued: true });
    await d.receipt.idle();
    expect(d.receipt.stalledAsks(), "CONTROL").toBe(0);
    const act = d.receipt.begin(); act.done([SLOT]); await settle();
    d.receipt.answer({ type: "receipt:issued", requestId: "r2", issued: false, stalled: true, why: "stalled: the heads never arrived" });
    await d.receipt.idle();
    expect(d.receipt.stalledAsks()).toBe(1);
    expect(d.receipt.held(), "the act's result leaves: a stall never hangs the page").toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("stalled"));
    warn.mockRestore();
  });

  test("F2: an act's verdict reads false on a refused or closed receipt and names its titles unrested; held() carries it — CONTROL: an issued receipt reads true and a later rest clears the title", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const d = receiptRig();
    d.edit();
    const refused = d.receipt.begin();
    const held = d.receipt.held()!;
    const verdict = refused.done([SLOT], { titles: ["lar:///t/port/a"] });
    await settle();
    d.receipt.answer({ type: "receipt:issued", requestId: "r1", issued: false, why: "no copy" });
    expect(await verdict).toBe(false);
    expect(await held, "held() carries the refusal").toBe(false);
    expect(d.receipt.unrested()).toEqual(["lar:///t/port/a"]);
    const kept = d.receipt.begin();
    const keptVerdict = kept.done([SLOT], { titles: ["lar:///t/port/a"] });
    await settle();
    d.receipt.answer({ type: "receipt:issued", requestId: "r2", issued: true });
    expect(await keptVerdict, "control: an issued receipt reads true").toBe(true);
    expect(d.receipt.unrested(), "control: the later rest clears the title").toEqual([]);
    const cut = d.receipt.begin();
    d.receipt.close();
    expect(await cut.done([SLOT], { titles: ["lar:///t/port/b"] }), "a close before done reads false").toBe(false);
    expect(d.receipt.unrested()).toEqual(["lar:///t/port/b"]);
    warn.mockRestore();
  });

  test("the island flushes its own store before it asks the vessel, and a capability that closes lets every wait go", async () => {
    const order: string[] = [];
    const d = receiptRig({ flushOwn: async () => { order.push("flush"); } });
    const act = d.receipt.begin();
    act.done([SLOT]);
    await settle();
    order.push(`post:${d.posts.length}`);
    expect(order).toEqual(["flush", "post:1"]);
    let idle = false;
    void d.receipt.idle().then(() => { idle = true; });
    await settle();
    expect(idle).toBe(false);
    d.receipt.close();
    await settle();
    expect(idle).toBe(true);
  });
});

describe.skipIf(wikiSkip)(`a control result waits on the receipt${skipNote}`, () => {
  let s: Surface | undefined;
  afterEach(() => { s?.stop(); s = undefined; });
  const button = `<$button class="go" actions="""<$action-setfield $tiddler="lar:///t/receipt/n" text="x"/>""">go</$button>`;

  test("RED: an applied act holds its lar:control-result while a receipt waits — CONTROL: the same act with nothing waiting answers at once", async () => {
    let receipt: ReceiptCapability | undefined;
    const posts: IslandToVesselMsg[] = [];
    const handles = new Map([[SLOT, new Repo({ network: [] }).create<LarDoc>(emptyLarDoc())]]);
    receipt = makeReceiptCapability({ post: (m) => posts.push(m), handles: () => handles, mintId: () => "r1" });
    s = await mountSurface(button, [], "lar:///test/projection-surface", receipt);
    const { dispatchLarControlEvent } = await import("../src/tw5-projection.js");
    // CONTROL: nothing waits, so the answer crosses ctx.post inside the dispatch.
    dispatchLarControlEvent(s.event("go", { kind: "lar:act", action: "lar:click" }));
    expect(s.results.map((r) => r.status)).toEqual(["applied"]);
    // RED: an act began a receipt request in the turn of its dispatch, so the answer waits for the vessel's word.
    const hold = receipt.begin();
    dispatchLarControlEvent(s.event("go", { kind: "lar:act", action: "lar:click" }));
    await s.flush();
    expect(s.results.map((r) => r.status), "the held result has not crossed").toEqual(["applied"]);
    hold.done([SLOT]);
    await settle();
    expect(s.results.map((r) => r.status), "still waiting for receipt:issued").toEqual(["applied"]);
    receipt.answer({ type: "receipt:issued", requestId: "r1", issued: true });
    await s.flush();
    expect(s.results.map((r) => r.status), "the vessel answered: the result leaves").toEqual(["applied", "applied"]);
  }, 120_000);

  test("F2: an act whose receipt the vessel refuses answers refused by name, never applied — CONTROL: the issued act above answers applied", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const handles = new Map([[SLOT, new Repo({ network: [] }).create<LarDoc>(emptyLarDoc())]]);
    const receipt = makeReceiptCapability({ post: () => {}, handles: () => handles, mintId: () => "r9" });
    s = await mountSurface(button, [], "lar:///test/projection-surface", receipt);
    const { dispatchLarControlEvent } = await import("../src/tw5-projection.js");
    const hold = receipt.begin();
    dispatchLarControlEvent(s.event("go", { kind: "lar:act", action: "lar:click" }));
    void hold.done([SLOT]);
    await settle();
    receipt.answer({ type: "receipt:issued", requestId: "r9", issued: false, why: "refused" });
    await s.flush();
    expect(s.results.map((r) => [r.status, r.reason])).toEqual([["refused", "receipt-refused"]]);
    warn.mockRestore();
  }, 120_000);
});

describe.skipIf(wikiSkip)(`the coherence fold waits for the receipt capability to go idle${skipNote}`, () => {
  test("RED: no fold runs while a save waits to rest, and the frame lands once it rests — CONTROL: with nothing waiting the fold runs on the change beat", async () => {
    const { bootTestWiki } = await import("./test-wiki.js");
    const { buildFixtureIsland } = await import("../src/wiki-store-adapter.js");
    const { mountCoherenceProjection, COHERENCE_FRAME } = await import("../src/wiki-coherence-projection.js");
    const engine = await bootTestWiki({ tiddlers: [] });
    const composite = await buildFixtureIsland("w", [{ title: "One", text: "alpha words" }, { title: "Two", text: "beta words" }]);
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const frames: unknown[] = [];
      const posts: IslandToVesselMsg[] = [];
      const receipt = makeReceiptCapability({ post: (m) => posts.push(m), handles: () => new Map() });
      const ctx = { wikiUri: "lar:///test/coherence-receipt", composite, tw5: engine, receipt, post: (m: IslandToVesselMsg) => { if ((m as { listenable?: string }).listenable === COHERENCE_FRAME) frames.push(m); } } as never;
      const stop = mountCoherenceProjection(ctx);
      // The paced fold gives the loop back through a real macrotask once a slice runs long (a cold fold on a loaded host):
      // each advance grants a bounded count of host turns beside the fake beat, so the frame never waits on the host's speed.
      const hostTurn = (): Promise<void> => new Promise<void>((resolve) => { setImmediate(resolve); });
      const advance = async (): Promise<void> => {
        await settle(); vi.advanceTimersByTime(100); await new Promise<void>((resolve) => setImmediate(resolve)); await settle(); await settle();
        for (let turn = 0; turn < 64; turn++) { await hostTurn(); await settle(); }
      };
      await advance();
      expect(frames.length, "CONTROL: nothing waits, so the first frame lands on the beat").toBeGreaterThan(0);
      const before = frames.length;
      const act = receipt.begin();
      (engine.$tw as unknown as { wiki: { addTiddler(f: Record<string, unknown>): void } }).wiki.addTiddler({ title: "Three", text: "gamma words" });
      await advance();
      expect(frames.length, "a save waits to rest: the fold has not run").toBe(before);
      act.done(null);
      await advance();
      expect(frames.length, "the save issued: the fold ran").toBeGreaterThan(before);
      stop();
    } finally { vi.useRealTimers(); engine.dispose(); }
  }, 120_000);
});
