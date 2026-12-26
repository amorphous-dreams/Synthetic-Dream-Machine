/**
 * engine-follows-the-holder — THE FIRST BOOT ONTO THE FOLLOWED CORE, end to end over the node's disk. A household (its charter cites
 * no cadence inception) boots an image whose seed moved the engine: the seed follow stages a local floor naming the seed's engine in
 * the runtime CAS, the boot reads that floor and serves the seed's core (`nodeEngineServing`, the seam the vessel calls), and the mount reads the floor whole
 * (`floorMountSet` over the served blob map) — never `engine-moved`. The core hash pin holds the line: a core whose bytes the CAS
 * lacks, or a cadence Nexus, serves the founding record's core and its floor.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { emptyLarDoc, ENGINE_CORE_ID, type LarBlobEntry, type LarDoc } from "@lararium/mesh/base-doc";
import { sha256HexBytesSync, utf8Bytes } from "@lararium/mesh/crypto";
import { FLOOR_MANIFEST_FORMAT, GENESIS_FLOOR_TIDDLER, floorManifestBytes, readFloorManifest, type FloorManifest } from "@lararium/mesh/floor-manifest";
import { signFloorOffering } from "@lararium/mesh/floor-offering";
import { floorCidToMount, floorPinOf, followSeedFloor, type FloorPinPorts } from "@lararium/mesh/floor-pin";
import { GENESIS_CID_ENGINE_TIDDLER, computeEngineCid } from "@lararium/mesh/genesis-doc";
import { LARES_LARARIUM_FORGE_PLUGIN_URI, LARES_MEMETIC_WIKITEXT_PLUGIN_URI } from "@lararium/mesh/lar-uris";
import { floorMountSet } from "@lararium/mesh/surface-recipe-door";
import { restFloor } from "../../lararium-mesh/tests/floor-cut-fixture.js";
import { readVerifiedCasBlobFromFs, writeCasEntriesFs } from "../src/node-cas.js";
import { islandPluginReader } from "@lararium/mesh/island-plugins";
import { nodeEngineServing, seedFloorOf } from "../src/seed-follow.js";

const scratch: string[] = [];
afterEach(() => { for (const d of scratch.splice(0)) rmSync(d, { recursive: true, force: true }); });

const NEXUS = "nexus-household";
const provenance = { source: "https://example.test", commit: "0".repeat(40), path: "p.json", licence: "MIT" };
const blob = (label: string) => { const bytes = utf8Bytes(JSON.stringify({ label })); return { bytes, sha256: sha256HexBytesSync(bytes) }; };
const OLD_CORE = blob("tiddlywikicore-founding-record");
const NEW_CORE = blob("tiddlywikicore-image-seed");
const G1 = blob("grammar-1"), G2 = blob("grammar-2"), FORGE = blob("forge-passes");
const offerOf = (b: { sha256: string }, forge?: { sha256: string }) => signFloorOffering({ seed: new Uint8Array(32).fill(5), blobs: [
  { id: LARES_MEMETIC_WIKITEXT_PLUGIN_URI, version: "1", sha256: b.sha256, provenance },
  ...(forge ? [{ id: LARES_LARARIUM_FORGE_PLUGIN_URI, version: "1", sha256: forge.sha256, provenance, kind: "recipe-plugin" as const }] : []),
] });
// The founding record predates the forge's plugin; the seed the house follows carries it, marked for a recipe to name.
const OFFER1 = await offerOf(G1), OFFER2 = await offerOf(G2, FORGE);
const manifestOf = (m: FloorManifest) => { const bytes = floorManifestBytes(m); return { m, bytes, cid: sha256HexBytesSync(bytes) }; };

/** One household on disk: the runtime CAS, the image's genesis dir (seed.json naming the new core), the founding record's blobs. */
function household(opts: { readonly coreInCas?: boolean } = {}) {
  const root = mkdtempSync(join(tmpdir(), "engine-follows-")); scratch.push(root);
  const casDir = join(root, "cas"); mkdirSync(casDir);
  const genesisDir = join(root, "genesis"); mkdirSync(genesisDir);
  const mem = new Map<string, Uint8Array>();
  const base = manifestOf(restFloor(mem, { engine: computeEngineCid(OLD_CORE.sha256), plugins: OFFER1.cid, bags: {
    ledger: { "lar:///t/ledger": { tiddler: { title: "lar:///t/ledger", text: "ledger" } } },
    lararium: { "lar:///t/lararium": { tiddler: { title: "lar:///t/lararium", text: "lararium" } } },
  } }).manifest);
  const seedFloor = manifestOf({ format: FLOOR_MANIFEST_FORMAT, engine: computeEngineCid(NEW_CORE.sha256), plugins: OFFER2.cid, records: { ledger: "c".repeat(64), lararium: "d".repeat(64) } });
  for (const [cid, bytes] of [[base.cid, base.bytes], [seedFloor.cid, seedFloor.bytes], [OFFER1.cid, OFFER1.bytes], [OFFER2.cid, OFFER2.bytes],
    [G1.sha256, G1.bytes], [G2.sha256, G2.bytes], [FORGE.sha256, FORGE.bytes], [OLD_CORE.sha256, OLD_CORE.bytes], ...(opts.coreInCas === false ? [] : [[NEW_CORE.sha256, NEW_CORE.bytes]]), ...mem] as Array<[string, Uint8Array]>) {
    writeCasEntriesFs([{ cid, bytes }], casDir);
  }
  const coreEntry = (sha256: string, version: string): LarBlobEntry => ({ id: ENGINE_CORE_ID, version, sha256, mimeType: "application/javascript" } as LarBlobEntry);
  writeFileSync(join(genesisDir, "seed.json"), JSON.stringify({ format: "x",
    tiddlers: { [GENESIS_FLOOR_TIDDLER]: { tiddler: { cid: seedFloor.cid } }, [GENESIS_CID_ENGINE_TIDDLER]: { tiddler: { cid: computeEngineCid(NEW_CORE.sha256) } } },
    blobs: { [ENGINE_CORE_ID]: coreEntry(NEW_CORE.sha256, "5.5.1") } }));
  const recordBlobs: Record<string, LarBlobEntry> = {
    [ENGINE_CORE_ID]: coreEntry(OLD_CORE.sha256, "5.5.0"),
    [LARES_MEMETIC_WIKITEXT_PLUGIN_URI]: { id: LARES_MEMETIC_WIKITEXT_PLUGIN_URI, version: "1", sha256: G1.sha256, mimeType: "application/json" } as LarBlobEntry,
  };
  const doc: LarDoc = emptyLarDoc();
  const home = { doc: () => doc, change(fn: (d: LarDoc) => void) { fn(doc); } };
  const ports = (cadence: string | null | undefined): FloorPinPorts => ({
    home, nexus: NEXUS, floorKey: () => null, genesisManifest: base.cid, requiredBlobIds: [LARES_MEMETIC_WIKITEXT_PLUGIN_URI], cadence,
    entries: async () => [], fetchCas: async (cid) => readVerifiedCasBlobFromFs(cid, casDir),
    stage: async (blobs) => { writeCasEntriesFs(blobs.map((b) => ({ cid: b.cid, bytes: b.bytes })), casDir); },
    mount: { floorSwap: false, alert: () => {} },
  });
  return { casDir, genesisDir, base, seedFloor, recordBlobs, doc, ports };
}

