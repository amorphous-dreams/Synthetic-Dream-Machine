/**
 * relay-release — THE VESSEL OPENS AN ISLAND'S DOCUMENT ONLY TO CARRY IT, AND LETS IT GO WHEN NOBODY NEEDS THE CARRY.
 *
 * An island over the rest door (`rest-door`) loads and saves its own documents, so the vessel's Repo holds no copy. Two
 * events make the vessel open one as a relay:
 *   - a peer's sync message names it (a far device, a browser, a relay, or an island asking for a document the store
 *     lacks): the engine opens it, loads it from the store, and the vessel asks the islands the ledger names;
 *   - a second island opens it through the door: the vessel opens it so each island's edit reaches the other.
 *
 * THE RELEASE HAS TWO HALVES. When no far peer that asked for the document still stands connected, and fewer than two
 * islands hold it, the vessel asks each holder to stop sending it the document once the holder's copy holds the vessel's
 * heads (the island answers, or its port closes). Then the vessel lets its own saves land and drops the document. Each step
 * waits on an answer or an event, never on elapsed time. Where a far peer asked again, or the document moved, while the
 * release ran, the vessel keeps the document and tells each holder to resume.
 *
 * ONLY A RELAY RELEASES. A document the vessel's own code found or imported stays: dropping it would leave that code a
 * handle cut off from sync and from the store. The vessel's code opens an existing document through `findWithProgress`
 * (`find` and `findClassic` ride it) or `import`, and both claim the document here.
 */
import type { AnyDocumentId, DocumentId, PeerId, Repo } from "@automerge/automerge-repo";
import { interpretAsDocumentId, isValidAutomergeUrl, parseAutomergeUrl } from "@automerge/automerge-repo";
import { headsOfHandle, type RestDoor } from "./rest-door.js";

/** The Repo methods that hand the vessel's code a document: the two that open an existing one claim it (`standRelay`), and the
 *  rest mint a fresh id no relay holds. An engine that grows another opener must join this list (`relay-release.test`). */
export const REPO_METHODS_READ = [
  "constructor", "handles", "peers", "peerId", "sharePolicy", "shareConfig", "getStorageIdOfPeer", "create", "create2", "clone",
  "findWithProgress", "find", "findClassic", "delete", "export", "import", "flush", "removeFromCache", "shutdown", "metrics", "shareConfigChanged",
] as const;

export interface Relay {
  /** Whether the vessel holds `documentId` only as a relay (no code of its own found it). */
  relays(documentId: string): boolean;
  /** The far peers that asked for `documentId` and still stand connected. */
  askers(documentId: string): readonly string[];
  /** Settles once every release now running has ended. */
  idle(): Promise<void>;
  stop(): void;
}

export interface RelayOptions {
  /** The house's own island peers, proven by arrival (`islandPeersOf`). */
  readonly islands: { has(peerId: string): boolean };
  /** Hears each document the vessel dropped, or kept after a release began: a display, it decides nothing. */
  readonly onRelease?: (event: { readonly documentId: string; readonly dropped: boolean; readonly why: string }) => void;
}

const idOf = (id: AnyDocumentId): string | null => {
  try { return typeof id === "string" && isValidAutomergeUrl(id) ? parseAutomergeUrl(id).documentId : interpretAsDocumentId(id); } catch { return null; }
};

