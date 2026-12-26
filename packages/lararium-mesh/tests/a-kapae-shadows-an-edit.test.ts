/**
 * A kāpae and an edit touch different things, so they never collide: the raised mark shadows, the words
 * beneath stand untouched, the mark wins over an edit made at the same moment, and a hand that read it
 * raised lowers it (lar:///ha.ka.ba/lares/api/pono/kapae). Two hands on one field make drafts; a mark and
 * an edit make none.
 */
import { describe, expect, test } from "vitest";
import { save } from "@automerge/automerge";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { CompositeStore } from "../src/composite-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import { draftsOffLive } from "../src/parallel-drafts.js";
import type { ChangeOrigin, LarTiddlerRecord } from "../src/tiddler-store.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const origin: ChangeOrigin = { kind: "tw-local", instanceId: "kapae" };
const TITLE = "lar:///kapae/page";
const rec = (text: string): LarTiddlerRecord => ({ tiddler: { title: TITLE, text } });

/** Two devices over one document: a first write at the origin, then a fork each. */
async function twoDevices(editedBefore: boolean) {
  const repoA = openRepo({ backend: new MemoryBackend() });
  const a = await repoA.create<LarDoc>(emptyLarDoc());
  const sa = new AutomergeDocStore(a, "bag-k");
  await sa.put(rec("first"), origin);
  if (editedBefore) await sa.put(rec("second"), origin);
  const repoB = openRepo({ backend: new MemoryBackend() });
  const b = await repoB.import<LarDoc>(save(a.doc()!));
  const sb = new AutomergeDocStore(b, "bag-k");
  return { a, b, sa, sb };
}

