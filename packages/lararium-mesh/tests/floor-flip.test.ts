/**
 * floor-flip (3c, follow-lei S1) — a mount loads its plugin set from the floor it stands on, never from the founding record's own
 * blob entries. The floor resolves whole for its plugins (the offering verified, every required id present, every blob re-hashed);
 * the engine stays island-supplied under a mount check (the island's core folds to the floor's `engine`). A floor that does not
 * resolve, or whose engine moved, serves the island's set and names why; no floor named serves the island quietly.
 */
import { describe, expect, test } from "vitest";
import { sha256HexBytesSync, utf8Bytes } from "../src/crypto.js";
import { FLOOR_MANIFEST_FORMAT, floorManifestBytes } from "../src/floor-manifest.js";
import { computeEngineCid } from "../src/genesis-doc.js";
import { signFloorOffering } from "../src/floor-offering.js";
import { ENGINE_CORE_ID, type LarBlobEntry } from "../src/base-doc.js";
import { LARES_LARARIUM_PLUGIN_URI, LARES_MEMETIC_WIKITEXT_PLUGIN_URI } from "../src/lar-uris.js";
import { bootSetPluginCids } from "../src/cas.js";
import { resolveRecipePluginCids, type FloorMountReading } from "../src/surface-recipe.js";
import { CORE_FLOOR_PLUGINS, SHELF_FLOOR_PLUGINS, unnamedFloorPlugins } from "../src/wiki-recipe.js";
import { FLOOR_PIN_KIND, vesselMountFloorCid, writeFloorPin } from "../src/floor-pin.js";
import { GENESIS_FLOOR_TIDDLER } from "../src/floor-manifest.js";
import { storedLarRecord } from "../src/stored-record.js";
import type { LarDoc } from "../src/base-doc.js";

const bytesOf = (label: string): Uint8Array => utf8Bytes(JSON.stringify({ label }));
const blob = (id: string, label: string, kind: string, mimeType = "application/json"): LarBlobEntry & { bytes: Uint8Array } => {
  const bytes = bytesOf(label);
  return { id, version: "1", sha256: sha256HexBytesSync(bytes), mimeType, kind, bytes } as LarBlobEntry & { bytes: Uint8Array };
};
const CORE = blob(ENGINE_CORE_ID, "core", "engine", "application/javascript");
const GRAMMAR = blob(LARES_MEMETIC_WIKITEXT_PLUGIN_URI, "grammar-1", "grammar");
const HOUSE = blob(LARES_LARARIUM_PLUGIN_URI, "house-1", "lararium");
const BASE = blob("$:/plugins/lares/base", "base-1", "base");
const HOUSE2 = blob(LARES_LARARIUM_PLUGIN_URI, "house-2", "lararium");
const EXTRA = blob("$:/plugins/operator/extra", "extra-1", "plugin");
const island: Record<string, LarBlobEntry> = Object.fromEntries([CORE, GRAMMAR, HOUSE, BASE].map((b) => [b.id, b]));

const provenance = { source: "https://example.test", commit: "0".repeat(40), path: "p.json", licence: "MIT" };
const offer = (entries: readonly LarBlobEntry[]) => signFloorOffering({ seed: new Uint8Array(32).fill(7), blobs: entries.map((b) => ({ id: b.id, ...(b.version === undefined ? {} : { version: b.version }), sha256: b.sha256, provenance })) });
const SAME = await offer([GRAMMAR, HOUSE, BASE]);
const NEWER = await offer([GRAMMAR, HOUSE2, BASE, EXTRA]);
const SHORT = await offer([HOUSE, BASE]);

