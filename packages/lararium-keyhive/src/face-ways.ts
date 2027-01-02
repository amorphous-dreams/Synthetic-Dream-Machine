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
import { addressOfDocument, type DocHandle, type Repo } from "@lararium/mesh/automerge-repo";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { NOWHERE_ABROAD, facesAbroad, sayBookAbroad, sayWayAbroad, type FaceAbroad } from "@lararium/mesh/face-abroad";
import { deviceNamesOf, devicesNamed } from "@lararium/mesh/face-devices";
import { faceDevicesRecord } from "@lararium/mesh/face-devices-record";
import { faceCatalogDocUrl } from "@lararium/mesh/catalog-view";
import { hex } from "@lararium/mesh/crypto";
import { handedWikisOf } from "@lararium/mesh/handed-wiki";
import { valuesEverHeld } from "@lararium/mesh/history-census";
import { handsOf, isUserId, type FaceHand } from "@lararium/mesh/user-id";
import { isHouseCanonBag } from "@lararium/mesh/kahu-canon-reach";
import { landOn } from "@lararium/mesh/land-on";
import { realmBagProposalKey, realmDocUrl, type RealmBagRegistration } from "@lararium/mesh/realm-bag";
import { ownEntry } from "@lararium/mesh/stored-value";
import { heardNoMembers, realmMembersFromDoc, type HeardMembers } from "@lararium/mesh/realm-members";
import { hearNewsAbroad, seatSiblingsAbroad, standSeatAbroad, type AbroadPorts } from "./face-abroad-seats.js";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import type { FaceKeeping } from "./face-keeping.js";
import { NexusSeatWaits, bookSeats, circlesSat, nexusCardText, readNexusAdmission, seatMembers, type HomeAbroad, type KeeperHome } from "./nexus-home.js";
import { contractInText, readAdmitBundleText, readConsentText, type CarriageConsent } from "./nexus-papers.js";
import { docAtRest, homesOf } from "./repo-homes.js";
import { recipeSlugsOf } from "@lararium/tw5";
import { DAEMON_WIKI_SLUG } from "@lararium/mesh/wiki-recipe";

