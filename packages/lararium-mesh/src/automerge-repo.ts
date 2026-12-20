/**
 * The Repo library's names mesh lends its readers, behind their own subpath (`@lararium/mesh/automerge-repo`): the document-id and
 * heads readings, and the logger seat. The engine's own names ride `@lararium/mesh/automerge`, which loads no Repo. Node, browser
 * and keyhive take both libraries by value here alone, so one file moves when an engine moves (`tools/direct-repo-witness.sh`
 * names the few that stand the platform's own adapters and open a Repo).
 */
import { interpretAsDocumentId, type AutomergeUrl, type DocumentId } from "@automerge/automerge-repo";
export { decodeHeads, interpretAsDocumentId, isValidAutomergeUrl, parseAutomergeUrl, setLoggerFactory, stringifyAutomergeUrl } from "@automerge/automerge-repo";
export type { AutomergeUrl, BinaryDocumentId, DocHandle, DocumentId, PeerId, Repo } from "@automerge/automerge-repo";

/** The document a url or a bare id names, its checksum read, or null where it names none. */
export function documentIdIn(named: unknown): DocumentId | null {
  try { return interpretAsDocumentId(named as AutomergeUrl); } catch { return null; }
}
