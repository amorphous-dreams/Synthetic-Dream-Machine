/**
 * share-seat — one bag's grant between two faces: the owner's hive seats the grantee's circle on every lock of the bag's document.
 *
 * THE HIVE KEEPS THE ONLY LIST. A grant seats a circle, so every device of the grantee's face reads, and a device that joins
 * later reads too. A reader takes `read` and a writer `edit`: neither seats anybody else, so the owner alone gives a bag away.
 *
 * A REPLAY MOVES NOTHING (`fresh` false). A writer the entry now names a reader loses the pen and keeps its reading.
 *
 * TAKING A GRANT BACK ends the circle's seat on each lock and keeps every other seat; the grantee's hive hears of it where it
 * stands lit here. What the grantee already read stays read: an ended seat closes the words written after it.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/layer-seats
 */
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { bareId } from "./bare-id.js";
import type { HiveDoor } from "./hive-port.js";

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

/** Seat a circle the owner's hive already knows on each lock. Answers whether any seat moved. */
export async function seatOnLocks(door: Pick<OwnerDoor, "id" | "seat" | "unseat" | "seats">, locks: readonly string[], circle: string, access: "read" | "edit"): Promise<boolean> {
  let fresh = false;
  for (const lock of locks) {
    const held = await door.seats(lock), power = held.get(circle);
    if (power === access) continue;
    if (power !== undefined && access === "read") await door.unseat(lock, circle, staying(held, door.id, circle));
    await door.seat(lock, circle, access);
    fresh = true;
  }
  return fresh;
}
/** End a circle's seat on each lock, keeping every other seat. Answers whether a seat ended. */
export async function unseatOnLocks(door: Pick<OwnerDoor, "id" | "unseat" | "seats">, locks: readonly string[], circle: string): Promise<boolean> {
  let ended = false;
  for (const lock of locks) {
    const held = await door.seats(lock);
    if (!held.has(circle)) continue;
    await door.unseat(lock, circle, staying(held, door.id, circle));
    ended = true;
  }
  return ended;
}

/** Seat the grantee's circle on the bag. Answers whether any seat moved, and the locks the grant handed over. */
export async function seatGrantee({ url, owner, grantee, access }: SharedSeat & { readonly access: "read" | "edit" }): Promise<{ readonly fresh: boolean; readonly locks: readonly string[] }> {
  const documentId = documentOf(url), circle = bareId(grantee.circle);
  if (!(await owner.door.holds(documentId))) await owner.door.begins(documentId);
  const locks = await owner.door.locks(documentId);
  await grantee.door.meet(await owner.door.card()); await owner.door.meet(await grantee.door.card());
  await owner.door.hear(await grantee.door.eventsFor(grantee.door.id));
  const fresh = await seatOnLocks(owner.door, locks, circle, access);
  await grantee.door.hear(await owner.door.eventsFor(grantee.door.id));
  await grantee.door.handed(documentId, locks);
  return { fresh, locks };
}

/** What the grantee's circle may do on the bag, by the owner's own hive: its right on the first lock that seats it, or null. */
export async function granteeSits({ url, owner, grantee }: SharedSeat): Promise<"read" | "edit" | null> {
  const documentId = documentOf(url), circle = bareId(grantee.circle);
  if (!(await owner.door.holds(documentId))) return null;
  for (const lock of await owner.door.locks(documentId)) { const power = (await owner.door.seats(lock)).get(circle); if (power !== undefined) return power === "read" ? "read" : "edit"; }
  return null;
}

/** End the grantee circle's seat on the bag. Answers whether a seat ended. */
export async function unseatGrantee({ url, owner, grantee }: SharedSeat): Promise<boolean> {
  const documentId = documentOf(url), circle = bareId(grantee.circle);
  if (!(await owner.door.holds(documentId))) return false;
  const ended = await unseatOnLocks(owner.door, await owner.door.locks(documentId), circle);
  await grantee.door.meet(await owner.door.card());
  await grantee.door.hear(await owner.door.eventsFor(grantee.door.id));
  return ended;
}
