/**
 * held-git — every body a live record names and no head re-derives rests under a git ref in the holding realm, at its write
 * (lar:///iris.founding.rests-in-git). The replica cache drops whole, the shipped genesis moves on, and each named cid still
 * resolves from git; a peer that fetches `refs/held/*` reads the same bodies.
 *
 *   · the founding record's members hold under `refs/held/founding/<set>`, and survive a moved seed and a dropped cache
 *   · a staged floor holds its whole closure under `refs/held/floor/<manifest>`; the stand lays it back into the cache
 *   · the census ingests a named body it finds in the cache alone, carrying it into git
 *   · a cid no home holds refuses by class and cid; bytes altered at rest never count
 *   · a promoted body holds under `refs/held/promoted/<cid>` at its put
 *   · a peer fetches the held refs and reads every body
 */
import { afterEach, describe, expect, test } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cutFloor, floorCutMembers, floorIndexEnvelopeCids, type FloorCut } from "@lararium/mesh/floor-manifest";
import { signFloorOffering } from "@lararium/mesh/floor-offering";
import { sha256HexBytesSync, utf8Bytes } from "@lararium/mesh/crypto";
import { casDirForStorage, readVerifiedCasBlobFromFs, writeCasEntriesFs } from "../src/node-cas.js";
import { HELD_REFS, foundingKey, heldBlobReader, heldCensusRefusal, heldEntries, heldRef, holdNamed, holdStagedFloors, holdingRealm, shedCensusClearedCas, type HeldHomes } from "../src/held-git.js";
import { nodePromoteCas } from "../src/promoted-store.js";