/** Stand the relay over `repo` and its rest door. */
export function standRelay(repo: Repo, door: RestDoor, opts: RelayOptions): Relay {
  const relayed = new Set<string>();
  const asked = new Map<string, Set<string>>();
  const releasing = new Map<string, Promise<void>>();
  const handleOf = (documentId: string) => repo.handles[documentId as DocumentId];
  type DocSync = { reevaluateSharePolicy(): void };
  const docSyncOf = (documentId: string): DocSync | undefined => (repo.synchronizer.docSynchronizers as Record<string, DocSync | undefined>)[documentId];

  // A SYNC MESSAGE THAT NAMES A DOCUMENT THE VESSEL DOES NOT HOLD opens it inside the engine: it stands as a relay from that
  // moment. A far peer's message also names that peer as one who asked.
  const synchronizer = repo.synchronizer as unknown as { receiveMessage(message: { documentId?: string; senderId?: string; type?: string }): void };
  const receive = synchronizer.receiveMessage.bind(synchronizer);
  synchronizer.receiveMessage = (message) => {
    const documentId = message?.documentId;
    if (typeof documentId === "string") {
      if (!handleOf(documentId)) relayed.add(documentId);
      const sender = message.senderId;
      if (typeof sender === "string" && !opts.islands.has(sender) && (message.type === "sync" || message.type === "request")) {
        const peers = asked.get(documentId) ?? new Set<string>();
        peers.add(sender);
        asked.set(documentId, peers);
      }
    }
    receive(message);
  };

  // THE VESSEL'S OWN CODE CLAIMS WHAT IT OPENS: a claimed document never releases.
  const findWithProgress = repo.findWithProgress.bind(repo);
  repo.findWithProgress = ((id: AnyDocumentId, ...rest: unknown[]) => {
    const documentId = idOf(id);
    if (documentId !== null) relayed.delete(documentId);
    return (findWithProgress as (...args: unknown[]) => unknown)(id, ...rest);
  }) as Repo["findWithProgress"];
  const importDoc = repo.import.bind(repo);
  repo.import = ((binary: Uint8Array, args?: { docId?: DocumentId }) => {
    if (args?.docId != null) relayed.delete(args.docId);
    return importDoc(binary, args as never);
  }) as Repo["import"];

  const releasable = (documentId: string): boolean =>
    relayed.has(documentId) && handleOf(documentId) !== undefined && (asked.get(documentId)?.size ?? 0) === 0 && door.ledger.holders(documentId).length < 2;

  const release = async (documentId: string): Promise<void> => {
    const handle = handleOf(documentId);
    if (!handle) return;
    // A document still loading, or one nobody has answered for yet, stays: the next holder or peer event looks again.
    if (!handle.isReady()) return;
    const heads = headsOfHandle(handle);
    const holders = door.ledger.holders(documentId);
    await Promise.all(holders.map((peerId) => door.release(peerId, documentId, heads)));
    let dropped = false;
    let why = "";
    try {
      await repo.flush([documentId as DocumentId]);
      const now = headsOfHandle(handleOf(documentId));
      const moved = now.length !== heads.length || now.some((h) => !heads.includes(h));
      if (!releasable(documentId)) why = "a peer asked for it again, or the vessel's own code found it";
      else if (moved) why = "the vessel's copy moved while the release ran";
      else {
        // No step stands between the last look and the drop.
        relayed.delete(documentId);
        asked.delete(documentId);
        void repo.removeFromCache(documentId as DocumentId);
        dropped = true;
        why = "no far peer asks for it and fewer than two islands hold it";
      }
    } catch (error) {
      why = `its saves did not land (${error instanceof Error ? error.message : String(error)})`;
    }
    if (!dropped) for (const peerId of holders) door.resume(peerId, documentId);
    try { opts.onRelease?.({ documentId, dropped, why }); } catch { /* a display never breaks the release */ }
    // A document kept because it moved may stand releasable now.
    if (!dropped) queueMicrotask(() => consider(documentId));
  };

  const consider = (documentId: string): void => {
    const holders = door.ledger.holders(documentId);
    if (!handleOf(documentId)) {
      // TWO ISLANDS HOLD IT AND THE VESSEL HOLDS NO COPY: the vessel opens it as their relay.
      if (holders.length >= 2) { relayed.add(documentId); findWithProgress(`automerge:${documentId}` as never); }
      return;
    }
    // A holder the vessel had not told of the document hears of it now.
    docSyncOf(documentId)?.reevaluateSharePolicy();
    if (!releasable(documentId) || releasing.has(documentId)) return;
    const running = release(documentId).finally(() => { if (releasing.get(documentId) === running) releasing.delete(documentId); });
    releasing.set(documentId, running);
  };

  const stopLedger = door.ledger.onMoved(consider);
  const onGone = ({ peerId }: { peerId: PeerId }): void => {
    for (const [documentId, peers] of [...asked]) {
      if (!peers.delete(peerId)) continue;
      if (peers.size === 0) asked.delete(documentId);
      consider(documentId);
    }
  };
  repo.networkSubsystem.on("peer-disconnected", onGone);

  return {
    relays: (documentId) => relayed.has(documentId),
    askers: (documentId) => [...(asked.get(documentId) ?? [])],
    idle: async () => { while (releasing.size > 0) await Promise.all([...releasing.values()]); },
    stop: () => { stopLedger(); repo.networkSubsystem.off("peer-disconnected", onGone); },
  };
}