/**
 * What the boot does after the follow, through the seam the node vessel calls (`nodeEngineServing`): the daemon's floor settles
 * the serving, then the island's core (`coreHash`) and the mount's blob map (`blobs`) read off it, as `openDaemonVm` and the pool do.
 */
async function boot(h: ReturnType<typeof household>) {
  const floorCid = floorCidToMount({ daemonDoc: h.doc, pick: { nexus: NEXUS }, genesis: h.base.cid }).cid;
  const followed: string[] = [];
  const serving = nodeEngineServing({ genesisDir: h.genesisDir, casDir: h.casDir }, (s) => { followed.push(s.core); });
  expect(serving.coreHash(OLD_CORE.sha256), "before the daemon's floor settles it, the record's core").toBe(OLD_CORE.sha256);
  const served = await serving.settle(OLD_CORE.sha256, floorCid);
  expect(await serving.settle(OLD_CORE.sha256, null), "the first settle decides the boot").toBe(served);
  const blobs = serving.blobs(h.recordBlobs);
  const mount = await floorMountSet({ floorCid, islandBlobs: blobs, readBytes: (cid) => readVerifiedCasBlobFromFs(cid, h.casDir) });
  return { floorCid, served, coreHash: serving.coreHash(OLD_CORE.sha256), blobs, mount, followed };
}

