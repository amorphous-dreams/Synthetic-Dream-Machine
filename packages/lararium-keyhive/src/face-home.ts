/**
 * face-home: one face's own home, as an act begins documents in it, and the word that says which documents belong there.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/face-home
 */
import { automergeSave } from "@lararium/mesh/automerge";
import type { DocHandle, DocumentId, Repo } from "@lararium/mesh/automerge-repo";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { kahuaStageDocUrl } from "@lararium/mesh/kahua-stage";
import { mintDocumentId } from "@lararium/mesh/layer-address";
import { selvesRecordOf } from "@lararium/mesh/persona-selves";
import { pinnedDoc } from "@lararium/mesh/pinned-doc";
import { promoteBoardDocUrl } from "@lararium/mesh/promote-board";
import type { DocMinter } from "./resolve-binding.js";

/** One face's own home, as an act begins documents in it. */
export interface FaceHome extends DocMinter {
  /** Say that a document begins in this home, and wait, before it opens. */
  begins(documentId: string): Promise<void>;
  /** The document at an address chosen beforehand: opened where a home holds it, begun here with `initial` where none does. */
  stand<T>(documentId: string, initial: T): Promise<DocHandle<T>>;
}

/** Light the home of a face a ceremony just made, on the archive that ceremony closed with. The home that answers knows the face's circle. */
export type LightFaceHome = (face: { readonly key: string; readonly group: string; readonly atomSeed: Uint8Array; readonly archive: Uint8Array }) => Promise<FaceHome>;

/** The home behind a face's door: a fresh document's address gets told there before its first word. */
export function faceHomeOver(repo: Pick<Repo, "import" | "find" | "flush">, door: { begins(documentId: string): void | Promise<void>; holds(documentId: string): Promise<boolean> }): FaceHome {
  const begin = async <T>(documentId: string, initial: T): Promise<DocHandle<T>> => {
    await door.begins(documentId);
    return repo.import<T>(automergeSave(pinnedDoc(initial as Record<string, unknown>)), { docId: documentId as DocumentId });
  };
  return {
    begins: async (documentId) => { await door.begins(documentId); },
    stand: async (documentId, initial) => await door.holds(documentId) ? repo.find(documentId as DocumentId) : begin(documentId, initial),
    create: (initial) => begin(mintDocumentId(), initial),
    flush: (documents) => repo.flush(documents as DocumentId[] | undefined),
  };
}

/**
 * Name every document a face's planes rest in to that face's home. A device that joined holds none of them yet, so without this word
 * they would open at the place, which no other device of the face answers. The word lives in memory: each lighting says it again.
 */
export function nameFaceDocuments(hives: { begins(documentId: string, key: string): void }, key: string, group: string, planes: readonly (string | null | undefined)[]): void {
  for (const url of [...planes, kahuaStageDocUrl(group), promoteBoardDocUrl(group), selvesRecordOf(group).url]) {
    const id = url ? documentIdOfUrl(url) : null;
    if (id) hives.begins(id, key);
  }
}
