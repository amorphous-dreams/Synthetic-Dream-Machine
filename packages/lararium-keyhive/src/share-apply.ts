/**
 * share-apply — THE SHARE CONFIG LANDS, by reference and delegation, never a copy (sealed-store#/the-share-config).
 *
 * For every grant the entries owe (`owedGrants` over the one resolver), where the owner face and the grantee face both stand lit
 * here: the bag's catalog entry (its document's url, which the owner's catalog half holds) lifts into the grantee's catalog half,
 * so the grantee resolves the ONE document, and the owner's hive delegates the bag to the grantee's. A grant whose owner or
 * grantee stands shut waits behind an opaque flag in the vessel state (`sharePendingTitle`: no face, no bag, no access),
 * and the next light that runs this lands it and clears the flag. A name no face carries waits, named, in the answer.
 *
 * A FACE'S CATALOG HALF OPENS ONLY WHILE THAT FACE STANDS WORN: it rests sealed under the face's own content key, and the
 * island's one holder carries the worn face's. So a lit grantee that stands beside the worn owner takes its grant in two
 * acts, each by an event and none by a clock: the owner's hive delegates NOW and the entry CARRIES in the vessel state
 * (`carry`, a vessel-held entry no face reads); the grantee's own wear LIFTS the carried entry into its own half and the carry
 * leaves. The landing never asks for a half it cannot open.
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
 * A HANDED WIKI NEVER MEETS ITS READER'S OWN WORD: its entries rest in the reader's catalog under the slug its key computes
 * (`handed-wiki`, the maker's relation and the word), whether the word stands free or taken, and its maker's working layer is named under
 * that slug too. So a reader's own `notes` and each `notes` handed to it stand side by side, alike on every device and in any order.
 * A house canon wiki keeps its word (no face made it), and so does a lone bag: two bags of one word wait on one another, named (`sameWord`).
 *
 * A HANDED ENTRY IS NO SNAPSHOT, AND A GRANTEE'S OWN EDIT STANDS: every entry a landing hands over carries the digest of what it
 * handed (`meta.shareHanded`, `handedEntry`). Where the owner's entry changed since, the next landing hands it over again, into the
 * grantee's open half or by the carry its next wear lifts, but only over a copy that still reads as handed (its fields still
 * digest to its own stamp). A grantee that edited its entry (a layer it added, `lares wiki add-bag`) keeps its edit, and the
 * landing names that entry (`kept`); an older carry never writes over a newer edit. An entry that still reads the same writes nothing.
 *
 * DAM: a catalog half takes a handed entry only through mesh's `landRecords` door.
 * Meme: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-share-config
 */
