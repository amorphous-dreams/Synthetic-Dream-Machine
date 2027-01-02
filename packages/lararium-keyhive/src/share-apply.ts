/**
 * share-apply — THE SHARE CONFIG LANDS, by reference and delegation, never a copy (sealed-store#/the-share-config).
 *
 * For every grant the entries owe (`owedGrants` over the one resolver), where the owner face and the grantee face both stand lit
 * here: the bag's catalog entry (its document's url, which the owner's catalog half holds) lifts into the grantee's catalog half,
 * so the grantee resolves the ONE document, and the owner's hive delegates the bag to the grantee's. A grant whose owner or
 * grantee stands shut waits behind an opaque flag in the vessel state (`sharePendingTitle`: no face, no bag, no access),
 * and the next light that runs this lands it and clears the flag. A name no face carries waits, named, in the answer.
 *
 * EVERY LIT FACE'S CATALOG HALF OPENS HERE, whichever face sits, so a grant lands whole in one act: the owner's hive delegates and the
 * entry rests in the grantee's own half.
 *
 * A WIKI'S ENTRY ALSO SEATS ITS WORKING LAYER: beside the canon's grants, the owner face's hive seats every lit face the entry
 * names on the owner's own layer of the wiki, and ends the seat of each face the entry stopped naming (`workingLayer`, the
 * composer's port over `landLayerSeats`). An unshared entry lands with no member, so every seat it gave ends. A named face that
 * stands shut seats at its next light. THE LAYER'S OWNER reads off the catalogs: the face whose catalog half names the wiki's
 * canon; a HOUSE CANON wiki, whose canon no catalog entry names, shares under its named owner, else under the face that lands the
 * share (`lander`) where the entry names that face neither reader nor writer. A house canon wiki's entry seats its working
 * layer and grants no canon: every face reads house canon from the floor, and the Kahu steward alone writes it live.
 *
 * A GRANT REACHES ITS FACE, house canon or not: a wiki entry hands each face it names the wiki's RECIPE entry (which the face whose
 * catalog half stood the wiki holds) by the one carry and lift a bag entry rides, so the grantee's catalog names the wiki and its
 * daemon mount composes it. A house canon wiki's hand-over carries the recipe entry alone and delegates nothing; a custom one's
 * carries the canon's entry beside it and delegates the bag. Either waits behind its flag while its grantee stands shut, a
 * replay moves nothing, and an unshare or a retraction takes a carry its grantee never wore back out of the vessel state.
 *
 * A SHARED WIKI GOES BY ONE ID ON BOTH SIDES, the one its maker's book gave it, so a hand-over turns no address: not the entries', not
 * the working layer's, and not a stacked bag's. An id a reader's catalog already names goes on where the share brings the same document
 * or comes from the same maker; any other claim on it lands nothing there, seats nobody, and gets named (`claimed`).
 *
 * A RECIPE GRANTS NO SEAT: the landing names each stacked bag its guest cannot read (`stayHome`).
 *
 * A HANDED ENTRY IS NO SNAPSHOT, AND A GRANTEE'S OWN EDIT STANDS: every entry a landing hands over carries the digest of what it
 * handed (`meta.shareHanded`, `handedEntry`). Where the owner's entry changed since, the next landing hands it over again, into the
 * grantee's half, but only over a copy that still reads as handed (its fields still
 * digest to its own stamp). A grantee that edited its entry (a layer it added, `lares wiki add-bag`) keeps its edit, and the
 * landing names that entry (`kept`). An entry that still reads the same writes nothing.
 *
 * ONLY AN ACT OPENS, NARROWS OR ENDS. Each device rests which locks its own landings asked seats on (`landed`), each entry as its seats land. A
 * line that stands asks for nothing, so a seat another device ended stays ended (`endedElsewhere`) until a person gives it afresh. A name
 * that left the file by any hand but the share door's keeps its seat, and the landing names it while the lock still holds it
 * (`endingsOwed`): a line that says whom it ends ends them. A seat no line here names stays, and the landing says so (`beside`).
 *
 * DAM: a catalog half takes a handed entry only through mesh's `landRecords` door.
 * Meme: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-share-config
 */
import type { GuestMark } from "@lararium/mesh/guest-edge";
import { SeatNeedsCard } from "./share-seat.js";
import { faceWho } from "@lararium/mesh/face-who";
import { bagStackFromRec } from "@lararium/mesh/bag-stack-from-rec";
import { isHouseCanonBag } from "@lararium/mesh/kahu-canon-reach";
import type { SeatHeld } from "@lararium/mesh/share-config";
import {
  owedGrants,
  resolveShare,
  sharePendingTitle,
  shareEntryBag,
  shareEntryKey,
  type OwedGrant,
  type ShareFace,
  type ShareEntry,
  faceByKey,
  shareEntryHandle,
} from "@lararium/mesh/share-config";
import { ownEntry, plainRecordOrNull, storedDeleted, type StoredLarRecord } from "@lararium/mesh/stored-value";
import { bagUri, recipeUri } from "@lararium/mesh/lar-uris";
import { calledOf, faceBagWord, handedWikiOf, wasHanded, type HandedWiki } from "@lararium/mesh/handed-wiki";
import { hasLeftWiki, isEndedShare } from "@lararium/mesh/left-wiki";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { landRecords, movedFields, storedRecord, storedSides, type MovedFields } from "@lararium/mesh/stored-record";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { bareId } from "./bare-id.js";
import type { SeatRight } from "./seats-to-give.js";

/** A face of the vessel as the share door reads it: its handle index, its key and pet-name, and, while lit, its group and catalog half. */
export interface ShareLitFace extends ShareFace {
  readonly group: string | null;
  /** The face's own catalog half, or null while it stands shut. */
  readonly catalog: () => Promise<{ doc(): LarDoc | undefined; change(fn: (d: LarDoc) => void): unknown } | null>;
}

/** What this device's landings last asked, by entry. */
export interface LandedMemory {
  read(): Promise<ReadonlyMap<string, LandedShare>>;
  rest(share: string, landed: LandedShare): Promise<void>;
  /** Whether a person wrote this entry; the household's default names nobody by hand, so its absence leaves no ending owed. */
  readonly line: (entry: ShareEntry) => boolean;
  /** Whether what rests under that key goes on under another, or may: no line left, so no ending stands owed. */
  readonly goesOn: (share: string) => boolean;
}
/** Each face's key, with the right this device asked for it on each lock. */
export type LandedSeats = ReadonlyMap<string, ReadonlyMap<string, SeatRight>>;
export interface LandedShare { readonly entry: Pick<ShareEntry, "slug" | "kind" | "owner">; readonly line: boolean; readonly seats: LandedSeats; /** The memory stands and does not read. */ readonly torn?: true }

/** What one face said of its guests, at every device of it (`@lararium/mesh/guest-marks`), and which sendings-away this device acted on. */
export interface GuestBook {
  read(wiki: string, guest: string): GuestMark;
  say(wiki: string, guest: string, away: boolean): Promise<GuestMark>;
  /** Whether this device ended its own seats for that act. */
  acted(act: string): boolean;
  act(acts: readonly string[]): Promise<void>;
}

