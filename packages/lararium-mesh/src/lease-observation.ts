/**
 * lease-observation — what a boot may raise in the sealed anchor from the lease slots it reads.
 *
 * The anchor's frontier rises only on a VERIFIED observation: the max over per-writer slots that carry their writer's
 * signature, for this face's group, from a key the face's CURRENT KEL roster seats (`signedLeaseEpoch`). An unsigned slot, a
 * stranger's, another group's, or a deleted one raises nothing; the result never falls below what the anchor holds.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/lease-observation
 */
import { tiddlerText, type LarDoc } from "./base-doc.js";
import { leaseEpochPrefix } from "./epoch-lease.js";
import { raiseFaceFrontier, type FaceAnchor } from "./face-anchor.js";
import { readFace } from "./face-reading.js";
import { type PersonaKelEvent } from "./persona-kel.js";

/** Every lease slot a state document holds for one resource, one text per writer. */
export function leaseSlotTexts(doc: LarDoc | undefined, resource: string): string[] {
  const prefix = leaseEpochPrefix(resource), texts: string[] = [];
  for (const [title, record] of Object.entries(doc?.tiddlers ?? {})) {
    const text = title.startsWith(prefix) ? tiddlerText(record) : undefined;
    if (typeof text === "string") texts.push(text);
  }
  return texts;
}

export function raiseAnchorFromSlots(
  anchor: FaceAnchor, slotTexts: Iterable<unknown>, kelChain: readonly PersonaKelEvent[],
): FaceAnchor {
  // The one face reading: only the CURRENT roster's signed advances raise, and what the anchor already holds stays pinned.
  const face = readFace(kelChain);
  if (!face) return anchor;
  return raiseFaceFrontier(anchor, { leaseEpoch: face.observedLease(anchor.personaGroup, slotTexts) });
}
