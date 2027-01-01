/**
 * share-seat — one bag's grant between two faces: the owner's hive seats the grantee's circle on every lock of the bag's document.
 *
 * THE HIVE KEEPS THE ONLY LIST. A grant seats a circle, so every device of the grantee's face reads, and a device that joins
 * later reads too. A reader takes `read` and a writer `edit`: neither seats anybody else, so the owner alone gives a bag away.
 *
 * A REPLAY MOVES NOTHING (`fresh` false). A writer the entry now names a reader loses the pen and keeps its reading.
 *
 * TAKING A GRANT BACK ends the circle's seat on each lock and keeps every other seat; the grantee's hive hears of it where it
 * stands lit here. A guest another device seated too sits on, and the hive refuses that ending by name. What the grantee already read stays read: an ended seat closes the words written after it.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/layer-seats
 */
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { bareId } from "./bare-id.js";
import type { HiveDoor } from "./hive-port.js";
import { seatsToGive } from "./seats-to-give.js";

type OwnerDoor = Pick<HiveDoor, "id" | "card" | "meet" | "eventsFor" | "hear" | "seat" | "unseat" | "seats" | "locks" | "holds" | "begins">;
type GranteeDoor = Pick<HiveDoor, "id" | "card" | "meet" | "eventsFor" | "hear" | "handed">;

export interface SharedSeat {
  /** The bag's one document, as the owner's catalog names it. */
  readonly url: string;
  readonly owner: { readonly circle: string; readonly door: OwnerDoor };
  readonly grantee: { readonly circle: string; readonly door: GranteeDoor };
}

const documentOf = (url: string): string => {
  const id = documentIdOfUrl(url);
  if (!id) throw new Error(`share-store-malformed: "${url}" names no document`);
  return id;
};
/** Everyone else seated on a lock by a seat the owner gave: ending one seat ends the seats it gave, so each of these gets named to stay. */
const staying = (held: ReadonlyMap<string, string>, owner: string, leaving: string): string[] =>
  [...held].filter(([who, power]) => power !== "admin" && who !== owner && who !== leaving).map(([who]) => who);

/** A guest who sits on by another device's word: the owner's card alone ends that seat (`circle-founding` `endGuest`), on each of `locks`. */
export class SeatNeedsCard extends Error {
  constructor(readonly circle: string, readonly locks: readonly string[], cause: unknown) {
    super("seat-held-by-another: another device seated this guest, so this one cannot end the seat; your card can", { cause });
  }
}
/** How a hive says the seat answers to another hand: another device's word holds it, or this device gave it none (`Hive.unseat`). The message alone crosses a vessel's port. */
const answersElsewhere = (error: unknown): boolean => error instanceof Error && error.message.startsWith("seat-held-by-another");
/** End one seat from this device. Any other fault goes through as it came: nobody gets asked for a card over a busy hive. Where the hive refuses and the guest still sits, the seat answers to the card, and this gives back the refusal. `stays` names the seat a writer turned reader keeps: where another device's word already holds exactly that, nothing waits. */
export async function endSeatHere(door: Pick<OwnerDoor, "unseat" | "seats">, lock: string, circle: string, keeping: readonly string[], stays?: "read"): Promise<{ readonly held: unknown } | null> {
  try { await door.unseat(lock, circle, [...keeping]); return null; }
  catch (error) {
    const power = answersElsewhere(error) ? (await door.seats(lock)).get(circle) : undefined;
    if (power === undefined) throw error;
    return power === stays ? null : { held: error };
  }
}

/**
 * Seat a circle the owner's hive already knows, each lock with its own right. Answers whether any seat moved.
 *
 * `vouch` adds this device's own seat where another device's holds the guest: a seat falls with the one that gave it, so a guest this device
 * names outlasts that other device.
 */
export async function seatOnLocks(door: Pick<OwnerDoor, "id" | "seat" | "unseat" | "seats">, seats: ReadonlyMap<string, "read" | "edit">, circle: string, vouch = false): Promise<boolean> {
  let fresh = false;
  for (const [lock, access] of seats) {
    const held = await door.seats(lock), power = held.get(circle);
    if (power === access && !(vouch && power !== undefined)) continue;
    if (power !== undefined && power !== access && access === "read") {
      const stopped = await endSeatHere(door, lock, circle, staying(held, door.id, circle), "read");
      if (stopped) throw new SeatNeedsCard(circle, [lock], stopped.held);
    }
    await door.seat(lock, circle, access);
    fresh = true;
  }
  return fresh;
}
/** End a circle's seat on each lock, keeping every other seat. Answers whether a seat ended; a seat only the card ends speaks once every other lock got its turn. `stays`: the guest keeps reading, so a seat that already stands so stays as it stands. */
export async function unseatOnLocks(door: Pick<OwnerDoor, "id" | "unseat" | "seats">, locks: readonly string[], circle: string, stays?: "read"): Promise<boolean> {
  let ended = false, cause: unknown;
  const stuck: string[] = [];
  for (const lock of locks) {
    const held = await door.seats(lock);
    if (!held.has(circle) || held.get(circle) === stays) continue;
    const stopped = await endSeatHere(door, lock, circle, staying(held, door.id, circle), stays);
    if (stopped) { stuck.push(lock); cause = stopped.held; } else if (!stays || !(await door.seats(lock)).has(circle)) ended = true;
  }
  if (stuck.length > 0) throw new SeatNeedsCard(circle, stuck, cause);
  return ended;
}

/** Seat the grantee's circle on the bag. Answers whether any seat moved, and the locks the grant handed over; `gone` where another device ended that seat (`seats-to-give`), so nothing moved. */
export async function seatGrantee({ url, owner, grantee, access, landed, vouch }: SharedSeat & { readonly access: "read" | "edit"; readonly vouch?: boolean; readonly landed?: ReadonlyMap<string, "read" | "edit"> }): Promise<{ readonly fresh: boolean; readonly locks: readonly string[]; readonly gone?: true }> {
  const documentId = documentOf(url), circle = bareId(grantee.circle);
  if (!(await owner.door.holds(documentId))) await owner.door.begins(documentId);
  const locks = await owner.door.locks(documentId);
  await grantee.door.meet(await owner.door.card()); await owner.door.meet(await grantee.door.card());
  await owner.door.hear(await grantee.door.eventsFor(grantee.door.id));
  const seats = seatsToGive(await Promise.all(locks.map(async (lock) => ({ lock, held: await owner.door.seats(lock) }))), circle, access, landed);
  const fresh = seats !== null && await seatOnLocks(owner.door, seats, circle, vouch);
  await grantee.door.hear(await owner.door.eventsFor(grantee.door.id));
  if (seats === null) return { fresh, locks, gone: true };
  await grantee.door.handed(documentId, locks);
  return { fresh, locks };
}

/** End the grantee circle's seat on the bag, or its pen alone where it `stays` a reader. Answers whether a seat ended. */
export async function unseatGrantee({ url, owner, grantee, stays }: SharedSeat & { readonly stays?: "read" }): Promise<boolean> {
  const documentId = documentOf(url), circle = bareId(grantee.circle);
  if (!(await owner.door.holds(documentId))) return false;
  const ended = await unseatOnLocks(owner.door, await owner.door.locks(documentId), circle, stays);
  await grantee.door.meet(await owner.door.card());
  await grantee.door.hear(await owner.door.eventsFor(grantee.door.id));
  return ended;
}
