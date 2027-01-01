/**
 * join-face-documents — this device's own entry joins its face's identities plane when that document ARRIVES.
 *
 * The plane belongs to the face: the founder minted it, and an admitted device adopts it by url and syncs it. A fresh device does not
 * hold it yet at its admit, so its own entry cannot land there. The entry lands the moment the replica holds the document, once:
 * `joinFaceDocuments` writes into a document already held (a boot never waits on a peer), `joinFaceDocumentsOnArrival` writes when it
 * arrives, and an entry already standing stays as it stands.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/persona-circle
 */

import type { Repo } from "@automerge/automerge-repo";
import type { LarDoc } from "./base-doc.js";
import { landDeviceEntry } from "./cold-boot-ceremony.js";
import { heldDocOf } from "./persona-act-board.js";
import { parseAutomergeUrl, type AutomergeUrl } from "@automerge/automerge-repo";

type DocHandle = import("@automerge/automerge-repo").DocHandle<LarDoc>;

/** Write this device's entry into the identities plane where the replica holds it; answers whether it took a write. */
export async function joinFaceDocuments(repo: Repo, identitiesUrl: string, atomKey: string): Promise<boolean> {
  if (!heldDocOf(repo, identitiesUrl)) return false;
  const handle = repo.handles[parseAutomergeUrl(identitiesUrl as AutomergeUrl).documentId];
  return handle ? await landDeviceEntry(handle as DocHandle, atomKey) : false;
}

/**
 * THE ENTRY JOINS WHEN THE DOCUMENT ARRIVES: a document the replica does not yet hold is awaited by a causal read (the
 * repo's own progress view, which fires when the document becomes ready), never a timer and never the next boot. The
 * subscription ends at `stop()`; the caller invokes this only for a face whose proof passed, so a vessel outside the group
 * never reaches it and writes nothing.
 */
export function joinFaceDocumentsOnArrival(repo: Repo, identitiesUrl: string, atomKey: string): { readonly stop: () => void } {
  const progress = repo.findWithProgress(identitiesUrl as AutomergeUrl);
  let stopped = false, held = false;
  const arrive = (state: ReturnType<typeof progress.peek>): void => {
    if (stopped || held || state.state !== "ready") return;
    held = true;
    // A listener cannot wait, so a refused store ends here, in the log.
    void landDeviceEntry(state.handle as unknown as DocHandle, atomKey)
      .catch((e: unknown) => console.warn(`[join-face-documents] the identities document refused this device's entry: ${e instanceof Error ? e.message : String(e)}`));
  };
  const unsubscribe = progress.subscribe(arrive);
  arrive(progress.peek());
  return { stop: () => { stopped = true; unsubscribe(); } };
}
