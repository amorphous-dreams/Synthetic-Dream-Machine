/**
 * vessel-fate-storage — the node vessel's router over its durable homes (`vessel-homes`) and a memory transit.
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/fate-storage
 */
import { fateStorage, memoryStorage, type FateStorage, type NamedFate } from "@lararium/mesh/fate-storage";
import { DurableNodeFSStorageAdapter } from "./durable-storage-adapter.js";
import { vesselHomeDirs } from "./vessel-homes.js";

/** Stand the router over a vessel's durable homes and a memory transit. */
export function nodeFateStorage(storageDir: string, fateOf: (documentId: string) => NamedFate | null | Promise<NamedFate | null>, opts: {
  readonly sealsInCustody?: (documentId: string) => boolean;
  readonly onStranded?: (documentId: string) => void;
} = {}): FateStorage {
  const dirs = vesselHomeDirs(storageDir);
  return fateStorage({
    homes: { custody: new DurableNodeFSStorageAdapter(dirs.custody), replica: new DurableNodeFSStorageAdapter(dirs.replica), transit: memoryStorage() },
    fateOf,
    ...(opts.sealsInCustody ? { sealsInCustody: opts.sealsInCustody } : {}),
    onStranded: opts.onStranded ?? ((documentId) => console.warn(`[homes] ${documentId.slice(0, 12)}… waits in transit and its fate now reads custody: its clear transit copy never moves raw into custody; the next sealed save of it rests there, and the transit copy drops with this process`)),
  });
}
