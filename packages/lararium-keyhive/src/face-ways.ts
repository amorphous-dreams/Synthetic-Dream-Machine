/**
 * face-ways: how a face of this vessel goes to another person's Nexus and stands there again at every start, on any vessel alike.
 *
 * THE FACE'S OWN RECORD HOLDS THE WAY (`face-abroad`): the charter, the consent, the keeper's admit, the circles, the devices and their
 * news. A vessel reads it and stands the same homes, so a start needs no file of its own and each other device of the face follows.
 *
 * THE FACE ACCEPTS IN ONE ACT (`goAbroad`): its home there stands, the record says where it went, and the home's card comes back for the
 * person to hand over.
 *
 * EACH START TRUES THE HOMES (`trueHomesAbroad`). A home seats the siblings that wait, hears its news, and trusts the keeper's locks once
 * an admit stands. A run says only what differs, so any run may follow any other.
 *
 * A vessel brings what it alone holds: the face's keeper (`face-keeping`), the Nexus it founded itself, and what it keeps beside the
 * record (`keep`).
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/face-ways
 */
import { addressOfDocument, type Repo } from "@lararium/mesh/automerge-repo";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { NOWHERE_ABROAD, facesAbroad, sayWayAbroad, type FaceAbroad } from "@lararium/mesh/face-abroad";
import { faceDevicesRecord } from "@lararium/mesh/face-devices-record";
import { isHouseCanonBag } from "@lararium/mesh/kahu-canon-reach";
import { landOn } from "@lararium/mesh/land-on";
import { realmBagProposalKey, realmDocUrl, type RealmBagRegistration } from "@lararium/mesh/realm-bag";
import { ownEntry } from "@lararium/mesh/stored-value";
import { realmMembersFromDoc } from "@lararium/mesh/realm-members";
import { hearNewsAbroad, seatSiblingsAbroad, standSeatAbroad, type AbroadPorts } from "./face-abroad-seats.js";
import type { FaceKeeping } from "./face-keeping.js";
import { NexusSeatWaits, bookSeats, nexusCardText, readNexusAdmission, seatMembers, type HomeAbroad, type KeeperHome } from "./nexus-home.js";
import { contractInText, readAdmitBundleText, readConsentText, type CarriageConsent } from "./nexus-papers.js";
import { homesOf } from "./repo-homes.js";

export interface FaceWays { all(): ReadonlyMap<string, FaceAbroad>; at(nexus: string): AbroadPorts }
/** The ways a lit face's record names, each with the ports its seats act through. `device` names this device's key in the face. */
export async function faceWays(repo: Repo, keeping: Pick<FaceKeeping, "nexusHome">, group: string, device: string): Promise<FaceWays> {
  const handle = await faceDevicesRecord(repo, group), all = (): ReadonlyMap<string, FaceAbroad> => facesAbroad(handle.doc());
  const say = async (write: (draft: LarDoc) => void): Promise<void> => { await landOn(handle, write); await repo.flush([handle.documentId]); };
  return { all, at: (nexus) => ({
    nexus, device, record: { read: () => all().get(nexus) ?? NOWHERE_ABROAD, say },
    mine: async () => new Set((await homesOf(repo).hives.face(device)?.hive.seats(group))?.keys()),
    stand: (circle) => keeping.nexusHome(repo, group, { nexus, circle }),
  }) };
}

const admitted = new WeakMap<HomeAbroad, string>(), open = new WeakSet<HomeAbroad>();
/** Whether that Nexus's realm opens here: null where no keeper answered this home, false while a sibling's key still travels. */
export const opensAbroad = (home: HomeAbroad | undefined): boolean | null => home !== undefined && admitted.has(home) ? open.has(home) : null;

/** Whether this home heard the seat an admit brings. An admit that rests in the record a moment ahead of that waits for the next turn to carry a call. */
export const heardAbroad = (home: HomeAbroad, admit: { readonly seat?: string | undefined }): boolean => admit.seat === undefined || admitted.get(home) === admit.seat;

const waits = (error: unknown): null => { if (error instanceof NexusSeatWaits) return null; throw error; };
/**
 * True the face's homes at other people's Nexuses, as its record names them: each stands, seats the siblings that wait, and hears the
 * keeper's answer. `keep` runs ahead of each home. `fault` hears of one that does not stand, `opened` of each whose realm opens from now on.
 */
