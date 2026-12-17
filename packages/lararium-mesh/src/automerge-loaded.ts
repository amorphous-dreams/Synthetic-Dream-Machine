/**
 * automerge-loaded — A WHOLE DOCUMENT LOADED TO BE READ GOES BACK THE MOMENT THE READ ENDS (lar:///vessel.stops.spinning).
 *
 * `A.load` builds a document inside the Automerge engine's WebAssembly memory, and a JS handle alone keeps it there until a
 * collection finalizes the handle. A reader that loads a snapshot to read its heads or its writers, at every rest, holds
 * megabytes per call in an engine memory that never shrinks; a small JS heap rarely collects, so the engine reaches its
 * ceiling and terminates. `withLoaded` loads, hands the document to one read, and frees it whatever the read answers.
 */
import * as A from "@automerge/automerge";
import { markEngineActSync } from "./engine-raise-ledger.js";

/** Load `bytes`, answer what `read` makes of the document, and free the document before returning or throwing. */
export function withLoaded<T>(bytes: Uint8Array, read: (doc: A.Doc<unknown>) => T): T {
  // A SIDE READ RAISES THE ONE ENGINE TOO: the seated ledger names it (`engine-raise-ledger`), so its raise never lands
  // unnamed on the next load the boot meter bills.
  return markEngineActSync("side-load", null, () => {
    const doc = A.load<unknown>(bytes);
    try { return read(doc); } finally { A.free(doc); }
  });
}
