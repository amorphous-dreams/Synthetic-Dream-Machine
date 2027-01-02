import { expect, test } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { OVERRIDE_BASE_META } from "@lararium/mesh/override-base";
import { MemoryTiddlerStore, type VerbContext } from "@lararium/tw5";
import { faceAsks } from "../src/face-ask.js";
import { faceOverrideBases } from "../src/face-override-bases.js";
import { lightAFace } from "../src/house-verbs.js";

const bag = "lar:///ha.ka.ba/wikis/garden/working";
test("override bases read the asking face's working layer", async () => {
  const keys = ["a".repeat(64), "b".repeat(64)], faces = keys.map((key, handleIndex) => ({ atom: { key }, handleIndex }));
  const composites = await Promise.all(faces.map(async (_, i) => {
    const composite = new CompositeStore(), store = new MemoryTiddlerStore(bag);
    await store.put({ tiddler: { title: `page-${i}` }, meta: { [OVERRIDE_BASE_META]: `base-${i}` } }, { kind: "tw-local", instanceId: "test" });
    await composite.addLayer({ bagId: bag, store, writable: true });
    return composite;
  }));
  const asks = faceAsks({ placeVerifyingKey: "c".repeat(64), registerBags: [] } as never, ((at: { presenter?: string }) => faces.find((face) => face.atom.key === at.presenter) ?? null) as never, lightAFace);
  const read = faceOverrideBases(asks, (face) => ({ composite: composites[face.handleIndex!]!, tw5: {} as never }));
  const ctx = (presenter?: string) => ({ presenter, cap: async () => ({ ok: true }), invocation: { action: "override-bases" } } as unknown as VerbContext);
  for (let i = 0; i < keys.length; i++) expect(await read({ bag }, ctx(keys[i]))).toMatchObject({ count: 1, bases: [{ title: `page-${i}`, base: `base-${i}` }] });
  await expect(read({ bag }, ctx())).rejects.toMatchObject({ reason: "waking-floor" });
});