export async function trueHomesAbroad(at: {
  readonly ways: FaceWays;
  /** The Nexus this vessel founded itself, where the face keeps its first home. */
  readonly own: string | null;
  readonly keep?: (ports: AbroadPorts) => Promise<void>;
  readonly fault: (nexus: string, error: unknown) => void;
  readonly opened: () => void;
}): Promise<ReadonlyMap<string, HomeAbroad>> {
  const out = new Map<string, HomeAbroad>();
  for (const nexus of at.ways.all().keys()) {
    if (nexus === at.own) continue;
    try {
      const ports = at.ways.at(nexus);
      await at.keep?.(ports);
      const home = await standSeatAbroad(ports).catch(waits);
      if (!home) continue;
      await hearNewsAbroad(ports, home.hive); await home.backend.news();
      await seatSiblingsAbroad(ports, home);
      const { admit } = ports.record.read(), seat = admit === null ? undefined : readAdmitBundleText(admit)?.seat, read = seat === undefined || admitted.get(home) === seat ? null : readNexusAdmission(seat);
      if (read) { if (!admitted.has(home)) void home.opens.then(() => { open.add(home); at.opened(); }); await home.admitted(realmDocUrl(nexus), read); admitted.set(home, seat!); }
      // THE REGISTER OPENS HERE AHEAD OF ANY CALL, so each home a keeper seated says the same of it the first time it calls.
      if (open.has(home)) await materializeSharedLarDoc(home.repo, realmDocUrl(nexus), "realm");
      out.set(nexus, home);
    } catch (error) { at.fault(nexus, error); }
  }
  return out;
}

/** The person accepts: the face's home at that Nexus stands, its record says where the face went, and the home's card comes back. `cardKey` names the public half of the card's circle key. */
export async function goAbroad(ports: AbroadPorts, way: { readonly charter: string; readonly consent: CarriageConsent; readonly cardKey: string | undefined }): Promise<string | null> {
  const home = await standSeatAbroad(ports, { cardKey: way.cardKey });
  if (!home) return null;
  await ports.record.say((draft) => { sayWayAbroad(draft, ports.nexus, { charter: way.charter, consent: JSON.stringify(way.consent) }); });
  return nexusCardText(await home.card());
}

/** One Nexus the face went to, as a panel shows it. */
export interface GuestWay {
  readonly nexus: string;
  /** `asked` waits for the keeper's answer, `answered` for the register's key, and `open` reads it. */
  readonly stands: "asked" | "answered" | "open";
  /** What the person hands the keeper, until the keeper's answer rests here; null after that. */
  readonly answer: string | null;
  /** The name this face goes by there: its key at that Nexus alone. */
  readonly nym: string | null;
  /** The link to the keeper's gate, or why none stands. */
  readonly link: string;
  readonly books: readonly { readonly bag: string; readonly doc: string; readonly keptBy: readonly string[]; readonly pen: "yes" | "asked" | "no" }[];
}

/**
 * Each Nexus a face went to, as a panel shows it, on any vessel alike. The answer names the face's key at every one of them, so it stays
 * with the person who asks. `home` and `standing` hand over what the vessel folded, and `link` how its call stands, or why none does.
 */
export async function waysSaid(repo: Repo, ways: ReadonlyMap<string, FaceAbroad>, at: {
  readonly home: (nexus: string) => HomeAbroad | undefined;
  readonly standing: (nexus: string) => Promise<ReadonlyMap<string, RealmBagRegistration> | undefined>;
  readonly link: (nexus: string) => string | null;
}): Promise<readonly GuestWay[]> {
  const out: GuestWay[] = [];
  for (const [nexus, way] of ways) {
    const home = at.home(nexus), consent = way.consent === null ? null : readConsentText(way.consent), nym = consent?.nym ?? null;
    const shared = booksForMembers([...(await at.standing(nexus) ?? new Map<string, RealmBagRegistration>()).values()]), register = shared.length > 0 ? (await materializeSharedLarDoc(home?.repo ?? repo, realmDocUrl(nexus), "realm")).doc() : undefined;
    const pen = (keptBy: readonly string[], bag: string): "yes" | "asked" | "no" => nym === null ? "no" : keptBy.includes(nym) ? "yes" : ownEntry(register?.tiddlers, realmBagProposalKey(bag, nym)) === undefined ? "no" : "asked";
    out.push({ nexus, nym, answer: way.admit === null && consent && home ? contractInText(consent.contractSig, nexusCardText(await home.card())) : null,
      stands: way.admit === null ? "asked" : opensAbroad(home) === true ? "open" : "answered", link: at.link(nexus) ?? "none",
      books: shared.map(({ bagUri, docUrl, keptBy }) => ({ bag: bagUri, doc: docUrl, keptBy, pen: pen(keptBy, bagUri) })) });
  }
  return out;
}