export interface FaceWays { all(): ReadonlyMap<string, FaceAbroad>; at(nexus: string): AbroadPorts; /** The names its person gave the devices. */ names(): ReadonlyMap<string, string> }
/** The ways a lit face's record names, each with the ports its seats act through. `device` names this device's key in the face. */
export async function faceWays(repo: Repo, keeping: Pick<FaceKeeping, "nexusHome">, group: string, device: string): Promise<FaceWays> {
  const handle = await faceDevicesRecord(repo, group), all = (): ReadonlyMap<string, FaceAbroad> => facesAbroad(handle.doc());
  const say = async (write: (draft: LarDoc) => void): Promise<void> => { await landOn(handle, write); await repo.flush([handle.documentId]); };
  return { all, names: () => deviceNamesOf(handle.doc()), at: (nexus) => ({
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
      const home = await standSeatAbroad(ports).catch(waits), { books } = ports.record.read();
      if (!home) { if (books.size > 0) at.fault(nexus, new Error(`book-went-abroad: ${books.size} of this face's books moved there, and this device waits for its seat. It reads each as it stood before the move; what you write here goes over once the seat comes`)); continue; }
      for (const url of books) await home.shares(url);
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

/**
 * The person accepts: the face's home at that Nexus stands, the face's key there signs for its circle, the record says where the face
 * went, and the signed card comes back. `cardKey` names the public half of the card's circle key.
 */
export async function goAbroad(ports: AbroadPorts, way: { readonly charter: string; readonly consent: CarriageConsent; readonly signs: (circle: string) => Promise<string>; readonly cardKey: string | undefined }): Promise<string | null> {
  const home = await standSeatAbroad(ports, { cardKey: way.cardKey });
  if (!home) return null;
  const consent: CarriageConsent = { ...way.consent, seat: { personaGroup: home.circle, sig: await way.signs(home.circle) } };
  await ports.record.say((draft) => { sayWayAbroad(draft, ports.nexus, { charter: way.charter, consent: JSON.stringify(consent) }); });
  return await signedCardOf(home, consent);
}
/**
 * The card a person hands the keeper, for the circle their key signed for. Two devices that accepted apart keep one consent between
 * them, so a device that sits in no such circle yet answers null, and the other one shows it.
 */
async function signedCardOf(home: HomeAbroad, { seat }: CarriageConsent): Promise<string | null> {
  return seat && (await circlesSat(home.hive, [seat.personaGroup])).length > 0 ? nexusCardText({ ...await home.card(), sig: seat.sig }) : null;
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
    const card = way.admit === null && consent && home ? await signedCardOf(home, consent) : null;
    const shared = booksForMembers([...(await at.standing(nexus) ?? new Map<string, RealmBagRegistration>()).values()]), register = shared.length > 0 ? (await materializeSharedLarDoc(repo, realmDocUrl(nexus), "realm")).doc() : undefined;
    const pen = (keptBy: readonly string[], bag: string): "yes" | "asked" | "no" => nym === null ? "no" : keptBy.includes(nym) ? "yes" : ownEntry(register?.tiddlers, realmBagProposalKey(bag, nym)) === undefined ? "no" : "asked";
    out.push({ nexus, nym, answer: card === null ? null : contractInText(consent!.contractSig, card),
      stands: way.admit === null ? "asked" : opensAbroad(home) === true ? "open" : "answered", link: at.link(nexus) ?? "none",
      books: shared.map(({ bagUri, docUrl, keptBy }) => ({ bag: bagUri, doc: docUrl, keptBy, pen: pen(keptBy, bagUri) })) });
  }
  return out;
}

// ── the books ───────────────────────────────────────────────────────────────
/** The books a realm opens to whoever joins it. The house's own live canon stays with the Kahu: a member reads its published floor. */
export const booksForMembers = <T extends Pick<RealmBagRegistration, "bagUri">>(books: Iterable<T>): T[] => [...books].filter(({ bagUri }) => !isHouseCanonBag(bagUri));

const heardOn = new WeakMap<DocHandle<LarDoc>, HeardMembers>();
const membersOf = async (repo: Repo, nexus: string): Promise<ReadonlyMap<string, readonly string[]>> => {
  const register = await materializeSharedLarDoc(repo, realmDocUrl(nexus), "realm"), heard = heardOn.get(register) ?? heardNoMembers();
  heardOn.set(register, heard);
  return realmMembersFromDoc(register.doc(), nexus, heard);
};

/**
 * True every member's seats on what this vessel's home holds at a Nexus: `admittedKeys` names whoever the members' board admits now.
 * A register that names nobody asks for no home, so a fold there lights no face.
 *
 * A LOCK FOLLOWS ITS OWN KEEPER'S WORD. Any member may register any document under a fresh name, so a registration tells what its
 * signers claim. This home gives seats on a book by the registrations a key of its own face signed (`books` holds counted ones, which
 * every keeper they name signed). `ownKeys` names those keys out of the face's custody, never off the register: there a stray key may
 * sign for this home's circle too. Whoever left loses their seat, whoever registered the book.
 */
export async function trueMemberSeats(repo: Repo, home: () => Promise<KeeperHome | null>, nexus: string, books: Iterable<RealmBagRegistration>, admittedKeys: () => Promise<readonly string[]>, ownKeys: () => Promise<readonly string[]>, say?: (line: string) => void): Promise<boolean> {
  const register = realmDocUrl(nexus), members = await membersOf(repo, nexus);
  if (members.size === 0) return false;
  const keeper = await home();
  if (!keeper) return false;
  const keys = new Set(await admittedKeys()), here: string[] = [], gone: string[] = [];
  for (const [nym, circles] of members) (keys.has(nym) ? here : gone).push(...circles);
  // WHOEVER SEATED THIS HOME READS ITS BOOKS TOO. A founder holds the register with no admit of their own, so no members' board names them.
  const keeps = keeper.seatedBy?.();
  if (keeps) here.push(keeps);
  const mine = new Set(await ownKeys()), seated = new Map<string, Set<string> | null>();
  for (const { docUrl, keptBy } of booksForMembers(books)) {
    const writers = keptBy.flatMap((name) => members.get(name) ?? []), id = documentIdOfUrl(docUrl);
    // A lone founder keeps the register in the face's first home, which trusts no lock of another circle by itself.
    if (id) await keeper.backend.keptBy(addressOfDocument(id), writers);
    // One book may stand under two names: whoever this face named under either writes in it.
    seated.set(docUrl, keptBy.some((name) => mine.has(name)) ? new Set([...seated.get(docUrl) ?? [], ...writers]) : seated.get(docUrl) ?? null);
  }
  return await seatMembers(keeper, register, [...seated].map(([url, writers]) => ({ url, writers })), here, gone, say);
}

/**
 * Name each book of a realm to the home this face keeps there, before anybody opens it. A book the face began at home moves there
 * (`HomeAbroad.shares`), and the face's record says where it went, so a device that joins the face later opens the one copy too.
 */
export async function booksBeginAbroad({ nexus, record }: Pick<AbroadPorts, "nexus" | "record">, home: HomeAbroad, books: Iterable<RealmBagRegistration>): Promise<void> {
  for (const { docUrl } of booksForMembers(books)) if (documentIdOfUrl(docUrl) && await home.shares(docUrl) && !record.read().books.has(docUrl)) await record.say((draft) => { sayBookAbroad(draft, nexus, docUrl); });
}

/**
 * The words the faces of this house may have signed by, in any wiki a readable catalog of theirs names: `self`'s own, and every other face's.
 * They stand in memory for one asking: no log, no record and no answer carries one.
 */
export interface HouseHands { readonly mine: ReadonlySet<string>; readonly others: ReadonlySet<string> }
export async function houseHands(repo: Repo, self: string, faces: Iterable<{ readonly group: string; readonly secret: Uint8Array | null; readonly petNames: readonly string[] }>): Promise<HouseHands> {
  const slugs = new Set<string>([DAEMON_WIKI_SLUG]), hands: { readonly own: boolean; readonly hand: FaceHand }[] = [];
  for (const { group, secret, petNames } of faces) {
    const catalog = secret && await docAtRest(repo, faceCatalogDocUrl(secret));
    for (const slug of [...recipeSlugsOf(catalog?.tiddlers, "catalog"), ...handedWikisOf(catalog).map((wiki) => wiki.slug)]) slugs.add(slug);
    hands.push({ own: group === self, hand: { privateName: secret && hex(secret), petNames } });
    secret?.fill(0);
  }
  const mine = new Set(hands.flatMap(({ own, hand }) => own ? [...handsOf(hand, slugs)] : []));
  return { mine, others: new Set(hands.flatMap(({ own, hand }) => own ? [] : [...handsOf(hand, slugs)]).filter((word) => !mine.has(word))) };
}

/** A device as a terminal takes it: its name where that reads as one word and names it alone, else its key. */
const endsBy = (who: string, names: ReadonlyMap<string, string>): string => { const name = names.get(who); return name !== undefined && /^[\w-]+$/.test(name) && devicesNamed(name, names).length === 1 ? name : who; };
/**
 * WHOEVER WOULD LOSE THEIR REACH GETS NAMED BEFORE A BOOK MOVES. Sharing a book at another person's Nexus moves its one copy there, so it refuses
 * while somebody else reads it at home, while a device of this face keeps no home at that Nexus, or while it stands shared at a second one.
 * It refuses too while the book's history names another face of this house, or an id this house cannot place.
 */
export async function bookMayMove(at: {
  readonly realm: string; readonly bagUri: string; readonly docUrl: string;
  readonly first: Pick<KeeperHome, "hive" | "backend" | "circle"> | null;
  readonly home: HomeAbroad | undefined;
  readonly ways: Pick<FaceWays, "all" | "names">;
  /** The words this house's faces sign by (`houseHands`), read into memory alone. */
  readonly hands: () => Promise<HouseHands>;
  readonly read: (url: string) => Promise<LarDoc | null>;
  readonly planes: { realms(): readonly string[]; plane(realm: string): { standing(): Promise<ReadonlyMap<string, RealmBagRegistration>> } | null };
}): Promise<void> {
  const { realm, bagUri, docUrl, first, home } = at, id = documentIdOfUrl(docUrl);
  if (!id || isHouseCanonBag(bagUri)) return;
  const shown = async (realm: string): Promise<boolean> => [...(await at.planes.plane(realm)?.standing() ?? new Map<string, RealmBagRegistration>()).values()].some((book) => book.docUrl === docUrl);
  // Two realms that both read the book out of the face's first home share its one copy. Only a home abroad draws it away from the other.
  const ways = at.ways.all();
  for (const other of at.planes.realms()) if (other !== realm && (home || ways.has(other)) && await shown(other)) {
    throw new VerbRefusal("book-shared-elsewhere", `book-shared-elsewhere: "${bagUri}" already stands shared at ${other.slice(0, 18)}…, and a book keeps one copy. Sharing it here too would leave its readers there without your later words. Share another book here instead`);
  }
  // A BOOK TRAVELS WITH ITS WHOLE HISTORY, so a name of another face stands there for whoever reads it, deleted or written over. The answer
  // says neither the name nor the face.
  if (!await shown(realm)) {
    const book = await at.read(docUrl), { mine, others } = await at.hands();
    const names = book === null ? [] : [...valuesEverHeld(book as never, ["creator", "modifier"])].map((name) => name.trim());
    if (names.some((name) => others.has(name))) throw new VerbRefusal("book-names-two-faces", `book-names-two-faces: "${bagUri}" still carries the name of another of your faces from earlier writing, and whoever reads it there could join the two. Start a fresh book, copy the pages you want into it, and share that one`);
    // An id grows from a face and a wiki, so one from a wiki no catalog names any more could belong to any face.
    if (names.some((name) => isUserId(name) && !mine.has(name))) throw new VerbRefusal("book-names-a-stranger", `book-names-a-stranger: "${bagUri}" carries a writer this house cannot name, perhaps another of your faces. Start a fresh book, copy the pages you want into it, and share that one`);
  }
  if (!first || !home || home.names(id) || !await first.backend.holds(addressOfDocument(id))) return;
  const devices = await first.hive.seats(first.circle), others = [...(await bookSeats(first, docUrl)).keys()].filter((who) => who !== first.circle && who !== first.hive.id && !devices.has(who));
  if (others.length > 0) throw new VerbRefusal("book-read-at-home", `book-read-at-home: ${others.length} more read "${bagUri}" by a seat at home (another face of yours, or somebody you gave one). Sharing moves the book to that Nexus, and they would hear none of its later words. Take those seats back first, or share another book`);
  const seated = new Set(await home.siblings()), names = at.ways.names(), there = ways.get(realm)?.devices, without = [...devices].flatMap(([who, power]) => who === first.hive.id || power === "admin" || seated.has(there?.get(who)?.home ?? "") ? [] : [who]);
  if (without.length > 0) throw new VerbRefusal("book-misses-a-device", `book-misses-a-device: ${without.map((who) => names.get(who) ?? who).join(", ")} keep${without.length === 1 ? "s" : ""} no home at that Nexus, so "${bagUri}" would move out of reach there. Start it so it takes its seat, or, where you no longer hold it, end its seat: ${without.map((who) => `lares edge kapae device=${endsBy(who, names)} for-good=true`).join(" · ")}`);
}

/** Who opens one shared book, by the key each member shows this Nexus. */
export interface BookReaders {
  readonly reads: readonly { readonly name: string; readonly writes: boolean }[];
  /** Admitted, and still without a seat: `card` where nobody here ever saw the member's card, `seat` where the maker's hearth has yet to seat it. */
  readonly waits: readonly { readonly name: string; readonly for: "card" | "seat" }[];
}
/**
 * Sort the admitted keys by the seats their circles hold on a book. `own` names this vessel's keys, which stay out, and its circle. A
 * member may sign for that circle too: they stay on the list, and its seat says nothing of what they read.
 */
export function readersFrom(admittedKeys: readonly string[], members: ReadonlyMap<string, readonly string[]>, seats: ReadonlyMap<string, "read" | "edit">, own: { readonly keys: ReadonlySet<string>; readonly circle: string }): BookReaders {
  const reads: { name: string; writes: boolean }[] = [], waits: { name: string; for: "card" | "seat" }[] = [];
  for (const name of [...admittedKeys].sort()) {
    if (own.keys.has(name)) continue;
    const circles = (members.get(name) ?? []).filter((circle) => circle !== own.circle), powers = circles.flatMap((circle) => seats.get(circle) ?? []);
    if (powers.length > 0) reads.push({ name, writes: powers.includes("edit") });
    else waits.push({ name, for: circles.length === 0 ? "card" : "seat" });
  }
  return { reads, waits };
}
/** Read who opens a book now and who still waits, off the locks as this home's own hive reads them. `ownKeys` names this vessel's keys there. */
export async function bookReaders(repo: Repo, home: KeeperHome, nexus: string, docUrl: string, admittedKeys: readonly string[], ownKeys: Iterable<string>): Promise<BookReaders> {
  return readersFrom(admittedKeys, await membersOf(repo, nexus), await bookSeats(home, docUrl), { keys: new Set(ownKeys), circle: home.circle });
}
