/**
 * join-face-documents — this device's own entry joins the face's shared documents when they ARRIVE.
 *
 * A face's circles and identities are the face's documents: the founder minted them, and an admitted device adopts them by
 * url and syncs them. A fresh device holds neither yet at its admit, so its own identity entry (and the circles the ceremony
 * seeds) cannot land there. The entry lands the moment the replica holds the document, once: `joinFaceDocuments` writes
 * into a document already held (a boot never waits on a peer), `joinFaceDocumentsOnArrival` writes when one arrives, and
 * an entry already standing is never overwritten.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/persona-circle
 */

import type { Repo } from "@automerge/automerge-repo";
import type { LarDoc } from "./base-doc.js";
import { buildCeremonyTiddlers } from "./cold-boot-ceremony.js";
import { circleTiddlerUri, IDENTITIES_NAMESPACE } from "./lar-uris.js";
import { MEMBER_ADD_PREFIX } from "./social-tiddlers.js";
import { heldDocOf } from "./persona-act-board.js";
import { setFields, storedRecord } from "./stored-record.js";
import { plainRecordOrNull, ownEntry } from "./stored-value.js";
import { parseAutomergeUrl, type AutomergeUrl } from "@automerge/automerge-repo";

type DocHandle = import("@automerge/automerge-repo").DocHandle<LarDoc>;

/** Whether the document holds `title` now. */
const standsIn = (handle: DocHandle, title: string): boolean => plainRecordOrNull(ownEntry((handle.doc() as LarDoc | undefined)?.tiddlers, title)) !== null;

/** This device's ceremony entries into one shared document; true where a new entry landed. An entry standing is never overwritten. */
async function writeOwnEntries(handle: DocHandle, which: "identities" | "circles", atomKey: string, displayName?: string): Promise<boolean> {
  let wrote = false;
  await handle.change((doc: LarDoc) => {
    for (const t of buildCeremonyTiddlers(atomKey, displayName)) {
      if ((t.bag === IDENTITIES_NAMESPACE) !== (which === "identities")) continue;
      const standing = plainRecordOrNull(ownEntry(doc.tiddlers, t.title));
      if (standing) {
        // A circle the face already holds (the founder's `operators`) gains THIS device's own membership dot, add-only: the joinee's
        // dot is a replica-keyed key no other device writes. Each dot lands as its own field INSIDE the standing record: a whole record stored
        // again would conflict with another device joining at the same moment, and the merge would show one of the two.
        if (t.bag !== IDENTITIES_NAMESPACE) {
          const dots = Object.entries(t.fields).filter(([field]) => field.startsWith(MEMBER_ADD_PREFIX) && !(field in standing.tiddler));
          if (dots.length > 0) {
            setFields(doc, t.title, Object.fromEntries(dots));
            wrote = true;
          }
        }
        continue;
      }
      // A JOINING DEVICE FOUNDS NO CIRCLE: the founder's stands in this document, or arrives a change later. Two founded circles would conflict whole.
      if (which === "circles") continue;
      doc.tiddlers[t.title] = storedRecord({ tiddler: { title: t.title, ...t.fields }, meta: { authority: t.authority } });
      wrote = true;
    }
  });
  return wrote;
}

/** Write this device's ceremony entries into each shared document the replica holds; answers which documents took a write. */
export async function joinFaceDocuments(
  repo: Repo, urls: { readonly identities: string; readonly circles: string }, atomKey: string, displayName?: string,
): Promise<{ readonly identities: boolean; readonly circles: boolean }> {
  const wrote = { identities: false, circles: false };
  // The two documents stand apart, so both writes start at once and the answer waits on both.
  const landing: Promise<void>[] = [];
  for (const which of ["identities", "circles"] as const) {
    if (!heldDocOf(repo, urls[which])) continue;
    const handle = repo.handles[parseAutomergeUrl(urls[which] as AutomergeUrl).documentId];
    if (handle) landing.push(writeOwnEntries(handle as DocHandle, which, atomKey, displayName).then((did) => { wrote[which] = did; }));
  }
  await Promise.all(landing);
  return wrote;
}

/**
 * THE ENTRY JOINS WHEN THE DOCUMENT ARRIVES: a document the replica does not yet hold is awaited by a causal read (the
 * repo's own progress view, which fires when the document becomes ready), never a timer and never the next boot. The
 * subscription ends at `stop()`; the caller invokes this only for a face whose proof passed, so a vessel outside the group
 * never reaches it and writes nothing.
 */
export function joinFaceDocumentsOnArrival(
  repo: Repo, urls: { readonly identities: string; readonly circles: string }, atomKey: string, displayName?: string,
): { readonly stop: () => void } {
  const unsubscribes: Array<() => void> = [];
  const circle = circleTiddlerUri("operators");
  let stopped = false;
  for (const which of ["identities", "circles"] as const) {
    const progress = repo.findWithProgress(urls[which] as AutomergeUrl);
    let held = false;
    const join = (handle: DocHandle): void => {
      // A listener cannot wait, so a refused store ends here, in the log.
      void writeOwnEntries(handle, which, atomKey, displayName)
        .catch((e: unknown) => console.warn(`[join-face-documents] the ${which} document refused this device's entry: ${e instanceof Error ? e.message : String(e)}`));
    };
    const arrive = (state: ReturnType<typeof progress.peek>): void => {
      if (stopped || held || state.state !== "ready") return;
      held = true;
      const handle = state.handle as unknown as DocHandle;
      join(handle);
      if (which === "identities" || standsIn(handle, circle)) return;
      // The document can arrive a change ahead of its circle: the dot waits for the founder's.
      const onChange = (): void => { if (stopped || !standsIn(handle, circle)) return; handle.off("change", onChange); join(handle); };
      handle.on("change", onChange);
      unsubscribes.push(() => { handle.off("change", onChange); });
    };
    unsubscribes.push(progress.subscribe(arrive));
    arrive(progress.peek());
  }
  return { stop: () => { stopped = true; for (const u of unsubscribes) u(); } };
}
