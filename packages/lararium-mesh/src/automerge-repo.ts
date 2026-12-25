/**
 * The Repo library's names mesh lends its readers, behind their own subpath (`@lararium/mesh/automerge-repo`): the document-id and
 * heads readings, and the logger seat. The engine's own names ride `@lararium/mesh/automerge`, which loads no Repo. Node, browser
 * and keyhive take both libraries by value here alone, so one file moves when an engine moves (`tools/direct-repo-witness.sh`
 * names the few that stand the platform's own adapters). `openRepo` opens every Repo the house stands, and the storage shape
 * carries mesh's own names (`DocStorage`, its key, its chunk).
 */
import { interpretAsDocumentId, Repo, type AutomergeUrl, type DocumentId, type RepoConfig } from "@automerge/automerge-repo";
export { decodeHeads, interpretAsDocumentId, isValidAutomergeUrl, parseAutomergeUrl, setLoggerFactory, stringifyAutomergeUrl } from "@automerge/automerge-repo";
export type { AutomergeUrl, BinaryDocumentId, DocHandle, DocumentId, PeerId, Repo } from "@automerge/automerge-repo";
export type { Chunk as DocStorageChunk, StorageAdapterInterface as DocStorage, StorageKey as DocStorageKey } from "@automerge/automerge-repo";
import type { ShareConfigOf } from "./federation-gate.js";

export interface RepoOpening extends Pick<RepoConfig, "storage" | "peerId" | "network" | "isEphemeral"> {
  /** Who hears of each document, and who may hold it. No default stands: an opener that shares with every peer says so. */
  readonly share: ShareConfigOf;
  /** Held ready for automerge-repo 3, whose backend takes one signer each; the pinned engine signs nothing, so only `null` fits.
   *  One signer holds one live link there: a second Repo under the same key leaves the first with no link. */
  readonly signer: null;
}

/** The share rule of a Repo whose every peer its opener already admitted. */
export const shareWithEveryPeer: ShareConfigOf = { announce: async () => true, access: async () => true };

/** The one door a Repo opens through. A vessel may open several, each under its own share rule and signer. */
export function openRepo({ share, signer: _signer, ...engine }: RepoOpening): Repo {
  // NO VERDICT WAITS BEHIND ANOTHER DOCUMENT'S: a share verdict may wait on its own document's store (`islandHearsWhatItOpened`),
  // and the engine's one cap over every verdict would let ten held loads stop them all. Each verdict reads memory alone.
  // A copy: the engine's `sharePolicy` setter writes into the config it holds, and two Repos may open under one rule.
  return new Repo({ ...engine, sharePolicyConcurrency: Number.MAX_SAFE_INTEGER, shareConfig: { ...share } });
}

/** The document a url or a bare id names, its checksum read, or null where it names none. */
export function documentIdIn(named: unknown): DocumentId | null {
  try { return interpretAsDocumentId(named as AutomergeUrl); } catch { return null; }
}
