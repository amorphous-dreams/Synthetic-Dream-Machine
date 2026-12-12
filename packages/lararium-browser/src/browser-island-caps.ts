/**
 * browser-island-caps — the browser's own MEMBERS of its island record. The record itself composes through the one
 * composer the node composes through (`islandFloorStack`, `islandLiftStack`, `larVesselOf`, @lararium/mesh lar-vessel):
 * this file builds only what the browser hands those stacks.
 *
 *   THE FLOOR'S RECEIPT (`browserIslandReceipt`): a receipt resolves once every named document rests in the vessel's
 *   own Repo. The floor carries it beside `cas` (the origin's OPFS content plane) and the `dyad` member
 *   (`browser-dyad-door.ts`): the vessel keeps the face's edge ledger in its own Repo, and the island asks it.
 *   THE LIFT (`browserSessionLift`): one unlocked session's `sessionSign` door through a book (`SessionSignBook`), and
 *   the drop its lock runs. The session meets the worn face at a Nexus (a joined face's presentation) or at this browser's
 *   own place (a self-founded face, its atom presented to the place KEL this browser armed at its founding). The island's ask signs only through a call a session of this vessel booked, under the
 *   vessel's own verified chain, and the session's key signs on the vessel's thread. No key crosses the island's port:
 *   a payload goes out and a signature comes back.
 *
 * Canon: lar:///ha.ka.ba/lares/docs/pono/browser-vessel-lift#/the-slices (slices 5a, 5b) · lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-store
 */
import { receiptInStore } from "@lararium/mesh/receipt-with-heads";
import { SessionSignBook, type BookedSession, type BookedSessionSigner } from "@lararium/mesh/session-sign-book";
import { type ReceiptIssuer } from "@lararium/mesh/capability-record";
import { type IslandLift } from "@lararium/mesh/lar-vessel";
import { type Repo } from "@lararium/mesh/automerge";
import { type SessionOwnChain } from "@lararium/mesh/island-protocol";
import { faceProofSubjectRef, placeProofSubjectRef } from "@lararium/mesh/face-proof-subjects";

/**
 * The floor's receipt over the vessel's own Repo, through the ONE helper the node's vessel calls (`receiptInStore`): it waits
 * for the daemon island's sync leg (`leg.ready` answers the island's peer), re-finds each named document so a derived id the
 * vessel cached unavailable still comes to hold the heads the island names, and reads the island's channel closing as a
 * stall rather than waiting on a handle that never moves. `leg.onClose` ends a wait when the vessel stands down.
 */
export function browserIslandReceipt(repo: Repo, leg?: { readonly ready: Promise<unknown>; readonly onClose: (fn: () => void) => () => void }, rest?: Parameters<typeof receiptInStore>[4]): ReceiptIssuer {
  return (documentIds, heads) => receiptInStore(repo, documentIds, leg, heads, rest);
}

/** The unlocked session a lift stands on: its signer, and the vessel's own chain at the session's anchor. A joined face's
 *  presentation meets the face at a Nexus (`scope`); a self-founded face meets it at this browser's own place (`place`, the
 *  face's atom at the place KEL the founding armed). The book it stands reads (face, anchor) as the node's does. */
export interface BrowserUnlockedSession {
  readonly signer: BookedSessionSigner;
  readonly chain: SessionOwnChain;
}

/** The anchor a chain names and the proof subject the face reads under there. */
export function sessionAnchorOf(chain: SessionOwnChain): { readonly kind: "nexus" | "place"; readonly subject: string } {
  return "scope" in chain
    ? { kind: "nexus", subject: faceProofSubjectRef(chain.scope as never) }
    : { kind: "place", subject: placeProofSubjectRef(chain.place as never) };
}

/** One session's lift, ready for `islandLiftStack`: the lift itself, and the booking its session places. */
export interface BrowserSessionLift {
  /** What `islandLiftStack` seats: the face, the book's door, and the drop the lock runs once. */
  readonly lift: IslandLift;
  readonly book: SessionSignBook;
  /** The face's proof subject at the session's anchor: the sealed rest maps the face's bags under it. */
  readonly subject: string;
  /** The worn face's session as the book holds it (no `face`: the door reads the worn face's chain for it). */
  readonly booked: BookedSession;
  /** Book one call a session placed, by its request id and verb: the worn face's own by default, or a lit sibling's
   *  (its `face` names the sibling's bare atom key, and the door reads that sibling's own chain). The release drops that
   *  booking. After the lock it books nothing. */
  hold(requestId: string, verb: string, session?: BookedSession): () => void;
}

/**
 * Build one unlocked session's lift: a book over the session, its door, and the drop that refuses every later read
 * and drops the session's signer once. Seating and taking back stay the lift stack's alone.
 */
export function browserSessionLift(session: BrowserUnlockedSession, opts: {
  /** EACH HAT ITS OWN CHAIN: a lit sibling's own chain by its bare atom key, or null where that face stands shut. Absent,
   *  the door answers the worn face alone. */
  readonly siblingChain?: (face: string) => SessionOwnChain | null;
} = {}): BrowserSessionLift {
  // THE WORN-LOCK JOINT (named, uncured): this one book serves every lit face, the worn face's and each sibling's, and the
  // worn lift owns it. A keeper close of the worn face drops the lift, so the door answers no chain, a sibling's among them,
  // and sibling sealing stops until the next lift stands, though each sibling's own key stays open.
  const book = new SessionSignBook();
  const { signer, chain } = session;
  const { kind, subject } = sessionAnchorOf(chain);
  let dropped = false;
  const booked: BookedSession = { signer, anchor: { kind }, subject };
  const lift: IslandLift = {
    face: subject,
    sessionSign: book.door((face) => (dropped ? null : face === null ? chain : opts.siblingChain?.(face) ?? null)),
    drop: () => {
      if (dropped) return;
      dropped = true;
      (signer as { drop?: () => void }).drop?.();
    },
  };
  return {
    lift, book, subject, booked,
    hold: (requestId, verb, by = booked) => (dropped ? () => {} : book.hold(requestId, verb, by)),
  };
}
