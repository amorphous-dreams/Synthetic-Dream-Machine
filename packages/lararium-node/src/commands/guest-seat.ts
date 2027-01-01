/**
 * guest-seat: the person's card ends one guest's seat on a wiki or a bag, whichever device of the face gave it.
 *
 * A DEVICE ENDS THE SEATS IT GAVE, AND NO OTHER. A landing names each seat it could not end, with the locks it stands on
 * (`share-apply` `cardEnds`); the circle's own key, woken by the card, ends it there (`circle-founding` `endGuest`). The card's two
 * keys reach this act behind a one-use ticket and zero-fill as it settles, as they do where a lost device leaves (`edge-devices`).
 *
 * THE ACT ITSELF STANDS IN `@lararium/keyhive/circle-by-card`, for any vessel. This door reads the face and its home, and speaks the
 * refusals. A device that sleeps through the end goes on sealing to the guest until it links.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/layer-seats
 */
import type { Repo } from "@automerge/automerge-repo";
import { CircleShut, endGuestByCard } from "@lararium/keyhive/circle-by-card";
import { spendWardCard, wardCardOf, type WardCredential } from "../ward-credential.js";
import { EdgeDeviceError, standing } from "./edge-devices.js";
import type { WornFleet } from "./edge-seats.js";

const KEY = /^[0-9a-f]{64}$/;

export interface GuestSeatEnded { readonly did: "ended" | "already-ended"; /** How many others the guest's seat had let in, and who left with it. */ readonly went: number; /** Whether another device of this face has yet to hear. */ readonly others: boolean }

export async function runEndGuestSeat(at: { readonly repo: Repo; readonly face?: number; readonly worn?: WornFleet; readonly guest: string; readonly locks: readonly string[]; readonly ward?: WardCredential }): Promise<GuestSeatEnded> {
  try {
    const { guest, locks } = at;
    if (!KEY.test(guest) || locks.length === 0 || !locks.every((lock) => KEY.test(lock))) throw new EdgeDeviceError("this ask names no guest and no lock, so nothing changed.");
    const s = await standing(at), others = [...s.seats].some((key) => key !== s.here);
    const seed = (): Uint8Array => {
      const card = wardCardOf(at.ward);
      if (!card) throw new EdgeDeviceError("only the face's recovery card ends a seat another device gave, and none came with this ask; nothing changed.");
      return card.circleSeed;
    };
    const ended = await endGuestByCard({ repo: at.repo, group: s.group, anchored: s.anchors.circle, home: s.home }, seed, guest, locks);
    return ended ? { did: "ended", went: ended.went, others } : { did: "already-ended", went: 0, others };
  } catch (error) {
    if (!(error instanceof CircleShut)) throw error;
    if (error.cause instanceof EdgeDeviceError) throw error.cause;
    throw new EdgeDeviceError(error.reason === "circle-not-here"
      ? "this device holds no copy of the face's circle key, so the card has nothing to wake here. Run this on another device of the face."
      : `the card ended nothing, so the seat still stands: ${error.message}`);
  } finally { spendWardCard(at.ward); }
}
