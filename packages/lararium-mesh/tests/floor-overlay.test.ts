/**
 * A LIVE CANON DOCUMENT HOLDS ONLY WHAT SOMEONE CHANGED (floor-design §5, §17 C0.4): an overlay write names its floor base by
 * the floor record's envelope CID, a record born live names none, and a write equal to its floor record (past the hot stamps)
 * clears the entry so the floor answers beneath.
 */
import { describe, expect, test } from "vitest";
import { Repo } from "@automerge/automerge-repo";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import { floorEnvelopeCid } from "../src/floor-envelope.js";
import { floorRowOf } from "../src/floor-manifest.js";
import { FLOOR_BASE_META, floorBaseOf, floorMovedUnder, floorOverlayStore, floorOverlayWrite } from "../src/floor-overlay.js";
import { FLOOR_CID_FIELD, SKINNY_FIELD, floorBagOfRows } from "../src/floor-bag.js";
import type { ChangeOrigin, LarTiddlerRecord } from "../src/tiddler-store.js";

const T = "lar:///ha.ka.ba/lares/api/overlay-carrier";
const floorRecord: LarTiddlerRecord = { tiddler: { title: T, text: "floor text", tags: ["a"] } };
const floors: Record<string, LarTiddlerRecord> = { [T]: floorRecord };
const bag = floorBagOfRows("lares", floors);
const bagFor = (title: string) => (bag.has(title) ? bag : null);
const floorCid = bag.cidOf(T)!;
const origin: ChangeOrigin = { kind: "tw-local", instanceId: "floor-overlay-test" };

describe("the floor overlay decision", () => {
  test("a changed record carries the floor record's envelope CID as its base", () => {
    const write = floorOverlayWrite({ tiddler: { title: T, text: "live edit", tags: ["a"] } }, floorCid);
    expect(write.act).toBe("put");
    expect(write.act === "put" && write.record.meta?.[FLOOR_BASE_META]).toBe(floorEnvelopeCid(floorRowOf(T, floorRecord)!));
  });

  test("a record equal to its floor whole clears; one differing in hot stamps alone stays an entry (G7); born live carries no base", () => {
    expect(floorOverlayWrite({ tiddler: { title: T, text: "floor text", tags: ["a"] } }, floorCid)).toEqual({ act: "clear", title: T });
    const stamped = { tiddler: { title: T, text: "floor text", tags: ["a"], modified: "20261209000000000", modifier: "someone" } } as unknown as LarTiddlerRecord;
    expect(floorOverlayWrite(stamped, floorCid).act).toBe("put");
    // The index CID names the same envelope the record cuts to: no envelope opens to decide.
    expect(floorCid).toBe(floorEnvelopeCid(floorRowOf(T, floorRecord)!));
    const born = floorOverlayWrite({ tiddler: { title: "lar:///x", text: "new" }, meta: { [FLOOR_BASE_META]: "0".repeat(64) } }, null);
    expect(born.act === "put" && born.record.meta?.[FLOOR_BASE_META]).toBeUndefined();
  });
});

describe("a live canon slot's store writes as an overlay", () => {
  test("an edit lands with its base; writing the floor's own record back retracts the entry, never a tombstone", async () => {
    const repo = new Repo({ sharePolicy: async () => true });
    const doc = new AutomergeDocStore(repo.create<LarDoc>(emptyLarDoc()), "lar:///ha.ka.ba/bags/lares");
    const store = floorOverlayStore(doc, bagFor);
    await store.put({ tiddler: { title: T, text: "live edit", tags: ["a"] } }, origin);
    const held = await doc.get(T);
    expect(held?.tiddler.text).toBe("live edit");
    expect(held?.meta?.[FLOOR_BASE_META]).toBe(floorEnvelopeCid(floorRowOf(T, floorRecord)!));
    await store.put({ tiddler: { title: T, text: "floor text", tags: ["a"] } }, origin);
    expect(await doc.get(T)).toBeNull();
    // A family put clears the same way, inside its one change.
    await store.put({ tiddler: { title: T, text: "again", tags: ["a"] } }, origin);
    await store.writeFamily!([{ tiddler: { title: T, text: "floor text", tags: ["a"] } }], [], origin);
    expect(await doc.get(T)).toBeNull();
  });

  test("a write the VM made over a skinny floor header takes the floor body and drops the VM markers: equal clears, an edit lands whole", async () => {
    const repo = new Repo({ sharePolicy: async () => true });
    const doc = new AutomergeDocStore(repo.create<LarDoc>(emptyLarDoc()), "lar:///ha.ka.ba/bags/lares");
    const store = floorOverlayStore(doc, bagFor);
    const header = { tiddler: { title: T, tags: ["a"], [FLOOR_CID_FIELD]: floorCid, [SKINNY_FIELD]: "" } } as unknown as LarTiddlerRecord;
    await store.put({ tiddler: { title: T, text: "live edit", tags: ["a"] } }, origin);
    await store.put(header, origin);
    expect(await doc.get(T)).toBeNull();
    await store.put({ tiddler: { ...header.tiddler, tags: ["a", "b"] } } as LarTiddlerRecord, origin);
    const held = await doc.get(T);
    expect(held?.tiddler.text).toBe("floor text");
    expect(held?.tiddler).not.toHaveProperty(FLOOR_CID_FIELD);
    expect(held?.tiddler).not.toHaveProperty(SKINNY_FIELD);
  });
});