export interface ShareApplyDeps {
  /** A lit owner's word on its guests; null where its devices read from no list here. Absent: this landing hears this device alone. */
  readonly guests?: (owner: number) => Promise<GuestBook | null>;
  /** Whether every face of this house may come into the wiki where no line says otherwise. */
  readonly openToHouse?: (entry: ShareEntry) => boolean;
  /** Absent: this landing remembers nothing, so each named face takes its seat and only `unshare` and `retract` end one. */
  readonly landed?: LandedMemory;
  /** The faces a person named on this very line, by entry and handle index: each takes its seat afresh, whoever ended it. */
  readonly afresh?: ReadonlyArray<{ readonly slug: string; readonly grantee: number }>;
  /** Whether the grantee still sits on any of these locks, by the owner's own hive; null where either face stands shut. */
  readonly sits?: (owner: number, grantee: number, locks: readonly string[]) => Promise<boolean | null>;
  readonly entries: () => Promise<readonly ShareEntry[]>;
  readonly faces: readonly ShareLitFace[];
  /**
   * Delegate `bag` from the owner face's hive to the grantee's (both lit). It MAY answer `fresh`: false where the owner's roster
   * already held that delegation (the roster's own read), so a replay counts as no move; a port that answers nothing reads fresh.
   * It answers the `locks` the seat stands on, which the hand-over rests in the grantee's entry.
   */
  readonly grant: (g: OwedGrant & { readonly ownerGroup: string; readonly granteeGroup: string; readonly landed?: ReadonlyMap<string, SeatRight> }) => Promise<void | { readonly fresh?: boolean; readonly locks?: readonly string[]; readonly gone?: true }>;
  /**
   * Take `bag` back from the grantee's hive at the owner's (both lit): the undoing of `grant`. Only a landing that names `unshare`
   * calls it. It answers false where nobody sat there. Absent, an unshared entry's grants stay standing and the landing names them (`standing`).
   */
  readonly revoke?: (g: OwedGrant & { readonly ownerGroup: string; readonly granteeGroup: string; /** A writer turned reader keeps this much. */ readonly stays?: "read" }) => Promise<void | boolean>;
  /** The entries (`shareEntryKey`; a slug alone names its first) the operator unshares now: their grants revoke instead of landing, and their working layers seat no one. The entries still stand in `entries` for this landing. */
  readonly unshare?: readonly string[];
  /**
   * The faces a share line took out of an entry (`--read-remove`, `--write-remove`; a writer demoted to a reader among them), by
   * slug and handle index, the entry in `entries` already narrowed: the owner's hive revokes each one's landed grant (by the pair),
   * and the grants loop then lands whatever the narrowed entry still owes it (a read grant for a demoted writer).
   */
  readonly retract?: ReadonlyArray<{ readonly slug: string; readonly grantee: number }>;
  /** `has` (optional) reads whether a grant's flag stood before this landing: a grant that waited counts as a move when it lands. */
  /**
   * A share ended for one face, its seat already gone: what the share handed leaves that face's catalog (`guest-wiki`). `slug` names
   * the wiki as that catalog does, `maker` whose share it was. A fault leaves the share standing, so the same line runs again.
   */
  readonly ended?: (grantee: number, slug: string, maker: string) => Promise<unknown>;
  /** Whether a realm this vessel stands in names the bag, so its word means one bag to every face. */
  readonly ofRealm?: (bag: string) => boolean;
  /** A landing took the place of what an ended share left: an island standing over the guest's own canon composes afresh. */
  readonly standsAgain?: (grantee: number, slug: string) => void;
  readonly flag: { set(title: string): Promise<void>; clear(title: string): Promise<void>; has?(title: string): Promise<boolean> };
  /** A vessel-own salt, so the opaque flag reads alike on no other vessel. */
  readonly salt: string;
  /**
   * Land one wiki entry's working layer under its lit owner, seating the lit member faces (`landLayerSeats`). Absent: wiki entries
   * land their canon's grants alone (a test of the grants).
   */
  /** One line per landing phase, with the milliseconds it took: a slow landing names the phase that held it. */
  readonly log?: (line: string) => void;
  /** The face whose hand lands this share (the worn one): a house canon wiki no face stood yet shares under it. */
  readonly lander?: number | null;
  /** `handedAs`: the slug each member's catalog names the wiki under. */
  readonly workingLayer?: (entry: ShareEntry, owner: { readonly handleIndex: number; readonly group: string; readonly handedAs: string }, members: ReadonlyArray<{ readonly handleIndex: number; readonly group: string; readonly access: "read" | "write"; readonly landed?: ReadonlyMap<string, SeatRight> }>, ends: "all" | readonly string[]) => Promise<ShareWorkingLayerLanded>;
}

/** One wiki entry's working layer as the landing reports it. */
export interface ShareWorkingLayerLanded {
  readonly slug: string; readonly members: number;
  /** Each circle whose seat this landing ended. */
  readonly removed: readonly string[];
  /** The locks this landing asked seats on. */
  readonly locks?: readonly string[];
  /** Each circle this device's share names whose seat another device ended. */
  readonly gone?: readonly string[];
  /** Each circle on the lock that no share of this device names. */
  readonly beside?: readonly string[];
  /** `LayerLanded.held`, by circle. */
  readonly held?: ReadonlyMap<string, readonly string[]>;
  /** Each member face (its handle index) that held a writer's seat and reads alone from this landing on. */
  readonly demoted?: readonly number[];
  /** How many member faces this landing seated that the roster did not already hold (a replay seats none). */
  readonly seated?: number;
  /** The handle index of the face that owns the working layer on this vessel: a vessel-local answer for the operator's own door. */
  readonly owner?: number;
}

/** One face's seat under one share, as a landing names it; `whole` where the whole share left the file. */
export interface SeatNamed { readonly slug: string; readonly kind: ShareEntry["kind"]; readonly grantee: number; readonly whole?: true }

export interface ShareApplied {
  /** Each face whose seat this landing ended, on a bag or a layer, because a line said so. */
  readonly left?: readonly SeatNamed[];
  /** Each face one device of its owner sent away while another asked them in, neither hearing the other. They stay away until the person names them. */
  readonly saidApart?: readonly SeatNamed[];
  /** Each face a line sent away whose sending-away found no record to rest in: no other device hears it, so one that let them in goes on doing so. */
  readonly unsaid?: readonly SeatNamed[];
  /** Each seat this landing could not end, for the owner's card to end (`guest-seat-end`). */
  readonly cardEnds?: readonly SeatHeld[];
  /** Each entry a grantee edited since its hand-over: its edit stands over the owner's newer entry, named so a person weighs it. */
  readonly kept?: readonly string[];
  /** Each bag a shared wiki stacks that no share hands its guest, by the maker's word for it. `lent`: the maker holds it by another face's share, so only that face hands it on. */
  readonly stayHome?: ReadonlyArray<{ readonly slug: string; readonly bag: string; readonly grantee: number; readonly lent?: true }>;
  /** Each share whose id already names something else in a reader's catalog, by another maker or the reader's own: it landed nothing there. */
  readonly claimed?: ReadonlyArray<{ readonly slug: string; readonly grantee: number }>;
  readonly granted: number;
  /** Each face a line here still names whose seat another device ended: no landing gives it back, and a person may, by naming it. */
  readonly endedElsewhere?: readonly SeatNamed[];
  /** Each face that left this device's file and still sits on a lock this device seated it on: a line that names it ends that seat. */
  readonly endingsOwed?: readonly SeatNamed[];
  /** Each share whose memory on this device does not read: it opens nothing until a person shares it by name. */
  readonly unremembered?: readonly string[];
  /** Each share that left the file while this device's note of it does not read: whoever it let in sits on, and nobody here can say who. */
  readonly unlisted?: readonly string[];
  /**
   * Of the granted, how many MOVED something this landing: a delegation the owner's roster did not hold yet, an entry written into
   * a grantee's open half, or a grant that had waited behind its flag. A replay over a landed share moves none, so a door that
   * reports a landing (the seed) says nothing for it.
   */
  readonly moved: number;
  /** How many grants wait behind a shut face (a count; the flags name nothing). */
  readonly pending: number;
  /** Each word or key an entry names that no face here carries. */
  readonly waiting: readonly string[];
  /** Each wiki entry's working layer the landing reached. */
  readonly workingLayers: readonly ShareWorkingLayerLanded[];
  /**
   * Each entry whose bag no catalog half open here names (its owner stands shut, or stands lit and unworn, or the bag was never
   * stood on this vessel): the entry owes nothing this landing can read, and the door says so by slug.
   */
  readonly unowned: readonly string[];
  /**
   * Each entry whose bag the faces open here hold only by a hand-over (`not-the-owner`): a reader or a writer of a shared bag
   * gives nobody a seat on it, so the entry moved nothing; its owner's wear lands it.
   */
  readonly notTheOwner?: readonly string[];
  /** Grants an unshare took back (`revoke`); absent where no slug rode `unshare`. */
  readonly revoked?: number;
  /** Each unshared slug whose landed grants this landing could not take back (an owner or grantee stands shut, no door to revoke, or the revoke refused): they still read. */
  readonly standing?: readonly string[];
  /** Grants a retraction took back; absent where no `retract` rode. */
  readonly retracted?: number;
  /** Each retracted face whose landed grant this landing could not take back: it still holds the grant. */
  readonly stillGranted?: ReadonlyArray<{ readonly slug: string; readonly grantee: number }>;
}

