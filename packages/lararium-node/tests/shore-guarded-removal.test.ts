import { describe, expect, test } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { MemoryTiddlerStore } from "../../lararium-tw5/src/memory-store.js";
import { guardedRemoveInOwnLayer } from "../src/shore-remove-door.js";

const URI = "lar:///ha.ka.ba/probe/guarded", BAG = "own";
const origin = { kind: "lares-verb" as const, requestId: "guard-test" };
async function stand() {
  const own = new MemoryTiddlerStore(BAG), low = new MemoryTiddlerStore("low"), composite = new CompositeStore();
  composite.addLayer({ bagId: "low", store: low, writable: false });
  composite.addLayer({ bagId: BAG, store: own, writable: true });
  await own.put({ tiddler: { title: URI, text: "kept" } }, origin);
  return { own, low, composite, remove: guardedRemoveInOwnLayer(composite, origin) };
}
describe("the settlement boundary checks evidence at the atomic family write", () => {
  test("plain removal retracts without a tombstone; subscribers see the completed family", async () => {
    const s = await stand();
    let checks = 0;
    await s.remove(URI, BAG, async () => () => { checks++; });
    expect(checks).toBe(1);
    expect(await s.own.get(URI)).toBeNull();
    expect(s.own.listTombstoned()).toEqual([]);
  });
  test("a moved record during an awaited read refuses before mutation", async () => {
    const s = await stand();
    await expect(s.remove(URI, BAG, async () => {
      await s.own.put({ tiddler: { title: URI, text: "other hand" } }, origin);
      return () => {};
    })).rejects.toMatchObject({ reason: "settlement-evidence-moved" });
    expect((await s.own.get(URI))?.tiddler.text).toBe("other hand");
  });
  test("a lower copy never becomes a kāpae; a final evidence refusal leaves every record", async () => {
    const s = await stand();
    await s.low.put({ tiddler: { title: URI, text: "canon" } }, origin);
    await expect(s.remove(URI, BAG, async () => () => {})).rejects.toMatchObject({ reason: "settlement-lower-holder" });
    expect((await s.own.get(URI))?.tiddler.text).toBe("kept");
    await s.low.remove(URI, origin);
    await expect(s.remove(URI, BAG, async () => () => { throw new Error("disk returned"); })).rejects.toThrow("disk returned");
    expect((await s.own.get(URI))?.tiddler.text).toBe("kept");
    expect(s.own.listTombstoned()).toEqual([]);
  });
  test("an unguarded store refuses instead of falling back to member writes", async () => {
    const s = await stand();
    Object.defineProperty(s.own, "guardsFamily", { value: undefined });
    await expect(s.remove(URI, BAG, async () => () => {})).rejects.toMatchObject({ reason: "settlement-guard-unavailable" });
    expect(await s.own.get(URI)).not.toBeNull();
  });
  test("a causal change ahead of its notification refuses before the family retracts", async () => {
    const s = await stand();
    let heads = ["before"];
    Object.assign(s.own, { headsNow: () => heads });
    await expect(s.remove(URI, BAG, async () => {
      heads = ["remote-after"];
      return () => {};
    })).rejects.toMatchObject({ reason: "settlement-evidence-moved" });
    expect(await s.own.get(URI)).not.toBeNull();
  });
});
