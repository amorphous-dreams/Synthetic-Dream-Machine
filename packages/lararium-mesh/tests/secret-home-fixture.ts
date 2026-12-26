/**
 * secret-home-fixture — a secret home for a ceremony suite whose Repo rests nothing past the process.
 *
 * A Repo over a `MemoryBackend` rests no byte on disk, so its secret home can rest nothing clear: the fixture's rest
 * answers sealed on that ground alone, and refuses a Repo over any other backend (a suite whose Repo rests bytes stands
 * its home through the real rest: `bindSecretHomeRest`, `enrollSecretHome`). The ceremony's own contract reads
 * unchanged: a handle apart from the daemon document, and a rest that answers before every secret write.
 */
import type { DocHandle, Repo } from "@automerge/automerge-repo";
import { backendOf } from "../src/automerge-repo.js";
import { MemoryBackend } from "../src/document-backend.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { SECRET_HOME_ID } from "../src/lar-uris.js";

export async function memorySecretHome(repo: Repo): Promise<{ secretHandle: DocHandle<LarDoc>; secretRest: { assertSealed(): Promise<boolean> } }> {
  if (!(backendOf(repo) instanceof MemoryBackend)) throw new Error("memorySecretHome: this Repo rests bytes; stand its secret home through its real rest");
  const secretHandle = await repo.create<LarDoc>(emptyLarDoc());
  return { secretHandle, secretRest: { assertSealed: async () => true } };
}

/** A founded place with its Repo's memory secret home beside it, as a ceremony suite hands both to a face. */
export async function withMemorySecretHome<P extends object>(place: P, repo: Repo): Promise<P & { secretHandle: DocHandle<LarDoc>; secretUrl: string }> {
  const { secretHandle } = await memorySecretHome(repo);
  return { ...place, secretHandle, secretUrl: secretHandle.url };
}

/** The sealed-rest answer of a memory secret home: it rests nothing, so nothing rests clear. */
export const MEMORY_SEALED = { assertSealed: async (): Promise<boolean> => true } as const;

/** A memory secret home as a Keyhive event store reads it: the store and its sealed-rest answer. */
export function memorySecretStore(handle: DocHandle<unknown>): { secretStore: AutomergeDocStore; secretRest: typeof MEMORY_SEALED } {
  return { secretStore: new AutomergeDocStore(handle as DocHandle<LarDoc>, SECRET_HOME_ID), secretRest: MEMORY_SEALED };
}
