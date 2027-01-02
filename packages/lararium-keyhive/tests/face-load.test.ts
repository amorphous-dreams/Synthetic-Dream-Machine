import { expect, test } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { MemoryTiddlerStore, type VerbContext } from "@lararium/tw5";
import { tw5 } from "../../lararium-tw5/tests/test-tw5.js";
import { faceAsks } from "../src/face-ask.js";
import { faceAction } from "../src/face-action.js";
import { lightAFace } from "../src/house-verbs.js";

const bag = "lar:///ha.ka.ba/wikis/garden/working";
test("LOAD lands each face's carrier in that face's layer", async () => {
  const keys = ["a".repeat(64), "b".repeat(64)], faces = keys.map((key, handleIndex) => ({ atom: { key }, handleIndex }));
  const stores = keys.map(() => new MemoryTiddlerStore(bag));
  const composites = stores.map((store) => { const composite = new CompositeStore(); void composite.addLayer({ bagId: bag, store, writable: true }); return composite; });
  const asks = faceAsks({ placeVerifyingKey: "c".repeat(64), registerBags: [] } as never, ((at: { presenter?: string }) => faces.find((face) => face.atom.key === at.presenter) ?? null) as never, lightAFace);
  const load = faceAction("LOAD", asks, (face) => ({ composite: composites[face.handleIndex!]!, tw5 }));
  const ctx = (presenter?: string) => ({ presenter, cap: async () => ({ ok: true }), invocation: { action: "LOAD", requestId: "request" } } as unknown as VerbContext);
  for (let i = 0; i < keys.length; i++) {
    await expect(load({ "to-bag": bag, "source-uri": "file:///load", "change-id": `id-${i}`, carriers: [{ title: `lar:///page-${i}`, text: `words-${i}` }] }, ctx(keys[i]))).resolves.toMatchObject({ verb: "LOAD" });
  }
  for (let i = 0; i < keys.length; i++) {
    expect((await stores[i]!.get(`lar:///page-${i}`))?.tiddler.text).toBe(`words-${i}`);
    expect(await stores[i]!.get(`lar:///page-${1-i}`)).toBeNull();
  }
  await expect(load({}, ctx())).rejects.toMatchObject({ reason: "waking-floor" });
});
