/**
 * A DOCUMENT'S HEADS READ ONCE PER STATE. The wiki shore asks every layer's heads per landed title, twice (`_compositionCut`),
 * and the projector asks each base's lineage per flush (`holdsHeads`). The handle's heads cross through bs58check both
 * ways, and `hasHeads` rebuilds whole changes in wasm, so both answer from what the document already told.
 *
 *   H1  headsNow reads the handle's heads once per document state, and a change reads them afresh
 *   H2  holdsHeads answers the standing heads, and heads it already found held, with no change lookup
 *   H3  control: heads the document never saw answer false, each time
 *
 * A TITLE'S STANDING RECORD READS ONCE PER STATE TOO. Each reading asks the engine for the conflicts at the title, its `meta` and
 * its mark; a shore, a projector and a door read the same title while the document stands.
 *
 *   R1  get and readNow ask the engine once per title per document state, and a change reads afresh
 *   R2  control: a merge that moves only the hidden side of a title's conflict shows at the next read
 */
import { describe, expect, test, vi } from "vitest";
import { getHeads } from "@automerge/automerge";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import type { ChangeOrigin } from "../src/tiddler-store.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const lookups = vi.hoisted(() => ({ count: 0, conflicts: 0 }));
vi.mock("@automerge/automerge", async (original) => {
  const A = await original<typeof import("@automerge/automerge")>();
  return {
    ...A,
    hasHeads: (...args: Parameters<typeof A.hasHeads>) => { lookups.count++; return A.hasHeads(...args); },
    getConflicts: (...args: Parameters<typeof A.getConflicts>) => { lookups.conflicts++; return A.getConflicts(...args); },
  };
});

const BAG = "lar:///ha.ka.ba/bags/heads-read-once";
const origin: ChangeOrigin = { kind: "crdt-remote", edgeIsland: "heads-read-once" };

async function rig() {
  const repo = openRepo({ backend: new MemoryBackend() });
  const handle = await repo.create<LarDoc>(emptyLarDoc());
  const store = new AutomergeDocStore(handle, BAG);
  await store.put({ tiddler: { title: "lar:///t/heads/one", text: "one" } }, origin);
  return { repo, handle, store, heads: vi.spyOn(handle, "heads") };
}

describe("a document's heads read once per state", () => {
  test("H1 headsNow reads the handle's heads once per document state, and a change reads them afresh", async () => {
    const r = await rig();
    const first = r.store.headsNow();
    for (let i = 0; i < 100; i++) expect(r.store.headsNow()).toEqual(first);
    expect(r.heads.mock.calls.length).toBeLessThanOrEqual(1);
    expect([...first!]).toEqual(getHeads(r.handle.doc()!));
    await r.store.put({ tiddler: { title: "lar:///t/heads/one", text: "two" } }, origin);
    const second = r.store.headsNow();
    expect(second).not.toEqual(first);
    expect([...second!]).toEqual(getHeads(r.handle.doc()!));
    await r.repo.shutdown();
  });

  test("H2 holdsHeads answers the standing heads, and heads it already found held, with no change lookup", async () => {
    const r = await rig();
    const past = r.store.headsNow()!;
    await r.store.put({ tiddler: { title: "lar:///t/heads/one", text: "two" } }, origin);
    lookups.count = 0;
    for (let i = 0; i < 50; i++) expect(r.store.holdsHeads(r.store.headsNow()!)).toBe(true);
    expect(lookups.count).toBe(0);
    for (let i = 0; i < 50; i++) expect(r.store.holdsHeads(past)).toBe(true);
    expect(lookups.count).toBeLessThanOrEqual(1);
    await r.repo.shutdown();
  });

  test("H3 control: heads the document never saw answer false, each time", async () => {
    const r = await rig();
    const stranger = ["ab".repeat(32)];
    expect(r.store.holdsHeads(stranger)).toBe(false);
    expect(r.store.holdsHeads([...r.store.headsNow()!, ...stranger])).toBe(false);
    expect(r.store.holdsHeads([])).toBe(true);
    await r.repo.shutdown();
  });
});

describe("a title's standing record reads once per document state", () => {
  test("R1 get and readNow ask the engine once per title per document state, and a change reads afresh", async () => {
    const r = await rig();
    const title = "lar:///t/heads/one";
    lookups.conflicts = 0;
    const first = await r.store.get(title);
    const once = lookups.conflicts;
    expect(once).toBeGreaterThan(0);
    for (let i = 0; i < 50; i++) { expect(await r.store.get(title)).toBe(first); expect(r.store.readNow(title).record).toBe(first); }
    for (let i = 0; i < 50; i++) expect(await r.store.get(`lar:///t/heads/absent-${i}`)).toBeNull();
    expect(lookups.conflicts, "the standing document answers every later read").toBe(once);
    await r.store.put({ tiddler: { title, text: "two" } }, origin);
    expect((await r.store.get(title))?.tiddler.text).toBe("two");
    await r.store.put({ tiddler: { title: "lar:///t/heads/other", text: "x" } }, origin);
    lookups.conflicts = 0;
    expect((await r.store.get(title))?.tiddler.text, "any change to the document reads the title afresh").toBe("two");
    expect(lookups.conflicts).toBe(once);
    await r.repo.shutdown();
  });

  test("R2 control: a merge that moves only the hidden side of a title's conflict shows at the next read", async () => {
    const title = "lar:///t/heads/twice-made";
    // Two devices each make the title where none stood, and each holds only its own. The reader, whose own words its document
    // ranks first, merges the other's; then the other raises the mark on its own side, beneath the words the reader shows.
    const repo = openRepo({ backend: new MemoryBackend() });
    const base = await repo.create<LarDoc>(emptyLarDoc());
    const docs = { a: await repo.clone(base), b: await repo.clone(base) };
    const stores = { a: new AutomergeDocStore(docs.a, BAG), b: new AutomergeDocStore(docs.b, BAG) };
    await stores.a.put({ tiddler: { title, text: "from a" } }, origin);
    await stores.b.put({ tiddler: { title, text: "from b" } }, origin);
    const probe = await repo.clone(docs.a);
    probe.merge(docs.b);
    const reader = (await new AutomergeDocStore(probe, BAG).get(title))?.tiddler.text === "from a" ? "a" : "b", marker = reader === "a" ? "b" : "a";
    docs[reader].merge(docs[marker]);
    const shown = await stores[reader].get(title);
    expect([shown?.tiddler.text, shown?.meta?.deleted === true]).toEqual([`from ${reader}`, false]);
    const held = docs[reader].doc()!.tiddlers[title];
    await stores[marker].tombstone(title, origin);
    docs[reader].merge(docs[marker]);
    expect(docs[reader].doc()!.tiddlers[title], "the reader's own record object stands untouched").toBe(held);
    expect((await stores[reader].get(title))?.meta?.deleted, "the mark raised beneath it reads raised").toBe(true);
    await repo.shutdown();
  });
});
