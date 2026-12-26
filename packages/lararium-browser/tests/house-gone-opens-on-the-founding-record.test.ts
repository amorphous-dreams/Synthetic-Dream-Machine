/**
 * ITS SEEDING PEER AWAY, A VESSEL OPENS ON ITS FOUNDING RECORD (lar:///ha.ka.ba/kina/a-page-cannot-start-without-the-house-that-served-it;
 * law: lar:///ha.ka.ba/lares/api/pono/local-first). The page hands the vessel no seed where its seeding peer served none and a vessel
 * stood in this browser before (`lararium-web/src/page/seeding-peer.ts`). This file walks the vessel's side of that boot, the
 * steps `openBrowserVessel`'s `loadGenesis` takes, without a browser: the vessel's own place hive over rests that outlive it,
 * which stand in for IndexedDB.
 *
 * REDS, on a second hive and Repo over the rests a first boot left, with no seed in hand:
 *   · the founding record reloads under its one address, and names the engine core;
 *   · the files the boot must hold read off that record alone: the two the first boot's seed named;
 *   · the boot follows no served floor: every mount reads the floor the record names.
 * CONTROL: a browser no vessel ever stood in refuses a seedless boot by name, before any worker starts.
 */
import { afterEach, describe, expect, test } from "vitest";
import { openRepo, type Repo } from "@lararium/mesh/automerge-repo";
import { standVesselHives, type HiveRests, type VesselHives } from "@lararium/keyhive/vessel-hives";
import { ENGINE_CORE_ID } from "@lararium/mesh/base-doc";
import { LARES_MEMETIC_WIKITEXT_PLUGIN_URI } from "@lararium/mesh/lar-uris";
import { floorGenesisDocUrl, type GenesisSeed } from "@lararium/mesh/genesis-doc";
import { genesisCasCidsFromFloor, materializeGenesisIsland } from "@lararium/mesh/genesis-intake";
import { ownEntry } from "@lararium/mesh/stored-value";
import { GENESIS_SEED_FORMAT } from "@lararium/mesh/wire-names";
import { browserSeedFollow } from "../src/browser-seed-follow.js";

const SEED = {
  format: GENESIS_SEED_FORMAT,
  actorSeed: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
  blobs: {
    [ENGINE_CORE_ID]: { id: ENGINE_CORE_ID, version: "test", sha256: "1".repeat(64), mimeType: "application/javascript" },
    [LARES_MEMETIC_WIKITEXT_PLUGIN_URI]: { id: LARES_MEMETIC_WIKITEXT_PLUGIN_URI, version: "test", sha256: "2".repeat(64), mimeType: "application/javascript" },
  },
  tiddlers: {},
} as unknown as GenesisSeed;

/** One browser's rests: they outlive each hive opened over them, as IndexedDB outlives a page. */
function browserRests(): HiveRests {
  let archive: Uint8Array | null = null;
  const pieces = new Map<string, Map<string, Uint8Array>>(), at = (s: string) => pieces.get(s) ?? pieces.set(s, new Map()).get(s)!;
  const folds = new Map<string, unknown[]>(), locks: (readonly [string, string])[] = [];
  return {
    archive: { read: async () => archive, swap: async (next) => { archive = Uint8Array.from(next); } },
    pieces: {
      names: async (s) => [...at(s).keys()], read: async (s, n) => at(s).get(n) ?? null,
      write: async (s, n, p) => { at(s).set(n, Uint8Array.from(p)); }, drop: async (s) => { pieces.delete(s); },
    },
    folds: { read: async (s) => (folds.get(s) ?? []) as never, write: async (s, fold) => { folds.set(s, [...folds.get(s) ?? [], fold]); }, drop: async (s) => { folds.delete(s); } },
    locks: { all: async () => [...locks], add: async (store, lock) => { locks.push([store, lock]); } },
    close: () => {},
  };
}

describe("its seeding peer away, a vessel opens on its founding record", () => {
  const stood: Array<{ readonly repo: Repo; readonly hives: VesselHives }> = [];
  const down = async (): Promise<void> => { for (const { repo, hives } of stood.splice(0)) { await repo.shutdown(); await hives.close(); } };
  afterEach(down);
  const openOver = async (rests: HiveRests): Promise<Repo> => {
    const hives = await standVesselHives({ seed: async () => new Uint8Array(32).fill(7), rests }, (_where, error) => { throw error; });
    const repo = openRepo({ backend: hives.backend });
    stood.push({ repo, hives });
    return repo;
  };

  test("RED: a second boot with no seed reloads the founding record, reads its files off that record, and follows no served floor", async () => {
    const rests = browserRests();
    const first = await openOver(rests);
    const founded = await materializeGenesisIsland(first, SEED, "browser-genesis");
    await first.flush();
    await down();

    const second = await openOver(rests);
    const reloaded = await materializeGenesisIsland(second, undefined, "browser-genesis");
    expect(reloaded.url).toBe(founded.url);
    expect(reloaded.url).toBe(floorGenesisDocUrl());
    expect(ownEntry(reloaded.doc()?.blobs, ENGINE_CORE_ID)?.sha256).toBe("1".repeat(64));
    // The seedless inventory: the files this boot verifies in its own store, named by the record and by nothing a peer sends.
    expect(genesisCasCidsFromFloor(reloaded.doc()!)).toEqual(["1".repeat(64), "2".repeat(64)]);
    const said: string[] = [];
    const follow = browserSeedFollow(undefined, (line) => said.push(line));
    follow.stands("a".repeat(64));
    expect([follow.offered(), follow.over(null), said]).toEqual([null, null, []]);
  });

  test("CONTROL: a browser no vessel stood in refuses a seedless boot by name", async () => {
    await expect(materializeGenesisIsland(await openOver(browserRests()), undefined, "browser-genesis")).rejects.toThrow(/floor seed required for first materialization/);
  });
});
