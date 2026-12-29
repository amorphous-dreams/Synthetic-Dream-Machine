/**
 * resting-repo — a vector's own Repo over the store at a directory, which it rests before the directory leaves.
 *
 * `restingRepo` stands the place's hive over its files and one Repo over that backend, claiming no store name, so a suite
 * may run a direct command beside it. `rest()` shuts the Repo down and closes the hive; from then on the Repo writes
 * nothing and the directory may leave. `restEvery()` rests each Repo this module built that still stands.
 *
 * A vector that wants the store held the way a direct CLI act holds it uses `direct-store.ts`.
 * The root `LAR_ROOT` names must hold a vessel identity, as for any direct command.
 */
import { cpSync, mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { homesOf } from "@lararium/keyhive/repo-homes";
import { standVesselHives } from "@lararium/keyhive/vessel-hives";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import { openRepo, type Repo } from "@lararium/mesh/automerge-repo";
import { makeIslandRepo, serveIsland } from "@lararium/mesh/island-repo-door";
import { hiveDir, openHiveFiles } from "../src/hive-files.js";
import { ownedStore, vesselPlace } from "../src/owned-store.js";
import { loadFaceAtom } from "../src/face-atom-store.js";
import { standHomesAbroad } from "../src/nexus-seats.js";
import { larSealHome } from "../src/vessel-paths.js";
import { loadIdentityAnchors } from "../src/identity-anchors.js";

/** A Repo over a store on disk, with the one act that lets its directory leave. */
export type RestingRepo = Repo & {
  /** Shut the Repo down, close its hive and release the store. Runs once. */
  rest(): Promise<void>;
};

const standing = new Set<RestingRepo>();

/** Open a Repo over the store at `storageDir`, standing until `rest()`. */
export async function restingRepo(storageDir: string): Promise<RestingRepo> {
  const { key, seed, fault } = await vesselPlace();
  const hives = await standVesselHives({ seed, rests: await openHiveFiles(hiveDir(storageDir, key)) }, fault);
  const repo = openRepo({ backend: hives.backend }) as RestingRepo;
  let resting: Promise<void> | null = null;
  Object.defineProperty(repo, "rest", {
    value: (): Promise<void> => resting ??= (async () => {
      try { await repo.shutdown(); }
      finally { try { await hives.close(); } finally { standing.delete(repo); } }
    })(),
  });
  standing.add(repo);
  return repo;
}

/** Rest every Repo `restingRepo` built that still stands. A suite's teardown awaits this, then removes its directories. */
export async function restEvery(): Promise<void> {
  const faults: unknown[] = [];
  for (const repo of [...standing].reverse()) await repo.rest().catch((err: unknown) => { faults.push(err); });
  if (faults.length > 0) throw faults[0];
}

/** A live reader of a standing Repo: a second Repo served that Repo's backend over a port, as a wiki's worker reads it. */
export function livePeer(live: Repo): { readonly peer: Repo; close(): Promise<void> } {
  const { port1, port2 } = new MessageChannel();
  const stop = serveIsland(live, port1 as never, () => true);
  const peer = makeIslandRepo({ docsPort: port2 as never });
  return { peer, close: async () => { await peer.shutdown().catch(() => {}); stop(); port1.close(); port2.close(); } };
}

/**
 * Act on the store at `storageDir` as an offline act opens it: the place's hive, and face `face`'s homes too when one is
 * named, those at other people's Nexuses among them (lit from that face's atom record, so the caller seats custody first). The caller holds `LAR_ROOT` at the vessel's root.
 */
export async function actAtRest<T>(storageDir: string, act: (repo: Repo) => Promise<T>, face?: number): Promise<T> {
  return await ownedStore(storageDir, await vesselPlace(), async (repo) => {
    if (face !== undefined) {
      const anchors = await loadIdentityAnchors(face);
      const seed = await loadFaceAtom(face);
      if (!anchors || !seed) throw new Error(`actAtRest: face ${face} holds no anchors or atom record`);
      await homesOf(repo).light(faceAtomKeyFromSeed(seed, anchors.personaGroupId).key, seed, anchors.personaGroupId);
      await standHomesAbroad(repo, larSealHome(), anchors.personaGroupId, (nexus, error) => { throw new Error(`actAtRest: the home at ${nexus} does not stand`, { cause: error }); }, () => {});
    }
    return act(repo);
  });
}

/** `actAtRest` over a COPY that leaves once `act` settles, so a running vessel keeps its own files untouched. */
export async function readCopyAtRest<T>(storageDir: string, act: (repo: Repo) => Promise<T>, face?: number): Promise<T> {
  const copy = mkdtempSync(join(tmpdir(), "lar-rest-copy-"));
  try {
    cpSync(storageDir, copy, { recursive: true, filter: (from) => !statSync(from, { throwIfNoEntry: false })?.isSocket() && !from.endsWith(".tmp") });
    return await actAtRest(copy, act, face);
  } finally { rmSync(copy, { recursive: true, force: true }); }
}
