/**
 * guest-seat: the person's card ends one guest's seat on a wiki or a bag, whichever device of the face gave it.
 *
 * A DEVICE ENDS THE SEATS IT GAVE, AND NO OTHER. A landing names each seat it could not end, with the locks it stands on
 * (`share-apply` `cardEnds`); the circle's own key, woken by the card, ends it there (`circle-founding` `endGuest`). The card's two
 * keys reach this act behind a one-use ticket and zero-fill as it settles, as they do where a lost device leaves (`edge-devices`).
 *
 * THREE STEPS, EACH SAFE TO RUN TWICE: the key wakes, ends the seat and closes; the closed key rests in the face's record; this
 * device's hive hears the end and passes it on. A device that sleeps through it goes on sealing to the guest until it links.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/layer-seats
 */
import type { Repo } from "@automerge/automerge-repo";
import { endGuest, type GuestEnded } from "@lararium/keyhive";
import { closedCirclesOf, keepClosedCircle } from "@lararium/mesh/face-devices-record";
import { base64ToBytes, bytesToBase64 } from "@lararium/mesh/keeper-wire";
import { spendWardCard, wardCardOf, type WardCredential } from "../ward-credential.js";
import { EdgeDeviceError, standing } from "./edge-devices.js";
import type { WornFleet } from "./edge-seats.js";

const KEY = /^[0-9a-f]{64}$/;

export interface GuestSeatEnded { readonly did: "ended" | "already-ended"; /** How many others the guest's seat had let in, and who left with it. */ readonly went: number; /** Whether another device of this face has yet to hear. */ readonly others: boolean }

export async function runEndGuestSeat(at: { readonly repo: Repo; readonly face?: number; readonly worn?: WornFleet; readonly guest: string; readonly locks: readonly string[]; readonly ward?: WardCredential }): Promise<GuestSeatEnded> {
  try {
    const { guest, locks } = at;
    if (!KEY.test(guest) || locks.length === 0 || !locks.every((lock) => KEY.test(lock))) throw new EdgeDeviceError("this ask names no guest and no lock, so nothing changed.");
    const s = await standing(at), { hive, backend } = s.home;
    const sits = async (): Promise<boolean> => (await Promise.all(locks.map((lock) => hive.seats(lock)))).some((seats) => seats.has(guest));
    const others = [...s.seats].some((key) => key !== s.here);
    if (!await sits()) return { did: "already-ended", went: 0, others };
    const card = wardCardOf(at.ward);
    if (!card) throw new EdgeDeviceError("only the face's recovery card ends a seat another device gave, and none came with this ask; nothing changed.");
    const files = await closedCirclesOf(at.repo, s.group, s.anchors.circle);
    if (files.length === 0) throw new EdgeDeviceError("this device holds no copy of the face's circle key, so the card has nothing to wake here. Run this on another device of the face.");
    const missed = await hive.eventsFor(files[0]!.key);
    let ended: GuestEnded | null = null, fault: unknown;
    for (const file of files) {
      try { ended = await endGuest(card.circleSeed, { key: file.key, archive: base64ToBytes(file.archive), missed }, s.group, locks, guest); break; }
      catch (error) { fault = error; }
    }
    if (ended === null) throw new EdgeDeviceError(`the card ended nothing, so the seat still stands: ${fault instanceof Error ? fault.message : String(fault)}`);
    await keepClosedCircle(at.repo, s.group, { key: ended.closed.key, archive: bytesToBase64(ended.closed.archive) });
    await hive.hear([...ended.news.values()].flat());
    if (await sits()) throw new EdgeDeviceError("the end did not land on this device. Run the same line again.");
    await backend.news();
    return { did: "ended", went: ended.went.length, others };
  } finally { spendWardCard(at.ward); }
}
