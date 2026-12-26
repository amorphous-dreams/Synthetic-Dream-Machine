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
import { standVesselHives } from "@lararium/keyhive/vessel-hives";
import { openRepo, type Repo } from "@lararium/mesh/automerge-repo";
import { makeIslandRepo, serveIsland } from "@lararium/mesh/island-repo-door";
import { hiveDir, openHiveFiles } from "../src/hive-files.js";
import { vesselPlace } from "../src/owned-store.js";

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
