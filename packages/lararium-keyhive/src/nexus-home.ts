/**
 * nexus-home: the home a face keeps at a Nexus another hearth founded, and the seats two people give each other there.
 *
 * A FACE SHOWS EACH NEXUS A KEY OF ITS OWN. Its first home answers its own devices and its own Nexus. At another person's Nexus it
 * keeps a second home: a hive on its own seed, a circle of its own, its own rests and its own links. Nothing one of the two gates
 * holds names the other home. The seed grows one way out of the device's own seed and the Nexus's name, so nobody backs up a second
 * secret.
 *
 * THE CIRCLE GROWS ITS COLD KEY FROM THE SAME SEED. The device that founded the circle can wake that key again and end a seat.
 *
 * TWO PEOPLE SEAT EACH OTHER BY HAND, ONCE. The guest hands over a card: the circle, the device's card and the records that say who
 * sits in it. The keeper seats that circle on the Nexus's register and hands back an admission: the keeper's circle, the register's
 * locks and the records the guest's hive opens it with. The guest trusts those locks before the register opens, so nobody begins a
 * second register under a lock the keeper never seated.
 *
 * THE REGISTER SEATS WHOEVER READS HERE. Every circle seated on the register vouches for the locks of this Nexus's books, and a dial
 * from this home seeks the devices of those circles.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/nexus-home
 */
import { addressOfDocument } from "@lararium/mesh/automerge-repo";
import { base64UrlDecode, base64UrlEncode, utf8Bytes } from "@lararium/mesh/crypto";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import type { LinkHome } from "@lararium/mesh/gate-link";
import { nexusCircleSeed } from "@lararium/mesh/hive-rest";
import { Hive, type HiveRest } from "./hive.js";
import { seatGrantee, seatOnLocks, unseatOnLocks, type SharedSeat } from "./share-seat.js";
import type { LitHome } from "./vessel-hives.js";

/** Found this home's circle: its cold key wakes, seats this device and closes. */
export async function foundNexusCircle(homeSeed: Uint8Array, hive: Hive): Promise<string> {
  const nowhere: HiveRest = { read: async () => null, swap: async () => {} };
  const cold = await Hive.open({ seed: async () => nexusCircleSeed(homeSeed), rest: nowhere });
  try {
    await cold.meet(await hive.card()); await hive.meet(await cold.card());
    const circle = await cold.circleBorn(hive.id);
    await hive.hear(await cold.eventsFor(hive.id));
    return circle;
  } finally { await cold.close(); }
}

/** The circle somebody named never seated this home: another face founded it, or this device lost the rest that knew it. */
export class NexusCircleUnknown extends Error {
  constructor(nexus: string) { super(`nexus-circle-unknown: this face's home at ${nexus} never sat in the circle named for it`); this.name = "NexusCircleUnknown"; }
}

/** What a guest hands the keeper of a register. */
export interface NexusCard { readonly circle: string; readonly card: Uint8Array; readonly records: readonly Uint8Array[] }
/** What the keeper hands back. */
export interface NexusAdmission { readonly circle: string; readonly locks: readonly string[]; readonly records: readonly Uint8Array[] }

const HEX = /^[0-9a-f]{64}$/;
const isList = (value: unknown): value is string[] => Array.isArray(value) && value.every((one) => typeof one === "string");
const carried = (parts: object): string => base64UrlEncode(utf8Bytes(JSON.stringify(parts)));
const opened = (text: string): Record<string, unknown> | null => {
  try { const read: unknown = JSON.parse(new TextDecoder().decode(base64UrlDecode(text))); return typeof read === "object" && read !== null ? read as Record<string, unknown> : null; } catch { return null; }
};
export const nexusCardText = ({ circle, card, records }: NexusCard): string => carried({ circle, card: base64UrlEncode(card), records: records.map(base64UrlEncode) });
export function readNexusCard(text: string): NexusCard | null {
  const { circle, card, records } = opened(text) ?? {};
  return typeof circle === "string" && HEX.test(circle) && typeof card === "string" && isList(records) ? { circle, card: base64UrlDecode(card), records: records.map(base64UrlDecode) } : null;
}
export const nexusAdmissionText = ({ circle, locks, records }: NexusAdmission): string => carried({ circle, locks, records: records.map(base64UrlEncode) });
export function readNexusAdmission(text: string): NexusAdmission | null {
  const { circle, locks, records } = opened(text) ?? {};
  return typeof circle === "string" && HEX.test(circle) && isList(locks) && locks.every((lock) => HEX.test(lock)) && isList(records) ? { circle, locks, records: records.map(base64UrlDecode) } : null;
}

/** A face's home at one Nexus. */
export interface HomeAbroad extends LitHome {
  /** The home's own key, which names where it rests and what its link proves. */
  readonly key: string;
  readonly nexus: string;
  readonly circle: string;
  /** The home as its dial reads it, with that Nexus's boards beside it and no other's. */
  readonly link: LinkHome;
  card(): Promise<NexusCard>;
  /** The keeper seated this home's circle on the register. Said again at each start. */
  admitted(register: string, admission: NexusAdmission): Promise<void>;
  /** The devices of every circle seated on the register: whom the dial seeks. */
  seeks(): Promise<readonly string[]>;
}