describe("moved-under", () => {
  test("an overlay entry whose base differs from the floor's record now reads moved-under; one over the floor it named, or born live, reads none", async () => {
    const repo = new Repo({ sharePolicy: async () => true });
    const doc = new AutomergeDocStore(repo.create<LarDoc>(emptyLarDoc()), "lar:///ha.ka.ba/bags/lares");
    const store = floorOverlayStore(doc, bagFor);
    await store.put({ tiddler: { title: T, text: "live edit", tags: ["a"] } }, origin);
    await store.put({ tiddler: { title: "lar:///born", text: "born live" } }, origin);
    expect(await floorMovedUnder("lares", doc, (title) => bag.cidOf(title))).toEqual([]);
    const pulled: LarTiddlerRecord = { tiddler: { title: T, text: "floor text, pulled", tags: ["a"] } };
    const pulledBag = floorBagOfRows("lares", { [T]: pulled });
    const moved = await floorMovedUnder("lares", doc, (title) => pulledBag.cidOf(title));
    expect(moved).toEqual([{ bag: "lares", title: T, base: floorEnvelopeCid(floorRowOf(T, floorRecord)!), floor: floorEnvelopeCid(floorRowOf(T, pulled)!) }]);
    expect(await floorMovedUnder("lares", doc, () => null)).toEqual([{ bag: "lares", title: T, base: floorEnvelopeCid(floorRowOf(T, floorRecord)!), floor: null }]);
  });
});

describe("born-live entries remember absence (G6)", () => {
  test("an entry keeps the base it captured across edits; a born-live entry reads moved-under once the floor gains its title, and a matching write retracts it", async () => {
    const repo = new Repo({ sharePolicy: async () => true });
    const doc = new AutomergeDocStore(repo.create<LarDoc>(emptyLarDoc()), "lar:///ha.ka.ba/bags/lares");
    const B = "lar:///born-then-canon";
    let floorNow = floorBagOfRows("lares", {});
    const store = floorOverlayStore(doc, (title) => (floorNow.has(title) ? floorNow : null));
    await store.put({ tiddler: { title: B, text: "born live" } }, origin);
    expect(floorBaseOf(await doc.get(B))).toBeUndefined();
    expect(await floorMovedUnder("lares", doc, (t) => floorNow.cidOf(t))).toEqual([]);
    // The floor gains the title: the entry reads moved-under (base absent), and an edit never adopts the new floor as its base.
    floorNow = floorBagOfRows("lares", { [B]: { tiddler: { title: B, text: "canon arrived" } } });
    expect(await floorMovedUnder("lares", doc, (t) => floorNow.cidOf(t))).toEqual([{ bag: "lares", title: B, base: null, floor: floorNow.cidOf(B) }]);
    await store.put({ tiddler: { title: B, text: "edited again" } }, origin);
    expect(floorBaseOf(await doc.get(B))).toBeUndefined();
    // A write equal to the floor now retracts (G7), whatever base the entry held.
    await store.put({ tiddler: { title: B, text: "canon arrived" } }, origin);
    expect(await doc.get(B)).toBeNull();
  });

  test("the decision: a standing entry keeps its base (string, null or absent); a fresh one captures the floor's CID or absence", () => {
    const edit = { tiddler: { title: T, text: "edit", tags: ["a"] } };
    const kept = floorOverlayWrite(edit, floorCid, { base: "e".repeat(64) });
    expect(kept.act === "put" && kept.record.meta?.[FLOOR_BASE_META]).toBe("e".repeat(64));
    const rebased = floorOverlayWrite(edit, floorCid, { base: null });
    expect(rebased.act === "put" && rebased.record.meta?.[FLOOR_BASE_META]).toBeNull();
    const born = floorOverlayWrite(edit, floorCid, { base: undefined });
    expect(born.act === "put" && Object.hasOwn(born.record.meta ?? {}, FLOOR_BASE_META)).toBe(false);
    const fresh = floorOverlayWrite(edit, floorCid);
    expect(fresh.act === "put" && fresh.record.meta?.[FLOOR_BASE_META]).toBe(floorCid);
  });
});
