import { describe, expect, it } from "vitest";
import { buildGenesisDoc, verifyGenesisArtifact, type GenesisInputs } from "../src/genesis-doc.js";
import { floorManifestBytes, floorManifestCid, GENESIS_FLOOR_TIDDLER, cutFloorBag } from "../src/floor-manifest.js";
import { genesisFloorOffering } from "../src/floor-offering.js";
import { bootSetPluginCids } from "../src/cas.js";
import { sha256HexBytesSync } from "../src/crypto.js";
import { GENESIS_CID_ENGINE_TIDDLER, GENESIS_CID_PLUGINS_TIDDLER, genesisCasManifestFromSeed } from "../src/genesis-doc.js";

describe("genesis floor seed", () => {
  it("carries the floor in CAS without moving region folds or boot plugin membership", async () => {
    const coreBlob = new TextEncoder().encode("core");
    const blob = new TextEncoder().encode("base");
    const base = { id: "lararium-boot-shadows", version: "unknown", sha256: sha256HexBytesSync(blob), mimeType: "application/json", blob, license: "MIT", kind: "base" as const };
    const inputs: GenesisInputs = { actorSeed: "11".repeat(32), coreBlob, coreVersion: "1", plugins: [base] };
    const empty = cutFloorBag({});
    const ledger = cutFloorBag({ "lar:///ledger/a": { tiddler: { title: "lar:///ledger/a" } } });
    const baseline = buildGenesisDoc(inputs);
    const sdm = cutFloorBag({ "lar:///sdm/a": { tiddler: { title: "lar:///sdm/a" } } });
    const offering = await genesisFloorOffering({ actorSeed: inputs.actorSeed, plugins: inputs.plugins, provenanceOf: () => ({ source: "https://example.test", commit: "0".repeat(40), path: "p", licence: "MIT" }) });
    const manifest = { format: "lararium-floor-manifest" as const, engine: baseline.engineCid, plugins: offering.cid, records: { lararium: empty.index.cid, ledger: ledger.index.cid, sdm: sdm.index.cid } };
    const floor = { manifest, bags: { ledger, lararium: empty, sdm }, offering: { bytes: offering.bytes, cid: offering.cid } };
    const without = baseline;
    const withFloor = buildGenesisDoc({ ...inputs, floor });
    expect([withFloor.engineCid, withFloor.pluginsCid]).toEqual([without.engineCid, without.pluginsCid]);
    expect(() => verifyGenesisArtifact(withFloor)).not.toThrow();
    expect(() => verifyGenesisArtifact({ ...withFloor, engineCid: "wrong" })).toThrow(/engineCid mismatch/);
    expect(withFloor.seed.blobs).toMatchObject({ "floor-manifest": { kind: "floor", mimeType: "application/vnd.lararium.floor-manifest+json" }, "floor-ledger.index": { kind: "floor", mimeType: "application/vnd.lararium.floor-index+json" }, "floor-lararium.index": { kind: "floor", mimeType: "application/vnd.lararium.floor-index+json" }, "floor-sdm.index": { kind: "floor", mimeType: "application/vnd.lararium.floor-index+json" } });
    expect((withFloor.seed.tiddlers[GENESIS_FLOOR_TIDDLER] as any).tiddler).toMatchObject({ title: GENESIS_FLOOR_TIDDLER, text: "", cid: floorManifestCid(manifest) });
    // The seed carries metadata alone: a floor entry's bytes ride the CAS plane, never seed.json.
    for (const id of ["floor-manifest", "floor-ledger.index", "floor-lararium.index", "floor-sdm.index"]) expect(withFloor.seed.blobs[id]).not.toHaveProperty("blob");
    expect(bootSetPluginCids(withFloor.seed.blobs)).not.toContain(floorManifestCid(manifest));
    expect(genesisCasManifestFromSeed(withFloor.seed).blobs.map(x => x.id)).toEqual(expect.arrayContaining(["floor-manifest", "floor-ledger.index", "floor-lararium.index", "floor-sdm.index"]));
    expect(withFloor.casEntries.map(x => x.cid)).toEqual(expect.arrayContaining([floorManifestCid(manifest), ledger.index.cid, empty.index.cid, sdm.index.cid, ...ledger.envelopes.map((e) => e.cid), ...sdm.envelopes.map((e) => e.cid)]));
    // A bag set that differs from the manifest's slugs refuses the build, by name.
    expect(() => buildGenesisDoc({ ...inputs, floor: { ...floor, bags: { ledger, lararium: empty } } })).toThrow(/floor bags/);
    expect(floorManifestBytes(manifest)).toBeInstanceOf(Uint8Array);
    for (const title of [GENESIS_CID_ENGINE_TIDDLER, GENESIS_CID_PLUGINS_TIDDLER]) expect(withFloor.seed.tiddlers[title]).toEqual(without.seed.tiddlers[title]);
    expect(() => buildGenesisDoc({ ...inputs, floor: { ...floor, manifest: { ...manifest, engine: "bad" } } })).toThrow(/floor engine CID mismatch/);
  });
});