describe("a kāpae and an edit never collide", () => {
  for (const editedBefore of [false, true]) {
    test(`the mark holds against an edit made at the same moment (page ${editedBefore ? "edited" : "never edited"} before), both arrival orders, no draft`, async () => {
      for (let round = 0; round < 12; round++) {
        const { a, b, sa, sb } = await twoDevices(editedBefore);
        const base = (await sa.getHeads())!;
        await sa.tombstone(TITLE, origin, { base });
        await sb.put(rec("newer"), origin, { base });
        a.merge(b);
        b.merge(a);
        for (const store of [sa, sb]) {
          const held = await store.get(TITLE);
          expect(held?.meta?.deleted, `round ${round}`).toBe(true);
          expect(held?.tiddler.text).toBe("newer");
          expect(draftsOffLive(store.parallelDrafts(TITLE))).toHaveLength(0);
          expect(store.parallelDrafts(TITLE)).toHaveLength(0);
        }
      }
    });
  }

  test("a page with or without a meta map keeps the mark against a tombstone at older heads, both arrival orders", async () => {
    for (let round = 0; round < 12; round++) {
      const repo = openRepo({ backend: new MemoryBackend() });
      const handle = await repo.create<LarDoc>(emptyLarDoc());
      const store = new AutomergeDocStore(handle, "bag-k");
      const withMeta = round % 2 === 0;
      await store.put({ tiddler: { title: TITLE, text: "first" }, ...(withMeta ? { meta: { changeId: "c1" } } : {}) }, origin);
      const base = (await store.getHeads())!;
      await store.put({ tiddler: { title: TITLE, text: "newer" }, ...(withMeta ? { meta: { changeId: "c2" } } : {}) }, origin);
      await store.tombstone(TITLE, origin, { base, ...(round % 4 < 2 ? { message: "votum:d1" } : {}) });
      const held = await store.get(TITLE);
      expect(held?.meta?.deleted, `round ${round}`).toBe(true);
      expect(held?.tiddler.text).toBe("newer");
    }
  });

  test("an edit leaves the page's meta map standing: a tombstone raised at the version before it keeps its mark", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const store = new AutomergeDocStore(await repo.create<LarDoc>(emptyLarDoc()), "bag-k");
    await store.put(rec("one"), origin);
    await store.put(rec("two"), origin);
    const base = (await store.getHeads())!;
    await store.put(rec("three"), origin);
    await store.tombstone(TITLE, origin, { base });
    const held = await store.get(TITLE);
    expect(held?.meta?.deleted).toBe(true);
    expect(held?.tiddler.text).toBe("three");
  });

  test("an edit writes no mark: the first edit of a page leaves meta.deleted unwritten", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const handle = await repo.create<LarDoc>(emptyLarDoc());
    const store = new AutomergeDocStore(handle, "bag-k");
    await store.put(rec("first"), origin);
    await store.put(rec("second"), origin);
    expect(Object.keys((handle.doc()!.tiddlers[TITLE] as any).meta ?? {})).not.toContain("deleted");
  });

  test("where the mark holds two values at once, raised reads live, on every device alike", async () => {
    for (let round = 0; round < 12; round++) {
      const { a, b, sa, sb } = await twoDevices(true);
      await sa.tombstone(TITLE, origin);
      // The old form of an edit: a hand that wrote the mark lowered, concurrent with the raise.
      b.change((doc) => { const r = (doc.tiddlers as any)[TITLE]; if (!r.meta) r.meta = {}; r.meta.deleted = false; });
      a.merge(b);
      b.merge(a);
      for (const store of [sa, sb]) expect((await store.get(TITLE))?.meta?.deleted, `round ${round}`).toBe(true);
      expect((await sa.get(TITLE))?.meta?.deleted).toBe((await sb.get(TITLE))?.meta?.deleted);
    }
  });

  test("a write with no older base lifts the kāpae and the words come back", async () => {
    const { sa } = await twoDevices(true);
    await sa.tombstone(TITLE, origin);
    expect((await sa.get(TITLE))?.meta?.deleted).toBe(true);
    await sa.put(rec("after"), origin);
    const held = await sa.get(TITLE);
    expect(held?.meta?.deleted).not.toBe(true);
    expect(held?.tiddler.text).toBe("after");
  });

  test("a write whose base read the raised mark lifts it; a write whose base predates it rests beneath", async () => {
    const { sa } = await twoDevices(true);
    const before = (await sa.getHeads())!;
    await sa.tombstone(TITLE, origin);
    const after = (await sa.getHeads())!;
    await sa.put(rec("beneath"), origin, { base: before });
    expect((await sa.get(TITLE))?.meta?.deleted).toBe(true);
    expect((await sa.get(TITLE))?.tiddler.text).toBe("beneath");
    await sa.put(rec("lifted"), origin, { base: after });
    expect((await sa.get(TITLE))?.meta?.deleted).not.toBe(true);
    expect((await sa.get(TITLE))?.tiddler.text).toBe("lifted");
  });

  test("a kāpae over a live canon copy, two devices at once: the canon copy never surfaces from the race", async () => {
    for (let round = 0; round < 8; round++) {
      const canonRepo = openRepo({ backend: new MemoryBackend() });
      const canonDoc = await canonRepo.create<LarDoc>(emptyLarDoc());
      await new AutomergeDocStore(canonDoc, "canon").put(rec("canon words"), origin);
      const workA = await openRepo({ backend: new MemoryBackend() }).create<LarDoc>(emptyLarDoc());
      const sa = new AutomergeDocStore(workA, "working");
      await sa.put(rec("working first"), origin);
      await sa.put(rec("working second"), origin);
      const workB = await openRepo({ backend: new MemoryBackend() }).import<LarDoc>(save(workA.doc()!));
      const sb = new AutomergeDocStore(workB, "working");
      const lay = async (working: AutomergeDocStore) => {
        const canon = new AutomergeDocStore(await openRepo({ backend: new MemoryBackend() }).import<LarDoc>(save(canonDoc.doc()!)), "canon");
        const composite = new CompositeStore();
        composite.addLayer({ bagId: "canon", store: canon, writable: false, defaultWritable: false });
        composite.addLayer({ bagId: "working", store: working, writable: true, defaultWritable: true });
        return composite;
      };
      const ca = await lay(sa), cb = await lay(sb);
      const base = (await sa.getHeads())!;
      await sa.tombstone(TITLE, origin, { base });
      await sb.put(rec("working newer"), origin, { base });
      workA.merge(workB);
      workB.merge(workA);
      for (const composite of [ca, cb]) {
        const read = await composite.get(TITLE);
        expect(read?.tiddler.text ?? null, `round ${round}`).not.toBe("canon words");
        expect(read === null || read.meta?.deleted === true, `round ${round}`).toBe(true);
        expect((await composite.resolveLayered(TITLE))?.bagId, `round ${round}`).toBe("working");
      }
    }
  });

  test("a kāpae raised where the working layer held no page, against a first write at another device: the mark holds and the canon copy stays hidden", async () => {
    for (let round = 0; round < 12; round++) {
      const canonDoc = await openRepo({ backend: new MemoryBackend() }).create<LarDoc>(emptyLarDoc());
      await new AutomergeDocStore(canonDoc, "canon").put(rec("canon words"), origin);
      const workA = await openRepo({ backend: new MemoryBackend() }).create<LarDoc>(emptyLarDoc());
      const workB = await openRepo({ backend: new MemoryBackend() }).import<LarDoc>(save(workA.doc()!));
      const sa = new AutomergeDocStore(workA, "working");
      const sb = new AutomergeDocStore(workB, "working");
      const base = (await sa.getHeads())!;
      await sa.tombstone(TITLE, origin, { base });
      await sb.put(rec("working first"), origin, { base });
      workA.merge(workB);
      workB.merge(workA);
      for (const store of [sa, sb]) {
        const held = await store.get(TITLE);
        expect(held?.meta?.deleted, `round ${round}`).toBe(true);
        expect(store.parallelDrafts(TITLE), `round ${round}`).toHaveLength(0);
      }
    }
  });

  test("a write to another bag leaves the shadow standing: the kāpae stays raised in its own bag", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const upper = new AutomergeDocStore(await repo.create<LarDoc>(emptyLarDoc()), "upper");
    const lower = new AutomergeDocStore(await repo.create<LarDoc>(emptyLarDoc()), "lower");
    await upper.put(rec("first"), origin);
    await upper.tombstone(TITLE, origin);
    await lower.put(rec("another bag"), origin);
    const composite = new CompositeStore();
    composite.addLayer({ bagId: "lower", store: lower, writable: true, defaultWritable: false });
    composite.addLayer({ bagId: "upper", store: upper, writable: true, defaultWritable: true });
    expect((await upper.get(TITLE))?.meta?.deleted).toBe(true);
    expect((await composite.resolveLayered(TITLE))?.bagId).toBe("upper");
    const read = await composite.get(TITLE);
    expect(read === null || read.meta?.deleted === true).toBe(true);
  });
});