const roots: string[] = [];
afterEach(() => { for (const d of roots.splice(0)) rmSync(d, { recursive: true, force: true }); });
const git = (cwd: string, ...args: string[]): string => execFileSync("git", args, { cwd, encoding: "utf8", env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null" } }).trim();

/** A scratch vessel: its replica cache, its holding realm (no git yet: the first hold founds it), and a shipped genesis `cas/`. */
function scratchVessel(): { readonly root: string; readonly storage: string; readonly homes: HeldHomes & { readonly genesisCasDir: string } } {
  const root = mkdtempSync(join(tmpdir(), "held-git-")); roots.push(root);
  const storage = join(root, "hearth", "vessel");
  const genesisCasDir = join(root, "genesis", "cas");
  mkdirSync(genesisCasDir, { recursive: true });
  return { root, storage, homes: { realmRoot: holdingRealm(join(root, "realms")), cacheDir: casDirForStorage(storage), genesisCasDir } };
}
const dropReplica = (storage: string): void => { rmSync(join(storage, "replica"), { recursive: true, force: true }); };
const ship = (dir: string, bodies: readonly { cid: string; bytes: Uint8Array }[]): void => { for (const b of bodies) writeFileSync(join(dir, b.cid), b.bytes); };
const body = (s: string) => { const bytes = utf8Bytes(s); return { cid: sha256HexBytesSync(bytes), bytes }; };

const ENGINE = "e".repeat(64);
async function floorParts(texts: readonly string[]) {
  const blobs = texts.map((t, i) => { const bytes = utf8Bytes(t); return { id: `$:/plugins/t/${i}`, sha256: sha256HexBytesSync(bytes), bytes }; });
  const o = await signFloorOffering({ blobs: blobs.map(({ id, sha256 }) => ({ id, sha256 })), seed: new Uint8Array(32).fill(7) });
  return { offering: { cid: o.cid, bytes: o.bytes }, blobs: blobs.map((b) => ({ cid: b.sha256, bytes: b.bytes })) };
}
const cutOne = (plugins: string, text: string): FloorCut => cutFloor({ engine: ENGINE, plugins, bags: {
  lares: { "lar:///t/lares": { tiddler: { title: "lar:///t/lares", text } } },
  lararium: { "lar:///t/lararium": { tiddler: { title: "lar:///t/lararium", text: "unmoved" } } },
} });
const membersOf = (cut: FloorCut) => { const m = floorCutMembers(cut); return [...m.mount, ...m.envelopes]; };

describe("the founding record's members rest in git", () => {
  test("the engine and plugins hold under refs/held/founding/<set> and resolve after the seed moves and the cache drops", () => {
    const { storage, homes } = scratchVessel();
    const engine = body("/* the TW5 core the founding record names */"), plugin = body("/* a founding plugin */");
    ship(homes.genesisCasDir, [engine, plugin]);
    const named = [engine.cid, plugin.cid];
    const first = holdNamed("founding", foundingKey(named), named, homes);
    expect(first.missing).toEqual([]);
    expect([...first.ingested].sort()).toEqual([...named].sort());
    expect([...heldEntries(homes.realmRoot, heldRef("founding", foundingKey(named))).keys()].sort()).toEqual([...named].sort());
    // The image ships a newer seed (the old members leave genesis) and the replica drops whole.
    rmSync(homes.genesisCasDir, { recursive: true, force: true });
    dropReplica(storage);
    expect(heldBlobReader(homes.realmRoot)(engine.cid)).toEqual(engine.bytes);
    const again = holdNamed("founding", foundingKey(named), named, homes);
    expect(again.missing).toEqual([]);
    expect(again.ingested).toEqual([]);
    expect(readVerifiedCasBlobFromFs(engine.cid, homes.cacheDir)).toEqual(engine.bytes);
  });

  test("the founding record's index carries its envelopes into the hold", () => {
    const { storage, homes } = scratchVessel();
    const cut = cutOne("f".repeat(64), "the founding floor's lares bag");
    const index = cut.manifest.records["lares"]!;
    ship(homes.genesisCasDir, membersOf(cut));
    expect(holdNamed("founding", foundingKey([index]), [index], homes).missing).toEqual([]);
    rmSync(homes.genesisCasDir, { recursive: true, force: true });
    dropReplica(storage);
    expect(holdNamed("founding", foundingKey([index]), [index], homes).missing).toEqual([]);
    const envelopes = floorIndexEnvelopeCids(membersOf(cut).find((m) => m.cid === index)!.bytes, index);
    expect(envelopes.length).toBeGreaterThan(0);
    for (const cid of envelopes) expect(existsSync(join(homes.cacheDir, cid))).toBe(true);
  });
});

describe("a floor holds its whole closure under refs/held/floor/<manifest>", () => {
  test("a staged floor survives a dropped cache, and the stand's census lays every member back", async () => {
    const { storage, homes } = scratchVessel();
    const parts = await floorParts(["plugin one", "plugin two"]);
    const cut = cutOne(parts.offering.cid, "accepted floor");
    const readings = holdStagedFloors([parts.offering, ...parts.blobs, ...membersOf(cut)], homes);
    expect(readings.map((r) => r.ref)).toEqual([heldRef("floor", cut.manifestCid)]);
    expect(readings[0]!.missing).toEqual([]);
    dropReplica(storage);
    expect(readVerifiedCasBlobFromFs(cut.manifestCid, homes.cacheDir)).toBeNull();
    const census = holdNamed("floor", cut.manifestCid, [cut.manifestCid], homes);
    expect(census.missing).toEqual([]);
    expect(census.ingested).toEqual([]);
    for (const m of [parts.offering, ...parts.blobs, ...membersOf(cut)]) expect(readVerifiedCasBlobFromFs(m.cid, homes.cacheDir)).toEqual(m.bytes);
  });

  test("a second floor over the same plugins links the bodies git already holds, writing none twice", async () => {
    const { homes } = scratchVessel();
    const parts = await floorParts(["plugin one"]);
    const prior = cutOne(parts.offering.cid, "the prior the accept keeps for a red revert");
    const current = cutOne(parts.offering.cid, "the floor that mounts now");
    holdStagedFloors([parts.offering, ...parts.blobs, ...membersOf(prior)], homes);
    const [reading] = holdStagedFloors(membersOf(current), homes);
    expect(reading!.missing).toEqual([]);
    expect(reading!.ingested).not.toContain(parts.blobs[0]!.cid);
    expect(heldEntries(homes.realmRoot, heldRef("floor", current.manifestCid)).has(parts.blobs[0]!.cid)).toBe(true);
  });
});

describe("the census ingests what the cache alone holds, and refuses what nothing holds", () => {
  test("a named body in the replica cache under no ref writes into git once, then survives the cache's drop", () => {
    const { storage, homes } = scratchVessel();
    const engine = body("/* a core only the live cache still carries */");
    writeCasEntriesFs([engine], homes.cacheDir);
    const first = holdNamed("founding", foundingKey([engine.cid]), [engine.cid], homes);
    expect(first.ingested).toEqual([engine.cid]);
    expect(holdNamed("founding", foundingKey([engine.cid]), [engine.cid], homes).ingested).toEqual([]);
    dropReplica(storage);
    expect(heldBlobReader(homes.realmRoot)(engine.cid)).toEqual(engine.bytes);
  });

  test("a named cid no home holds refuses by class and cid; bytes altered at rest never count", async () => {
    const { homes } = scratchVessel();
    const parts = await floorParts(["plugin one"]);
    const cut = cutOne(parts.offering.cid, "a floor whose plugin body went missing");
    const lost = body("a founding engine nobody kept").cid;
    mkdirSync(homes.cacheDir, { recursive: true });
    writeFileSync(join(homes.cacheDir, lost), utf8Bytes("bytes altered at rest"));
    writeCasEntriesFs([parts.offering, ...membersOf(cut)], homes.cacheDir);
    const readings = [holdNamed("founding", foundingKey([lost]), [lost], homes), holdNamed("floor", cut.manifestCid, [cut.manifestCid], homes)];
    expect(readings.flatMap((r) => r.missing)).toEqual([{ class: "founding", cid: lost }, { class: "floor", cid: parts.blobs[0]!.cid }]);
    const refusal = heldCensusRefusal(readings, homes);
    expect(refusal).toContain(`founding ${lost}`);
    expect(refusal).toContain(`floor ${parts.blobs[0]!.cid}`);
    expect(heldCensusRefusal([holdNamed("floor", "0".repeat(64), [], homes)], homes)).toBeNull();
  });
});

describe("every class rests in git at its write", () => {
  test("a promoted body holds under refs/held/promoted/<cid> at its put", () => {
    const { storage, homes } = scratchVessel();
    const promoted = body("/* promoted plugin code */");
    nodePromoteCas(homes, "vessel-key").put(promoted.cid, promoted.bytes);
    dropReplica(storage);
    expect(heldEntries(homes.realmRoot, heldRef("promoted", promoted.cid)).has(promoted.cid)).toBe(true);
    expect(heldBlobReader(homes.realmRoot)(promoted.cid)).toEqual(promoted.bytes);
  });

  test("a peer that fetches refs/held/* reads every held body: git carries the bytes across the mesh", () => {
    const { root, homes } = scratchVessel();
    const engine = body("/* a body the mesh replicates */");
    ship(homes.genesisCasDir, [engine]);
    holdNamed("founding", foundingKey([engine.cid]), [engine.cid], homes);
    const peer = join(root, "peer", "realms", "library");
    mkdirSync(peer, { recursive: true });
    git(peer, "init", "-q");
    git(peer, "fetch", "-q", homes.realmRoot, `+${HELD_REFS}/*:${HELD_REFS}/*`);
    expect(heldBlobReader(peer)(engine.cid)).toEqual(engine.bytes);
  });
});

describe("the census-cleared vessel/cas dir burns once the founding rests in git", () => {
  test("RED: with every founding body under refs/held, the stand burns <storage>/cas whole and names what it freed", () => {
    const { storage, homes } = scratchVessel();
    const engine = body("/* the engine a founding names */"), plugin = body("/* its plugin */");
    ship(homes.genesisCasDir, [engine, plugin]);
    const named = [engine.cid, plugin.cid];
    const legacy = join(storage, "cas");
    mkdirSync(legacy, { recursive: true });
    ship(legacy, [engine, plugin, body("a superseded floor index")]);
    // Before the census holds the founding in git, the dir stays and the answer names the bodies git lacks.
    const early = shedCensusClearedCas(storage, homes, named);
    expect(early).toEqual({ burned: false, why: "2 founding body(ies) rest outside refs/held" });
    expect(existsSync(legacy)).toBe(true);
    expect(holdNamed("founding", foundingKey(named), named, homes).missing).toEqual([]);
    const shed = shedCensusClearedCas(storage, homes, named);
    expect(shed).toMatchObject({ burned: true, files: 3 });
    expect(existsSync(legacy)).toBe(false);
    expect(existsSync(homes.cacheDir)).toBe(true);
    // Once burned, no dir stands and the shed answers nothing.
    expect(shedCensusClearedCas(storage, homes, named)).toBeNull();
  });

  test("CONTROL: a cache sited at <storage>/cas (the runtime override) never burns", () => {
    const { storage, homes } = scratchVessel();
    const legacy = join(storage, "cas");
    mkdirSync(legacy, { recursive: true });
    expect(shedCensusClearedCas(storage, { ...homes, cacheDir: legacy }, [])).toEqual({ burned: false, why: "the replica cache rests there" });
    expect(existsSync(legacy)).toBe(true);
  });
});