/** True where two catalog entries say the same thing, field by field (key order aside): a handed entry that reads so needs no refresh. */
export function sameEntry(a: StoredLarRecord | undefined, b: StoredLarRecord | undefined): boolean {
  if (a === undefined || b === undefined) return a === b;
  const canon = (v: unknown): string => JSON.stringify(v, (_k, x: unknown) => x !== null && typeof x === "object" && !Array.isArray(x)
    ? Object.fromEntries(Object.entries(x as Record<string, unknown>).sort(([p], [q]) => (p < q ? -1 : p > q ? 1 : 0))) : x);
  return canon(plainRecordOrNull(a)?.tiddler) === canon(plainRecordOrNull(b)?.tiddler);
}

/** The digest of each field an entry holds: what a hand-over stamps, and what a refresh weighs a copy against. */
function fieldDigests(entry: StoredLarRecord | LarTiddlerRecord): Record<string, string> {
  const fields = Object.entries(plainRecordOrNull(entry as StoredLarRecord)?.tiddler ?? {}).sort(([p], [q]) => (p < q ? -1 : p > q ? 1 : 0));
  return Object.fromEntries(fields.map(([key, value]) => [key, sha256HexBytesSync(new TextEncoder().encode(JSON.stringify(value, (_k, x: unknown) => x !== null && typeof x === "object" && !Array.isArray(x)
    ? Object.fromEntries(Object.entries(x as Record<string, unknown>).sort(([p], [q]) => (p < q ? -1 : p > q ? 1 : 0))) : x)))]));
}

/** A hand-over's stamp as field digests; null where it reads as none. */
function stampOf(value: unknown): Record<string, unknown> | null {
  if (typeof value !== "string") return null;
  try { const read = JSON.parse(value) as unknown; return read !== null && typeof read === "object" && !Array.isArray(read) ? read as Record<string, unknown> : null; }
  catch { return null; }
}

/**
 * The owner's entry as a hand-over hands it (rest it through `storedRecord`): its fields unchanged, its meta stamped with the
 * digest of each field it handed. A bag's entry also rests the locks that guard the bag's document (`shareLocks`), so the grantee's
 * hive on any device, after any restart, knows which locks to trust and to ask about. `maker` names the face that handed it, by the
 * relation its own log pins, and `word` the word it made its wiki under, so any device computes the wiki's key again from the entry alone.
 * `handle` carries the name its maker published, for readers to see, and `wore` the words they called it by earlier. `lone` marks a bag shared with no wiki over it, so no reader lists it as a wiki.
 * `to` names the circle whose seat the hand-over stands on. A face that joins another circle brings the entry along and never that seat.
 */
export function handedEntry(entry: LarTiddlerRecord, locks?: readonly string[], maker?: string, lone = false, handle?: string | null, wore: readonly string[] = [], to?: string): LarTiddlerRecord {
  return { tiddler: entry.tiddler, meta: { ...(entry.meta ?? {}), shareHanded: JSON.stringify(fieldDigests(entry)), ...(locks ? { shareLocks: locks.join(" ") } : {}), ...(maker ? { shareMaker: maker } : {}), ...(handle ? { shareHandle: handle } : {}), ...(wore.length > 0 ? { shareWore: wore.join(" ") } : {}), ...(lone ? { shareKind: "bag" } : {}), ...(to ? { shareTo: to } : {}) } } as LarTiddlerRecord;
}

export { wasHanded };

interface HandOverMeta { shareHanded?: unknown; shareLocks?: unknown; shareMaker?: unknown; shareHandle?: unknown; shareWore?: unknown; shareTo?: unknown }
const metaOf = (held: StoredLarRecord | undefined): HandOverMeta | undefined => held ? plainRecordOrNull(held)?.meta as HandOverMeta | undefined : undefined;

/** The relation of the face that handed an entry over; null where none did. */
const makerOf = (held: StoredLarRecord | undefined): string | null => { const maker = metaOf(held)?.shareMaker; return typeof maker === "string" ? maker : null; };

/** The locks a hand-over rested beside a bag's entry; null where the entry came by no hand-over. */
export function handedLocks(held: StoredLarRecord | undefined): readonly string[] | null {
  const meta = metaOf(held);
  if (typeof meta?.shareHanded !== "string") return null;
  return typeof meta.shareLocks === "string" ? meta.shareLocks.split(" ").filter(Boolean) : [];
}

/** The circle whose seat a hand-over stands on; null where the entry names none. */
export function handedTo(held: StoredLarRecord | undefined): string | null { const to = metaOf(held)?.shareTo; return typeof to === "string" ? to : null; }

/** The words a reader's copy has called the wiki by, the one it wears today among them once its maker publishes another. */
const wornEarlier = (held: HandedWiki | null, handle: string | null): readonly string[] => {
  if (held === null) return [];
  const now = calledOf({ slug: held.slug, ...(handle !== null ? { handle } : {}) });
  return [...new Set([...held.wore ?? [], calledOf(held)])].filter((one) => one !== now && one !== held.slug);
};

/** Whether a share brings another document, from another maker, under an id the reader's catalog already names. */
const claimsAnothers = (held: StoredLarRecord | undefined, brought: StoredLarRecord | undefined, maker: string): boolean => {
  if (held === undefined || storedDeleted(held) || isEndedShare(held) || makerOf(held) === maker) return false;
  const at = (one: StoredLarRecord | undefined): unknown => one && plainRecordOrNull(one)?.tiddler["text"];
  return at(held) !== at(brought);
};

/** Whether a held copy names the same fields, the same locks and the same published name as the entry a hand-over would hand now. */
const sameHandOver = (held: StoredLarRecord | undefined, handing: StoredLarRecord): boolean =>
  sameEntry(held, handing) && sameStamps(held, handing);
/** Whether a held entry stands and names the locks, the name and the circle a hand-over names now. */
const sameStamps = (held: StoredLarRecord | undefined, handing: StoredLarRecord): boolean =>
  !isEndedShare(held) && (["shareLocks", "shareHandle", "shareTo", "shareMaker"] as const).every((key) => (metaOf(held)?.[key] ?? null) === (metaOf(handing)?.[key] ?? null));

/** A grantee's edited copy keeps its words and takes the locks and the names the hand-over names now. */
const relocked = (held: StoredLarRecord, handing: StoredLarRecord): LarTiddlerRecord => {
  const plain = plainRecordOrNull(held)!, { shareLocks: locks, shareHandle: handle, shareWore: wore, shareTo: to, shareMaker: maker } = metaOf(handing) ?? {};
  const { shareLocks: _old, shareHandle: _older, shareEnded: _ended, ...meta } = (plain.meta ?? {}) as Record<string, unknown>;
  return { tiddler: plain.tiddler, meta: { ...meta, ...(typeof locks === "string" ? { shareLocks: locks } : {}), ...(typeof maker === "string" ? { shareMaker: maker } : {}), ...(typeof handle === "string" ? { shareHandle: handle } : {}), ...(typeof wore === "string" ? { shareWore: wore } : {}), ...(typeof to === "string" ? { shareTo: to } : {}) } } as LarTiddlerRecord;
};

