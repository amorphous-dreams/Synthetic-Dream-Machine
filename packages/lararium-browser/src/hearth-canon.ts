/**
 * hearth-canon — what an admitted leaf takes from ITS OWN HEARTH beyond the public boards.
 *
 * A leaf that a hearth admitted wears that hearth's face, and the wiki it opens there reads the hearth's
 * base canon: the `lares` and `lararium` documents. The carried admit NAMES those documents by url
 * (`hearthCanonDocs`), the way it names the persona plane and the hearth's door: a pointer per relation,
 * carried by the act that makes the relation. The cross-operator gate federates the public boards alone, so
 * without the names a carrier the hearth holds never reaches the page.
 *
 * The widening rides the gate, deny-by-default:
 *   - it stands only for a crossing to the hearth whose admit this vessel carries (`isOwnHearthCrossing`):
 *     the pinned gate key equals the key the admit named, and the vessel holds the signed device edge;
 *   - it opens exactly the documents the admit names, and only under the canon titles;
 *   - the oracle plane stays behind the gate with every other private plane (the daemon bag, the catalog,
 *     the slot documents). Every vessel holds the oracle under ONE derived document id, and a hearth boots
 *     from its own copy; a leaf that synced it would merge its writes into the registry its hearth reads.
 *
 * The leaf mounts by its own catalog: `seatHearthCanon` writes the admitted pointers there.
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/hearth-canon
 */
import { interpretAsDocumentId, isValidAutomergeUrl, type AutomergeUrl, type DocumentId, type PeerId } from "@lararium/mesh/automerge-repo";
import { DeterministicFederationGate, type FederationGate } from "@lararium/mesh/federation-gate";
import { LARES_DOC_URI, LARARIUM_DOC_URI } from "@lararium/mesh/lar-uris";
import { catalogEntryFor } from "@lararium/mesh/catalog-entry";
import { storedRecord } from "@lararium/mesh/stored-record";
import { floorGenesisDocUrl } from "@lararium/mesh/genesis-doc";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { ownEntry } from "@lararium/mesh/stored-value";

/** The canon titles an admit may name: the bags a leaf's wiki reads from its hearth. */
export const HEARTH_CANON_TITLES: readonly string[] = [LARES_DOC_URI, LARARIUM_DOC_URI];

/** The canon documents an admit names: canon title → document url. */
export type HearthCanonDocs = Readonly<Record<string, string>>;

/**
 * True when the pinned relay names the hearth that admitted this vessel. A vessel that founded its own face
 * carries no hearth key and reads false; so does an admitted vessel dialing any other gate.
 */
export function isOwnHearthCrossing(at: {
  readonly pinnedGatePubKey: string | null | undefined;
  readonly hearthGatePubKey: string | null | undefined;
  readonly holdsDeviceEdge:  boolean;
}): boolean {
  if (!at.holdsDeviceEdge || !at.pinnedGatePubKey || !at.hearthGatePubKey) return false;
  return at.pinnedGatePubKey.toLowerCase() === at.hearthGatePubKey.toLowerCase();
}

/**
 * What a carried admit's `hearthCanonDocs` may name, read as DATA: the canon titles alone, each with a
 * well-formed document url. Any other title, a torn url or a non-string falls out, so a carriage names
 * neither a private plane nor a key of the leaf's catalog beyond the two canon pointers.
 *
 * A CANON TITLE NEVER NAMES A SYSTEM PLANE. The carried fields ride the unsigned part of the admit, so a url
 * whose document id DERIVES (the oracle genesis document, and every board the Nexus boards gate federates
 * for `nexusPubkey`) falls out; the refusal set comes from those derivations, never from a listed id. One url
 * under both titles names two documents as one, so both fall out. A dropped entry mounts no canon.
 */
export function admittedCanonDocs(carried: unknown, nexusPubkey?: string): HearthCanonDocs {
  const named: Record<string, string> = {};
  if (!carried || typeof carried !== "object") return named;
  const floorId = interpretAsDocumentId(floorGenesisDocUrl());
  const boards = nexusPubkey ? new DeterministicFederationGate(nexusPubkey) : null;
  const reserved = (url: string): boolean => {
    const docId = interpretAsDocumentId(url as AutomergeUrl);
    return docId === floorId || (boards?.mayFederate(docId as DocumentId) ?? false);
  };
  for (const title of HEARTH_CANON_TITLES) {
    const url = (carried as Record<string, unknown>)[title];
    if (typeof url === "string" && isValidAutomergeUrl(url) && !reserved(url)) named[title] = url;
  }
  const urls = Object.values(named).map((u) => interpretAsDocumentId(u as AutomergeUrl));
  if (new Set(urls).size !== urls.length) return {};
  return named;
}

