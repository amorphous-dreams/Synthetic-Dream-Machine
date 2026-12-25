/**
 * The Repo library's names mesh lends its readers, behind their own subpath (`@lararium/mesh/automerge-repo`): the document-id and
 * heads readings, and the logger seat. The engine's own names ride `@lararium/mesh/automerge`, which loads no Repo. Node, browser
 * and keyhive take both libraries by value here alone, so one file moves when an engine moves (`tools/direct-repo-witness.sh`
 * names the few that stand the platform's own adapters). `openRepo` opens every Repo the house stands, and the storage shape
 * carries mesh's own names (`DocStorage`, its key, its chunk).
 */
import { interpretAsDocumentId, Repo, type AutomergeUrl, type DocumentId, type PeerId, type RepoConfig } from "@automerge/automerge-repo";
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
  // THE RE-ASK REACHES A PEER STILL TAKING ITS SEAT. The engine reads a peer's verdict beside that peer's stored sync state and
  // writes the verdict down only once both answer; a `shareConfigChanged` between the two gets overwritten by the older verdict,
  // and nothing asks again. So a re-ask marks every seating it overlaps, and each marked one asks again once its peer sits.
  const seating = new Map<PeerId, Map<DocumentId, { overlapped: boolean }>>();
  let reasking = false;
  const reask = (ask: () => void): void => { reasking = true; try { ask(); } finally { reasking = false; } };
  const announce: ShareConfigOf["announce"] = (peerId, documentId) => {
    if (!reasking && documentId !== undefined) {
      let docs = seating.get(peerId);
      if (!docs) seating.set(peerId, docs = new Map());
      docs.set(documentId, { overlapped: false });
    }
    return share.announce(peerId, documentId);
  };
  // NO VERDICT WAITS BEHIND ANOTHER DOCUMENT'S: a share verdict may wait on its own document's store (`islandHearsWhatItOpened`),
  // and the engine's one cap over every verdict would let ten held loads stop them all. Each verdict reads memory alone.
  // A copy: the engine's `sharePolicy` setter writes into the config it holds, and two Repos may open under one rule.
  const repo = new Repo({ ...engine, sharePolicyConcurrency: Number.MAX_SAFE_INTEGER, shareConfig: { ...share, announce } });
  // The engine tells a peer's sync state as it seats that peer, one step before it writes the verdict down.
  repo.synchronizer.on("sync-state", ({ peerId, documentId }) => {
    const docs = seating.get(peerId);
    const seat = docs?.get(documentId);
    if (!docs || !seat) return;
    docs.delete(documentId);
    if (docs.size === 0) seating.delete(peerId);
    if (seat.overlapped) queueMicrotask(() => reask(() => repo.synchronizer.docSynchronizers[documentId]?.reevaluateSharePolicy(async (verdict) => verdict())));
  });
  repo.networkSubsystem.on("peer-disconnected", ({ peerId }) => { seating.delete(peerId); });
  const reaskAll = repo.shareConfigChanged.bind(repo);
  repo.shareConfigChanged = (): void => {
    for (const docs of seating.values()) for (const seat of docs.values()) seat.overlapped = true;
    reask(reaskAll);
  };
  return repo;
}

/** The document a url or a bare id names, its checksum read, or null where it names none. */
export function documentIdIn(named: unknown): DocumentId | null {
  try { return interpretAsDocumentId(named as AutomergeUrl); } catch { return null; }
}
