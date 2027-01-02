import { expect, test } from "vitest";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { emptyLarDoc, tiddlerText } from "@lararium/mesh/base-doc";
import { faceCatalogDocUrl, openFaceCatalog } from "@lararium/mesh/catalog-view";
import { ownEntry } from "@lararium/mesh/stored-value";
import { CompositeStore } from "@lararium/mesh/composite-store";
import type { VerbContext } from "@lararium/tw5";
import { tw5 } from "../../lararium-tw5/tests/test-tw5.js";
import { faceAsks } from "../src/face-ask.js";
import { faceAction } from "../src/face-action.js";
import { lightAFace } from "../src/house-verbs.js";

test("CREATE registers each face's bag in its own catalog", async () => {
  const repo = openRepo({ backend: new MemoryBackend() });
  try {
    const floor = await repo.create(emptyLarDoc()), secrets = [new Uint8Array(32).fill(5), new Uint8Array(32).fill(6)];
    const catalogs = await Promise.all(secrets.map((secret) => openFaceCatalog(repo, faceCatalogDocUrl(secret), secret)));
    const keys = ["a".repeat(64), "b".repeat(64)], faces = keys.map((key, handleIndex) => ({ atom: { key }, handleIndex }));
    const asks = faceAsks({ placeVerifyingKey: "c".repeat(64), registerBags: [] } as never, ((at: { presenter?: string }) => faces.find((face) => face.atom.key === at.presenter) ?? null) as never, lightAFace);
    const create = faceAction("CREATE", asks, (face) => ({ composite: new CompositeStore(), tw5, reach: { repo, catalogUrl: floor.url, faceCatalogUrl: catalogs[face.handleIndex!]!.url, floorUrl: null } }));
    const ctx = (presenter?: string) => ({ presenter, cap: async () => ({ ok: true }), invocation: { action: "CREATE", requestId: "request", requestedBy: "test" } } as unknown as VerbContext);
    const bag = "lar:///ha.ka.ba/bags/face-create";
    const first = await create({ bag }, ctx(keys[0]));
    expect(tiddlerText(ownEntry(catalogs[0]!.doc()?.tiddlers, bag))).toBe(first["docUrl"]);
    expect(ownEntry(catalogs[1]!.doc()?.tiddlers, bag)).toBeUndefined();
    const second = await create({ bag }, ctx(keys[1]));
    expect(tiddlerText(ownEntry(catalogs[1]!.doc()?.tiddlers, bag))).toBe(second["docUrl"]);
    expect(second["docUrl"]).not.toBe(first["docUrl"]);
    expect(ownEntry(floor.doc()?.tiddlers, bag)).toBeUndefined();
    await expect(create({ bag }, ctx())).rejects.toMatchObject({ reason: "waking-floor" });
  } finally { await repo.shutdown(); }
});
