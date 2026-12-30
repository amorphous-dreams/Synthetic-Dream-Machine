/**
 * nexus-home: the home a face keeps at a Nexus another hearth founded, and the seats two people give each other there.
 *
 * A FACE SHOWS EACH NEXUS A KEY OF ITS OWN. Its first home answers its own devices and its own Nexus. At another person's Nexus it
 * keeps a second home: a hive on its own seed, a circle of its own, its own rests and its own links. Nothing one of the two gates
 * holds names the other home. The seed grows one way out of the device's own seed and the Nexus's name, so nobody backs up a second
 * secret.
 *
 * THE CIRCLE'S COLD KEY COMES BY CHANCE AND STAYS WITH NO DEVICE. The founding hands it back once, and whoever asked closes it to
 * the face's card (`face-abroad`). It wakes for two acts: to end a lost device's seat, and to seat a new device where no other
 * answers. A device of the circle seats the next one by itself.
 *
 * TWO PEOPLE SEAT EACH OTHER BY HAND, ONCE. The guest hands over a card: the circle, the device's card and the records that say who
 * sits in it. The keeper seats that circle on the Nexus's register and hands back an admission: the keeper's circle, the register's
 * locks and the records the guest's hive opens it with. The guest trusts those locks before the register opens, so nobody begins a
 * second register under a lock the keeper never seated.
 *
 * SEVERAL HEARTHS MAY KEEP ONE REGISTER. Two that founded a Nexus together each lay a lock of their own on it and seat whoever joins
 * there. Each hearth also keeps the seats of the books it made, whoever founded the Nexus. One act serves them all (`seatMembers`).
 *
 * THE REGISTER SEATS WHOEVER READS HERE. Every circle seated on the register vouches for the locks of this Nexus's books, and a dial
 * from this home seeks the devices of those circles.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/nexus-home
 */
import { addressOfDocument, type Repo } from "@lararium/mesh/automerge-repo";
import { base64UrlDecode, base64UrlEncode, utf8Bytes } from "@lararium/mesh/crypto";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import type { LinkHome } from "@lararium/mesh/gate-link";
import { Hive } from "./hive.js";
import { seatGrantee, seatOnLocks, unseatOnLocks, type SharedSeat } from "./share-seat.js";
import type { LitHome } from "./vessel-hives.js";

/** A circle's cold key as its last act left it: the seed that wakes it, and the archive it closed on, sealed under that seed. */
export interface ColdCircle { readonly key: string; readonly seed: Uint8Array; readonly archive: Uint8Array }

/** Wake a cold key for one act and close it again. The caller zero-fills the seed. */
async function wake<T>(seed: Uint8Array, archive: Uint8Array | null, act: (cold: Hive) => Promise<T>): Promise<{ readonly did: T; readonly closed: ColdCircle }> {
  let held = archive;
  const cold = await Hive.open({ seed: async () => seed.slice(), rest: { read: async () => held, swap: async (next) => { held = next; } } });
  try { const did = await act(cold); return { did, closed: { key: cold.id, seed, archive: held! } }; } finally { await cold.close(); }
}

/** Found this home's circle: a cold key drawn by chance wakes, seats this device and closes. The caller zero-fills the seed. */
export async function foundNexusCircle(hive: Hive): Promise<{ readonly circle: string; readonly cold: ColdCircle }> {
  const { did, closed } = await wake(crypto.getRandomValues(new Uint8Array(32)), null, async (cold) => {
    await cold.meet(await hive.card()); await hive.meet(await cold.card());
    const circle = await cold.circleBorn(hive.id);
    await hive.hear(await cold.eventsFor(hive.id));
    return circle;
  });
  return { circle: did, cold: closed };
}

