/**
 * stood-document — a whole document carried by hand, bytes and address together, between two stores that share none.
 *
 * A face's kept copy carries its planes this way (`face-circle-part`), and a face that comes back lands them (`face-rejoin`). Two
 * threads over one store never need it: a document one of them rests reads ready to the other.
 */
import * as A from "@automerge/automerge";
import { interpretAsDocumentId, type AutomergeUrl, type DocHandle, type DocumentId, type Repo } from "@automerge/automerge-repo";

/** The giving side: the document's bytes, whole. */
export function stoodDocumentBytes(handle: DocHandle<unknown>): Uint8Array {
  const doc = handle.doc();
  if (doc === undefined) throw new Error(`stood-document: ${handle.url} holds no document to carry`);
  return A.save(doc as A.Doc<unknown>);
}

/**
 * The receiving side: land `bytes` at `url` in `repo`. A handle the repo already holds (an earlier ask that found nothing, or
 * a copy that synced first) takes the bytes as an incremental merge, so the call is idempotent and never forks the document.
 */
export async function landStoodDocument(repo: Repo, url: string, bytes: Uint8Array): Promise<void> {
  await repo.import(bytes, { docId: interpretAsDocumentId(url as AutomergeUrl) as DocumentId });
}