/** The named canon documents, by document id. */
export function hearthCanonDocIds(named: HearthCanonDocs): ReadonlySet<DocumentId> {
  const ids = new Set<DocumentId>();
  for (const url of Object.values(admittedCanonDocs(named))) ids.add(interpretAsDocumentId(url as AutomergeUrl) as DocumentId);
  return ids;
}

/** The own-hearth gate: the outer gate's verdict, widened by exactly the documents the admit names. */
export class HearthCanonGate implements FederationGate {
  readonly #outer: FederationGate;
  readonly #canon: ReadonlySet<DocumentId>;
  readonly #planes = new Set<DocumentId>();

  constructor(outer: FederationGate, named: HearthCanonDocs) {
    this.#outer = outer;
    this.#canon = hearthCanonDocIds(named);
  }

  /** The joined face's own plane documents, by id, which the own-hearth crossing opens beside the canon once the face proof names them. */
  admitPlanes(planes: ReadonlySet<DocumentId>): void {
    for (const id of planes) this.#planes.add(id);
  }

  mayFederate(documentId: DocumentId, peerId?: PeerId): boolean | Promise<boolean> {
    if (this.#canon.has(documentId) || this.#planes.has(documentId)) return true;
    return this.#outer.mayFederate(documentId, peerId);
  }
}

/**
 * THE FACE'S OWN PLANES CROSS AT ITS OWN HEARTH, AS ITS SIGNED LOG NAMES THEM (the Founding Walk, W4). The hearth's view
 * federates a same-operator session's planes (`face-fleet-view`); the leaf's side of that law is this list. The
 * bootstrap rests unsealed, so a plane url read from it proves nothing alone: the crossing opens a plane only once the
 * face proof's projection names it (`provenCrossingPlanes`), and never a reserved document (the oracle, a board).
 */
export function facePlaneDocIds(planes: readonly unknown[] | undefined, nexusPubkey: string): ReadonlySet<DocumentId> {
  const ids = new Set<DocumentId>();
  if (!planes) return ids;
  const floorId = interpretAsDocumentId(floorGenesisDocUrl());
  const boards = new DeterministicFederationGate(nexusPubkey);
  for (const url of planes) {
    if (typeof url !== "string" || !isValidAutomergeUrl(url)) continue;
    const docId = interpretAsDocumentId(url as AutomergeUrl) as DocumentId;
    if (docId === floorId || boards.mayFederate(docId)) continue;
    ids.add(docId);
  }
  return ids;
}

/** Of the plane urls a vessel carries for its worn face, exactly those the face proof's projection names, plane by plane. */
export function provenCrossingPlanes(
  projection: { readonly planes: Readonly<Record<string, string | undefined>> },
  carried: Readonly<Record<string, string | null | undefined>>,
): readonly string[] {
  return Object.entries(carried).flatMap(([plane, url]) => (url && projection.planes[plane] === url ? [url] : []));
}

/**
 * The crossing a vessel stands for, read once from its bootstrap: whether the pinned gate is its own hearth,
 * the canon documents that crossing opens, and the federation gate the relay adapter wears. The gate is null
 * when no gate key is pinned (the operator's own node: full device sync). Only the own-hearth crossing widens
 * the narrow boards gate, and only by the documents its admit names; every other crossing, a foreign hearth
 * included, names no canon and wears the boards alone.
 */
export function hearthCrossingOf(at: {
  readonly pinnedGatePubKey: string | null | undefined;
  readonly hearthGatePubKey: string | null | undefined;
  readonly holdsDeviceEdge:  boolean;
  readonly hearthCanonDocs:  unknown;
  readonly nexusPubkey:      string;
}): {
  readonly ownHearth: boolean; readonly hearthCanon: HearthCanonDocs; readonly gate: FederationGate | null;
  /**
   * THE CLEAR SHELF of this crossing: the Nexus's deterministic public boards, and at the own hearth the canon its admit names.
   * Never a face's plane nor the hearth's daemon working document (`openFacePlanes`, `openHearthDaemon` widen the fetch gate
   * alone): those cross to fetch, yet rest sealed under the face. The clear-name roster reads this gate (`clearRosterOf`).
   */
  readonly clearShelf: FederationGate | null;
  /** Open the worn face's proven planes at the own-hearth crossing (`provenCrossingPlanes`); true where the gate widened. */
  readonly openFacePlanes: (urls: readonly unknown[]) => boolean;
  /**
   * Open the HEARTH'S DAEMON WORKING DOCUMENT at the own-hearth crossing (road line `L4f`): the url the worn face's signed
   * log names for this device (`provenHearthDaemon`). Answers the document id the gate now federates, which the vessel's
   * share verdict lets reach the relay; null at every other crossing (a guest page), for an absent name, a torn url or a
   * reserved document.
   */
  readonly openHearthDaemon: (url: unknown) => DocumentId | null;
} {
  const ownHearth = isOwnHearthCrossing(at);
  const hearthCanon: HearthCanonDocs = ownHearth ? admittedCanonDocs(at.hearthCanonDocs, at.nexusPubkey) : {};
  if (!at.pinnedGatePubKey) return { ownHearth, hearthCanon, gate: null, clearShelf: null, openFacePlanes: () => false, openHearthDaemon: () => null };
  const boards = new DeterministicFederationGate(at.nexusPubkey);
  if (!ownHearth) return { ownHearth, hearthCanon, gate: boards, clearShelf: boards, openFacePlanes: () => false, openHearthDaemon: () => null };
  const gate = new HearthCanonGate(boards, hearthCanon);
  // A SECOND GATE OVER THE SAME CANON, whose planes never open: the fetch gate widens, the clear shelf never does.
  const clearShelf = new HearthCanonGate(boards, hearthCanon);
  const openFacePlanes = (urls: readonly unknown[]): boolean => {
    const ids = facePlaneDocIds(urls, at.nexusPubkey);
    gate.admitPlanes(ids);
    return ids.size > 0;
  };
  const openHearthDaemon = (url: unknown): DocumentId | null => {
    const [id] = [...facePlaneDocIds([url], at.nexusPubkey)];
    if (id === undefined) return null;
    gate.admitPlanes(new Set([id]));
    return id;
  };
  return { ownHearth, hearthCanon, gate, clearShelf, openFacePlanes, openHearthDaemon };
}

/**
 * THE HEARTH'S DAEMON WORKING DOCUMENT AS THE FACE'S SIGNED LOG NAMES IT FOR THIS DEVICE (road line `L4f`). The root holder's
 * admit door signs the name into the device's `device-edge` act, and the face proof folds it (`hearthDaemons`); the
 * bootstrap carries no copy, so nothing unsigned names the document. Null where the log names none for `deviceKey`, or
 * names a torn url.
 */
export function provenHearthDaemon(projection: { readonly hearthDaemons?: Readonly<Record<string, string>> }, deviceKey: string | null | undefined): string | null {
  if (!deviceKey) return null;
  const url = projection.hearthDaemons?.[deviceKey.toLowerCase()];
  return typeof url === "string" && isValidAutomergeUrl(url) ? url : null;
}

/** The slice of a vessel catalog handle the seating reads and writes. */
export interface CatalogRegistry {
  doc(): LarDoc | null | undefined;
  change(fn: (doc: LarDoc) => void): void;
}

/**
 * Seat the admitted canon on this vessel's own catalog: each named title points at the document the
 * admit named. The keel and every island resolve `lares` and `lararium` off that catalog, so the leaf's
 * wiki mounts the hearth's canon. One change carries every pointer that differs; a replica that already
 * names them takes no write.
 */
export function seatHearthCanon(registry: CatalogRegistry, named: HearthCanonDocs): void {
  const owed = Object.entries(admittedCanonDocs(named)).flatMap(([title, url]) => {
    const entry = catalogEntryFor(ownEntry(registry.doc()?.tiddlers, title), title, url, {}, "hearth-canon");
    return entry === null ? [] : [[title, entry] as const];
  });
  if (owed.length === 0) return;
  registry.change((doc) => {
    for (const [title, entry] of owed) doc.tiddlers[title] = storedRecord(entry);
  });
}