type AtColdCircle = { readonly cold: ColdCircle; readonly circle: string; /** What the key missed since it closed. */ readonly missed: readonly Uint8Array[] };
/** Seat a device by the cold key alone, where no other device of the circle answers; the events seat it. */
export async function seatByCold({ cold: { seed, archive }, circle, missed }: AtColdCircle, card: Uint8Array): Promise<{ readonly events: readonly Uint8Array[]; readonly closed: ColdCircle }> {
  const { did, closed } = await wake(seed, archive, async (cold) => {
    await cold.hear(missed);
    const home = await cold.meet(card);
    if (!(await cold.seats(circle)).has(home)) await cold.seat(circle, home, "edit");
    return cold.eventsFor(home);
  });
  return { events: did, closed };
}
/** End one home's seat by the cold key. Whoever it invited stays. `news` holds what each home that stays needs to hear. */
export async function unseatByCold({ cold: { seed, archive }, circle, missed }: AtColdCircle, lost: string): Promise<{ readonly news: ReadonlyMap<string, readonly Uint8Array[]>; readonly closed: ColdCircle }> {
  const { did, closed } = await wake(seed, archive, async (cold) => {
    await cold.hear(missed);
    const stays = [...(await cold.seats(circle)).keys()].filter((who) => who !== lost && who !== cold.id), news = new Map<string, readonly Uint8Array[]>();
    if ((await cold.seats(circle)).has(lost)) await cold.unseat(circle, lost, stays);
    for (const who of stays) news.set(who, await cold.eventsFor(who));
    return news;
  });
  return { news: did, closed };
}

/** The circles among `named` this hive sits in, in the order named. */
export async function circlesSat(hive: Hive, named: Iterable<string>): Promise<readonly string[]> {
  const out: string[] = [];
  for (const circle of named) if (await hive.knows(circle) && (await hive.seats(circle)).has(hive.id)) out.push(circle);
  return out;
}

/** This home sits in no circle of its face there yet: another device of the face seats it, or its person accepts here. */
export class NexusSeatWaits extends Error {
  constructor(nexus: string) { super(`nexus-seat-waits: this device's home at ${nexus} waits for a seat from another device of the face`); this.name = "NexusSeatWaits"; }
}

/** What a home says of itself: its circle, this device's card, and the records behind them. */
export interface NexusCard { readonly circle: string; readonly card: Uint8Array; readonly records: readonly Uint8Array[] }
/** What a guest hands the keeper of a register: the card, and the guest's own key signing for its circle (`realm-members`). */
export interface SignedCard extends NexusCard { readonly sig: string }
/** What the keeper hands back. */
export interface NexusAdmission { readonly circle: string; readonly locks: readonly string[]; readonly records: readonly Uint8Array[] }

const HEX = /^[0-9a-f]{64}$/;
const isList = (value: unknown): value is string[] => Array.isArray(value) && value.every((one) => typeof one === "string");
const carried = (parts: object): string => base64UrlEncode(utf8Bytes(JSON.stringify(parts)));
const opened = (text: string): Record<string, unknown> | null => {
  try { const read: unknown = JSON.parse(new TextDecoder().decode(base64UrlDecode(text))); return typeof read === "object" && read !== null ? read as Record<string, unknown> : null; } catch { return null; }
};
export const nexusCardText = ({ circle, card, records, sig }: SignedCard): string => carried({ circle, card: base64UrlEncode(card), records: records.map(base64UrlEncode), sig });
/** A card off its text, or null where it reads torn or carries no signature. Shape only: `cardOfKey` judges the signature. */
export function readNexusCard(text: string): SignedCard | null {
  const { circle, card, records, sig } = opened(text) ?? {};
  return typeof circle === "string" && HEX.test(circle) && typeof card === "string" && isList(records) && typeof sig === "string" ? { circle, card: base64UrlDecode(card), records: records.map(base64UrlDecode), sig } : null;
}
export const nexusAdmissionText = ({ circle, locks, records }: NexusAdmission): string => carried({ circle, locks, records: records.map(base64UrlEncode) });
export function readNexusAdmission(text: string): NexusAdmission | null {
  const { circle, locks, records } = opened(text) ?? {};
  return typeof circle === "string" && HEX.test(circle) && isList(locks) && locks.every((lock) => HEX.test(lock)) && isList(records) ? { circle, locks, records: records.map(base64UrlDecode) } : null;
}