function manifest(plugins: string, engine = computeEngineCid(CORE.sha256)): { cid: string; bytes: Uint8Array } {
  const bytes = floorManifestBytes({ format: FLOOR_MANIFEST_FORMAT, engine, plugins, records: { ledger: "a".repeat(64), lararium: "b".repeat(64) } });
  return { cid: sha256HexBytesSync(bytes), bytes };
}
const store = (...extra: Array<{ cid: string; bytes: Uint8Array }>) => {
  const all = new Map<string, Uint8Array>([
    ...[CORE, GRAMMAR, HOUSE, BASE, HOUSE2, EXTRA].map((b) => [b.sha256, b.bytes] as const),
    ...[SAME, NEWER, SHORT].map((o) => [o.cid, o.bytes] as const),
    ...extra.map((e) => [e.cid, e.bytes] as const),
  ]);
  return (cid: string) => all.get(cid) ?? null;
};
const resolve = (floorCid: string | null | undefined, readBytes: (cid: string) => Uint8Array | null, onFloorFallback?: (slug: string, r: FloorMountReading) => void) =>
  resolveRecipePluginCids({ wikiSlug: "user" }, {
    islandBlobs: island, lookup: () => undefined, readBytes,
    ...(floorCid !== undefined ? { floorCid } : {}), ...(onFloorFallback ? { onFloorFallback } : {}),
  });

describe("the flip: a mount loads the floor's plugin set (3c)", () => {
  test("RED: a floor whose offering differs from the founding record's blobs mounts the OFFERING's set, the house and the operator's extra included", async () => {
    const m = manifest(NEWER.cid);
    const r = await resolve(m.cid, store(m));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect([...r.pluginCids].sort()).toEqual([GRAMMAR, HOUSE2, BASE, EXTRA].map((b) => b.sha256).sort());
    expect(r.pluginCids).not.toContain(HOUSE.sha256);
    expect(r.floor).toEqual({ source: "floor", manifest: m.cid });
  });

  test("CONTROL: a floor equal to the founding record mounts byte-identical CIDs to the island path", async () => {
    const m = manifest(SAME.cid);
    const flipped = await resolve(m.cid, store(m));
    const islandOnly = await resolve(undefined, store(m));
    expect(flipped.ok && islandOnly.ok).toBe(true);
    if (!flipped.ok || !islandOnly.ok) return;
    expect([...flipped.pluginCids].sort()).toEqual([...islandOnly.pluginCids].sort());
    expect([...islandOnly.pluginCids].sort()).toEqual([...bootSetPluginCids(island)].sort());
    expect(islandOnly.floor).toEqual({ source: "island", manifest: null, why: "no floor named" });
  });

  test("RED: an engine whose core folds differently from the floor's engine serves the island's set and names engine-moved", async () => {
    const m = manifest(NEWER.cid, computeEngineCid("d".repeat(64)));
    const named: FloorMountReading[] = [];
    const r = await resolve(m.cid, store(m), (_slug, reading) => named.push(reading));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect([...r.pluginCids].sort()).toEqual([...bootSetPluginCids(island)].sort());
    expect(r.floor).toMatchObject({ source: "island", manifest: m.cid, why: expect.stringContaining("engine-moved") });
    expect(named).toEqual([r.floor]);
  });

  test("RED: a floor whose offering bytes are absent, or that drops a required blob, serves the island's set and names why", async () => {
    const m = manifest(NEWER.cid);
    const noOffering = (cid: string) => (cid === NEWER.cid ? null : store(m)(cid));
    const absent = await resolve(m.cid, noOffering);
    expect(absent.ok && absent.floor).toMatchObject({ source: "island", manifest: m.cid, why: expect.stringContaining("floor-absent") });
    const s = manifest(SHORT.cid);
    const short = await resolve(s.cid, store(s));
    expect(short.ok && short.floor).toMatchObject({ source: "island", why: expect.stringContaining("floor-offering-incomplete") });
    if (short.ok) expect([...short.pluginCids].sort()).toEqual([...bootSetPluginCids(island)].sort());
    const gone = await resolve(m.cid, () => null);
    expect(gone.ok && gone.floor).toMatchObject({ source: "island", why: expect.stringContaining("floor-absent") });
  });

  test("CONTROL: a blob whose bytes differ from its CID refuses the floor, never a silent load", async () => {
    const m = manifest(NEWER.cid);
    const lying = (cid: string) => (cid === EXTRA.sha256 ? bytesOf("not-extra") : store(m)(cid));
    const r = await resolve(m.cid, lying);
    expect(r.ok && r.floor).toMatchObject({ source: "island", why: expect.stringContaining("differ") });
  });
});