// ── the books ───────────────────────────────────────────────────────────────
/** The books a realm opens to whoever joins it. The house's own live canon stays with the Kahu: a member reads its published floor. */
export const booksForMembers = <T extends Pick<RealmBagRegistration, "bagUri">>(books: Iterable<T>): T[] => [...books].filter(({ bagUri }) => !isHouseCanonBag(bagUri));

const membersOf = async (repo: Repo, nexus: string): Promise<ReadonlyMap<string, readonly string[]>> => realmMembersFromDoc((await materializeSharedLarDoc(repo, realmDocUrl(nexus), "realm")).doc());

/**
 * True every member's seats on what this vessel's home holds at a Nexus: `admittedKeys` names whoever the members' board admits now.
 * A register that names nobody asks for no home, so a fold there lights no face.
 */
export async function trueMemberSeats(repo: Repo, home: () => Promise<KeeperHome | null>, nexus: string, books: Iterable<RealmBagRegistration>, admittedKeys: () => Promise<readonly string[]>): Promise<boolean> {
  const register = realmDocUrl(nexus), members = await membersOf(repo, nexus);
  if (members.size === 0) return false;
  const keeper = await home();
  if (!keeper) return false;
  const keys = new Set(await admittedKeys()), here: string[] = [], gone: string[] = [];
  for (const [nym, circles] of members) (keys.has(nym) ? here : gone).push(...circles);
  const kept = booksForMembers(books).map(({ docUrl, keptBy }) => ({ url: docUrl, writers: new Set(keptBy.flatMap((name) => members.get(name.toLowerCase()) ?? [])) }));
  return await seatMembers(keeper, register, kept, here, gone);
}

/**
 * Name each book of a realm to the home this face keeps there, before anybody opens it. A book the face's `first` home began keeps its
 * copy there and gets one here, in step (`HomeAbroad.follows`): the home here lays a lock of its own, and each word gets sealed again under it.
 */
export async function booksBeginAbroad(first: Pick<KeeperHome, "backend"> | null, home: HomeAbroad, books: Iterable<RealmBagRegistration>): Promise<void> {
  for (const { docUrl } of booksForMembers(books)) {
    const id = documentIdOfUrl(docUrl);
    if (!id) continue;
    await home.keeps(docUrl);
    if (first !== null && await first.backend.holds(addressOfDocument(id))) await home.follows(docUrl, first.backend);
  }
}

/** Who opens one shared book, by the key each member shows this Nexus. */
export interface BookReaders {
  readonly reads: readonly { readonly name: string; readonly writes: boolean }[];
  /** Admitted, and still without a seat: `card` where nobody here ever saw the member's card, `seat` where the maker's hearth has yet to seat it. */
  readonly waits: readonly { readonly name: string; readonly for: "card" | "seat" }[];
}
/** Sort the admitted keys by the seats their circles hold on a book. `own` names the keys and the circle that stay out: this vessel's. */
export function readersFrom(admittedKeys: readonly string[], members: ReadonlyMap<string, readonly string[]>, seats: ReadonlyMap<string, "read" | "edit">, own: { readonly keys: ReadonlySet<string>; readonly circle: string }): BookReaders {
  const reads: { name: string; writes: boolean }[] = [], waits: { name: string; for: "card" | "seat" }[] = [];
  for (const name of [...admittedKeys].sort()) {
    const circles = members.get(name) ?? [], powers = circles.flatMap((circle) => seats.get(circle) ?? []);
    if (own.keys.has(name) || circles.includes(own.circle)) continue;
    if (powers.length > 0) reads.push({ name, writes: powers.includes("edit") });
    else waits.push({ name, for: circles.length === 0 ? "card" : "seat" });
  }
  return { reads, waits };
}
/** Read who opens a book now and who still waits, off the locks as this home's own hive reads them. `ownKeys` names this vessel's keys there. */
export async function bookReaders(repo: Repo, home: KeeperHome, nexus: string, docUrl: string, admittedKeys: readonly string[], ownKeys: Iterable<string>): Promise<BookReaders> {
  return readersFrom(admittedKeys, await membersOf(repo, nexus), await bookSeats(home, docUrl), { keys: new Set(ownKeys), circle: home.circle });
}