import { faceWho } from "@lararium/mesh/face-who";
import { isHouseCanonBag } from "@lararium/mesh/kahu-canon-reach";
import {
  owedGrants,
  resolveShare,
  sharePendingTitle,
  shareEntryBag,
  shareEntryKey,
  type OwedGrant,
  type ShareFace,
  type ShareEntry,
} from "@lararium/mesh/share-config";
import { ownEntry, plainRecordOrNull, storedDeleted, type StoredLarRecord } from "@lararium/mesh/stored-value";
import { bagUri, recipeUri } from "@lararium/mesh/lar-uris";
import { handedSlugOf, wikiEntryTitle, wikiEntryUnder } from "@lararium/mesh/handed-wiki";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { landRecords, movedFields, storedRecord, storedSides, type MovedFields } from "@lararium/mesh/stored-record";
import { tiddlerText, type LarDoc } from "@lararium/mesh/base-doc";
import { type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";

/** A face of the vessel as the share door reads it: its handle index, its key and pet-name, and, while lit, its group and catalog half. */
export interface ShareLitFace extends ShareFace {
  readonly group: string | null;
  /** The face's own catalog half, or null while it stands shut. */
  readonly catalog: () => Promise<{ doc(): LarDoc | undefined; change(fn: (d: LarDoc) => void): unknown } | null>;
}

export interface ShareApplyDeps {
  readonly entries: () => Promise<readonly ShareEntry[]>;
  readonly faces: readonly ShareLitFace[];
  /**
   * The entries that wait for a face's wear, in the vessel state: `put` keeps one catalog entry for (grantee group, entry title:
   * a bag's entry, or a shared wiki's recipe entry), `list` reads
   * a group's, `clear` drops one. Absent: a grantee whose half does not open here waits behind its flag (a composer with no
   * vessel state).
   */
  readonly carry?: {
    put(granteeGroup: string, bag: string, entry: StoredLarRecord): Promise<void>;
    list(granteeGroup: string): Promise<ReadonlyArray<{ readonly bag: string; readonly entry: StoredLarRecord }>>;
    clear(granteeGroup: string, bag: string): Promise<void>;
  };
  /**
   * Delegate `bag` from the owner face's hive to the grantee's (both lit). It MAY answer `fresh`: false where the owner's roster
   * already held that delegation (the roster's own read), so a replay counts as no move; a port that answers nothing reads fresh.
   * It answers the `locks` the seat stands on, which the hand-over rests in the grantee's entry.
   */
  readonly grant: (g: OwedGrant & { readonly ownerGroup: string; readonly granteeGroup: string }) => Promise<void | { readonly fresh?: boolean; readonly locks?: readonly string[] }>;
  /**
   * Take `bag` back from the grantee's hive at the owner's (both lit): the undoing of `grant`. Only a landing that names `unshare`
   * calls it. Absent, an unshared entry's grants stay standing and the landing names them (`standing`).
   */
  readonly revoke?: (g: OwedGrant & { readonly ownerGroup: string; readonly granteeGroup: string }) => Promise<void>;
  /** The entries (`shareEntryKey`; a slug alone names its first) the operator unshares now: their grants revoke instead of landing, and their working layers seat no one. The entries still stand in `entries` for this landing. */
  readonly unshare?: readonly string[];
  /**
   * The faces a share line took out of an entry (`--read-remove`, `--write-remove`; a writer demoted to a reader among them), by
   * slug and handle index, the entry in `entries` already narrowed: the owner's hive revokes each one's landed grant (by the pair),
   * and the grants loop then lands whatever the narrowed entry still owes it (a read grant for a demoted writer).
   */
  readonly retract?: ReadonlyArray<{ readonly slug: string; readonly grantee: number }>;
  /** `has` (optional) reads whether a grant's flag stood before this landing: a grant that waited counts as a move when it lands. */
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
  readonly workingLayer?: (entry: ShareEntry, owner: { readonly handleIndex: number; readonly group: string; readonly handedAs: string }, members: ReadonlyArray<{ readonly handleIndex: number; readonly group: string; readonly access: "read" | "write" }>, unheard: boolean) => Promise<ShareWorkingLayerLanded>;
}

/** One wiki entry's working layer as the landing reports it. */
export interface ShareWorkingLayerLanded {
  readonly slug: string; readonly members: number;
  /** Each circle whose seat this landing ended. */
  readonly removed: readonly string[];
  /** Each member face (its handle index) that held a writer's seat and reads alone from this landing on. */
  readonly demoted?: readonly number[];
  /** How many member faces this landing seated that the roster did not already hold (a replay seats none). */
  readonly seated?: number;
  /** The handle index of the face that owns the working layer on this vessel: a vessel-local answer for the operator's own door. */
  readonly owner?: number;
}

export interface ShareApplied {
  /** Each entry a grantee edited since its hand-over: its edit stands over the owner's newer entry, named so a person weighs it. */
  readonly kept?: readonly string[];
  /** Each shared bag that waits because the face it goes to holds another of the same word, its own or another maker's; neither one moved. */
  readonly sameWord?: ReadonlyArray<{ readonly slug: string; readonly grantee: number; readonly maker?: number }>;
  readonly granted: number;
  /**
   * Of the granted, how many MOVED something this landing: a delegation the owner's roster did not hold yet, an entry written into
   * a grantee's open half, or a grant that had waited behind its flag. A replay over a landed share moves none, so a door that
   * reports a landing (the seed) says nothing for it.
   */
  readonly moved: number;
  /** How many grants wait behind a shut face (a count; the flags name nothing). */
  readonly pending: number;
  /** Of the granted, how many entries carry in the vessel state until their grantee stands worn (its half opens then). */
  readonly carried: number;
  /** How many carried entries this landing lifted into a half that opens here (the worn face's). */
  readonly lifted: number;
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

/**
 * THE WEAR LIFTS WHAT CARRIED: each entry the vessel state carries for `group` lands in that face's own catalog half (by
 * reference: the entry names the owner's ONE document) and the carry leaves. The face's stand runs it once its half opens, and
 * every share landing runs it for the half it holds open. An entry the half already names writes nothing; a replay lifts none.
 * Answers how many carries left.
 */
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
 */
export function handedEntry(entry: LarTiddlerRecord, locks?: readonly string[], maker?: string, word?: string): LarTiddlerRecord {
  return { tiddler: entry.tiddler, meta: { ...(entry.meta ?? {}), shareHanded: JSON.stringify(fieldDigests(entry)), ...(locks ? { shareLocks: locks.join(" ") } : {}), ...(maker ? { shareMaker: maker } : {}), ...(word ? { shareWord: word } : {}) } } as LarTiddlerRecord;
}

const metaOf = (held: StoredLarRecord | undefined): { shareHanded?: unknown; shareLocks?: unknown; shareMaker?: unknown } | undefined =>
  held ? plainRecordOrNull(held)?.meta as { shareHanded?: unknown; shareLocks?: unknown; shareMaker?: unknown } | undefined : undefined;

/** The relation of the face that handed an entry over; null where none did. */
const makerOf = (held: StoredLarRecord | undefined): string | null => { const maker = metaOf(held)?.shareMaker; return typeof maker === "string" ? maker : null; };

/** The locks a hand-over rested beside a bag's entry; null where the entry came by no hand-over. */
export function handedLocks(held: StoredLarRecord | undefined): readonly string[] | null {
  const meta = metaOf(held);
  if (typeof meta?.shareHanded !== "string") return null;
  return typeof meta.shareLocks === "string" ? meta.shareLocks.split(" ").filter(Boolean) : [];
}

/** Whether a held copy names the same fields and the same locks as the entry a hand-over would hand now. */
const sameHandOver = (held: StoredLarRecord | undefined, handing: StoredLarRecord): boolean =>
  sameEntry(held, handing) && (metaOf(held)?.shareLocks ?? null) === (metaOf(handing)?.shareLocks ?? null);

/** A grantee's edited copy keeps its words and takes the locks the hand-over names now. */
const relocked = (held: StoredLarRecord, handing: StoredLarRecord): LarTiddlerRecord => {
  const plain = plainRecordOrNull(held)!, locks = metaOf(handing)?.shareLocks;
  const { shareLocks: _old, ...meta } = (plain.meta ?? {}) as Record<string, unknown>;
  return { tiddler: plain.tiddler, meta: { ...meta, ...(typeof locks === "string" ? { shareLocks: locks } : {}) } } as LarTiddlerRecord;
};

/**
 * May a hand-over write over the copy a grantee holds? Where none stands, yes; where each field still digests to a stamp a
 * hand-over left, yes (the grantee never touched it). Two devices that each took a newer entry apart leave two stamps, and the
 * copy they meet as may hold a field of each: every stamp that stands speaks for it; where the grantee edited it, or it bears no stamp at all, no: its edit
 * stands, and the landing names it.
 */
export function copyStandsAsHanded(held: StoredLarRecord | undefined): boolean {
  if (held === undefined) return true;
  const sides = storedSides((held as { meta?: object }).meta, "shareHanded");
  const stamps = (sides.length > 0 ? sides : [metaOf(held)?.shareHanded]).map(stampOf).filter((stamp) => stamp !== null);
  if (stamps.length === 0) return false;
  const reads = fieldDigests(held);
  return [...new Set([reads, ...stamps].flatMap((map) => Object.keys(map)))].every((key) => stamps.some((stamp) => stamp[key] === reads[key]));
}

/** Whether a catalog entry reached its holder by a hand-over (it bears the stamp), so its holder never minted it. */
export function wasHanded(held: StoredLarRecord | undefined): boolean {
  return typeof (held ? (plainRecordOrNull(held)?.meta as { shareHanded?: unknown } | undefined)?.shareHanded : undefined) === "string";
}

/**
 * Whether a face made the wiki of this word itself: its half holds the bag's own entry, live, with no hand-over's stamp, and that
 * entry names another document than the one a share hands over. Such a wiki belongs to its face, so a hand-over never writes
 * over its entries and never lays another maker's layer under its word. The same document with no stamp reads as an edited copy.
 */
export function madeItsOwn(half: LarDoc | undefined, slug: string, handedUrl?: string | null): boolean {
  const held = ownEntry(half?.tiddlers, bagUri(slug)) as StoredLarRecord | undefined;
  if (held === undefined || storedDeleted(held) || wasHanded(held)) return false;
  return handedUrl == null || tiddlerText(held) !== handedUrl;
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

/** The word a handed title speaks: a bag's own entry, or a wiki's recipe entry. */
const wordOf = (title: string): string | null => [recipeUri("catalog", ""), bagUri("")].flatMap((head) => title.startsWith(head) ? [title.slice(head.length)] : [])[0] ?? null;

export async function liftCarriedShares(input: {
  readonly group: string; readonly handleIndex?: number;
  readonly half: { doc(): LarDoc | undefined; change(fn: (d: LarDoc) => void): unknown };
  readonly carry: NonNullable<ShareApplyDeps["carry"]>;
  readonly log?: (line: string) => void;
  /** Each entry the grantee edited since its hand-over: its edit stands over the carried entry, named here. */
  readonly kept?: (title: string) => void;
  /** Each word this face already gave a bag or wiki of its own: the carried one waits whole, and nothing of the face's own moves. */
  readonly ownWord?: (slug: string) => void;
  /** Whether the face that handed the copy this face holds still shares that word with it. Absent, it counts as sharing: the carried wiki waits for a landing, which reads the entries. */
  readonly sharesStill?: (maker: string, slug: string) => boolean;
}): Promise<number> {
  const waitingEntries = await input.carry.list(input.group);
  // A WIKI ARRIVES WHOLE: its bag's entry and its recipe's land in one change, so no reader finds a wiki named and its document missing.
  const landing: Array<readonly [string, LarTiddlerRecord]> = [], lifting: string[] = [];
  for (const waitingEntry of waitingEntries) {
    const word = wordOf(waitingEntry.bag);
    const handed = word === null ? undefined : tiddlerText(waitingEntries.find((w) => w.bag === bagUri(word))?.entry);
    if (word !== null && madeItsOwn(input.half.doc(), word, handed)) {
      input.ownWord?.(word);
      input.log?.(`[share-apply] ${input.handleIndex === undefined ? "the worn face" : faceWho(input.handleIndex)} made its own "${word}"; the one shared with it waits`);
      continue;
    }
    const here = word === null ? null : makerOf(ownEntry(input.half.doc()?.tiddlers, bagUri(word)) as StoredLarRecord | undefined), by = makerOf(waitingEntry.entry);
    if (word !== null && here !== null && by !== null && here !== by && (input.sharesStill?.(here, word) ?? true)) continue;
    // AN ENTRY THE HALF HOLDS TAKES THE CARRIED ONE where they differ and the copy still reads as handed; a grantee's edit stands.
    const held = ownEntry(input.half.doc()?.tiddlers, waitingEntry.bag) as StoredLarRecord | undefined;
    if (!sameHandOver(held, waitingEntry.entry)) {
      if (copyStandsAsHanded(held)) landing.push([waitingEntry.bag, waitingEntry.entry as never]);
      else {
        // The edit stands; the locks the hand-over names now still reach the copy, or the grantee's hive would ask about old ones.
        landing.push([waitingEntry.bag, relocked(held!, waitingEntry.entry)]);
        if (!sameEntry(held, waitingEntry.entry)) { input.kept?.(waitingEntry.bag); input.log?.(`[share-apply] ${input.handleIndex === undefined ? "the worn face" : faceWho(input.handleIndex)} edited its copy of ${waitingEntry.bag}; its edit stands over the carried entry`); }
      }
    }
    lifting.push(waitingEntry.bag);
  }
  if (landing.length > 0) await landEntries(input.half, landing);
  for (const bag of lifting) {
    await input.carry.clear(input.group, bag);
    input.log?.(`[share-apply] a carried entry landed in ${input.handleIndex === undefined ? "the worn face" : faceWho(input.handleIndex)}'s catalog half`);
  }
  return lifting.length;
}

export async function applyShares(deps: ShareApplyDeps): Promise<ShareApplied> {
  const entries = await deps.entries();
  const halves = new Map<number, Awaited<ReturnType<ShareLitFace["catalog"]>>>();
  for (const face of deps.faces) {
    const tc = performance.now();
    halves.set(face.handleIndex, await face.catalog().catch(() => null));
    if (face.group) deps.log?.(`[share-apply] ${faceWho(face.handleIndex)}'s catalog half ${halves.get(face.handleIndex) ? "read" : "opens at that face's own wear"} (${Math.round(performance.now() - tc)}ms)`);
  }
  const entryIn = (doc: LarDoc | undefined, bag: string): StoredLarRecord | undefined => ownEntry(doc?.tiddlers, bag) as StoredLarRecord | undefined;
  // THE WEAR LIFTS WHAT CARRIED, here as at the worn face's own stand (`liftCarriedShares`).
  let lifted = 0;
  const kept = new Set<string>();
  // A WORD TWO MAKERS CHOSE names two wikis: the grantee's own stands untouched, and the shared one waits, named with the face it waits for.
  // `maker` names the face whose wiki waits behind another maker's shared one; with none, it waits behind the grantee's own.
  const sameWord = new Map<string, { readonly slug: string; readonly grantee: number; readonly maker?: number }>();
  const meets = (slug: string, grantee: number, maker?: number): void => { sameWord.set(`${grantee} ${maker ?? "own"} ${slug}`, { slug, grantee, ...(maker === undefined ? {} : { maker }) }); };
  /** The slug a reader's catalog names an entry's wiki under: computed from its key, save where the house made the wiki or the entry shares a bag alone. */
  const handedAs = (entry: ShareEntry, maker: string): string =>
    entry.kind === "wiki" && !isHouseCanonBag(shareEntryBag(entry)) ? handedSlugOf(maker, entry.slug) : entry.slug;
  const reaches = (maker: string, slug: string, reader: number): boolean => entries.some((r) => r.owner === maker && handedAs(r, maker) === slug
    && resolveShare({ bag: shareEntryBag(r), entries: [r], faces: deps.faces }).read.includes(reader));
  for (const face of deps.faces) {
    const own = halves.get(face.handleIndex);
    if (face.group && own && deps.carry) lifted += await liftCarriedShares({ group: face.group, handleIndex: face.handleIndex, half: own, carry: deps.carry, kept: (t) => kept.add(t), ownWord: (slug) => meets(slug, face.handleIndex), sharesStill: (maker, slug) => reaches(maker, slug, face.handleIndex), ...(deps.log ? { log: deps.log } : {}) });
  }
  // THE ENTRY'S OWN OWNER WINS: a grantee's half names a shared bag too (by reference), so under the grantee's wear its half
  // alone opens and would read as the owner's. Where an entry names its owner, only that face owns the bag here: a
  // reader never delegates the bag onward, and the grant waits for its owner's wear, unnamed and unflagged.
  const namedOwner = (entry: ShareEntry): number | null | undefined =>
    entry.owner ? deps.faces.find((f) => f.key === entry.owner)?.handleIndex ?? null : undefined;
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
  /** A carry its grantee never wore leaves with the grant that put it, so no later wear lifts an entry the share took back. */
  const dropCarried = async (granteeGroup: string | null | undefined, entry: ShareEntry): Promise<void> => {
    if (!granteeGroup || !deps.carry) return;
    // Another maker's carry under the same word stays: the titles meet, and the maker each entry names tells them apart.
    const titles = titlesOf(entry);
    for (const { bag, entry: carried } of await deps.carry.list(granteeGroup)) {
      const by = makerOf(carried);
      if (entry.owner && by !== null && by !== entry.owner) continue;
      if (titles.includes(by === null ? bag : wikiEntryTitle(bag, handedAs(entry, by), entry.slug))) await deps.carry.clear(granteeGroup, bag);
    }
  };
  // AN UNSHARED ENTRY TAKES ITS LANDED GRANTS BACK: the owner's hive revokes each reader the entry named, and no delegation lands.
  const byKey = (key: string): ShareEntry | undefined => entries.find((r) => shareEntryKey(r) === key) ?? entries.find((r) => r.slug === key);
  const entryOf = (g: OwedGrant): ShareEntry => entries.find((r) => shareEntryKey(r) === g.share)!;
  const unshared = new Set((deps.unshare ?? []).flatMap((key) => byKey(key) ?? []));
  const grants = [...owed, ...handOvers].filter((g) => !unshared.has(entryOf(g)));
  let revoked = 0;
  const standingShares = new Set<ShareEntry>();
  for (const entry of unshared) {
    const bag = shareEntryBag(entry);
    if (isHouseCanonBag(bag)) {
      // Nothing delegated: the hand-over's carries and flags leave; a recipe entry a grantee's own wear already lifted names a
      // wiki whose canon every face reads anyway, and the working layer's seat (the write) leaves with the entry.
      // EVERY FACE THE ENTRY NAMES loses its carry, the recipe's holder worn or not: nothing delegated, so the unshare always
      // completes, and no later wear lifts an entry the share took back.
      const named = resolveShare({ bag, entries: [entry], faces: deps.faces });
      for (const index of new Set([...named.read, ...named.write])) await dropCarried(deps.faces.find((f) => f.handleIndex === index)?.group, entry);
      for (const h of handOvers.filter((o) => o.bag === bag)) await deps.flag.clear(sharePendingTitle(h, deps.salt));
      continue;
    }
    if (ownerOf(entry) === null) { standingShares.add(entry); continue; }
    for (const g of owed.filter((o) => entryOf(o) === entry)) {
      const owner = deps.faces.find((f) => f.handleIndex === g.owner), grantee = deps.faces.find((f) => f.handleIndex === g.grantee);
      if (!owner?.group || !grantee?.group || !halves.get(g.owner) || !deps.revoke) { standingShares.add(entry); continue; }
      try { await deps.revoke({ ...g, ownerGroup: owner.group, granteeGroup: grantee.group }); revoked++; await deps.flag.clear(sharePendingTitle(g, deps.salt)); await dropCarried(grantee.group, entry); }
      catch (e) { standingShares.add(entry); deps.log?.(`[share-apply] revoke ${g.bag} ${faceWho(g.owner)} -> ${faceWho(g.grantee)} refused: ${e instanceof Error ? e.message : String(e)}`); }
    }
  }
  // A NAME TAKEN OUT TAKES ITS GRANT BACK: the owner's hive revokes the pair; a face of the pair that stands shut keeps it, named.
  let retracted = 0;
  const stillGranted: Array<{ slug: string; grantee: number }> = [];
  for (const r of deps.retract ?? []) {
    const entry = byKey(r.slug);
    if (!entry) continue;
    const bag = shareEntryBag(entry);
    if (isHouseCanonBag(bag)) {
      // Nothing delegated to take back: the face's hand-over carry and flags leave, and the narrowed entry lands what it still owes.
      const recipe = houseRecipe(entry);
      const holder = recipe === null ? null : holderOf(entry, recipe);
      await dropCarried(deps.faces.find((f) => f.handleIndex === r.grantee)?.group, entry);
      if (holder !== null) for (const access of ["read", "edit"] as const) await deps.flag.clear(sharePendingTitle({ bag, owner: holder, grantee: r.grantee, access }, deps.salt));
      continue;
    }
    const ownerIndex = ownerOf(entry);
    if (ownerIndex === r.grantee) continue;
    const owner = ownerIndex === null ? undefined : deps.faces.find((f) => f.handleIndex === ownerIndex);
    const grantee = deps.faces.find((f) => f.handleIndex === r.grantee);
    if (ownerIndex === null || !owner?.group || !grantee?.group || !halves.get(ownerIndex) || !deps.revoke) { stillGranted.push({ slug: r.slug, grantee: r.grantee }); continue; }
    try {
      await deps.revoke({ bag, owner: ownerIndex, grantee: r.grantee, access: "read", ownerGroup: owner.group, granteeGroup: grantee.group });
      retracted++;
      for (const access of ["read", "edit"] as const) await deps.flag.clear(sharePendingTitle({ bag, owner: ownerIndex, grantee: r.grantee, access }, deps.salt));
      await dropCarried(grantee.group, entry);
    } catch (e) {
      stillGranted.push({ slug: r.slug, grantee: r.grantee });
      deps.log?.(`[share-apply] retract ${bag} ${faceWho(ownerIndex)} -> ${faceWho(r.grantee)} refused: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  const t0 = performance.now();
  deps.log?.(`[share-apply] ${entries.length} share entries, ${deps.faces.filter((f) => f.group).length} lit face(s), ${grants.length} grant(s) owed`);
  let granted = 0, pending = 0, carried = 0, moved = 0;
  for (const g of grants) {
    const tg = performance.now();
    const flag = sharePendingTitle(g, deps.salt);
    const waited = deps.flag.has ? await deps.flag.has(flag).catch(() => false) : false;
    const owner = deps.faces.find((f) => f.handleIndex === g.owner), grantee = deps.faces.find((f) => f.handleIndex === g.grantee);
    const ownerHalf = halves.get(g.owner), granteeHalf = halves.get(g.grantee);
    // The owner's half names the entry (`ownerOf` read it there), so it opens here; a lit grantee's half opens only where the
    // grantee stands worn, and with no carry to hold its entry the grant waits as a shut face's does.
    // A maker whose log names no relation yet gives its wiki no key, so its grant waits too.
    const maker = owner?.key ?? null;
    if (!owner?.group || maker === null || !grantee?.group || !ownerHalf || (!granteeHalf && !deps.carry)) { await deps.flag.set(flag); pending++; continue; }
    // BY REFERENCE: the grantee's catalog half names the owner's ONE document; nothing copies its content. A WIKI entry hands
    // over the wiki's own recipe entry beside its canon's, so the grantee mounts the wiki and never only holds its bag; a house
    // canon wiki's hands over its recipe entry alone and delegates nothing.
    const shared = entryOf(g), house = houseRecipe(shared) !== null;
    const titles = titlesOf(shared);
    const owned = titles.map((title) => ({ title, entry: plainRecordOrNull(entryIn(ownerHalf.doc(), title) as never) })).filter((t) => t.entry !== null);
    // NO SEAT STANDS ON A BAG ITS GRANTEE CANNOT OPEN YET: the grant waits whole while the grantee's own holds the word.
    const word = handedAs(shared, maker), bagThere = wikiEntryTitle(g.bag, shared.slug, word);
    const handedUrl = tiddlerText(entryIn(ownerHalf.doc(), g.bag));
    if (!house && granteeHalf && madeItsOwn(granteeHalf.doc(), word, handedUrl)) { meets(word, g.grantee); await deps.flag.set(flag); pending++; continue; }
    // A SECOND MAKER'S BAG OF THE SAME WORD waits while the first one's share still reaches this face: the first to arrive stands.
    const carriedHere = !house && !granteeHalf && deps.carry ? (await deps.carry.list(grantee.group)).find((c) => c.bag === bagThere)?.entry : undefined;
    const first = house ? null : makerOf(granteeHalf ? entryIn(granteeHalf.doc(), bagThere) : carriedHere);
    if (first !== null && first !== maker && reaches(first, word, g.grantee)) {
      meets(word, g.grantee, g.owner); await deps.flag.set(flag); pending++; continue;
    }
    let wrote = false;
    try {
      // THE SEAT LANDS FIRST, and names the locks it stands on; the entry then rests those locks, so no catalog names a bag before a seat opens it.
      const delegated = house ? { fresh: false } : await deps.grant({ ...g, ownerGroup: owner.group, granteeGroup: grantee.group });
      const fresh = !(delegated && delegated.fresh === false);
      const locks = delegated && "locks" in delegated && delegated.locks ? delegated.locks : undefined;
      const handing = owned.map((t) => ({ title: wikiEntryTitle(t.title, shared.slug, word), entry: storedRecord(handedEntry(
        wikiEntryUnder(t.entry!, shared.slug, word), t.title === g.bag ? locks : undefined, maker, word === shared.slug ? undefined : shared.slug)) as unknown as StoredLarRecord }));
      if (granteeHalf) {
        // An entry the grantee lacks, or holds stale and untouched since its hand-over, takes the owner's entry now; an edited copy keeps its words.
        const differs = handing.filter((t) => !sameHandOver(entryIn(granteeHalf.doc(), t.title), t.entry));
        const landing: Array<readonly [string, LarTiddlerRecord]> = [];
        for (const t of differs) {
          const held = entryIn(granteeHalf.doc(), t.title);
          if (copyStandsAsHanded(held)) { landing.push([t.title, t.entry as never]); continue; }
          if (!sameEntry(held, t.entry)) kept.add(t.title);
          if (wasHanded(held)) landing.push([t.title, relocked(held!, t.entry)]);
        }
        if (landing.length > 0) { await landEntries(granteeHalf, landing); wrote = true; }
      }
      // THE ENTRIES CARRY where the grantee's half stays shut to this island: its own wear lifts them (above).
      if (!granteeHalf && handing.length > 0) {
        const held = new Map((await deps.carry!.list(grantee.group)).map((c) => [c.bag, c.entry] as const));
        if (handing.some((t) => !sameHandOver(held.get(t.title), t.entry))) wrote = true;
        for (const t of handing) await deps.carry!.put(grantee.group, t.title, t.entry as never);
        carried++;
      }
      await deps.flag.clear(flag);
      granted++;
      // WHAT MOVED: a delegation the roster did not hold, an entry this landing wrote or newly carried, or a grant that had waited behind its flag.
      if (fresh || wrote || waited) moved++;
      deps.log?.(`[share-apply] grant ${g.bag} ${faceWho(g.owner)} -> ${faceWho(g.grantee)} landed in ${Math.round(performance.now() - tg)}ms`);
    } catch { await deps.flag.set(flag); pending++; deps.log?.(`[share-apply] grant ${g.bag} ${faceWho(g.owner)} -> ${faceWho(g.grantee)} waits (${Math.round(performance.now() - tg)}ms)`); }
  }
  const workingLayers: ShareWorkingLayerLanded[] = [];
  if (deps.workingLayer) {
    for (const entry of entries) {
      if (entry.kind !== "wiki") continue;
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
      const runs = handedAs(entry, owner.key);
      const answer = resolveShare({ bag, entries: [entry], faces: deps.faces, owner: owner.handleIndex });
      const members: Array<{ handleIndex: number; group: string; access: "read" | "write" }> = [];
      let shut = 0;
      // AN UNSHARED ENTRY NAMES NOBODY, so every seat it gave ends.
      for (const index of ending ? [] : answer.read) {
        if (index === owner.handleIndex) continue;
        const face = deps.faces.find((f) => f.handleIndex === index);
        if (!face?.group) { shut++; continue; }   // a shut face seats at its next light: its canon grant already waits behind a flag
        if (sameWord.has(`${index} own ${runs}`) || sameWord.has(`${index} ${owner.handleIndex} ${runs}`)) continue;   // another wiki of its holds the slug, so no other maker's layer lands under it
        members.push({ handleIndex: index, group: face.group, access: answer.write.includes(index) ? "write" : "read" });
      }
      const tw = performance.now();
      const bench = await deps.workingLayer(entry, { handleIndex: owner.handleIndex, group: owner.group, handedAs: runs }, members, shut > 0);
      if (shut > 0) deps.log?.(`[share-apply] working layer ${entry.slug}: ${shut} face(s) it names stand shut, so this landing ends no seat`);
      workingLayers.push({ ...bench, owner: owner.handleIndex });
      deps.log?.(`[share-apply] working layer ${entry.slug} (${members.length} member face(s)) landed in ${Math.round(performance.now() - tw)}ms`);
    }
  }
  const waiting = new Set<string>();
  for (const entry of entries) for (const name of resolveShare({ bag: shareEntryBag(entry), entries: [entry], faces: deps.faces }).waiting) waiting.add(name);
  deps.log?.(`[share-apply] done in ${Math.round(performance.now() - t0)}ms: ${granted} granted (${carried} carried to a face's next wear), ${lifted} lifted, ${pending} pending, ${workingLayers.length} working layer(es)`);
  const ownerless = entries.filter((entry) => !isHouseCanonBag(shareEntryBag(entry)) && ownerOf(entry) === null);
  const handedHere = (entry: ShareEntry): boolean => deps.faces.some((face) => Object.values(halves.get(face.handleIndex)?.doc()?.tiddlers ?? {}).some((held) => {
    const by = makerOf(held as StoredLarRecord), title = plainRecordOrNull(held as StoredLarRecord)?.tiddler.title;
    return by !== null && (!entry.owner || by === entry.owner) && title === bagUri(handedAs(entry, by));
  }));
  const notTheOwner = ownerless.filter(handedHere).map(shareEntryKey).sort();
  const unowned = ownerless.filter((entry) => !handedHere(entry)).map(shareEntryKey).sort();
  const standing = [...standingShares].map(shareEntryKey).sort();
  return { granted, moved, pending, carried, lifted, ...(kept.size > 0 ? { kept: [...kept].sort() } : {}), ...(sameWord.size > 0 ? { sameWord: [...sameWord.values()] } : {}), waiting: [...waiting].sort(), workingLayers, unowned, ...(notTheOwner.length > 0 ? { notTheOwner } : {}), ...(deps.unshare ? { revoked, standing } : {}), ...(deps.retract ? { retracted, stillGranted } : {}) };
}
