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
import { FLOOR_BASE_META, floorMovedUnder, floorOverlayStore, floorOverlayWrite } from "../src/floor-overlay.js";
import type { ChangeOrigin, LarTiddlerRecord } from "../src/tiddler-store.js";

const T = "lar:///ha.ka.ba/lares/api/overlay-carrier";
const floorRecord: LarTiddlerRecord = { tiddler: { title: T, text: "floor text", tags: ["a"] } };
const floors: Record<string, LarTiddlerRecord> = { [T]: floorRecord };
const origin: ChangeOrigin = { kind: "tw-local", instanceId: "floor-overlay-test" };

describe("the floor overlay decision", () => {
  test("a changed record carries the floor record's envelope CID as its base", () => {
    const write = floorOverlayWrite({ tiddler: { title: T, text: "live edit", tags: ["a"] } }, floorRecord);
    expect(write.act).toBe("put");
    expect(write.act === "put" && write.record.meta?.[FLOOR_BASE_META]).toBe(floorEnvelopeCid(floorRowOf(T, floorRecord)!));
  });

  test("a record equal to its floor whole clears; one differing in hot stamps alone stays an entry (G7); born live carries no base", () => {
    expect(floorOverlayWrite({ tiddler: { title: T, text: "floor text", tags: ["a"] } }, floorRecord)).toEqual({ act: "clear", title: T });
    const stamped = { tiddler: { title: T, text: "floor text", tags: ["a"], modified: "20261209000000000", modifier: "someone" } } as unknown as LarTiddlerRecord;
    expect(floorOverlayWrite(stamped, floorRecord).act).toBe("put");
    const born = floorOverlayWrite({ tiddler: { title: "lar:///x", text: "new" }, meta: { [FLOOR_BASE_META]: "0".repeat(64) } }, null);
    expect(born.act === "put" && born.record.meta?.[FLOOR_BASE_META]).toBeUndefined();
  });
});

describe("a live canon slot's store writes as an overlay", () => {
  test("an edit lands with its base; writing the floor's own record back retracts the entry, never a tombstone", async () => {
    const repo = new Repo({ sharePolicy: async () => true });
    const doc = new AutomergeDocStore(repo.create<LarDoc>(emptyLarDoc()), "lar:///ha.ka.ba/bags/lares");
    const store = floorOverlayStore(doc, (title) => floors[title] ?? null);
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
});

describe("moved-under", () => {
  test("an overlay entry whose base differs from the floor's record now reads moved-under; one over the floor it named, or born live, reads none", async () => {
    const repo = new Repo({ sharePolicy: async () => true });
    const doc = new AutomergeDocStore(repo.create<LarDoc>(emptyLarDoc()), "lar:///ha.ka.ba/bags/lares");
    const store = floorOverlayStore(doc, (title) => floors[title] ?? null);
    await store.put({ tiddler: { title: T, text: "live edit", tags: ["a"] } }, origin);
    await store.put({ tiddler: { title: "lar:///born", text: "born live" } }, origin);
    expect(await floorMovedUnder("lares", doc, (title) => floors[title] ?? null)).toEqual([]);
    const pulled: LarTiddlerRecord = { tiddler: { title: T, text: "floor text, pulled", tags: ["a"] } };
    const moved = await floorMovedUnder("lares", doc, (title) => (title === T ? pulled : null));
    expect(moved).toEqual([{ bag: "lares", title: T, base: floorEnvelopeCid(floorRowOf(T, floorRecord)!), floor: floorEnvelopeCid(floorRowOf(T, pulled)!) }]);
    expect(await floorMovedUnder("lares", doc, () => null)).toEqual([{ bag: "lares", title: T, base: floorEnvelopeCid(floorRowOf(T, floorRecord)!), floor: null }]);
  });
});
