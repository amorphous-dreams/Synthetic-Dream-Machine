/**
 * A COMPOSE MINTS NOTHING IT CANNOT FIND AGAIN: the meshpalace FLOW-map.
 *
 * The meshpalace cap stands the vessel's own public FLOW-map (one document holding its `dial` and `routes` entries). A cap
 * that mints a fresh document at every compose, with no pointer it can read back, leaves one orphan per boot in the root
 * store. The map's address derives from the vessel's own key (the
 * house's `deterministicDocUrl` road, the one `edgeLedgerDocUrl` takes for a vessel's own ledger), so every compose of one
 * vessel finds the one map, and two vessels never share one.
 */
import { describe, test, expect } from "vitest";
import type { Repo } from "@automerge/automerge-repo";
import { composeVessel, type CapModule } from "../src/cap-compose.js";
import { meshPalaceCap, CARRIAGE_CAP, type MeshPalaceComponent } from "../src/carriage-caps.js";
import { CompositeStore } from "../src/composite-store.js";
import { dialUri, routeUri, type DialEntry } from "../src/mesh-palace.js";
import { seatMintCensus, capMintsUnpointed } from "../src/mint-census.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const KEY_A = "a".repeat(64);
const KEY_B = "b".repeat(64);
const SEED: readonly DialEntry[] = [{ bearing: "lar:///ha.ka.ba/bags/floor/node", verifyingKeyHex: KEY_A, endpoint: "http://127.0.0.1:1", scale: "dreamnet" }];
const COORD = { r: 1, theta: 0.5 };

const substrate = (): CapModule => ({ id: "substrate", requires: [], build: () => ({ composite: new CompositeStore() }) });

async function composeMap(repo: Repo, vesselKey: string): Promise<MeshPalaceComponent> {
  const v = await composeVessel([substrate(), meshPalaceCap({ repo, vesselKey, seed: SEED, selfCoord: COORD })]);
  return v.get<MeshPalaceComponent>(CARRIAGE_CAP.meshpalace)!;
}

/** A backend that keeps the name of every document it rests. */
function restingBackend(): { backend: MemoryBackend; rested: Set<string> } {
  const rested = new Set<string>();
  return { rested, backend: new MemoryBackend({ beforeStore: async (id) => { rested.add(String(id)); } }) };
}

describe("the meshpalace cap mints its map once", () => {
  test("two composes over one Repo stand the one map", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const first = await composeMap(repo, KEY_A);
    const second = await composeMap(repo, KEY_A);
    expect(second.handle.url).toBe(first.handle.url);
    await repo.shutdown();
  });

  test("a second boot over the same store finds the map the first rested, and the store holds one document", async () => {
    const { backend, rested } = restingBackend();
    const boot1 = openRepo({ backend });
    const first = await composeMap(boot1, KEY_A);
    await boot1.flush();
    expect(rested.size).toBe(1);

    const boot2 = openRepo({ backend });
    const second = await composeMap(boot2, KEY_A);
    await boot2.flush();
    expect(second.handle.url).toBe(first.handle.url);
    expect(rested.size, "a second compose rests no second map").toBe(1);
    const tiddlers = Object.keys(second.handle.doc()?.tiddlers ?? {}).sort();
    expect(tiddlers).toEqual([dialUri(SEED[0]!.bearing), routeUri(SEED[0]!.bearing)].sort());
    await boot2.shutdown();
    await boot1.shutdown().catch(() => {});
  });

  test("the mint census reads no unpointed create across two composes of the map", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    seatMintCensus(repo);
    await composeMap(repo, KEY_A);
    await composeMap(repo, KEY_A);
    expect(capMintsUnpointed(repo)).toEqual([]);
    await repo.shutdown();
  });

  test("two vessels' maps stand apart: the address follows the vessel's own key", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const a = await composeMap(repo, KEY_A);
    const b = await composeMap(repo, KEY_B);
    expect(b.handle.url).not.toBe(a.handle.url);
    await repo.shutdown();
  });
});