describe("the mount's floor pick: the pin, else the genesis floor the founding record names", () => {
  test("RED: no pin mounts the genesis floor's CID; a pin mounts its own manifest", async () => {
    const genesis = "9".repeat(64), pinned = "8".repeat(64);
    const islandDoc = () => ({ tiddlers: { [GENESIS_FLOOR_TIDDLER]: storedLarRecord(GENESIS_FLOOR_TIDDLER, { cid: genesis }, "test") } }) as never;
    expect(await vesselMountFloorCid({ pick: { nexus: "aid" }, daemon: async () => ({ doc: () => ({ tiddlers: {} }) as never }), islandDoc })).toBe(genesis);
    const withPin = { tiddlers: {} } as never as LarDoc;
    writeFloorPin(withPin, { kind: FLOOR_PIN_KIND, nexus: "aid", release: "7".repeat(64), manifest: pinned, took: [] });
    expect(await vesselMountFloorCid({ pick: { nexus: "aid" }, daemon: async () => ({ doc: () => withPin }), islandDoc })).toBe(pinned);
    expect(await vesselMountFloorCid({ pick: { nexus: "aid" }, daemon: async () => { throw new Error("locked"); }, islandDoc })).toBe(genesis);
    expect(await vesselMountFloorCid({ pick: { nexus: "aid" }, daemon: async () => null, islandDoc: () => null })).toBeNull();
    // An island read that throws falls back, never rejects the mount (cold read #578, finding 5).
    expect(await vesselMountFloorCid({ pick: { nexus: "aid" }, daemon: async () => ({ doc: () => withPin }), islandDoc: () => { throw new Error("torn"); } })).toBe(pinned);
    expect(await vesselMountFloorCid({ pick: { nexus: "aid" }, daemon: async () => null, islandDoc: () => { throw new Error("torn"); } })).toBeNull();
  });

  test("a checkout house's own floor mounts ahead of a pin and of genesis; absent, the pin and genesis pick as before", async () => {
    const genesis = "9".repeat(64), pinned = "8".repeat(64), house = "6".repeat(64);
    const islandDoc = () => ({ tiddlers: { [GENESIS_FLOOR_TIDDLER]: storedLarRecord(GENESIS_FLOOR_TIDDLER, { cid: genesis }, "test") } }) as never;
    const withPin = { tiddlers: {} } as never as LarDoc;
    writeFloorPin(withPin, { kind: FLOOR_PIN_KIND, nexus: "aid", release: "7".repeat(64), manifest: pinned, took: [] });
    expect(await vesselMountFloorCid({ pick: { nexus: "aid" }, daemon: async () => ({ doc: () => withPin }), islandDoc, house: () => house })).toBe(house);
    expect(await vesselMountFloorCid({ pick: { nexus: null }, daemon: async () => null, islandDoc, house: () => house })).toBe(house);
    expect(await vesselMountFloorCid({ pick: { nexus: "aid" }, daemon: async () => ({ doc: () => withPin }), islandDoc, house: () => null })).toBe(pinned);
  });
});