describe("the first boot onto the followed core (engine.follows.the-holder)", () => {
  test("RED: a household's raise follows the seed's engine, and its boot serves the seed's core over the floor it staged, read whole", async () => {
    const h = household();
    const seed = seedFloorOf(h.genesisDir);
    if ("why" in seed) throw new Error(seed.why);
    expect(seed.seedCore).toBe(NEW_CORE.sha256);
    const out = await followSeedFloor(h.ports(null), seed);
    expect(out).toMatchObject({ adopt: { ok: true, moved: true, applied: true, moves: ["plugins", "engine"], held: [] } });
    const pin = floorPinOf(h.doc, NEXUS, h.base.cid).pin;
    const staged = readVerifiedCasBlobFromFs(pin.manifest, h.casDir);
    expect(staged && readFloorManifest(staged)).toMatchObject({ manifest: { engine: computeEngineCid(NEW_CORE.sha256), plugins: OFFER2.cid } });

    const b = await boot(h);
    expect(b.floorCid).toBe(pin.manifest);
    expect(b.served).toMatchObject({ core: NEW_CORE.sha256, source: "followed", entry: { version: "5.5.1" } });
    expect(b.coreHash, "the core every island boots").toBe(NEW_CORE.sha256);
    expect(b.followed).toEqual([NEW_CORE.sha256]);
    expect(b.blobs?.[ENGINE_CORE_ID]).toMatchObject({ sha256: NEW_CORE.sha256, version: "5.5.1" });
    expect(b.blobs?.[LARES_MEMETIC_WIKITEXT_PLUGIN_URI]).toEqual(h.recordBlobs[LARES_MEMETIC_WIKITEXT_PLUGIN_URI]);
    expect(b.mount.reading).toEqual({ source: "floor", manifest: pin.manifest });
    expect(b.mount.cids).toContain(G2.sha256);
    // The bytes the worker evaluates: the served core resolves by its CID and re-hashes to it.
    expect(readVerifiedCasBlobFromFs(b.served.core, h.casDir)).toEqual(NEW_CORE.bytes);
  });

  test("CONTROL: the founding record's blob map over that same floor reads engine-moved, the fault the served core cures", async () => {
    const h = household();
    const seed = seedFloorOf(h.genesisDir);
    if ("why" in seed) throw new Error(seed.why);
    await followSeedFloor(h.ports(null), seed);
    const b = await boot(h);
    const unserved = await floorMountSet({ floorCid: b.floorCid, islandBlobs: h.recordBlobs, readBytes: (cid) => readVerifiedCasBlobFromFs(cid, h.casDir) });
    expect(unserved.reading).toMatchObject({ source: "island", why: expect.stringContaining("engine-moved") });
  });

  test("RED: a house founded on an older engine with no forge plugin resolves the forge's recipe off the floor it follows", async () => {
    const h = household();
    const seed = seedFloorOf(h.genesisDir);
    if ("why" in seed) throw new Error(seed.why);
    await followSeedFloor(h.ports(null), seed);
    const b = await boot(h);
    const forge = (islandBlobs: typeof b.blobs) => islandPluginReader({ floorCid: async () => b.floorCid, islandBlobs: () => islandBlobs,
      board: () => undefined, readBytes: (cid) => readVerifiedCasBlobFromFs(cid, h.casDir) })({ wikiSlug: "forge", floorPlugins: [LARES_LARARIUM_FORGE_PLUGIN_URI] });
    expect(await forge(b.blobs)).toMatchObject({ ok: true, pluginCids: [G2.sha256, FORGE.sha256], floor: { source: "floor" } });
    // CONTROL: the founding record's own blobs fall back to the founding set, which holds no such plugin.
    const warned = vi.spyOn(console, "warn").mockImplementation(() => {});
    try { expect(await forge(h.recordBlobs)).toMatchObject({ ok: true, pluginCids: [G1.sha256] }); } finally { warned.mockRestore(); }
  });

  test("RED: the core hash pin: a seed core whose bytes the CAS lacks follows nothing, and the boot serves the founding record's core", async () => {
    const h = household({ coreInCas: false });
    const seed = seedFloorOf(h.genesisDir);
    if ("why" in seed) throw new Error(seed.why);
    expect(await followSeedFloor(h.ports(null), seed)).toMatchObject({ adopt: { ok: false, refusal: "floor-engine-unpinned" } });
    const b = await boot(h);
    expect(b.floorCid, "no accept moved: genesis mounts").toBe(h.base.cid);
    expect(b.served).toMatchObject({ core: OLD_CORE.sha256, source: "record", entry: null });
    expect(b.coreHash).toBe(OLD_CORE.sha256);
    expect(b.blobs).toBe(h.recordBlobs);
    expect(b.followed).toEqual([]);
  });

  test("CONTROL: a cadence Nexus holds the engine: its skins follow, and the boot serves the founding record's core over a floor naming it", async () => {
    const h = household();
    const seed = seedFloorOf(h.genesisDir);
    if ("why" in seed) throw new Error(seed.why);
    expect(await followSeedFloor(h.ports("a".repeat(64)), seed)).toMatchObject({ adopt: { ok: true, moved: true, moves: ["plugins"], held: ["engine"] } });
    const b = await boot(h);
    expect(b.served).toMatchObject({ core: OLD_CORE.sha256, source: "record" });
    expect(b.coreHash).toBe(OLD_CORE.sha256);
    expect(b.mount.reading).toMatchObject({ source: "floor" });
  });
});
