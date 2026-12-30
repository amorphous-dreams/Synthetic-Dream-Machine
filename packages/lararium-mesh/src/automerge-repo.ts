/**
 * The Repo library's names mesh lends its readers, behind their own subpath (`@lararium/mesh/automerge-repo`), and the one door a
 * Repo opens through. The engine's own names ride `@lararium/mesh/automerge`, which loads no Repo; what a backend speaks rides
 * `@lararium/mesh/document-backend`. Node, browser and keyhive take the library by value here alone, so one file moves when it moves.
 *
 * A REPO KEEPS DOCUMENTS AND KNOWS NO PEER. Its one backend rests them, seals them and carries them to other vessels, and decides
 * who reads. A vessel opens its Repo over its hive's backend, a wiki's worker over a port to that same backend (`backend-port`).
 */
import { binaryToDocumentId, interpretAsDocumentId, parseAutomergeUrl, Repo, type BinaryDocumentId, type AutomergeUrl, type DocumentId } from "@automerge/automerge-repo";
import { hex } from "./crypto.js";
import { sedimentreeId, type DocumentAddress, type DocumentBackend } from "./document-backend.js";
import { mendingBackend } from "./repo-mending.js";
export { owedTitles, owingDocuments, restOwed } from "./repo-mending.js";
export { decodeHeads, interpretAsDocumentId, isValidAutomergeUrl, parseAutomergeUrl, setLoggerFactory, stringifyAutomergeUrl } from "@automerge/automerge-repo";
export type { AutomergeUrl, BinaryDocumentId, DocHandle, DocumentId, Repo } from "@automerge/automerge-repo";

const BACKENDS = new WeakMap<Repo, DocumentBackend>();

/** Open a Repo over its backend. A document whose store refused a write opens again on the next write or rest ask (`repo-mending`). */
export function openRepo({ backend }: { readonly backend: DocumentBackend }): Repo {
  const mending = mendingBackend(backend, { idAt: documentIdAt, addressOf: addressOfDocument });
  const repo = new Repo({ backend: mending.backend });
  mending.mend(repo);
  BACKENDS.set(repo, backend);
  return repo;
}

/** The backend beneath a Repo this door opened, for a port that serves the same documents. */
export function backendOf(repo: Repo): DocumentBackend {
  const backend = BACKENDS.get(repo);
  if (!backend) throw new Error("repo-opened-past-its-door: no backend stands named for this Repo");
  return backend;
}

const ROUTES = new WeakMap<Repo, (url: string) => Repo | null>();
/** Say where a vessel's documents open when its worn face keeps them in a home of its own (`repo-homes`). */
export const routeDocuments = (repo: Repo, route: (url: string) => Repo | null): void => { ROUTES.set(repo, route); };
/** The Repo that opens a document for whoever asks through this one: a home's own, or this same Repo. The answer moves as the face changes, so nobody keeps it. */
export const repoAt = (repo: Repo, url: string): Repo => ROUTES.get(repo)?.(url) ?? repo;

/** The document id every url and tiddler writes, for an address a backend speaks (lowercase hex). */
export function documentIdAt(address: string): DocumentId {
  return binaryToDocumentId(Uint8Array.from(address.match(/../g) ?? [], (pair) => parseInt(pair, 16)) as BinaryDocumentId);
}

/** The address a backend files a document under (lowercase hex), for the id or url a tiddler writes. Another spelling refuses: it would match no store and read as absent. */
export function addressOfDocument(named: string): DocumentAddress {
  const id = documentIdIn(named);
  if (id === null) throw new Error(`document-unnamed: "${named}" names no document`);
  return sedimentreeId(hex(parseAutomergeUrl(`automerge:${id}` as AutomergeUrl).binaryDocumentId!));
}

/** The document a url or a bare id names, its checksum read, or null where it names none. */
export function documentIdIn(named: unknown): DocumentId | null {
  try { return interpretAsDocumentId(named as AutomergeUrl); } catch { return null; }
}
