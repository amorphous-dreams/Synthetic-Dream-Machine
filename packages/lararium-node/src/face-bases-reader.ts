/**
 * face-bases-reader — a face's override bases read off the island that holds its working document. The island's thread stands the
 * reader (`standFaceBasesReader`), and the vessel's keeper (face-labels.ts `keepFaceBases`) asks it over the rest door.
 * DAM: stands apart from face-labels.ts, which every terminal line loads: the rest door opens the document engine.
 */
import { isPrototypeKey } from "@lararium/mesh/stored-value";
import { standRestReader, type RestDoor } from "@lararium/mesh/rest-door";
import { BASE, basesOfDoc, type IslandKeptDoc, type KeptDocState } from "./face-labels.js";

/** The name the daemon island's thread stands its bases reader under (`standRestReader`), and the vessel's keeper asks by. */
export const FACE_BASES_READER = "face-bases";

/** One island-held working document for a keeper, over the vessel's rest door. */
export function islandKeptDoc(door: Pick<RestDoor, "read" | "onSaved">, documentId: string): IslandKeptDoc {
  return {
    documentId,
    async bases() {
      const answer = await door.read(documentId, FACE_BASES_READER);
      if (answer.refusal !== undefined) throw new Error(answer.refusal);
      // The answer crossed a port: each base reads again by its shape here.
      const out: Record<string, string> = {};
      for (const [title, base] of Object.entries((answer.value ?? {}) as Record<string, unknown>)) if (!isPrototypeKey(title) && typeof base === "string" && BASE.test(base)) out[title] = base;
      return out;
    },
    watch: (listener) => door.onSaved((saved) => { if (saved === documentId) listener(); }),
  };
}

/** Stand the bases reader in this island thread: a face's working document that rests here answers the vessel's keeper. */
export function standFaceBasesReader(): void { standRestReader(FACE_BASES_READER, (doc) => basesOfDoc(doc as KeptDocState)); }