/**
 * May a hand-over write over the copy a grantee holds? Where none stands, yes; where each field still digests to a stamp a
 * hand-over left, yes (the grantee never touched it). Two devices that each took a newer entry apart leave two stamps, and the
 * copy they meet as may hold a field of each: every stamp that stands speaks for it; where the grantee edited it, or it bears no stamp at all, no: its edit
 * stands, and the landing names it.
 */
export function copyStandsAsHanded(held: StoredLarRecord | undefined): boolean {
  // The canon an ended share left a guest is the guest's own empty one, so the maker's takes its place when the share stands again.
  if (held === undefined || (isEndedShare(held) && !wasHanded(held))) return true;
  const sides = storedSides((held as { meta?: object }).meta, "shareHanded");
  const stamps = (sides.length > 0 ? sides : [metaOf(held)?.shareHanded]).map(stampOf).filter((stamp) => stamp !== null);
  if (stamps.length === 0) return false;
  const reads = fieldDigests(held);
  return [...new Set([reads, ...stamps].flatMap((map) => Object.keys(map)))].every((key) => stamps.some((stamp) => stamp[key] === reads[key]));
}

/**
 * Whether a face made the wiki of this word itself: its half holds the bag's own entry, live, with no hand-over's stamp. Such a wiki
 * belongs to its face, so no other maker's layer lies under its word.
 */
export function madeItsOwn(half: LarDoc | undefined, slug: string): boolean {
  const held = ownEntry(half?.tiddlers, bagUri(slug)) as StoredLarRecord | undefined;
  return held !== undefined && !storedDeleted(held) && !wasHanded(held) && !isEndedShare(held);
}

/** Whether a catalog names a wiki's recipe as its face's own mint: an entry a share handed over bears the hand-over's stamp. */
export function mintedWiki(catalog: LarDoc | null | undefined, slug: string): boolean {
  const recipe = ownEntry(catalog?.tiddlers, recipeUri("catalog", slug));
  return recipe !== undefined && !storedDeleted(recipe as never) && !wasHanded(recipe as never);
}

/**
 * Entries land in a face's catalog half, which every device of the face writes: a title the half lacks lands whole, and one it
 * holds takes only the fields that moved, so what another device moved at the same moment stands beside them.
 */
async function landEntries(half: { doc(): LarDoc | undefined; change(fn: (d: LarDoc) => void): unknown }, entries: ReadonlyArray<readonly [string, LarTiddlerRecord]>): Promise<void> {
  const puts: Record<string, unknown> = {}, moves: Record<string, MovedFields> = {};
  for (const [title, entry] of entries) {
    const held = ownEntry(half.doc()?.tiddlers, title) as StoredLarRecord | undefined;
    if (held === undefined) puts[title] = storedRecord(entry); else moves[title] = movedFields(held, entry);
  }
  await landRecords(half, puts, [], moves);
}

