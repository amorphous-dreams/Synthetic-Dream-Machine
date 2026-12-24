/**
 * browser-engine-serving — the browser vessel serves the followed core by the node's road (engine.follows.the-holder; Iris parity).
 * Over its seed and its CAS read, a daemon floor naming the seed's engine settles the seed's core, its bytes re-hashed, and the
 * mount over the served blob map reads that floor whole; a core whose bytes the CAS lacks, or a floor naming the record's engine,
 * serves the founding record's core.
 */
import { describe, expect, test } from "vitest";
import { ENGINE_CORE_ID, type LarBlobEntry } from "@lararium/mesh/base-doc";
import { sha256HexBytesSync, utf8Bytes } from "@lararium/mesh/crypto";
import { cutFloor, floorCutMembers, floorManifestBytes, GENESIS_FLOOR_TIDDLER } from "@lararium/mesh/floor-manifest";
import { signFloorOffering } from "@lararium/mesh/floor-offering";
import { GENESIS_CID_ENGINE_TIDDLER, computeEngineCid } from "@lararium/mesh/genesis-doc";
import { LARES_MEMETIC_WIKITEXT_PLUGIN_URI } from "@lararium/mesh/lar-uris";
import { floorMountSet } from "@lararium/mesh/surface-recipe-door";
import { browserEngineServing } from "../src/browser-engine-serving.js";

const provenance = { source: "https://example.test", commit: "0".repeat(40), path: "p.json", licence: "MIT" };
const blob = (label: string) => { const bytes = utf8Bytes(JSON.stringify({ label })); return { bytes, sha256: sha256HexBytesSync(bytes) }; };
const OLD_CORE = blob("core-record"), NEW_CORE = blob("core-seed"), G2 = blob("grammar-2");
const OFFER = await signFloorOffering({ seed: new Uint8Array(32).fill(5), blobs: [{ id: LARES_MEMETIC_WIKITEXT_PLUGIN_URI, version: "1", sha256: G2.sha256, provenance }] });

function rig(engineOf: string, opts: { readonly coreInCas?: boolean } = {}) {
  const cut = cutFloor({ engine: computeEngineCid(engineOf), plugins: OFFER.cid, bags: {
    ledger: { "lar:///t/ledger": { tiddler: { title: "lar:///t/ledger", text: "ledger" } } },
    lararium: { "lar:///t/lararium": { tiddler: { title: "lar:///t/lararium", text: "lararium" } } },
  } });
  const cas = new Map<string, Uint8Array>([[OFFER.cid, OFFER.bytes], [G2.sha256, G2.bytes], [OLD_CORE.sha256, OLD_CORE.bytes]]);
  if (opts.coreInCas !== false) cas.set(NEW_CORE.sha256, NEW_CORE.bytes);
  const { mount, envelopes } = floorCutMembers(cut);
  for (const m of [...mount, ...envelopes]) cas.set(m.cid, m.bytes);
  const floorCid = sha256HexBytesSync(floorManifestBytes(cut.manifest));
  const seed = {
    tiddlers: { [GENESIS_FLOOR_TIDDLER]: { tiddler: { cid: floorCid } }, [GENESIS_CID_ENGINE_TIDDLER]: { tiddler: { cid: computeEngineCid(NEW_CORE.sha256) } } },
    blobs: { [ENGINE_CORE_ID]: { id: ENGINE_CORE_ID, version: "5.5.1", sha256: NEW_CORE.sha256, mimeType: "application/javascript" } as LarBlobEntry },
  };
  const record: Record<string, LarBlobEntry> = {
    [ENGINE_CORE_ID]: { id: ENGINE_CORE_ID, version: "5.5.0", sha256: OLD_CORE.sha256, mimeType: "application/javascript" } as LarBlobEntry,
    [LARES_MEMETIC_WIKITEXT_PLUGIN_URI]: { id: LARES_MEMETIC_WIKITEXT_PLUGIN_URI, version: "1", sha256: G2.sha256, mimeType: "application/json" } as LarBlobEntry,
  };
  const readBytes = async (cid: string) => cas.get(cid) ?? null;
  return { floorCid, seed, record, readBytes };
}

describe("the browser vessel serves the followed core by the node's road", () => {
  test("RED: a daemon floor naming the seed's engine settles the seed's core, and the mount over the served map reads the floor whole", async () => {
    const r = rig(NEW_CORE.sha256);
    const serving = browserEngineServing(r.seed, { readBytes: r.readBytes });
    expect(serving.coreHash(OLD_CORE.sha256)).toBe(OLD_CORE.sha256);
    expect(await serving.settle(OLD_CORE.sha256, r.floorCid)).toMatchObject({ core: NEW_CORE.sha256, source: "followed" });
    expect(serving.coreHash(OLD_CORE.sha256)).toBe(NEW_CORE.sha256);
    const blobs = serving.blobs(r.record);
    expect(blobs?.[ENGINE_CORE_ID]).toMatchObject({ sha256: NEW_CORE.sha256, version: "5.5.1" });
    expect((await floorMountSet({ floorCid: r.floorCid, islandBlobs: blobs, readBytes: r.readBytes })).reading).toEqual({ source: "floor", manifest: r.floorCid });
    // CONTROL: the record's map over that floor reads engine-moved, the fault the served core cures.
    expect((await floorMountSet({ floorCid: r.floorCid, islandBlobs: r.record, readBytes: r.readBytes })).reading).toMatchObject({ source: "island", why: expect.stringContaining("engine-moved") });
  });

  test("CONTROL: a seed core the CAS lacks, or a floor naming the record's engine, serves the founding record's core", async () => {
    const lacks = rig(NEW_CORE.sha256, { coreInCas: false });
    const a = browserEngineServing(lacks.seed, { readBytes: lacks.readBytes });
    expect(await a.settle(OLD_CORE.sha256, lacks.floorCid)).toMatchObject({ core: OLD_CORE.sha256, source: "record", fallback: expect.stringContaining("stand absent from this vessel's store") });
    expect(a.blobs(lacks.record)).toBe(lacks.record);
    const same = rig(OLD_CORE.sha256);
    const b = browserEngineServing(same.seed, { readBytes: same.readBytes });
    expect(await b.settle(OLD_CORE.sha256, same.floorCid)).toMatchObject({ core: OLD_CORE.sha256, source: "record", fallback: null });
    // A NAMED FLOOR WHOSE MANIFEST LEFT says so; read as no floor at all, the house would wake on older plugins in silence.
    const gone = browserEngineServing(lacks.seed, { readBytes: async () => null });
    expect(await gone.settle(OLD_CORE.sha256, lacks.floorCid)).toMatchObject({ source: "record", fallback: expect.stringContaining("manifest bytes stand absent") });
    expect(await browserEngineServing(same.seed, { readBytes: same.readBytes }).settle(OLD_CORE.sha256, null)).toMatchObject({ source: "record", fallback: null });
    expect(b.coreHash(OLD_CORE.sha256)).toBe(OLD_CORE.sha256);
  });
});