/** A face's home at one Nexus. */
export interface HomeAbroad extends LitHome, KeeperHome {
  /** The home's own key, which names where it rests and what its link proves. */
  readonly key: string;
  readonly nexus: string;
  readonly circle: string;
  /** The home as its dial reads it. It carries that Nexus's boards out of its own store, and no other's. */
  readonly link: LinkHome;
  /** This home's documents, opened here alone: the register, the books and the boards as this face took them in, each written by a writer no other face shares. */
  readonly repo: Repo;
  /** Rest what its Repo still holds and end it, ahead of the home's own close. A word that finds no rest gets named. */
  rest(): Promise<void>;
  /** Whether this home keeps that document: a board of its Nexus, the register, or a book somebody shares there. */
  names(documentId: string): boolean;
  /**
   * Share a book here. THIS HOME KEEPS ITS ONE COPY FROM THEN ON: what the face's first home holds of it moves here, sealed again under a lock
   * of this home's, and so does whatever still arrives there. Nothing flows back, and the copy at home stays on disk. A lock made at home would
   * show this Nexus the key the face wears everywhere else. `bookMayMove` says beforehand who would lose their reach.
   * Answers whether the face began the book at home.
   */
  shares(url: string): Promise<boolean>;
  card(): Promise<NexusCard>;
  /** This home keeps the register too, under a lock its own circle holds, and answers once that lock stands. */
  keepsRegister(register: string): Promise<void>;
  /** The keeper seated this home's circle on the register. Said again at each start. */
  admitted(register: string, admission: NexusAdmission): Promise<void>;
  /** The circle that seated this home on the register, once an admission named it. */
  seatedBy(): string | null;
  /** Resolves once this device holds a key to the register. A seat a sibling gave while the keeper answered brings the key a step later. */
  readonly opens: Promise<void>;
  /** The devices of every circle seated on the register: whom the dial seeks. */
  seeks(): Promise<readonly string[]>;
  /** The face's other devices here, by the homes they keep. */
  siblings(): Promise<readonly string[]>;
  /** Wait for a document of this Nexus here, and hold it for the siblings that link through this home, whether or not anybody opens it. */
  keeps(url: string): Promise<void>;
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

const registerId = (register: string): string => {
  const id = documentIdOfUrl(register);
  if (!id) throw new Error(`nexus-register-malformed: "${register}" names no document`);
  return id;
};
/** The parts of a Nexus home that read its hive; `locks` fills as the admission arrives. */
export function nexusHomeOver({ hive, backend }: LitHome, circle: string, locks: Set<string>, begins: (documentId: string) => Promise<void>, fault: (error: unknown) => void): Pick<HomeAbroad, "begins" | "card" | "seatedBy" | "keepsRegister" | "admitted" | "opens" | "seeks" | "siblings" | "keeps"> {
  const keeps = async (url: string): Promise<void> => {
    const id = documentIdOfUrl(url);
    if (!id) throw new Error(`nexus-document-malformed: "${url}" names no document`);
    await begins(id); await backend.carry(addressOfDocument(id));
  };
  // THE KEY MAY COME A STEP AFTER THE SEAT (`Hive.mend`): this home looks at each move of its hive, until the register opens.
  let opened = (): void => {}, seatedBy: string | null = null;
  const opens = new Promise<void>((resolve) => { opened = resolve; }), stop = hive.onMoved(() => { void looked(); });
  const looked = async (): Promise<void> => {
    try { for (const lock of locks) if (await hive.keyed(lock)) { stop(); opened(); return; } }
    catch (error) { stop(); if (!/^hive-shut/.test((error as Error).message)) fault(error); }
  };
  /** Every lock this home trusts on the register names people of this Nexus: whoever sits there vouches for the locks of its books. */
  const trusts = async (register: string): Promise<void> => { for (const lock of await backend.locks(addressOfDocument(registerId(register)))) locks.add(lock); await looked(); };
  return {
    begins, keeps, opens, seatedBy: () => seatedBy,
    keepsRegister: async (register) => { await keeps(register); await trusts(register); },
    card: async () => ({ circle, card: await hive.card(), records: await hive.eventsFor(hive.id) }),
    admitted: async (register, admission) => {
      const id = registerId(register);
      seatedBy = admission.circle;
      for (const lock of admission.locks) locks.add(lock);
      await hive.hear(admission.records);
      await backend.handed(addressOfDocument(id), admission.locks);
      await backend.news(); await looked();
      await keeps(register); await trusts(register);
    },
    seeks: async () => [...new Set([...(await registerCircles(hive, locks)).values()].flat())].filter((one) => one !== hive.id),
    siblings: async () => [...await hive.seats(circle)].flatMap(([who, power]) => who === hive.id || power === "admin" ? [] : [who]),
  };
}

/** The home of whoever keeps a register, with the circle its stores belong to. */
export interface KeeperHome extends Pick<LitHome, "hive" | "backend"> { readonly circle: string; begins(documentId: string): Promise<void>; seatedBy?(): string | null }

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

/** One book on the register: its document, and the circles whose hands keep it; null where this keeper signed no registration of it. */
export interface KeptBook { readonly url: string; readonly writers: ReadonlySet<string> | null }
/**
 * Seat each member's circle on every lock this keeper's circle holds: on the register to write, on a book to write where it names them
 * a keeper and to read elsewhere. A book this keeper registered nowhere gives nobody a new seat. End the seats of `gone` on them all. A
 * lock another circle holds stays that circle's to seat, so every hearth of a Nexus runs this over the same register. It reads what
 * stands and says only what differs, so any run may follow any other.
 */
export async function seatMembers(keeper: KeeperHome, register: string, books: readonly KeptBook[], members: Iterable<string>, gone: Iterable<string>): Promise<boolean> {
  const door = doorOf(keeper), here = [...new Set(members)].filter((circle) => circle !== keeper.circle), left = [...new Set(gone)].filter((circle) => circle !== keeper.circle && !here.includes(circle));
  let moved = false;
  const held = async (url: string): Promise<readonly string[]> => {
    const id = documentIdOfUrl(url);
    if (!id || !await door.holds(id)) return [];
    const mine: string[] = [];
    for (const lock of await keeper.backend.trusts(addressOfDocument(id))) if ((await door.seats(lock)).get(keeper.circle) === "admin") mine.push(lock);
    return mine;
  };
  // The register comes first: a member seated there trusts the locks of the books.
  for (const { url, writers } of [{ url: register, writers: new Set(here) }, ...books]) {
    const locks = await held(url);
    if (writers) for (const circle of here) if (await keeper.hive.knows(circle)) moved = await seatOnLocks(door, locks, circle, writers.has(circle) ? "edit" : "read") || moved;
    for (const circle of left) moved = await unseatOnLocks(door, locks, circle) || moved;
  }
  if (moved) await keeper.backend.news();
  return moved;
}

/** What each circle may do with a book, as this home's hive reads its locks: the least it may do on any of them, and nothing for a circle that misses one. */
export async function bookSeats({ hive, backend }: Pick<KeeperHome, "hive" | "backend">, url: string): Promise<ReadonlyMap<string, "read" | "edit">> {
  const id = documentIdOfUrl(url), out = new Map<string, "read" | "edit">();
  if (!id || !await backend.holds(addressOfDocument(id))) return out;
  const locks = await Promise.all((await backend.trusts(addressOfDocument(id))).map((lock) => hive.seats(lock)));
  for (const who of locks[0]?.keys() ?? []) {
    const powers = locks.map((seats) => seats.get(who));
    if (powers.some((power) => power === undefined || power === "relay")) continue;
    out.set(who, powers.includes("read") ? "read" : "edit");
  }
  return out;
}
