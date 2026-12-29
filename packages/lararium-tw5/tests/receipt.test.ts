/**
 * receipt — an act that writes answers `applied` once its words rest (dreamdom#/what-a-sink-keeps, "the edit that unloads before it
 * rests"). The island's own flush carries the word, over the port its vessel handed it.
 */
import { describe, expect, test, vi } from "vitest";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { type IslandToVesselMsg } from "@lararium/mesh/island-protocol";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { makeIslandRepo, serveIsland } from "@lararium/mesh/island-repo-door";
import { makeReceiptCapability } from "../src/receipt.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

const settle = async (): Promise<void> => { for (let i = 0; i < 8; i++) await new Promise<void>((resolve) => process.nextTick(resolve)); };
const SLOT = "lar:///ha.ka.ba/wikis/lararium/working";
const handles = () => new Map([[SLOT, { documentId: "one" }]]);
/** A capability whose flush ends when the test says so. */
function heldReceipt() {
  const flush = Promise.withResolvers<void>();
  return { flush, receipt: makeReceiptCapability({ handles, flush: () => flush.promise }) };
}

describe("a save's receipt", () => {
  test("an act reads kept only after its flush, and an act that wrote nothing waits for none", async () => {
    const { flush, receipt } = heldReceipt();
    expect(await receipt.begin().done(null)).toBe(true);
    let kept: boolean | "waits" | null = null;
    void receipt.begin().done([SLOT]).then((ok) => { kept = ok; });
    await settle();
    expect(kept).toBeNull();
    flush.resolve();
    expect(await receipt.held()).toBe(true);
    await receipt.idle();
    expect(kept).toBe(true);
  });

  test("a refused save names its titles until a later save of them rests", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    let full = true;
    const receipt = makeReceiptCapability({ handles, flush: async () => { if (full) throw new Error("disk full"); } });
    expect(await receipt.begin().done([SLOT], { titles: ["A", "B"] })).toBe(false);
    expect(receipt.unrested()).toEqual(["A", "B"]);
    await expect(receipt.ack([SLOT])).rejects.toThrow("disk full");
    full = false;
    expect(await receipt.begin().done([SLOT], { titles: ["A"] })).toBe(true);
    expect(receipt.unrested()).toEqual(["B"]);
    warn.mockRestore();
  });

  test("a bag this island holds no document of refuses by name, and a close refuses every act still open", async () => {
    const { receipt } = heldReceipt();
    expect(receipt.holds("elsewhere")).toBe(false);
    await expect(receipt.ack(["elsewhere"])).rejects.toThrow("elsewhere");
    const open = receipt.begin();
    receipt.close();
    expect(await open.done([SLOT], { titles: ["A"] })).toBe(false);
    expect(receipt.unrested()).toEqual(["A"]);
    expect(await receipt.begin().done(null)).toBe(false);
  });

  test("a vessel that vanishes mid-save refuses the act; one that stands rests it", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const asked = Promise.withResolvers<void>();
    let slow = false;
    class Vessel extends MemoryBackend {
      override async flush(ids?: Parameters<MemoryBackend["flush"]>[0]): Promise<void> {
        if (slow) { asked.resolve(); await new Promise<never>(() => {}); }
        return super.flush(ids);
      }
    }
    const { port1, port2 } = new MessageChannel();
    const stop = serveIsland(openRepo({ backend: new Vessel() }), port1, () => true);
    const island = makeIslandRepo({ docsPort: port2 });
    const doc = await island.create<LarDoc>(emptyLarDoc());
    const receipt = makeReceiptCapability({ handles: () => new Map([[SLOT, doc]]), flush: (ids) => island.flush([...ids] as never) });
    const write = (text: string): Promise<unknown> => doc.change((d) => { d.tiddlers["A"] = { tiddler: { title: "A", text } } as never; });
    write("rests");
    expect(await receipt.begin().done([SLOT], { titles: ["A"] })).toBe(true);
    slow = true;
    write("lost");
    const lost = receipt.begin().done([SLOT], { titles: ["A"] });
    await asked.promise;
    port1.close();
    expect(await lost).toBe(false);
    expect(receipt.unrested()).toEqual(["A"]);
    stop();
    warn.mockRestore();
  });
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
      const { receipt } = heldReceipt();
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
      void act.done(null);
      await advance();
      expect(frames.length, "the save issued: the fold ran").toBeGreaterThan(before);
      stop();
    } finally { vi.useRealTimers(); engine.dispose(); }
  });
});
