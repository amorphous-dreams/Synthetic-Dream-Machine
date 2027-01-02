import { expect, test } from "vitest";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { emptyLarDoc } from "@lararium/mesh/base-doc";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { CompositeStore } from "@lararium/mesh/composite-store";
import type { VerbContext } from "@lararium/tw5";
import { tw5 } from "../../lararium-tw5/tests/test-tw5.js";
import { faceAsks } from "../src/face-ask.js";
import { faceAction } from "../src/face-action.js";
import { lightAFace } from "../src/house-verbs.js";

test("LOAD resolves a face's slot ahead of a catalog entry for another document", async () => {
  const repo = openRepo({ backend: new MemoryBackend() }), bag = "lar:///ha.ka.ba/wikis/garden/working";
  try {
    const floor = await repo.create(emptyLarDoc()), docs = await Promise.all([repo.create(emptyLarDoc()), repo.create(emptyLarDoc())]);
    floor.change((d) => { d.tiddlers[bag] = storedLarRecord(bag, { text: docs[0]!.url }, "test"); });
    const stores = docs.map((doc) => new AutomergeDocStore(doc, bag));
    const keys = ["a".repeat(64), "b".repeat(64)], faces = keys.map((key, handleIndex) => ({ atom: { key }, handleIndex }));
    const asks = faceAsks({ placeVerifyingKey: "c".repeat(64), registerBags: [] } as never, ((at: { presenter?: string }) => faces.find((face) => face.atom.key === at.presenter) ?? null) as never, lightAFace);
    const load = faceAction("LOAD", asks, (face) => ({ composite: new CompositeStore(), tw5, reach: { repo, catalogUrl: floor.url, floorUrl: null, slotDocUrl: async () => docs[face.handleIndex!]!.url } }));
    const context = { presenter: keys[1], cap: async () => ({ ok: true }), invocation: { action: "LOAD", requestId: "request", requestedBy: "test" } } as unknown as VerbContext;
    await load({ "to-bag": bag, "source-uri": "file:///load", "change-id": "change", carriers: [{ title: "lar:///only-face-1", text: "private" }] }, context);
    expect((await stores[1]!.get("lar:///only-face-1"))?.tiddler.text).toBe("private");
    expect(await stores[0]!.get("lar:///only-face-1")).toBeNull();
  } finally { await repo.shutdown(); }
});
