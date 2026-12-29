/**
 * THE GENESIS FLOOR'S ENVELOPES REST WHERE ISLANDS READ THEM (floor-design §18 G3). Genesis ships each bag's record index and
 * every envelope it names; the vessel's CAS mirror writes each envelope an index entry names under its own CID, so the island's
 * indexed read resolves the tree's genesis floor off the runtime CAS alone, and the sweep's protect set names each envelope.
 */
import { afterEach, describe, expect, test } from "vitest";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { GENESIS_FLOOR_TIDDLER, resolveFloor } from "@lararium/mesh/floor-manifest";
import { mirrorGenesisCasFs, readVerifiedCasBlobFromFs } from "../src/node-cas.js";
import { genesisCasDir, genesisProtectSet, readGenesisCasManifest } from "../src/genesis-artifact.js";
import { foundingKey, holdNamed, holdingRealm } from "../src/held-git.js";

const GENESIS = fileURLToPath(new URL("../../../genesis", import.meta.url));
const dirs: string[] = [];
afterEach(() => { for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true }); });

describe("the genesis floor's envelopes rest in the runtime CAS", () => {
  test("the mirror writes every envelope the seed ships, the indexed read resolves off the runtime CAS alone, and a second mirror writes nothing", async () => {
    const runtime = mkdtempSync(join(tmpdir(), "genesis-envelopes-")); dirs.push(runtime);
    const manifest = readGenesisCasManifest(GENESIS)!;
    const first = mirrorGenesisCasFs(manifest, genesisCasDir(GENESIS), runtime);
    expect(first).toBeGreaterThan(manifest.blobs.length);
    expect(mirrorGenesisCasFs(manifest, genesisCasDir(GENESIS), runtime)).toBe(0);
    const seed = JSON.parse(readFileSync(join(GENESIS, "seed.json"), "utf8")) as { tiddlers: Record<string, { tiddler: { cid?: string } }> };
    const floorCid = seed.tiddlers[GENESIS_FLOOR_TIDDLER]!.tiddler.cid!;
    const floor = await resolveFloor(floorCid, async (cid) => readVerifiedCasBlobFromFs(cid, runtime), { partial: true });
    if ("refusal" in floor) throw new Error(`${floor.refusal}: ${floor.reason}`);
    expect(Object.keys(floor.entries["lararium"]!).length).toBeGreaterThan(0);
    // Every envelope an index names, the ones a short seed leaves to canon among them, stands protected from the sweep.
    const protect = genesisProtectSet(GENESIS);
    if (protect === "unreadable") throw new Error("genesis protect set unreadable");
    for (const index of Object.values(floor.indexes)) for (const entry of Object.values(index)) expect(protect.has(entry.cid)).toBe(true);
  });
});

describe("the census lays the cache; the boot mirrors no genesis eagerly (lar:///iris.genesis.rests-in-git)", () => {
  test("a founding census over the tree's seed lays every body the mirror would, so the residual mirror after it lays nothing", () => {
    const root = mkdtempSync(join(tmpdir(), "genesis-census-lays-")); dirs.push(root);
    const runtime = join(root, "cas");
    const named = readGenesisCasManifest(GENESIS)!.blobs.map((b) => b.cid);
    const reading = holdNamed("founding", foundingKey(named), named, { realmRoot: holdingRealm(join(root, "realms")), cacheDir: runtime, genesisCasDir: genesisCasDir(GENESIS) });
    expect(reading.missing).toEqual([]);
    expect(reading.laid.length).toBeGreaterThan(named.length);
    expect(mirrorGenesisCasFs(readGenesisCasManifest(GENESIS)!, genesisCasDir(GENESIS), runtime)).toBe(0);
  });
});