/** The register's circles, as one hive reads them: every group seated on a lock, with who sits in it. */
export async function registerCircles(hive: Pick<Hive, "seats">, locks: Iterable<string>): Promise<ReadonlyMap<string, readonly string[]>> {
  const out = new Map<string, readonly string[]>();
  for (const lock of locks) for (const who of (await hive.seats(lock).catch(() => new Map<string, unknown>())).keys()) {
    if (out.has(who)) continue;
    const seats = await hive.seats(who).catch(() => null);   // a device seated alone names no circle
    if (seats) out.set(who, [...seats.keys()]);
  }
  return out;
}

/** The parts of a Nexus home that read its hive; `locks` fills as the admission arrives. */
export function nexusHomeOver({ hive, backend }: LitHome, circle: string, locks: Set<string>, begins: (documentId: string) => Promise<void>): Pick<HomeAbroad, "card" | "admitted" | "seeks"> {
  return {
    card: async () => ({ circle, card: await hive.card(), records: await hive.eventsFor(hive.id) }),
    admitted: async (register, admission) => {
      const id = documentIdOfUrl(register);
      if (!id) throw new Error(`nexus-register-malformed: "${register}" names no document`);
      for (const lock of admission.locks) locks.add(lock);
      await hive.hear(admission.records);
      await backend.handed(addressOfDocument(id), admission.locks);
      await begins(id);
    },
    seeks: async () => [...new Set([...(await registerCircles(hive, locks)).values()].flat())].filter((one) => one !== hive.id),
  };
}

/** The home of whoever keeps a register, with the circle its stores belong to. */
export interface KeeperHome extends Pick<LitHome, "hive" | "backend"> { readonly circle: string; begins(documentId: string): Promise<void> }

const doorOf = ({ hive, backend, begins }: KeeperHome): SharedSeat["owner"]["door"] => ({
  id: hive.id, card: () => hive.card(), meet: (card) => hive.meet(card), eventsFor: (who) => hive.eventsFor(who), hear: (events) => hive.hear(events),
  seat: (on, who, power) => hive.seat(on, who, power), unseat: (on, who, keeping) => hive.unseat(on, who, keeping), seats: (on) => hive.seats(on),
  locks: (id) => backend.locks(addressOfDocument(id)), holds: (id) => backend.holds(addressOfDocument(id)), begins,
});

/** Seat a guest on the register from the card they handed over. A guest writes there: a hand asks to keep a book in its own words. */
export async function admitGuest(keeper: KeeperHome, register: string, guest: NexusCard): Promise<NexusAdmission> {
  const id = await keeper.hive.meet(guest.card);
  let records: readonly Uint8Array[] = [];
  const { locks } = await seatGrantee({
    url: register, access: "edit", owner: { circle: keeper.circle, door: doorOf(keeper) },
    grantee: { circle: guest.circle, door: { id, card: async () => guest.card, meet: async () => id, eventsFor: async () => [...guest.records], hear: async (events) => { records = events; return 0; }, handed: async () => {} } },
  });
  await keeper.backend.news();
  return { circle: keeper.circle, locks, records };
}

/** One book on the register: its document, and the circles whose hands keep it. */
export interface KeptBook { readonly url: string; readonly writers: ReadonlySet<string> }
/**
 * Seat each member's circle on every book this keeper's circle holds, `edit` for a book's own keepers and `read` for the rest, and end
 * the seats of `gone`. It reads what stands and says only what differs, so any run may follow any other.
 */
export async function seatMembers(keeper: KeeperHome, register: string, books: readonly KeptBook[], members: Iterable<string>, gone: Iterable<string>): Promise<boolean> {
  const door = doorOf(keeper), here = [...new Set(members)].filter((circle) => circle !== keeper.circle), left = [...new Set(gone)].filter((circle) => circle !== keeper.circle && !here.includes(circle));
  let moved = false;
  const held = async (url: string): Promise<readonly string[]> => {
    const id = documentIdOfUrl(url);
    if (!id || !await door.holds(id)) return [];
    const mine: string[] = [];
    for (const lock of await door.locks(id)) if ((await door.seats(lock)).get(keeper.circle) === "admin") mine.push(lock);
    return mine;
  };
  for (const { url, writers } of books) {
    const locks = await held(url);
    for (const circle of here) if (await keeper.hive.knows(circle)) moved = await seatOnLocks(door, locks, circle, writers.has(circle) ? "edit" : "read") || moved;
    for (const circle of left) moved = await unseatOnLocks(door, locks, circle) || moved;
  }
  const locks = left.length > 0 ? await held(register) : [];
  for (const circle of left) moved = await unseatOnLocks(door, locks, circle) || moved;
  if (moved) await keeper.backend.news();
  return moved;
}
