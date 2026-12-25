/**
 * ITS SEEDING PEER AWAY, A VESSEL OPENS ON ITS FOUNDING RECORD (lar:///ha.ka.ba/kina/a-page-cannot-start-without-the-house-that-served-it;
 * law: lar:///ha.ka.ba/lares/api/pono/local-first). The page hands the vessel no seed where its seeding peer served none and a vessel
 * stood in this browser before (`lararium-web/src/page/seeding-peer.ts`). This file walks the vessel's side of that boot, the
 * steps `openBrowserVessel`'s `loadGenesis` takes, without a browser: a store that outlives its Repo stands in for IndexedDB.
 *
 * REDS, on a second Repo over the store a first boot left, with no seed in hand:
 *   · the founding record reloads under its one address, and names the engine core;
 *   · the files the boot must hold read off that record alone, the same list the first boot's seed named;
 *   · the boot follows no served floor: every mount reads the floor the record names.
 * CONTROL: a browser no vessel ever stood in refuses a seedless boot by name, before any worker starts.
 */
import { afterEach, describe, expect, test } from "vitest";
import { Repo, type Chunk, type StorageAdapterInterface, type StorageKey } from "@automerge/automerge-repo";
import { ENGINE_CORE_ID, LARES_MEMETIC_WIKITEXT_PLUGIN_URI } from "@lararium/mesh";
import { floorGenesisDocUrl, genesisCasManifestFromSeed, type GenesisSeed } from "@lararium/mesh/genesis-doc";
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

/** One browser's store: it outlives each Repo opened over it, as IndexedDB outlives a page. */
function browserStore(): StorageAdapterInterface {
  const bytes = new Map<string, Uint8Array>();
  const name = (key: StorageKey): string => key.join("\u0000");
  const starts = (key: string, prefix: StorageKey): boolean => key.split("\u0000").slice(0, prefix.length).join("\u0000") === name(prefix);
  return {
    async load(key) { const got = bytes.get(name(key)); return got ? Uint8Array.from(got) : undefined; },
    async save(key, data) { bytes.set(name(key), Uint8Array.from(data)); },
    async remove(key) { bytes.delete(name(key)); },
    async loadRange(prefix): Promise<Chunk[]> { return [...bytes].filter(([k]) => starts(k, prefix)).map(([k, data]) => ({ key: k.split("\u0000"), data: Uint8Array.from(data) })); },
    async removeRange(prefix) { for (const k of [...bytes.keys()]) if (starts(k, prefix)) bytes.delete(k); },
  };
}

describe("its seeding peer away, a vessel opens on its founding record", () => {
  const repos: Repo[] = [];
  afterEach(async () => { for (const repo of repos.splice(0)) await repo.shutdown(); });
  const openOver = (storage: StorageAdapterInterface): Repo => { const repo = new Repo({ storage, sharePolicy: async () => false }); repos.push(repo); return repo; };

  test("RED: a second boot with no seed reloads the founding record, reads its files off that record, and follows no served floor", async () => {
    const store = browserStore();
    const first = openOver(store);
    const founded = await materializeGenesisIsland(first, SEED, "browser-genesis");
    await first.flush();
    await first.shutdown();
    repos.length = 0;

    const second = openOver(store);
    const reloaded = await materializeGenesisIsland(second, undefined, "browser-genesis");
    expect(reloaded.url).toBe(founded.url);
    expect(reloaded.url).toBe(floorGenesisDocUrl());
    expect(ownEntry(reloaded.doc()?.blobs, ENGINE_CORE_ID)?.sha256).toBe("1".repeat(64));
    // The seedless inventory: the files this boot verifies in its own store, named by the record and by nothing a peer sends.
    expect(genesisCasCidsFromFloor(reloaded.doc()!)).toEqual(genesisCasManifestFromSeed(SEED).blobs.map(({ cid }) => cid));
    const said: string[] = [];
    const follow = browserSeedFollow(undefined, (line) => said.push(line));
    follow.stands("a".repeat(64));
    expect([follow.followed(), follow.over(null), said]).toEqual([null, null, []]);
  });

  test("CONTROL: a browser no vessel stood in refuses a seedless boot by name", async () => {
    await expect(materializeGenesisIsland(openOver(browserStore()), undefined, "browser-genesis")).rejects.toThrow(/floor seed required for first materialization/);
  });
});
