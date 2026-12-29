/**
 * A FIELD REMOVED BY ONE HAND AND EDITED BY ANOTHER STANDS AS EDITED. Automerge keeps the set, nothing gets lost, and no draft stands
 * (lar:///ha.ka.ba/course/one-merge-stands-behind-the-shore). A removal nobody else touched lands, and so does one both sides made.
 */
import { describe, test, expect } from "vitest";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import type { ParallelDraftsChange } from "../src/parallel-drafts.js";
import type { ChangeOrigin } from "../src/tiddler-store.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const TITLE = "lar:///t/removal/field";
const hand: ChangeOrigin = { kind: "tw-local", instanceId: "hand-shore" };
const peer: ChangeOrigin = { kind: "crdt-remote", edgeIsland: "peer" };

async function stage(): Promise<{ store: AutomergeDocStore; seen: ParallelDraftsChange[] }> {
  const repo = openRepo({ backend: new MemoryBackend() });
  const store = new AutomergeDocStore(await repo.create<LarDoc>(emptyLarDoc()), "bag-removal");
  const seen: ParallelDraftsChange[] = [];
  store.onParallelDrafts((change) => { seen.push(change); });
  return { store, seen };
}

describe("a removal against a concurrent edit", () => {
  test("a field the hand removed and a concurrent writer edited stands as edited, the hand's other words land, and no draft stands", async () => {
    const { store, seen } = await stage();
    await store.put({ tiddler: { title: TITLE, text: "body", caption: "base caption", modifier: "Freyja" } }, peer);
    const base = store.headsNow()!;
    await store.put({ tiddler: { title: TITLE, text: "body", caption: "edited caption", modifier: "Referee" } }, peer);
    await store.put({ tiddler: { title: TITLE, text: "hand body", colour: "red", modifier: "Freyja" } }, hand, { base });
    expect((await store.get(TITLE))!.tiddler).toMatchObject({ caption: "edited caption", text: "hand body", colour: "red" });
    expect(seen).toEqual([]);
  });

  test("CONTROL: a removal no concurrent writer touched lands clean", async () => {
    const { store, seen } = await stage();
    await store.put({ tiddler: { title: TITLE, text: "body", caption: "base caption" } }, peer);
    const base = store.headsNow()!;
    // A concurrent edit of ANOTHER field: the removal still lands, and nothing surfaces.
    await store.put({ tiddler: { title: TITLE, text: "peer body", caption: "base caption" } }, peer);
    await store.put({ tiddler: { title: TITLE, text: "body" } }, hand, { base });
    const live = (await store.get(TITLE))!.tiddler;
    expect("caption" in live).toBe(false);
    expect(live.text).toBe("peer body");
    expect(seen).toEqual([]);
  });

  test("CONTROL: a removal both sides made lands clean", async () => {
    const { store, seen } = await stage();
    await store.put({ tiddler: { title: TITLE, text: "body", caption: "base caption" } }, peer);
    const base = store.headsNow()!;
    await store.put({ tiddler: { title: TITLE, text: "body" } }, peer);
    await store.put({ tiddler: { title: TITLE, text: "hand body" } }, hand, { base });
    const live = (await store.get(TITLE))!.tiddler;
    expect("caption" in live).toBe(false);
    expect(seen).toEqual([]);
  });

  test("CONTROL: an unbased removal at the current heads lands clean", async () => {
    const { store, seen } = await stage();
    await store.put({ tiddler: { title: TITLE, text: "body", caption: "base caption" } }, peer);
    await store.put({ tiddler: { title: TITLE, text: "body" } }, hand);
    expect("caption" in (await store.get(TITLE))!.tiddler).toBe(false);
    expect(seen).toEqual([]);
  });
});
