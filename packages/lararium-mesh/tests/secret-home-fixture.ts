/**
 * secret-home-fixture — a secret home for a ceremony suite whose Repo rests nothing past the process.
 *
 * A Repo over a `MemoryBackend` rests no byte on disk, so its secret home can rest nothing clear; the fixture refuses a Repo
 * over any other backend (a suite whose Repo rests bytes stands its home through `standSecretHome` on a hive). The ceremony's
 * own contract reads unchanged: a handle apart from the daemon document.
 */
import type { DocHandle, Repo } from "@automerge/automerge-repo";
import { backendOf } from "../src/automerge-repo.js";
import { MemoryBackend } from "../src/document-backend.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { SECRET_HOME_ID } from "../src/lar-uris.js";

export async function memorySecretHome(repo: Repo): Promise<{ secretHandle: DocHandle<LarDoc> }> {
  if (!(backendOf(repo) instanceof MemoryBackend)) throw new Error("memorySecretHome: this Repo rests bytes; stand its secret home on its hive");
  return { secretHandle: await repo.create<LarDoc>(emptyLarDoc()) };
}

/** A founded place with its Repo's memory secret home beside it, as a ceremony suite hands both to a face. */
export async function withMemorySecretHome<P extends object>(place: P, repo: Repo): Promise<P & { secretHandle: DocHandle<LarDoc>; secretUrl: string }> {
  const { secretHandle } = await memorySecretHome(repo);
  return { ...place, secretHandle, secretUrl: secretHandle.url };
}

/** A memory secret home as a Keyhive event store reads it. */
export function memorySecretStore(handle: DocHandle<unknown>): { secretStore: AutomergeDocStore } {
  return { secretStore: new AutomergeDocStore(handle as DocHandle<LarDoc>, SECRET_HOME_ID) };
}