test("a recipe selects a marked floor plugin by title", async () => {
  const optional = await signFloorOffering({ seed: new Uint8Array(32).fill(7), blobs: [GRAMMAR, HOUSE, BASE, EXTRA].map((b) => ({ id: b.id, sha256: b.sha256, provenance, ...(b.id === EXTRA.id ? { kind: "recipe-plugin" } : {}) })) });
  const m = manifest(optional.cid);
  const readBytes = store(m, optional);
  const input = { islandBlobs: island, lookup: () => undefined, readBytes, floorCid: m.cid };
  const bare = await resolveRecipePluginCids({ wikiSlug: "user" }, input);
  const chosen = await resolveRecipePluginCids({ wikiSlug: "user", floorPlugins: [EXTRA.id] } as never, input);
  expect(bare.ok && bare.pluginCids).not.toContain(EXTRA.sha256);
  expect(chosen.ok && chosen.pluginCids).toContain(EXTRA.sha256);
  const missing = await resolveRecipePluginCids({ wikiSlug: "user", floorPlugins: ["$:/missing"] }, input);
  expect(missing.ok && missing.missingFloorPlugins).toContain("$:/missing");
  const newerBlob = blob(EXTRA.id, "extra-2", "recipe-plugin");
  const newer = await signFloorOffering({ seed: new Uint8Array(32).fill(7), blobs: [GRAMMAR, HOUSE, BASE, newerBlob].map((b) => ({ id: b.id, sha256: b.sha256, provenance, ...(b.id === EXTRA.id ? { kind: "recipe-plugin" as const } : {}) })) });
  const next = manifest(newer.cid);
  const upgraded = await resolveRecipePluginCids({ wikiSlug: "user", floorPlugins: [EXTRA.id] }, { ...input, floorCid: next.cid, readBytes: store(next, newer, { cid: newerBlob.sha256, bytes: newerBlob.bytes }) });
  expect(upgraded.ok && upgraded.pluginCids).toContain(newerBlob.sha256);
  expect(upgraded.ok && upgraded.pluginCids).not.toContain(EXTRA.sha256);
});

test("every wiki's engine mounts the shelf plugins its floor offers: a bare recipe, the daemon's, the herm's and one whose record names its own list", async () => {
  const shelf = SHELF_FLOOR_PLUGINS.map((id, i) => blob(id, `shelf-${i}`, "recipe-plugin"));
  const offering = await signFloorOffering({ seed: new Uint8Array(32).fill(7), blobs: [
    ...[GRAMMAR, HOUSE, BASE].map((b) => ({ id: b.id, sha256: b.sha256, provenance })),
    ...[...shelf, EXTRA].map((b) => ({ id: b.id, sha256: b.sha256, provenance, kind: "recipe-plugin" as const })),
  ] });
  const m = manifest(offering.cid);
  const input = { islandBlobs: island, lookup: () => undefined, readBytes: store(m, offering, ...shelf.map((b) => ({ cid: b.sha256, bytes: b.bytes }))), floorCid: m.cid };
  // Six from the library shelf, and the core's kin: dynaview, dynannotate, text-slicer, the sax parser the slicer stands on, and markdown.
  expect(CORE_FLOOR_PLUGINS).toEqual(["$:/plugins/tiddlywiki/dynaview", "$:/plugins/tiddlywiki/dynannotate", "$:/plugins/tiddlywiki/text-slicer", "$:/plugins/tiddlywiki/sax", "$:/plugins/tiddlywiki/markdown"]);
  expect(SHELF_FLOOR_PLUGINS).toHaveLength(6 + CORE_FLOOR_PLUGINS.length);
  for (const slug of ["herm", "daemon", "user", "forge"]) expect(unnamedFloorPlugins(slug), slug).toEqual(expect.arrayContaining([...SHELF_FLOOR_PLUGINS]));
  // The page stands on the herm, and each vessel's daemon island resolves a bare `{ wikiSlug }`: neither names a floor plugin.
  for (const recipe of [{ wikiSlug: "herm" }, { wikiSlug: "daemon" }, { wikiSlug: "user" }, { wikiSlug: "user", floorPlugins: [EXTRA.id] }]) {
    const got = await resolveRecipePluginCids(recipe, input);
    if (!got.ok) throw new Error(got.error);
    for (const b of shelf) expect(got.pluginCids, `${recipe.wikiSlug} mounts ${b.id}`).toContain(b.sha256);
    expect(got.missingFloorPlugins).toEqual([]);
    // The house's own plugins keep their rank ahead of the shelf.
    expect(got.pluginCids.indexOf(HOUSE.sha256)).toBeLessThan(got.pluginCids.indexOf(shelf[0]!.sha256));
  }
  const named = await resolveRecipePluginCids({ wikiSlug: "user", floorPlugins: [EXTRA.id] }, input);
  expect(named.ok && named.pluginCids).toContain(EXTRA.sha256);
});