export async function applyShares(deps: ShareApplyDeps): Promise<ShareApplied> {
  const lines = await deps.entries(), remembered = await deps.landed?.read() ?? new Map<string, LandedShare>();
  // A SHARE MISSING FROM THE FILE ends where a person names it: the memory says whom it seated.
  const readBack = ([, { entry, seats }]: [string, LandedShare]): ShareEntry => ({ ...entry, read: [...seats.keys()].join(" "), write: [...seats].filter(([, locks]) => [...locks.values()].includes("edit")).map(([who]) => who).join(" ") });
  const takenOut = [...remembered].filter(([share, { seats }]) => seats.size > 0 && deps.unshare?.includes(share) && !lines.some((entry) => shareEntryKey(entry) === share)).map(readBack);
  const entries = [...lines, ...takenOut];
  const halves = new Map<number, Awaited<ReturnType<ShareLitFace["catalog"]>>>();
  for (const face of deps.faces) {
    const tc = performance.now();
    halves.set(face.handleIndex, await face.catalog().catch(() => null));
    if (face.group) deps.log?.(`[share-apply] ${faceWho(face.handleIndex)}'s catalog half ${halves.get(face.handleIndex) ? "read" : "unread"} (${Math.round(performance.now() - tc)}ms)`);
  }
  const entryIn = (doc: LarDoc | undefined, bag: string): StoredLarRecord | undefined => ownEntry(doc?.tiddlers, bag) as StoredLarRecord | undefined;
  const kept = new Set<string>();
  // THE ENTRY'S OWN OWNER WINS: a grantee's half names a shared bag too (by reference), so under the grantee's wear its half
  // alone opens and would read as the owner's. Where an entry names its owner, only that face owns the bag here: a
  // reader never delegates the bag onward, and the grant waits for its owner's wear, unnamed and unflagged.
  const namedOwner = (entry: ShareEntry): number | null | undefined =>
    entry.owner ? faceByKey(entry.owner, deps.faces)?.handleIndex ?? null : undefined;
  // The face that holds `title` (the bag's own entry, or a house canon wiki's recipe entry) in an open half, the entry's named owner winning.
  const ownerOf = (entry: ShareEntry, title: string = shareEntryBag(entry)): number | null => {
    const named = namedOwner(entry);
    for (const face of deps.faces) {
      const held = entryIn(halves.get(face.handleIndex)?.doc(), title);
      // A FACE THAT HOLDS THE ENTRY BY A HAND-OVER never owns the bag, a writer included: only its owner gives a seat on it.
      if (held === undefined || wasHanded(held)) continue;
      if (named !== undefined && named !== face.handleIndex) continue;
      // An entry no owner claimed never takes a face whose own wiki of that word stands shared under an entry of its own.
      if (named === undefined && entries.some((r) => r !== entry && r.slug === entry.slug && r.owner && r.owner === face.key)) continue;
      return face.handleIndex;
    }
    return null;
  };
  const owed = owedGrants({ entries: entries, faces: deps.faces, ownerOf: (_bag, entry) => ownerOf(entry), houseCanon: isHouseCanonBag });
  // A HOUSE CANON WIKI'S HAND-OVERS: no delegation (canon reads from the floor), yet each face the entry names takes the wiki's
  // recipe entry from the face whose half stood the wiki, as a custom wiki's grantee does, so its catalog names the wiki.
  const houseRecipe = (entry: ShareEntry): string | null =>
    entry.kind === "wiki" && isHouseCanonBag(shareEntryBag(entry)) ? recipeUri("catalog", entry.slug) : null;
  /**
   * WHETHER THE LANDER OWNS a house canon wiki whose recipe no open half holds unmarked: the face the entry names as its owner,
   * else the face whose open half minted the canon's entry, else a face the entry names neither reader nor writer (the lander of
   * a wiki no face stood). A grantee's replay of the landing reads as none of these.
   */
  const namedHouseOwner = (entry: ShareEntry, face: number): boolean => {
    const bag = shareEntryBag(entry), named = namedOwner(entry);
    if (named !== undefined) return named === face;
    const minter = deps.faces.find((f) => entryIn(halves.get(f.handleIndex)?.doc(), bag) !== undefined);
    if (minter !== undefined) return minter.handleIndex === face;
    const answer = resolveShare({ bag, entries: [entry], faces: deps.faces });
    return !answer.read.includes(face) && !answer.write.includes(face);
  };
  // THE FACE THAT STOOD THE WIKI holds its recipe entry unmarked, so `ownerOf` names it, a reader or a writer of its own share
  // included. A grantee's copy carries the hand-over's mark, so a grantee never hands the entry back to the owner or onward.
  const holderOf = (entry: ShareEntry, recipe: string): number | null => ownerOf(entry, recipe);
  const handOvers: OwedGrant[] = [];
  for (const entry of entries) {
    const bag = shareEntryBag(entry), recipe = houseRecipe(entry);
    if (recipe === null || handOvers.some((h) => h.bag === bag)) continue;
    const holder = holderOf(entry, recipe);
    if (holder === null) continue;
    const answer = resolveShare({ bag, entries: [entry], faces: deps.faces, owner: holder });
    for (const grantee of answer.read) if (grantee !== holder) handOvers.push({ share: shareEntryKey(entry), bag, owner: holder, grantee, access: answer.write.includes(grantee) ? "edit" : "read" });
  }
  /** The catalog entries a grant hands its grantee: a house canon wiki's recipe entry alone, else the bag's entry and each shared wiki's recipe entry over it. */
  const titlesOf = (entry: ShareEntry): string[] => {
    const recipe = houseRecipe(entry);
    return recipe !== null ? [recipe] : [shareEntryBag(entry), ...(entry.kind === "wiki" ? [recipeUri("catalog", entry.slug)] : [])];
  };
  // AN UNSHARED ENTRY TAKES ITS LANDED GRANTS BACK: the owner's hive revokes each reader the entry named, and no delegation lands.
  const byKey = (key: string): ShareEntry | undefined => entries.find((r) => shareEntryKey(r) === key) ?? entries.find((r) => r.slug === key);
  const entryOf = (g: OwedGrant): ShareEntry => entries.find((r) => shareEntryKey(r) === g.share)!;
  const unshared = new Set((deps.unshare ?? []).flatMap((key) => byKey(key) ?? []));
  /** A TORN MEMORY OPENS NOTHING: this device seated somebody here and cannot say whom, so an ended guest could stand among the names. A line that shares it says the whole of it afresh. */
  const torn = (entry: ShareEntry): boolean => remembered.get(shareEntryKey(entry))?.torn === true && !(deps.afresh ?? []).some((a) => byKey(a.slug) === entry) && !unshared.has(entry);
  const grants = [...owed, ...handOvers].filter((g) => !unshared.has(entryOf(g)) && !torn(entryOf(g)));
  const keyAt = (index: number): string | null => deps.faces.find((f) => f.handleIndex === index)?.key ?? null;
  const seats = new Map([...remembered].map(([share, { seats: held }]) => [share, new Map([...held].map(([who, locks]) => [who, new Map(locks)] as const))] as const));
  const endedElsewhere: SeatNamed[] = [], endingsOwed: SeatNamed[] = [], cardEnds: SeatHeld[] = [];
  const left: SeatNamed[] = [];
  const leaves = (entry: ShareEntry, grantee: number | undefined): void => { const slug = shareEntryKey(entry); if (grantee !== undefined && !left.some((one) => one.slug === slug && one.grantee === grantee)) left.push({ slug, kind: entry.kind, grantee }); };
  const heldBy = (entry: ShareEntry, owner: number, who: string, locks: readonly string[]): number | undefined => {
    const circle = bareId(who), slug = shareEntryKey(entry), at = cardEnds.findIndex((one) => one.slug === slug && one.circle === circle);
    const grantee = deps.faces.find((f) => f.group && bareId(f.group) === circle)?.handleIndex;
    const one: SeatHeld = { slug, kind: entry.kind, owner, ...(grantee === undefined ? {} : { grantee }), circle, locks: [...new Set([...cardEnds[at]?.locks ?? [], ...locks])] };
    if (at < 0) cardEnds.push(one); else cardEnds[at] = one;
    return grantee;
  };
  /** What this device last asked for that face, or nothing where a person names the face on this line. */
  const landedFor = (entry: ShareEntry, grantee: number): { landed?: ReadonlyMap<string, SeatRight> } => {
    const key = keyAt(grantee), held = key === null ? undefined : remembered.get(shareEntryKey(entry))?.seats.get(key);
    return held === undefined || remembered.get(shareEntryKey(entry))?.torn || (deps.afresh ?? []).some((a) => a.grantee === grantee && byKey(a.slug) === entry) ? {} : { landed: held };
  };
  const gone = (entry: ShareEntry, grantee: number): void => { if (!endedElsewhere.some((one) => one.slug === shareEntryKey(entry) && one.grantee === grantee)) endedElsewhere.push({ slug: shareEntryKey(entry), kind: entry.kind, grantee }); };
  const asked = (entry: ShareEntry, grantee: number, right: SeatRight, locks: readonly string[] | undefined): void => {
    const key = keyAt(grantee), share = shareEntryKey(entry), held = seats.get(share) ?? seats.set(share, new Map()).get(share)!;
    if (key !== null && locks?.length) held.set(key, new Map([...held.get(key) ?? [], ...locks.map((lock) => [lock, right] as const)]));
  };
  const same = (a: LandedSeats | undefined, b: LandedSeats): boolean => JSON.stringify([...a ?? []].map(([who, locks]) => [who, [...locks]])) === JSON.stringify([...b].map(([who, locks]) => [who, [...locks]]));
  /** EACH ENTRY RESTS AS ITS OWN SEATS LAND, so one that waits on a person holds no other back. */
  const restOf = async (share: string, entry: LandedShare["entry"], line: boolean): Promise<void> => {
    const held = seats.get(share);
    if (held !== undefined && !same(remembered.get(share)?.seats, held)) await deps.landed?.rest(share, { entry: { slug: entry.slug, kind: entry.kind, ...(entry.owner ? { owner: entry.owner } : {}) }, line, seats: held });
  };
  const restEntry = (entry: ShareEntry): Promise<void> => restOf(shareEntryKey(entry), entry, remembered.get(shareEntryKey(entry))?.line || (deps.landed?.line(entry) ?? false));
  const retract = deps.retract ?? [], bagFreed = new Set<string>();
  /** A share ended for one lit face: what it handed leaves that face's catalog, under the slug it was handed as. */
  const endFor = async (entry: ShareEntry, owner: number, grantee: number): Promise<void> => {
    const maker = deps.faces.find((f) => f.handleIndex === owner)?.key ?? null;
    if (maker !== null && deps.faces.find((f) => f.handleIndex === grantee)?.group) await deps.ended?.(grantee, entry.slug, maker);
  };
  const lit = (index: number): boolean => Boolean(deps.faces.find((f) => f.handleIndex === index)?.group);
  /** Whether the entry names the face: a writer turned reader keeps the wiki. */
  const stillNamed = (entry: ShareEntry, owner: number, grantee: number): boolean => resolveShare({ bag: shareEntryBag(entry), entries: [entry], faces: deps.faces, owner }).read.includes(grantee);
  const makerAt = (entry: ShareEntry): number | null => { const recipe = houseRecipe(entry); return recipe === null ? ownerOf(entry) : holderOf(entry, recipe); };
  const books = new Map<number, GuestBook | null>();
  const bookOf = async (owner: number): Promise<GuestBook | null> => {
    if (!books.has(owner)) books.set(owner, deps.guests && lit(owner) ? await deps.guests(owner) : null);
    return books.get(owner)!;
  };
  // WHAT A PERSON SAID OF A GUEST GOES TO EACH OF THEIR DEVICES, before any seat moves here: a landing cut short leaves the word, and the next one acts on it.
  const unsaid: SeatNamed[] = [];
  const say = async (entry: ShareEntry | undefined, share: string, grantee: number, away: boolean): Promise<void> => {
    const owner = entry ? makerAt(entry) : null, guest = keyAt(grantee);
    if (grantee === owner) return;
    const book = owner === null ? null : await bookOf(owner);
    if (entry && book && guest !== null) await book.say(entry.slug, guest, away);
    else if (away && deps.guests) unsaid.push({ slug: entry ? shareEntryKey(entry) : share, kind: entry?.kind ?? "wiki", grantee });
  };
  for (const entry of unshared) {
    // A LINE TAKEN AWAY WHOLE leaves a wiki of the household to its default, which lets every face in.
    const owner = makerAt(entry), home = deps.openToHouse?.(entry) === true;
    if (owner !== null) for (const face of deps.faces) if (home || stillNamed(entry, owner, face.handleIndex)) await say(entry, shareEntryKey(entry), face.handleIndex, !home);
  }
  for (const { slug, grantee } of deps.retract ?? []) { const entry = byKey(slug), owner = entry ? makerAt(entry) : null; if (!entry || owner === null || !stillNamed(entry, owner, grantee)) await say(entry, slug, grantee, true); }
  for (const { slug, grantee } of deps.afresh ?? []) { const entry = byKey(slug), owner = entry ? makerAt(entry) : null; if (entry && owner !== null && stillNamed(entry, owner, grantee)) await say(entry, slug, grantee, false); }
  const pair = (entry: ShareEntry, grantee: number): string => `${shareEntryKey(entry)} ${grantee}`;
  /** Who stands away from a share; whose seats on its layer this landing ends; the acts each ending answers. */
  const away = new Set<string>(), leaving = new Map<ShareEntry, string[]>(), answers = new Map<ShareEntry, { readonly book: GuestBook; readonly acts: string[] }>();
  const saidApart: SeatNamed[] = [];
  let revoked = 0;
  const standingShares = new Set<ShareEntry>();
  for (const entry of unshared) {
    const bag = shareEntryBag(entry);
    if (isHouseCanonBag(bag)) {
      // Nothing delegated, so nothing gets revoked: the flags leave, each lit grantee's recipe entry goes as any handed entry
      // does, and the working layer's seat (the write) leaves with the entry. A grantee standing shut keeps the entry standing, so its light ends it.
      for (const h of handOvers.filter((o) => o.bag === bag)) {
        if (!lit(h.grantee)) { standingShares.add(entry); continue; }
        await deps.flag.clear(sharePendingTitle(h, deps.salt));
        try { await endFor(entry, h.owner, h.grantee); }
        catch (e) { standingShares.add(entry); deps.log?.(`[share-apply] ${faceWho(h.grantee)} keeps ${bag} for now: ${e instanceof Error ? e.message : String(e)}`); }
      }
      continue;
    }
    if (ownerOf(entry) === null) { standingShares.add(entry); continue; }
    for (const g of owed.filter((o) => entryOf(o) === entry)) {
      const owner = deps.faces.find((f) => f.handleIndex === g.owner), grantee = deps.faces.find((f) => f.handleIndex === g.grantee);
      if (!owner?.group || !grantee?.group || !halves.get(g.owner) || !deps.revoke) { standingShares.add(entry); continue; }
      try { if (await deps.revoke({ ...g, ownerGroup: owner.group, granteeGroup: grantee.group }) !== false) leaves(entry, g.grantee); await endFor(entry, g.owner, g.grantee); revoked++; await deps.flag.clear(sharePendingTitle(g, deps.salt)); }
      catch (e) { standingShares.add(entry); if (e instanceof SeatNeedsCard) heldBy(entry, g.owner, e.circle, e.locks); deps.log?.(`[share-apply] revoke ${g.bag} ${faceWho(g.owner)} -> ${faceWho(g.grantee)} refused: ${e instanceof Error ? e.message : String(e)}`); }
    }
  }
  // A NAME TAKEN OUT TAKES ITS GRANT BACK: the owner's hive revokes the pair; a face of the pair that stands shut keeps it, named.
  let retracted = 0;
  const stillGranted: Array<{ slug: string; grantee: number }> = [];
  for (const r of retract) {
    const entry = byKey(r.slug);
    if (!entry) continue;
    const bag = shareEntryBag(entry);
    if (isHouseCanonBag(bag)) {
      // Nothing delegated to take back: the face's flags leave, and the narrowed entry lands what it still owes.
      const recipe = houseRecipe(entry);
      const holder = recipe === null ? null : holderOf(entry, recipe);
      if (holder !== null) for (const access of ["read", "edit"] as const) await deps.flag.clear(sharePendingTitle({ bag, owner: holder, grantee: r.grantee, access }, deps.salt));
      if (holder !== null && !stillNamed(entry, holder, r.grantee) && !lit(r.grantee)) stillGranted.push({ slug: r.slug, grantee: r.grantee });
      else if (holder !== null && !stillNamed(entry, holder, r.grantee)) {
        try { await endFor(entry, holder, r.grantee); }
        catch (e) { stillGranted.push({ slug: r.slug, grantee: r.grantee }); deps.log?.(`[share-apply] ${faceWho(r.grantee)} keeps ${bag} for now: ${e instanceof Error ? e.message : String(e)}`); }
      }
      continue;
    }
    const ownerIndex = ownerOf(entry);
    if (ownerIndex === r.grantee) continue;
    const owner = ownerIndex === null ? undefined : deps.faces.find((f) => f.handleIndex === ownerIndex);
    const grantee = deps.faces.find((f) => f.handleIndex === r.grantee);
    if (ownerIndex === null || !owner?.group || !grantee?.group || !halves.get(ownerIndex) || !deps.revoke) { stillGranted.push({ slug: r.slug, grantee: r.grantee }); continue; }
    try {
      // A seat this landing ended itself tells of no other device, so a writer turned reader takes the smaller one.
      if (await deps.revoke({ bag, owner: ownerIndex, grantee: r.grantee, access: "read", ownerGroup: owner.group, granteeGroup: grantee.group, ...(stillNamed(entry, ownerIndex, r.grantee) ? { stays: "read" as const } : {}) }) !== false) { bagFreed.add(pair(entry, r.grantee)); leaves(entry, r.grantee); }
      if (!stillNamed(entry, ownerIndex, r.grantee)) await endFor(entry, ownerIndex, r.grantee);
      retracted++;
      for (const access of ["read", "edit"] as const) await deps.flag.clear(sharePendingTitle({ bag, owner: ownerIndex, grantee: r.grantee, access }, deps.salt));
    } catch (e) {
      stillGranted.push({ slug: r.slug, grantee: r.grantee });
      if (e instanceof SeatNeedsCard) heldBy(entry, ownerIndex, e.circle, e.locks);
      deps.log?.(`[share-apply] retract ${bag} ${faceWho(ownerIndex)} -> ${faceWho(r.grantee)} refused: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  // EACH DEVICE ENDS THE SEATS IT GAVE ITSELF, once for each sending-away it hears, whatever the person said after; a guest asked back then takes a fresh seat.
  for (const entry of entries) {
    const owner = makerAt(entry), book = owner === null ? null : await bookOf(owner);
    if (owner === null || book === null) continue;
    const held = seats.get(shareEntryKey(entry));
    for (const face of deps.faces) {
      if (face.key === null || face.handleIndex === owner || !(held?.has(face.key) || stillNamed(entry, owner, face.handleIndex))) continue;
      const mark = book.read(entry.slug, face.key), owed = mark.raises.filter((act) => !book.acted(act)), named = { slug: shareEntryKey(entry), kind: entry.kind, grantee: face.handleIndex };
      if (mark.apart) saidApart.push(named);
      if (mark.away && !unshared.has(entry)) { away.add(pair(entry, face.handleIndex)); if (stillNamed(entry, owner, face.handleIndex)) gone(entry, face.handleIndex); }
      if (owed.length === 0) continue;
      // A face that stands shut keeps its ending owed, and its light brings the landing back.
      const to = deps.faces.find((f) => f.handleIndex === owner)?.group;
      if (!to || !face.group || !halves.get(owner)) continue;
      const bag = shareEntryBag(entry);
      try {
        if (!isHouseCanonBag(bag)) await deps.revoke?.({ bag, owner, grantee: face.handleIndex, access: "read", ownerGroup: to, granteeGroup: face.group });
        if (mark.away && !unshared.has(entry)) await endFor(entry, owner, face.handleIndex);
      } catch (error) {
        // Another device's word holds them yet, and that device ends it as it hears: this one has done its part.
        if (!(error instanceof SeatNeedsCard)) { deps.log?.(`[share-apply] ${faceWho(face.handleIndex)} sits at ${bag} yet: ${error instanceof Error ? error.message : String(error)}`); continue; }
      }
      bagFreed.add(pair(entry, face.handleIndex));
      if (mark.away) leaving.set(entry, [...leaving.get(entry) ?? [], face.group]);
      const answer = answers.get(entry) ?? answers.set(entry, { book, acts: [] }).get(entry)!;
      answer.acts.push(...owed);
    }
  }
  const acted = async (entry: ShareEntry): Promise<void> => { const answer = answers.get(entry); if (answer) await answer.book.act(answer.acts); };
  const t0 = performance.now();
  deps.log?.(`[share-apply] ${entries.length} share entries, ${deps.faces.filter((f) => f.group).length} lit face(s), ${grants.length} grant(s) owed`);
  let granted = 0, pending = 0, moved = 0;
  const claimed: Array<{ slug: string; grantee: number }> = [];
  for (const g of grants) {
    const tg = performance.now();
    const flag = sharePendingTitle(g, deps.salt);
    if (away.has(pair(entryOf(g), g.grantee))) { await deps.flag.clear(flag); continue; }
    const waited = deps.flag.has ? await deps.flag.has(flag).catch(() => false) : false;
    const owner = deps.faces.find((f) => f.handleIndex === g.owner), grantee = deps.faces.find((f) => f.handleIndex === g.grantee);
    const ownerHalf = halves.get(g.owner), granteeHalf = halves.get(g.grantee);
    // The owner's half names the entry (`ownerOf` read it there); a grantee whose half does not open waits as a shut face does.
    // A maker whose log names no relation yet gives its wiki no key, so its grant waits too.
    const maker = owner?.key ?? null;
    if (!owner?.group || maker === null || !grantee?.group || !ownerHalf || !granteeHalf) { await deps.flag.set(flag); pending++; continue; }
    // BY REFERENCE: the grantee's catalog half names the owner's ONE document; nothing copies its content. A WIKI entry hands
    // over the wiki's own recipe entry beside its canon's, so the grantee mounts the wiki and never only holds its bag; a house
    // canon wiki's hands over its recipe entry alone and delegates nothing.
    const shared = entryOf(g), house = houseRecipe(shared) !== null;
    const titles = titlesOf(shared);
    const owned = titles.map((title) => ({ title, entry: plainRecordOrNull(entryIn(ownerHalf.doc(), title) as never) })).filter((t) => t.entry !== null);
    const word = shared.slug, handle = shareEntryHandle(shared);
    // AN ID ALREADY STANDING HERE ANSWERS FIRST, before any seat: the same document or the same maker goes on, and anyone else's claim lands nothing.
    if (!house && claimsAnothers(entryIn(granteeHalf.doc(), g.bag), entryIn(ownerHalf.doc(), g.bag), maker)) {
      claimed.push({ slug: shareEntryKey(shared), grantee: g.grantee }); await deps.flag.clear(flag); continue;
    }
    let wrote = false;
    try {
      // THE SEAT LANDS FIRST, and names the locks it stands on; the entry then rests those locks, so no catalog names a bag before a seat opens it.
      const delegated = house ? { fresh: false } : await deps.grant({ ...g, ownerGroup: owner.group, granteeGroup: grantee.group, ...(bagFreed.has(pair(shared, g.grantee)) ? {} : landedFor(shared, g.grantee)) });
      // AN ENDED SEAT HANDS OVER NOTHING.
      if (delegated && "gone" in delegated && delegated.gone) { gone(shared, g.grantee); await deps.flag.clear(flag); continue; }
      if (!house) asked(shared, g.grantee, g.access === "edit" ? "edit" : "read", delegated && "locks" in delegated ? delegated.locks : undefined);
      const fresh = !(delegated && delegated.fresh === false);
      const locks = delegated && "locks" in delegated && delegated.locks ? delegated.locks : undefined;
      const handing = owned.map((t) => ({ title: t.title, entry: storedRecord(handedEntry(t.entry!, t.title === g.bag ? locks : undefined, maker, shared.kind === "bag", handle,
        wornEarlier(handedWikiOf(word, entryIn(granteeHalf.doc(), t.title)), handle), house ? undefined : grantee.group!)) as unknown as StoredLarRecord }));
      // An entry the grantee lacks, or holds stale and untouched since its hand-over, takes the owner's entry now; an edited copy keeps its words.
      // A guest that left the wiki takes nothing of it, and no line or count of this landing says so.
      const differs = hasLeftWiki(granteeHalf.doc(), word) ? [] : handing.filter((t) => !sameHandOver(entryIn(granteeHalf.doc(), t.title), t.entry));
      const landing: Array<readonly [string, LarTiddlerRecord]> = [];
      for (const t of differs) {
        const held = entryIn(granteeHalf.doc(), t.title);
        if (copyStandsAsHanded(held)) { landing.push([t.title, t.entry as never]); continue; }
        if (!sameEntry(held, t.entry)) kept.add(t.title);
        if (wasHanded(held) && !sameStamps(held, t.entry)) landing.push([t.title, relocked(held!, t.entry)]);
      }
      const again = differs.some((t) => isEndedShare(entryIn(granteeHalf.doc(), t.title)));
      if (landing.length > 0) { await landEntries(granteeHalf, landing); wrote = true; }
      if (again) deps.standsAgain?.(g.grantee, word);
      await deps.flag.clear(flag);
      granted++;
      // WHAT MOVED: a delegation the roster did not hold, an entry this landing wrote, or a grant that had waited behind its flag.
      if (fresh || wrote || waited) moved++;
      deps.log?.(`[share-apply] grant ${g.bag} ${faceWho(g.owner)} -> ${faceWho(g.grantee)} landed in ${Math.round(performance.now() - tg)}ms`);
    } catch { await deps.flag.set(flag); pending++; deps.log?.(`[share-apply] grant ${g.bag} ${faceWho(g.owner)} -> ${faceWho(g.grantee)} waits (${Math.round(performance.now() - tg)}ms)`); }
  }
  // A RECIPE GRANTS NO SEAT: each bag a shared wiki stacks and its guest cannot read gets named, so the person may share that one too.
  const stayHome: Array<{ slug: string; bag: string; grantee: number; lent?: true }> = [];
  for (const g of grants) {
    const shared = entryOf(g), maker = deps.faces.find((f) => f.handleIndex === g.owner)?.key ?? null;
    if (shared.kind !== "wiki" || maker === null) continue;
    const ownerDoc = halves.get(g.owner)?.doc(), recipe = plainRecordOrNull(entryIn(ownerDoc, recipeUri("catalog", shared.slug)) as never);
    for (const bag of recipe ? bagStackFromRec(recipe) : []) {
      const word = faceBagWord(bag), mine = entryIn(ownerDoc, bag), lent = mine !== undefined && makerOf(mine) !== null;
      if (word === null || word === shared.slug || (entryIn(ownerDoc, bag) === undefined && deps.ofRealm?.(bag))) continue;
      const reads = lent ? entryIn(halves.get(g.grantee)?.doc(), bag) !== undefined
        : entries.some((r) => !unshared.has(r) && r.slug === word && ownerOf(r) === g.owner && resolveShare({ bag, entries: [r], faces: deps.faces, owner: g.owner }).read.includes(g.grantee));
      if (!reads) stayHome.push({ slug: shared.slug, bag: word, grantee: g.grantee, ...(lent ? { lent: true as const } : {}) });
    }
  }
  for (const entry of entries) { await restEntry(entry); if (entry.kind !== "wiki" || !deps.workingLayer) await acted(entry); }
  const workingLayers: ShareWorkingLayerLanded[] = [];
  const refused: unknown[] = [];
  if (deps.workingLayer) {
    for (const entry of entries) {
      if (entry.kind !== "wiki" || torn(entry)) continue;
      const bag = shareEntryBag(entry), ending = unshared.has(entry);
      // THE OWNER: the face whose catalog names the wiki's canon. A house canon wiki shares under the face that holds its recipe
      // as a named owner, else under a lander the entry names its owner; a grantee's replay of this landing never takes it over.
      const lander = deps.lander ?? null, recipe = houseRecipe(entry);
      const ownerIndex = recipe === null ? ownerOf(entry) : holderOf(entry, recipe) ?? (lander !== null && namedHouseOwner(entry, lander) ? lander : null);
      const owner = ownerIndex === null ? undefined : deps.faces.find((f) => f.handleIndex === ownerIndex);
      if (!owner?.group) {
        if (recipe !== null && lander !== null) deps.log?.(`[share-apply] working layer ${entry.slug} waits: ${faceWho(lander)} names no owner of it, so it shares nothing`);
        continue;
      }
      // A maker whose log names no relation yet gives its wiki no key, so no member's catalog could name the layer.
      if (owner.key === null) continue;
      const answer = resolveShare({ bag, entries: [entry], faces: deps.faces, owner: owner.handleIndex });
      const members: Array<{ handleIndex: number; group: string; access: "read" | "write"; landed?: ReadonlyMap<string, SeatRight> }> = [];
      let shut = 0;
      // AN UNSHARED ENTRY NAMES NOBODY, and its landing ends every seat on the layer.
      for (const index of ending ? [] : answer.read) {
        if (index === owner.handleIndex || away.has(pair(entry, index)) || claimed.some((one) => one.slug === shareEntryKey(entry) && one.grantee === index)) continue;
        const face = deps.faces.find((f) => f.handleIndex === index);
        if (!face?.group || !halves.get(index)) { shut++; continue; }   // a face that stands shut, or whose own list does not open, seats at a later landing: its canon grant already waits behind a flag
        const access = answer.write.includes(index) ? "write" : "read";
        members.push({ handleIndex: index, group: face.group, access, ...landedFor(entry, index) });
      }
      const tw = performance.now();
      let bench: ShareWorkingLayerLanded;
      // ONE WIKI THAT REFUSES HOLDS NO OTHER BACK: the rest land and rest, and the first refusal speaks at the end.
      try { bench = await deps.workingLayer(entry, { handleIndex: owner.handleIndex, group: owner.group, handedAs: entry.slug }, members,
        ending ? "all" : [...new Set([...retract.filter((r) => byKey(r.slug) === entry && !answer.read.includes(r.grantee)).flatMap((r) => deps.faces.find((f) => f.handleIndex === r.grantee)?.group ?? []), ...leaving.get(entry) ?? []])]); }
      catch (e) { refused.push(e); continue; }
      if (shut > 0) deps.log?.(`[share-apply] working layer ${entry.slug}: ${shut} face(s) it names stand shut or open no list, and each takes its seat at a later landing`);
      for (const member of members) if (bench.gone?.some((circle) => bareId(circle) === bareId(member.group))) gone(entry, member.handleIndex); else asked(entry, member.handleIndex, member.access === "write" ? "edit" : "read", bench.locks);
      await restEntry(entry);
      const { held: stuck, ...landedLayer } = bench;
      await acted(entry);
      for (const [circle, locks] of stuck ?? []) {
        // A guest sent away from another device leaves that device's seat as it hears; the card ends only what this line itself asks for.
        if (!ending && leaving.get(entry)?.some((group) => bareId(group) === bareId(circle)) && !retract.some((r) => byKey(r.slug) === entry && deps.faces.find((f) => f.handleIndex === r.grantee)?.group === circle)) continue;
        const grantee = heldBy(entry, owner.handleIndex, circle, locks);
        if (ending) standingShares.add(entry);
        else for (const r of retract) if (byKey(r.slug) === entry && r.grantee === grantee && !stillGranted.some((one) => one.slug === r.slug && one.grantee === grantee)) stillGranted.push({ slug: r.slug, grantee });
      }
      for (const circle of bench.removed) leaves(entry, deps.faces.find((f) => f.group && bareId(f.group) === bareId(circle))?.handleIndex);
      workingLayers.push({ ...landedLayer, owner: owner.handleIndex });
      deps.log?.(`[share-apply] working layer ${entry.slug} (${members.length} member face(s)) landed in ${Math.round(performance.now() - tw)}ms`);
    }
  }
  // WHO LEFT THE FILE AND SITS ON A LOCK STILL gets named; one the lock lacks leaves the memory.
  const unlisted: string[] = [];
  for (const [share, { entry, line: wasLine, torn: unread }] of remembered) {
    // A WIKI'S FIRST LINE may come by the file alone, so whoever the household default seated counts from this landing on.
    const stands = lines.find((one) => shareEntryKey(one) === share), held = seats.get(share)!, line = wasLine || (stands !== undefined && deps.landed!.line(stands));
    if (!line || (!stands && deps.landed!.goesOn(share))) continue;
    if (unread && !stands) { unlisted.push(share); continue; }
    const owner = deps.faces.find((f) => f.key !== null && f.key === entry.owner)?.handleIndex ?? (stands ? ownerOf(stands) : null);
    const named = stands && !unshared.has(stands) ? resolveShare({ bag: shareEntryBag(stands), entries: [stands], faces: deps.faces, ...(owner === null ? {} : { owner }) }).read : [];
    for (const [who, locks] of [...held]) {
      const grantee = deps.faces.find((f) => f.key === who)?.handleIndex;
      if (grantee === undefined || owner === null || grantee === owner || named.includes(grantee)) continue;
      const sits = await deps.sits?.(owner, grantee, [...locks.keys()]) ?? null;
      if (sits) endingsOwed.push({ slug: share, kind: entry.kind, grantee, ...(stands ? {} : { whole: true }) }); else if (sits === false) held.delete(who);
    }
    await restOf(share, entry, line);
  }
  // A refusal speaks last, and says what this landing owes beside it.
  if (refused.length > 0) { for (const { slug, grantee } of endingsOwed) deps.log?.(`[share-apply] ${faceWho(grantee)} left the line for ${slug} and reads it yet`); throw refused[0]; }
  const waiting = new Set<string>();
  for (const entry of entries) for (const name of resolveShare({ bag: shareEntryBag(entry), entries: [entry], faces: deps.faces }).waiting) waiting.add(name);
  deps.log?.(`[share-apply] done in ${Math.round(performance.now() - t0)}ms: ${granted} granted, ${pending} pending, ${workingLayers.length} working layer(es)`);
  const ownerless = entries.filter((entry) => !isHouseCanonBag(shareEntryBag(entry)) && ownerOf(entry) === null);
  const handedHere = (entry: ShareEntry): boolean => deps.faces.some((face) => Object.values(halves.get(face.handleIndex)?.doc()?.tiddlers ?? {}).some((held) => {
    const by = makerOf(held as StoredLarRecord), title = plainRecordOrNull(held as StoredLarRecord)?.tiddler.title;
    return by !== null && (!entry.owner || by === entry.owner) && title === shareEntryBag(entry);
  }));
  const notTheOwner = ownerless.filter(handedHere).map(shareEntryKey).sort();
  const unowned = ownerless.filter((entry) => !handedHere(entry)).map(shareEntryKey).sort();
  const standing = [...standingShares].map(shareEntryKey).sort();
  // Who still sits by another device's word has not left.
  const leftWhole = left.filter((one) => !cardEnds.some((held) => held.slug === one.slug && held.grantee === one.grantee));
  return { granted, moved, pending, ...(claimed.length > 0 ? { claimed } : {}), ...(leftWhole.length > 0 ? { left: leftWhole } : {}), ...(cardEnds.length > 0 ? { cardEnds } : {}), ...(endedElsewhere.length > 0 ? { endedElsewhere } : {}), ...(endingsOwed.length > 0 ? { endingsOwed } : {}), ...(saidApart.length > 0 ? { saidApart } : {}), ...(unsaid.length > 0 ? { unsaid } : {}), ...(unlisted.length > 0 ? { unlisted } : {}), ...(entries.some(torn) ? { unremembered: entries.filter(torn).map(shareEntryKey) } : {}), ...(kept.size > 0 ? { kept: [...kept].sort() } : {}), ...(stayHome.length > 0 ? { stayHome } : {}), waiting: [...waiting].sort(), workingLayers, unowned, ...(notTheOwner.length > 0 ? { notTheOwner } : {}), ...(deps.unshare ? { revoked, standing } : {}), ...(deps.retract ? { retracted, stillGranted } : {}) };
}
