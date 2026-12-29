/**
 * seed-follow-carries-the-shipped-plugin — THE FLOOR A BOOT MOUNTS CARRIES THE PLUGIN THE CHECKOUT SHIPS (floor.carries.develop).
 *
 * Found 2026-12-16: every tw5 module landed on develop since the founding stood absent from the running wikis (herm-eyes and
 * talos served, kilo never), though each raise baked a newer seed. The TW5 pin moves the engine at nearly every bake, and the
 * seed follow refused a moved engine whole (`adopt-engine-held`), then marked the seed followed, so no boot ever carried the house
 * plugin past the founding floor's. The cure holds the engine at the base's own and follows the skins all the same, and a refused
 * follow marks nothing.
 *
 * This witness reads the checkout's own genesis (the seed the image offers, its floor and CAS) over a base floor that names ANOTHER
 * engine and an older house plugin, runs the boot's follow, and reads the module set of the house plugin in the offering the boot
 * then mounts against the module set of the plugin the checkout ships (`plugins/lares-lararium.json`). RED before the cure: the
 * follow refused and the mount stayed on the base's herm-eyes.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { sha256HexBytesSync, utf8Bytes } from "@lararium/mesh/crypto";
import { GENESIS_FLOOR_TIDDLER, floorManifestBytes, readFloorManifest, type FloorManifest } from "@lararium/mesh/floor-manifest";
import { floorRequiredBlobIds, resolveFloorOffering, signFloorOffering } from "@lararium/mesh/floor-offering";
import { floorCidToMount, followSeedFloor, type FloorPinPorts } from "@lararium/mesh/floor-pin";
import { LARES_LARARIUM_PLUGIN_URI } from "@lararium/mesh/lar-uris";
import LARES_LARARIUM_PLUGIN from "../../lararium-tw5/plugins/lares-lararium.json" with { type: "json" };
import { shelfReader } from "./short-seed-shelf.js";
import { GENESIS_SEED } from "./genesis-test-source.js";

const GENESIS_DIR = join(GENESIS_SEED, "..");
const CAS_DIR = join(GENESIS_DIR, "cas");
const NEXUS = "nexus-floor-carries-develop";

type PluginTiddler = { readonly text?: string };
/** The module titles a TW5 plugin tiddler carries (every inner tiddler naming a module-type), sorted. */
function modulesOf(plugin: PluginTiddler): string[] {
  const inner = JSON.parse(plugin.text ?? "{}") as { tiddlers?: Record<string, { readonly "module-type"?: string }> };
  return Object.entries(inner.tiddlers ?? {}).filter(([, t]) => typeof t["module-type"] === "string").map(([title]) => title).sort();
}

/** As the house reads a floor: the seed's own shelf, then the canon beside it. */
const readCas = shelfReader(CAS_DIR);

describe("the floor a boot mounts carries the plugin the checkout ships, even where the seed moved the engine", () => {
  test("RED: the follow over a base naming another engine and an older house plugin mounts the shipped module set (kilo, no herm-eyes)", async () => {
    const seed = JSON.parse(readFileSync(GENESIS_SEED, "utf8")) as { blobs: Record<string, { id: string; kind?: string }>; tiddlers: Record<string, { tiddler?: { cid?: string } }> };
    const seedFloor = seed.tiddlers[GENESIS_FLOOR_TIDDLER]?.tiddler?.cid;
    if (typeof seedFloor !== "string") throw new Error("the checkout's seed names no floor");
    const seedManifestBytes = readCas(seedFloor);
    if (!seedManifestBytes) throw new Error(`the seed's floor manifest rests in no genesis CAS file: ${seedFloor}`);
    const seedRead = readFloorManifest(seedManifestBytes);
    if ("refusal" in seedRead) throw new Error(seedRead.reason);
    const seedManifest = seedRead.manifest;
    const required = floorRequiredBlobIds(seed.blobs);
    const seedOffering = await resolveFloorOffering(seedManifest, async (cid) => readCas(cid), { required });
    if ("refusal" in seedOffering) throw new Error(seedOffering.reason);

    // The shipped side: the house plugin the checkout builds, and the house plugin the seed's own offering names.
    const shipped = modulesOf(LARES_LARARIUM_PLUGIN as PluginTiddler);
    expect(shipped).toContain("lar:///ha.ka.ba/lararium/tw5/modules/kilo");
    expect(shipped).not.toContain("lar:///ha.ka.ba/lararium/tw5/modules/herm-eyes");

    // The base a standing house mounts: another engine, and an older house plugin carrying herm-eyes in kilo's place.
    const older = utf8Bytes(JSON.stringify({ title: LARES_LARARIUM_PLUGIN_URI, "plugin-type": "plugin", type: "application/json",
      text: JSON.stringify({ tiddlers: { "lar:///ha.ka.ba/lararium/tw5/modules/herm-eyes": { title: "lar:///ha.ka.ba/lararium/tw5/modules/herm-eyes", type: "application/javascript", "module-type": "startup", text: "" } } }) }));
    const olderSha = sha256HexBytesSync(older);
    const baseOffering = await signFloorOffering({ seed: new Uint8Array(32).fill(7),
      blobs: seedOffering.offering.blobs.map((b) => (b.id === LARES_LARARIUM_PLUGIN_URI ? { ...b, sha256: olderSha } : b)) });
    const base: FloorManifest = { ...seedManifest, engine: "e".repeat(64), plugins: baseOffering.cid };
    const baseBytes = floorManifestBytes(base);
    const baseCid = sha256HexBytesSync(baseBytes);

    const overlay = new Map<string, Uint8Array>([[baseCid, baseBytes], [baseOffering.cid, baseOffering.bytes], [olderSha, older]]);
    const doc: LarDoc = emptyLarDoc();
    const ports: FloorPinPorts = {
      home: { doc: () => doc, change: (fn) => { fn(doc); } },
      nexus: NEXUS, floorKey: () => null, genesisManifest: baseCid, requiredBlobIds: required,
      entries: async () => [], fetchCas: async (cid) => overlay.get(cid) ?? readCas(cid),
      stage: async (blobs) => { for (const b of blobs) overlay.set(b.cid, b.bytes); },
      mount: { floorSwap: false, alert: () => {} },
    };

    const out = await followSeedFloor(ports, { seedCid: "5".repeat(64), seedFloor });
    expect(out).toMatchObject({ adopt: { ok: true, moved: true, applied: true, held: ["engine"] } });

    // The floor the boot mounts now: its engine stays the base's, and its house plugin carries the shipped module set.
    const mount = floorCidToMount({ daemonDoc: doc, pick: { nexus: NEXUS }, genesis: baseCid });
    if (mount.cid === null) throw new Error("the boot names no floor to mount");
    const mountedBytes = await ports.fetchCas(mount.cid);
    if (!mountedBytes) throw new Error("the mounted manifest rests nowhere");
    const mounted = readFloorManifest(mountedBytes);
    if ("refusal" in mounted) throw new Error(mounted.reason);
    expect(mounted.manifest.engine).toBe(base.engine);
    const offering = await resolveFloorOffering(mounted.manifest, ports.fetchCas, { required });
    if ("refusal" in offering) throw new Error(offering.reason);
    const house = offering.offering.blobs.find((b) => b.id === LARES_LARARIUM_PLUGIN_URI);
    const houseBytes = house ? await ports.fetchCas(house.sha256) : null;
    if (!houseBytes) throw new Error("the mounted offering carries no house plugin");
    const servedModules = modulesOf(JSON.parse(new TextDecoder().decode(houseBytes)) as PluginTiddler);
    expect(servedModules).toEqual(shipped);
  });
});
