/**
 * A DOCUMENT'S HEADS READ ONCE PER STATE. The wiki shore asks every layer's heads per landed title, twice (`_compositionCut`),
 * and the projector asks each base's lineage per flush (`holdsHeads`). The handle's heads cross through bs58check both
 * ways, and `hasHeads` rebuilds whole changes in wasm, so both answer from what the document already told.
 *
 *   H1  headsNow reads the handle's heads once per document state, and a change reads them afresh
 *   H2  holdsHeads answers the standing heads, and heads it already found held, with no change lookup
 *   H3  control: heads the document never saw answer false, each time
 */
import { describe, expect, test, vi } from "vitest";
import { Repo } from "@automerge/automerge-repo";
import { getHeads } from "@automerge/automerge";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import type { ChangeOrigin } from "../src/tiddler-store.js";

const lookups = vi.hoisted(() => ({ count: 0 }));
vi.mock("@automerge/automerge", async (original) => {
  const A = await original<typeof import("@automerge/automerge")>();
  return { ...A, hasHeads: (...args: Parameters<typeof A.hasHeads>) => { lookups.count++; return A.hasHeads(...args); } };
});

const BAG = "lar:///ha.ka.ba/bags/heads-read-once";
const origin: ChangeOrigin = { kind: "crdt-remote", edgeIsland: "heads-read-once" };

async function rig() {
  const repo = new Repo({ network: [] });
  const handle = repo.create<LarDoc>(emptyLarDoc());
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
