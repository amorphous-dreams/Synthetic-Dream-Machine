/**
 * A LIVE CANON DOCUMENT HOLDS ONLY WHAT SOMEONE CHANGED (floor-design §5, §17 C0.4): an overlay write names its floor base by
 * the floor record's envelope CID, a record born live names none, and a write equal to its floor record (past the hot stamps)
 * clears the entry so the floor answers beneath.
 */
import { describe, expect, test, vi } from "vitest";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import { floorEnvelopeCid } from "../src/floor-envelope.js";
import { floorEntryOf } from "../src/floor-manifest.js";
import { FLOOR_ADOPTION_MOVED, FLOOR_BASE_META, adoptFloorUnder, floorDraftTitle, floorMerge, armFloorAdoption, floorBaseOf, floorOverlayStore, floorOverlayWrite } from "../src/floor-overlay.js";
import { floorBagOfTiddlers, floorHold, floorReadFace } from "../src/floor-bag.js";
import type { ChangeOrigin, LarTiddlerRecord } from "../src/tiddler-store.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const T = "lar:///ha.ka.ba/lares/api/overlay-carrier";
const floorRecord: LarTiddlerRecord = { tiddler: { title: T, text: "floor text", tags: ["a"] } };
const floors: Record<string, LarTiddlerRecord> = { [T]: floorRecord };
const bag = floorBagOfTiddlers("lararium", floors);
const bagFor = (title: string) => (bag.has(title) ? bag : null);
const floorCid = bag.cidOf(T)!;
const origin: ChangeOrigin = { kind: "tw-local", instanceId: "floor-overlay-test" };

describe("the floor overlay decision", () => {
  test("a changed record carries the floor record's envelope CID as its base", () => {
    const write = floorOverlayWrite({ tiddler: { title: T, text: "live edit", tags: ["a"] } }, floorCid);
    expect(write.act).toBe("put");
    expect(write.act === "put" && write.record.meta?.[FLOOR_BASE_META]).toBe(floorEnvelopeCid(floorEntryOf(T, floorRecord)!));
  });

  test("a record equal to its floor whole clears; one differing in hot stamps alone stays an entry (G7); born live carries no base", () => {
    expect(floorOverlayWrite({ tiddler: { title: T, text: "floor text", tags: ["a"] } }, floorCid)).toEqual({ act: "clear", title: T });
    const stamped = { tiddler: { title: T, text: "floor text", tags: ["a"], modified: "20261209000000000", modifier: "someone" } } as unknown as LarTiddlerRecord;
    expect(floorOverlayWrite(stamped, floorCid).act).toBe("put");
    // The index CID names the same envelope the record cuts to: no envelope opens to decide.
    expect(floorCid).toBe(floorEnvelopeCid(floorEntryOf(T, floorRecord)!));
    // Canon's bag pages carry their own `bag` word: the live reading names the envelope canon cut, and a moved word shows.
    const own = { tiddler: { title: T, text: "w", bag: "sdm" } } as unknown as LarTiddlerRecord, cut = floorBagOfTiddlers("sdm", { [T]: own }).cidOf(T);
    expect(floorEnvelopeCid(floorEntryOf(T, own)!)).toBe(cut);
    expect(floorEnvelopeCid(floorEntryOf(T, { tiddler: { ...own.tiddler, bag: "moved" } } as unknown as LarTiddlerRecord)!)).not.toBe(cut);
    const born = floorOverlayWrite({ tiddler: { title: "lar:///x", text: "new" }, meta: { [FLOOR_BASE_META]: "0".repeat(64) } }, null);
    expect(born.act === "put" && born.record.meta?.[FLOOR_BASE_META]).toBeUndefined();
  });
});

describe("a live canon slot's store writes as an overlay", () => {
  test("an edit lands with its base; writing the floor's own record back retracts the entry, never a tombstone", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const doc = new AutomergeDocStore(await repo.create<LarDoc>(emptyLarDoc()), "lar:///ha.ka.ba/bags/lararium");
    const store = floorOverlayStore(doc, bagFor);
    await store.put({ tiddler: { title: T, text: "live edit", tags: ["a"] } }, origin);
    const held = await doc.get(T);
    expect(held?.tiddler.text).toBe("live edit");
    expect(held?.meta?.[FLOOR_BASE_META]).toBe(floorEnvelopeCid(floorEntryOf(T, floorRecord)!));
    await store.put({ tiddler: { title: T, text: "floor text", tags: ["a"] } }, origin);
    expect(await doc.get(T)).toBeNull();
    // A family put clears the same way, inside its one change.
    await store.put({ tiddler: { title: T, text: "again", tags: ["a"] } }, origin);
    await store.writeFamily!([{ tiddler: { title: T, text: "floor text", tags: ["a"] } }], [], origin);
    expect(await doc.get(T)).toBeNull();
  });
});

