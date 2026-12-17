/**
 * A DOCUMENT'S HEADS READ ONCE PER STATE. The wiki shore asks every layer's heads per landed title, twice (`_compositionCut`),
 * and the handle's heads cross through bs58check both ways, so the answer stays with the document state it read.
 *
 *   H1  headsNow reads the handle's heads once per document state, and a change reads them afresh
 */
import { describe, expect, test, vi } from "vitest";
import { Repo } from "@automerge/automerge-repo";
import { getHeads } from "@automerge/automerge";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import type { ChangeOrigin } from "../src/tiddler-store.js";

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
});