describe("born-live entries remember absence (G6)", () => {
  test("an entry keeps the base it captured across edits, the floor gaining its title too, and a matching write retracts it", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const doc = new AutomergeDocStore(await repo.create<LarDoc>(emptyLarDoc()), "lar:///ha.ka.ba/bags/lararium");
    const B = "lar:///born-then-canon";
    let floorNow = floorBagOfTiddlers("lararium", {});
    const store = floorOverlayStore(doc, (title) => (floorNow.has(title) ? floorNow : null));
    await store.put({ tiddler: { title: B, text: "born live" } }, origin);
    expect(floorBaseOf(await doc.get(B))).toBeUndefined();
    // The floor gains the title: an edit never adopts the new floor as its base (adoption's two-way merge reads it).
    floorNow = floorBagOfTiddlers("lararium", { [B]: { tiddler: { title: B, text: "canon arrived" } } });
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

describe("a rebase names a new base alone (G6, metadata-only puts)", () => {
  test("a put equal in every field lands its new base, an explicit null too; a put naming no base keeps the standing one and writes nothing", async () => {
    const doc = new AutomergeDocStore(await openRepo({ backend: new MemoryBackend() }).create<LarDoc>(emptyLarDoc()), "lar:///ha.ka.ba/bags/lararium");
    const tiddler = { title: T, text: "live edit", tags: ["a"] };
    await doc.put({ tiddler, meta: { [FLOOR_BASE_META]: "a".repeat(64) } }, origin);
    await doc.put({ tiddler, meta: { [FLOOR_BASE_META]: "b".repeat(64) } }, origin);
    expect(floorBaseOf(await doc.get(T))).toBe("b".repeat(64));
    const heads = doc.headsNow();
    await doc.put({ tiddler }, origin);
    await doc.put({ tiddler, meta: { [FLOOR_BASE_META]: "b".repeat(64) } }, origin);
    expect(doc.headsNow()).toEqual(heads);
    await doc.put({ tiddler, meta: { [FLOOR_BASE_META]: null } }, origin);
    expect(floorBaseOf(await doc.get(T))).toBeNull();
  });
});

describe("adoption retracts what the floor now carries whole (G7, C0.6)", () => {
  const fresh = async () => new AutomergeDocStore(await openRepo({ backend: new MemoryBackend() }).create<LarDoc>(emptyLarDoc()), "lar:///ha.ka.ba/bags/lararium");
  const B = "lar:///born-then-canon";
  const pulledOf = (tiddlers: Record<string, LarTiddlerRecord>) => { const b = floorBagOfTiddlers("lararium", tiddlers); return (t: string) => (b.has(t) ? b : null); };

  test("a matching entry and a born-live match retract; a conflicting one waits where no draft door stands; a rerun writes nothing", async () => {
    const doc = await fresh();
    const store = floorOverlayStore(doc, bagFor);
    await store.put({ tiddler: { title: T, text: "live edit", tags: ["a"] } }, origin);
    await store.put({ tiddler: { title: B, text: "born live" } }, origin);
    await store.put({ tiddler: { title: "lar:///kept", text: "mine" } }, origin);
    // The pulled floor carries the edit and the born record whole, and a DIFFERENT body under the third title.
    const pulled = pulledOf({
      [T]: { tiddler: { title: T, text: "live edit", tags: ["a"] } },
      [B]: { tiddler: { title: B, text: "born live" } },
      ["lar:///kept"]: { tiddler: { title: "lar:///kept", text: "canon's own" } },
    });
    expect(new Set(await adoptFloorUnder(doc, { bagFor: pulled }))).toEqual(new Set([B, T]));
    expect(await doc.get(T)).toBeNull();
    expect(await doc.get(B)).toBeNull();
    expect((await doc.get("lar:///kept"))?.tiddler.text).toBe("mine");
    const heads = doc.headsNow();
    expect(await adoptFloorUnder(doc, { bagFor: pulled })).toEqual([]);
    expect(doc.headsNow()).toEqual(heads);
  });

  test("an untouched floor field moving merges three ways: where the merge settles to the new floor, the entry retracts", async () => {
    const doc = await fresh();
    await floorOverlayStore(doc, bagFor).put({ tiddler: { title: T, text: "live edit", tags: ["a"] } }, origin);
    const pulled = pulledOf({ [T]: { tiddler: { title: T, text: "live edit", tags: ["a", "b"] } } });
    expect(await adoptFloorUnder(doc, { bagFor: pulled, baseAt: (cid) => bag.openCid(cid) })).toEqual([T]);
    expect(await doc.get(T)).toBeNull();
  });

  test("a tombstone retracts only where the floor dropped its title and nothing beneath would surface it", async () => {
    const doc = await fresh();
    await doc.tombstone(T, origin);
    expect(await adoptFloorUnder(doc, { bagFor })).toEqual([]);
    const gone = pulledOf({});
    expect(await adoptFloorUnder(doc, { bagFor: gone })).toEqual([]);
    expect(await adoptFloorUnder(doc, { bagFor: gone, exposedBelow: () => true })).toEqual([]);
    expect((await doc.get(T))?.meta?.deleted).toBe(true);
    expect(await adoptFloorUnder(doc, { bagFor: gone, exposedBelow: () => false })).toEqual([T]);
    expect(await doc.get(T)).toBeNull();
  });

  test("an edit landing between the reading and the change survives: the pass reads afresh", async () => {
    const doc = await fresh();
    await floorOverlayStore(doc, bagFor).put({ tiddler: { title: T, text: "live edit", tags: ["a"] } }, origin);
    const pulled = pulledOf({ [T]: { tiddler: { title: T, text: "live edit", tags: ["a"] } } });
    let raced = false;
    const racing = new Proxy(doc, {
      get(target, prop, receiver) {
        if (prop === "get") {
          return async (title: string) => {
            const read = await target.get(title);
            if (!raced) { raced = true; await target.put({ tiddler: { title: T, text: "newer edit", tags: ["a"] } }, origin); }
            return read;
          };
        }
        const value = Reflect.get(target, prop, receiver);
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
    expect(await adoptFloorUnder(racing, { bagFor: pulled })).toBe(FLOOR_ADOPTION_MOVED);
    expect((await doc.get(T))?.tiddler.text).toBe("newer edit");
  });

  test("armed on a slot: the attach pass retracts, and a later change writing the floor's record whole retracts too", async () => {
    const doc = await fresh();
    await doc.put({ tiddler: { title: T, text: "floor text", tags: ["a"] } }, origin);
    const disarm = armFloorAdoption(doc, { bagFor });
    await vi.waitFor(async () => expect(await doc.get(T)).toBeNull());
    await doc.put({ tiddler: { title: T, text: "floor text", tags: ["a"] } }, origin);
    await vi.waitFor(async () => expect(await doc.get(T)).toBeNull());
    disarm();
  });
});

describe("floor conflicts ride drafts, never verbs (road step-5b §A): the moved-under entry merges three ways", () => {
  const fresh = async () => new AutomergeDocStore(await openRepo({ backend: new MemoryBackend() }).create<LarDoc>(emptyLarDoc()), "lar:///ha.ka.ba/bags/lararium");
  const baseAt = (cid: string) => bag.openCid(cid);
  const floorOf = (tiddlers: Record<string, LarTiddlerRecord>) => { const b = floorBagOfTiddlers("lararium", tiddlers); return { b, bagFor: (t: string) => (b.has(t) ? b : null) }; };
  const drafted = () => { const drafts: LarTiddlerRecord[] = []; return { drafts, standDraft: async (d: LarTiddlerRecord) => { drafts.push(d); return true; } }; };

  test("no conflict: the entry rebases onto the new CID carrying its own moved field and canon's", async () => {
    const doc = await fresh();
    await floorOverlayStore(doc, bagFor).put({ tiddler: { title: T, text: "live edit", tags: ["a"] } }, origin);
    const next = floorOf({ [T]: { tiddler: { title: T, text: "floor text", tags: ["a", "b"] } } });
    const { drafts, standDraft } = drafted();
    expect(await adoptFloorUnder(doc, { bagFor: next.bagFor, baseAt, standDraft })).toEqual([T]);
    const held = await doc.get(T);
    expect(held?.tiddler.text).toBe("live edit");
    expect(held?.tiddler.tags).toEqual(["a", "b"]);
    expect(floorBaseOf(held)).toBe(next.b.cidOf(T));
    expect(drafts).toEqual([]);
    const heads = doc.headsNow();
    expect(await adoptFloorUnder(doc, { bagFor: next.bagFor, baseAt, standDraft })).toEqual([]);
    expect(doc.headsNow()).toEqual(heads);
  });

  test("a conflict: canon answers on the title, rebased, and the live edit's words stand as one draft in TW5's shape", async () => {
    const doc = await fresh();
    await floorOverlayStore(doc, bagFor).put({ tiddler: { title: T, text: "live edit", tags: ["a"], caption: "mine" } }, origin);
    const next = floorOf({ [T]: { tiddler: { title: T, text: "canon moved", tags: ["a"] } } });
    // No draft door reaches the bag's main wiki working layer: the entry waits untouched.
    const heads = doc.headsNow();
    expect(await adoptFloorUnder(doc, { bagFor: next.bagFor, baseAt })).toEqual([]);
    expect(doc.headsNow()).toEqual(heads);
    const { drafts, standDraft } = drafted();
    expect(await adoptFloorUnder(doc, { bagFor: next.bagFor, baseAt, standDraft })).toEqual([T]);
    const held = await doc.get(T);
    expect(held?.tiddler.text).toBe("canon moved");
    expect(held?.tiddler.caption).toBe("mine");
    expect(floorBaseOf(held)).toBe(next.b.cidOf(T));
    expect(drafts).toHaveLength(1);
    expect(drafts[0]!.tiddler).toMatchObject({
      title: floorDraftTitle(T), "draft.of": T, "draft.title": T, text: "live edit", caption: "mine", "lar-conflict-fields": "text", "lar-conflict-live": "",
    });
    expect(floorDraftTitle(T)).toBe(`Draft of '${T}' by live`);
  });

  test("a conflict whose only kept value was the conflicting one retracts: the floor answers, the draft holds the words", async () => {
    const doc = await fresh();
    await floorOverlayStore(doc, bagFor).put({ tiddler: { title: T, text: "live edit", tags: ["a"] } }, origin);
    const next = floorOf({ [T]: { tiddler: { title: T, text: "canon moved", tags: ["a"] } } });
    const { drafts, standDraft } = drafted();
    expect(await adoptFloorUnder(doc, { bagFor: next.bagFor, baseAt, standDraft })).toEqual([T]);
    expect(await doc.get(T)).toBeNull();
    expect(drafts.map((d) => d.tiddler.text)).toEqual(["live edit"]);
  });

  test("base missing from the CAS: what each side alone holds stands together, and words both write differently clash", async () => {
    const doc = await fresh();
    await floorOverlayStore(doc, bagFor).put({ tiddler: { title: T, text: "my text", tags: ["a"], caption: "mine" } }, origin);
    const next = floorOf({ [T]: { tiddler: { title: T, text: "floor text, moved", tags: ["a", "b"] } } });
    const { drafts, standDraft } = drafted();
    expect(await adoptFloorUnder(doc, { bagFor: next.bagFor, standDraft })).toEqual([T]);
    expect(drafts.map(({ tiddler }) => tiddler)).toMatchObject([{ text: "my text", caption: "mine", "lar-conflict-fields": "text" }]);
    expect((await doc.get(T))?.tiddler).toMatchObject({ text: "floor text, moved", tags: ["a", "b"], caption: "mine" });
  });

  test("canon moves one line and one tag while a person moved others: both stand, and no draft does", async () => {
    const doc = await fresh(), text = "one\ntwo\nthree\nfour\n", first = floorOf({ [T]: { tiddler: { title: T, text, tags: ["a"] } } });
    await floorOverlayStore(doc, first.bagFor).put({ tiddler: { title: T, text: text.replace("one", "ONE"), tags: ["a", "x"] } }, origin);
    const next = floorOf({ [T]: { tiddler: { title: T, text: text.replace("four", "FOUR"), tags: ["a", "y"] } } });
    const { drafts, standDraft } = drafted();
    expect(await adoptFloorUnder(doc, { bagFor: next.bagFor, standDraft, baseAt: (cid) => first.bagFor(T)!.openCid(cid) })).toEqual([T]);
    expect(drafts).toEqual([]);
    const held = (await doc.get(T))!.tiddler;
    expect([held.text, [...held.tags as string[]].sort()]).toEqual(["ONE\ntwo\nthree\nFOUR\n", ["a", "x", "y"]]);
  });

  test("the floor withdraws an edited title: the entry clears its base and stands born-live; a later floor re-adding it merges two-way", async () => {
    const doc = await fresh();
    await floorOverlayStore(doc, bagFor).put({ tiddler: { title: T, text: "live edit", tags: ["a"] } }, origin);
    const gone = floorOf({});
    expect(await adoptFloorUnder(doc, { bagFor: gone.bagFor, baseAt })).toEqual([T]);
    const held = await doc.get(T);
    expect(held?.tiddler.text).toBe("live edit");
    expect(floorBaseOf(held)).toBeNull();
    expect(await adoptFloorUnder(doc, { bagFor: gone.bagFor, baseAt })).toEqual([]);
    const back = floorOf({ [T]: { tiddler: { title: T, text: "returned", tags: ["a"] } } });
    const { drafts, standDraft } = drafted();
    expect(await adoptFloorUnder(doc, { bagFor: back.bagFor, baseAt, standDraft })).toEqual([T]);
    expect(drafts[0]!.tiddler).toMatchObject({ text: "live edit", "lar-conflict-fields": "text" });
    expect(await doc.get(T)).toBeNull();
  });

  test("hot stamps never conflict: a stamp-only difference on both sides merges silently", async () => {
    const base = { tiddler: { title: T, text: "x", modified: "20260101000000000" } } as unknown as LarTiddlerRecord;
    const ours = { tiddler: { title: T, text: "x", modified: "20260102000000000", modifier: "me" } } as unknown as LarTiddlerRecord;
    const theirs = { tiddler: { title: T, text: "x", modified: "20260103000000000", modifier: "canon" } } as unknown as LarTiddlerRecord;
    const merge = floorMerge(T, base, ours, theirs);
    expect(merge.conflicts).toEqual([]);
    expect(merge.settlesToTheirs).toBe(true);
    expect(merge.merged["modifier"]).toBe("canon");
  });

  test("the bag opens an envelope by CID through its CAS", async () => {
    expect((await bag.openCid(floorCid))?.tiddler.text).toBe("floor text");
    expect(await bag.openCid("0".repeat(64))).toBeNull();
  });
});

describe("the live floor swap (floor-design §18 G7, C0b): the hold publishes the new floor, then names what moved", () => {
  const E = "lar:///ha.ka.ba/lares/api/born-live", W = "lar:///ha.ka.ba/lares/api/withdrawn";
  const before = floorBagOfTiddlers("lararium", { [T]: floorRecord, [W]: { tiddler: { title: W, text: "leaves" } } });
  const after = floorBagOfTiddlers("lararium", { [T]: floorRecord, [E]: { tiddler: { title: E, text: "the live edit, now canon" } } });

  test("a swap names the moved titles and the withdrawn ones; the read face speaks each, the new header or a withdrawal", async () => {
    const hold = floorHold([before]);
    const face = floorReadFace({ bags: hold });
    const heard: Array<[string, string | null]> = [];
    face.subscribe((change) => heard.push([change.title, change.record === null ? null : String(change.record.tiddler.text ?? "")]));
    expect(hold.swap([before])).toEqual({ moved: [], withdrawn: [] });
    expect(hold.swap([after])).toEqual({ moved: [E, W].sort(), withdrawn: [W] });
    expect(hold.bags()).toEqual([after]);
    await vi.waitFor(() => expect(heard).toHaveLength(2));
    expect(heard).toContainEqual([E, "the live edit, now canon"]);
    expect(heard).toContainEqual([W, null]);
    expect(await face.listVisible()).toEqual(expect.arrayContaining([T, E]));
    expect(await face.listVisible()).not.toContain(W);
  });

  test("adoption reads every title a swap moved: an entry the new floor carries whole retracts; a differing one stays", async () => {
    const doc = new AutomergeDocStore(await openRepo({ backend: new MemoryBackend() }).create<LarDoc>(emptyLarDoc()), "lar:///ha.ka.ba/bags/lararium");
    const hold = floorHold([before]);
    const bagNow = (title: string) => hold.bags().find((b) => b.has(title)) ?? null;
    const store = floorOverlayStore(doc, bagNow);
    await store.put({ tiddler: { title: E, text: "the live edit, now canon" } }, origin);
    const disarm = armFloorAdoption(doc, { bagFor: bagNow, floorMoved: (fn) => hold.subscribe(fn) });
    await new Promise((r) => setTimeout(r, 10));
    expect((await doc.get(E))?.tiddler.text).toBe("the live edit, now canon");
    hold.swap([after]);
    await vi.waitFor(async () => expect(await doc.get(E)).toBeNull());
    disarm();
  });
});
