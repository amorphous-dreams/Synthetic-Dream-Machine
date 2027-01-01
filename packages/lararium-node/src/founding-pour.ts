/**
 * founding-pour — WHAT A FACE'S POUR DID, leaf by leaf (reorg §0, the founding law: a founding and `persona new` ingest every
 * wiki leaf under the face's root and under each realm root it belongs to). The vessel reads each leaf's catch-up as it ran
 * (`CatchUpOutcome`) and names each leaf it could not pour, so a pour that failed or refused never reads as success: the
 * custody door hands the outcome back on a settled wear, and the CLI answers by it.
 *
 * THE DISK DECLARES (operator ruling 2026-12-09, by the disk-as-replica ruling): a leaf whose slug names no wiki on this house
 * mints it at the pour, by the one road `init-wiki` walks, so a founding makes no wiki by hand. Every face of the one
 * human seats in every household realm by default; a share entry in `config/share.tid` narrows that, and only an entry does.
 *
 * A leaf reads one of four ways: POURED (its catch-up ran; the reading counts what landed, what the island refused and what
 * stood off), FAILED (the catch-up faulted, the leaf could not take a watch, or its folder names no wiki slug, so no mint
 * reaches it), UNHELD (the island still finds no wiki for its slug after the mint), or OUTSIDE (a share entry narrows that
 * realm's wiki and names the worn face nowhere, or the island refused the wave by its cap: the leaf belongs to another
 * face's pour).
 */
import type { LarDoc } from "@lararium/mesh/base-doc";
import { keyedShareEntry, parseShareFile, resolveShare, serializeShareFile, shareEntryBag, shareEntryKey, shareEntryOwnedBy, shareFileNames, type FormerFaceOf, type ShareEntry, type ShareFace } from "@lararium/mesh/share-config";
import { isFaceLabelRelation } from "@lararium/mesh/face-label";
import { spellsId } from "@lararium/mesh/place-book";
import { joinRoads, NO_WIKI_STANDS, roadLine, type PourReading } from "./ingest-scan.js";
import type { CatchUpOutcome } from "./watch-core.js";

/** One leaf's pour. `leaf` names its folder under the house root (`faces/<pet>/`, `realms/<pet>/wikis/<slug>`). */
export interface LeafPour {
  readonly leaf: string;
  readonly slug?: string;
  readonly reading?: PourReading;
  readonly failed?: string;
  readonly unheld?: string;
  readonly outside?: string;
  /** No face's pour will take an `outside` leaf until a person says whose it is, so the answer names it instead of counting it. */
  readonly nobody?: true;
}

/** Every leaf of one face's pour. */
export interface PourOutcome { readonly leaves: readonly LeafPour[] }

const CAP_DENIED = /\bcap-denied\b/;

/**
 * ONE LEAF'S POUR, read off its catch-up: a fault or a wave the island refused for want of a wiki reads UNHELD (naming the
 * island's own words), a wave refused by the cap reads OUTSIDE, any other fault reads FAILED, and a catch-up that ran reads its counts.
 */
export function leafPourOf(leaf: string, slug: string | undefined, caught: CatchUpOutcome): LeafPour {
  const at = { leaf, ...(slug !== undefined ? { slug } : {}) };
  const unheld = (why: string): LeafPour => ({ ...at, unheld: `the island holds no wiki "${slug ?? leaf}" after the pour's mint (${why})` });
  if (!caught.ran) return NO_WIKI_STANDS.test(caught.why) ? unheld(caught.why) : { ...at, failed: caught.why };
  const reading = caught.reading;
  const refusal = reading?.waveRefused;
  if (refusal !== undefined) {
    if (refusal.reason === "no-such-bag" || NO_WIKI_STANDS.test(refusal.why)) return unheld(refusal.why);
    if (refusal.reason === "cap-denied" || CAP_DENIED.test(refusal.why)) return { ...at, outside: `this face holds no writer's seat in that wiki (${refusal.why})` };
  }
  return { ...at, ...(reading !== null ? { reading } : {}) };
}

/**
 * WHETHER A SHARE ENTRY NARROWS A REALM LEAF AWAY FROM THE WORN FACE (household scope by default, operator ruling 2026-12-09):
 * with no entry for the slug, every face of the one human seats in the realm and the leaf pours (null). An entry stands only as an
 * exception: the leaf reads OUTSIDE where the entry names the worn face nowhere (neither reader nor writer) the worn face
 * holds no shell of the wiki (`owns`: its own catalog named the slug before the pour), and the entry names another OWNER or none: a
 * new house's catalog names no wiki yet, so the entry's owner carries that word across a founding. The leaf then takes no watch and counts apart, never torn.
 */
export function realmLeafOutside(leaf: string, slug: string, entry: ShareEntry | undefined, face: ShareFace, owns: boolean): LeafPour | null {
  if (entry === undefined || owns || (entry.owner !== undefined && entry.owner === face.key)) return null;
  if (resolveShare({ bag: shareEntryBag(entry), entries: [entry], faces: [face] }).read.includes(face.handleIndex)) return null;
  return { leaf, slug, outside: `the share entry for "${slug}" (config/share.tid) narrows it and names this face nowhere` };
}

/** What the pour reads of a leaf before it mints one: its catalog entry, its ledger binding, and its realm label. */
export interface DeclaredLeaf {
  readonly owner: "face" | "realm";
  readonly pet: string;
  readonly slug: string;
  /** The worn face's catalog names the slug (`list-wikis`). */
  readonly listed: boolean;
  /** The realm label holding the slug, by its pet name. */
  readonly label: { readonly petName: string } | null;
  /** The wiki belongs to another face (`leafOwner`, `ownedElsewhere`). */
  readonly ownedElsewhere?: boolean;
}

/** The face a wiki belongs to, by pet name: the owner its share entry names (the pour reads that key back to its name), else the founder its realm label carries. */
export const leafOwner = (entry: ShareEntry | undefined, founder: string | undefined): string | undefined => entry?.owner ?? founder;

/** What the worn face's pour reads of the share file before it mints: its wiki entries keyed for this face, and who each word belongs to. */
export interface PourShares {
  /** Where several faces each share a wiki of one word: the worn face's own entry where it keeps one, else the founder's. */
  entryOf(slug: string): ShareEntry | undefined;
  /** The face a wiki belongs to, by pet name. */
  ownerOf(slug: string): string | undefined;
  /**
   * The entries that may mean this folder and cannot say so: each holds an id no folder here is marked with, so a renamed folder may hold
   * what it narrows. An unmarked folder waits on them, and pours for a face its own label names the maker, or where every such entry is that
   * face's own. An entry a person typed for this folder by its word settles it for everybody, and so does dropping the share that held it. Empty where nothing holds the folder back.
   */
  unsettled(slug: string): readonly string[];
}
export function pourSharesOf(input: {
  readonly text: string | null;
  readonly worn: ShareFace & { readonly petname: string };
  /** The label a key left on this device (`readFaceLabel`). */
  readonly label: FormerFaceOf;
  /** The founder a wiki's realm label carries (`wikiOwnerOf`). */
  readonly founderOf: (slug: string) => string | undefined;
  /** Whether the worn face keeps a wiki of its own under this word (`keepsItsOwn`). */
  readonly ownHere: (slug: string) => boolean;
  /** The folder a wiki rests in, by the id its entry holds (`folder-marks.ts`); null where no folder here is marked with it. */
  readonly folderOf?: (id: string) => string | null;
  /** The id a folder of this word is marked with, whichever face marked it; null for a folder with no mark. */
  readonly markedAt?: (word: string) => string | null;
}): PourShares & { readonly entries: readonly ShareEntry[] } {
  const { text, worn, founderOf, ownHere } = input, named = shareFileNames(text);
  const label: FormerFaceOf = (key) => input.label(key) ?? named(key);
  // A key nobody here knows names no other face, so the founder answers; a word a person typed stands for itself.
  const nameOfKey = (key: string): string | undefined => key === worn.key ? worn.petname : label(key)?.petname ?? (isFaceLabelRelation(key) ? undefined : key);
  // The pour weighs folders, so an entry reads by the folder its id marks. An id no folder wears narrows the folder of its word, unless
  // another wiki's mark stands there.
  const folderOf = (r: ShareEntry): string | null => r.wiki === undefined ? r.slug : input.folderOf?.(r.wiki) ?? null, markedAt = (word: string): string | null => input.markedAt?.(word) ?? null;
  const strays = new Set<string>();
  const entries = text === null ? [] : parseShareFile(text).filter((r) => r.kind === "wiki").flatMap((r) => {
    const word = folderOf(r);
    if (word === null) strays.add(shareEntryKey(r));
    return word !== null ? [{ ...r, slug: word }] : markedAt(r.slug) === null ? [r] : [];
  }).map((r) => {
    const keyed = keyedShareEntry(r, [worn]);
    // The folder's own label names its maker, so her pages follow her onto a new card; whom she let in waits for her word.
    const hers = keyed.owner !== undefined && founderOf(r.slug) === worn.petname && [undefined, worn.petname].includes(nameOfKey(keyed.owner));
    return worn.key !== null && hers ? { ...keyed, owner: worn.key } : keyed;
  });
  const entryOf = (slug: string): ShareEntry | undefined => {
    const of = entries.filter((r) => r.slug === slug), founder = founderOf(slug);
    return ownHere(slug) ? shareEntryOwnedBy(of, slug, worn.key) : of.find((r) => r.owner !== undefined && nameOfKey(r.owner) === founder) ?? of[0];
  };
  const ownerOf = (slug: string): string | undefined => {
    if (ownHere(slug)) return worn.petname;
    const entry = entryOf(slug);
    if (entry === undefined) return founderOf(slug);
    const { owner, ...unowned } = entry, name = owner === undefined ? undefined : nameOfKey(owner);
    return leafOwner(name === undefined ? unowned : { ...unowned, owner: name }, founderOf(slug));
  };
  const typed = strays.size === 0 || text === null ? [] : parseShareFile(text).filter((r) => r.kind === "wiki" && strays.has(shareEntryKey(r)) && (worn.key === null || keyedShareEntry(r, [worn]).owner !== worn.key));
  const unsettled = (slug: string): readonly string[] => markedAt(slug) !== null || ownHere(slug) || founderOf(slug) === worn.petname
    || entries.some((r) => r.slug === slug && r.wiki === undefined) ? [] : typed.map((r) => r.slug);
  return { entries, entryOf, ownerOf, unsettled };
}

/** The share file's text with each entry's wiki turned by `to`, where a folder's wiki began under a new card; null where no entry holds one. */
export function sharesFollowId(text: string, to: ReadonlyMap<string, string>): string | null {
  const entries = parseShareFile(text);
  return entries.some((r) => r.wiki !== undefined && to.has(r.wiki)) ? serializeShareFile(entries.map((r) => r.wiki === undefined ? r : { ...r, wiki: to.get(r.wiki) ?? r.wiki }), shareFileNames(text)) : null;
}

/** Whether a wiki belongs to a face other than `petname`: that face founds the wiki when it is worn. */
export const ownedElsewhere = (owner: string | undefined, petname: string): boolean =>
  owner !== undefined && owner !== petname;

/**
 * WHETHER THE POUR MINTS A LEAF'S WIKI (the disk declares, operator ruling 2026-12-09), under the worn face's own authority:
 * a leaf whose slug the worn face's catalog already names mints nothing (the wiki stands; a sibling face's seat comes by the
 * household landing). A realm leaf another realm's label holds mints nothing here, and neither does one that belongs
 * to another face (`leafOwner`): a mint under the first face worn would hand that face the owner's wiki. A realm folder named by an id
 * holds a wiki somebody handed over (`handedRoot`), and its maker alone begins it.
 */
export function mintsAtPour(leaf: DeclaredLeaf): boolean {
  if (leaf.listed) return false;
  if (leaf.owner === "face") return true;
  if (leaf.ownedElsewhere === true || spellsId(leaf.slug)) return false;
  return leaf.label === null || leaf.label.petName === leaf.pet;
}

/** A catalog as the vessel's own thread reads it: its document, and word of each change. */
export interface CatalogHearing {
  doc(): Pick<LarDoc, "tiddlers"> | undefined;
  on(event: "change", listener: () => void): unknown;
  off(event: "change", listener: () => void): unknown;
}

/**
 * THE POUR ASKS WHAT ITS OWN CATALOG ALREADY NAMES. The island lists a face's wikis from its copy of the catalog, and the vessel's
 * thread looks each one up in its own copy, which a change reaches a moment later. This answers once that copy names every title,
 * and `false` where the composition ends first. The two copies hold one document, so a title the island named arrives; a wait that
 * begins says each title it waits for (`say`), so a pour that stands still names its reason.
 */
export function catalogNames(catalog: CatalogHearing, titles: readonly string[], ended: Promise<unknown>, say: (waits: readonly string[]) => void = () => {}): Promise<boolean> {
  const owed = (): string[] => { const held = catalog.doc()?.tiddlers ?? {}; return titles.filter((title) => !Object.hasOwn(held, title)); };
  const first = owed();
  if (first.length === 0) return Promise.resolve(true);
  say(first);
  return new Promise((resolve) => {
    const answer = (named: boolean): void => { catalog.off("change", look); resolve(named); };
    const look = (): void => { if (owed().length === 0) answer(true); };
    catalog.on("change", look);
    void ended.then(() => answer(false));
    look();
  });
}

/** Whether a leaf still owes files a wiki or a seat holds back: a seat the cap refused, no wiki for its slug, or a folder of it
 *  that waits for one. Each may land since, so a settle pours it again. */
export function leafOwes(l: LeafPour): boolean {
  return l.outside !== undefined || l.unheld !== undefined || (l.reading?.waits ?? []).length > 0;
}

/**
 * WHAT A LEAF ANSWERS AN ASK. The arm's own reading answers the first ask, fresh as it stands. A later ask looks at the disk anew: a
 * person mends the file it named and asks again, or lays one nobody has read. Where that look finds nothing new, the arm's reading
 * answers on, with its count of what landed.
 */
export async function leafAnswers(first: LeafPour, askedBefore: boolean, again: () => Promise<LeafPour>): Promise<LeafPour> {
  if (first.failed !== undefined || leafOwes(first)) return again();
  if (!askedBefore) return first;
  const fresh = await again(), whole = (l: LeafPour): boolean => pourVerdict({ leaves: [l] }).whole;
  return whole(first) && whole(fresh) && !leafOwes(fresh) && (fresh.reading?.landed ?? 0) === 0 ? first : fresh;
}

/** What the CLI answers from an outcome: whether the pour stands whole, what it landed, and each reason it does not. */
export interface PourVerdict {
  readonly whole: boolean;
  readonly landed: number;
  readonly leaves: number;
  readonly outside: number;
  /** How the pour's tiddlers entered, by the layer they landed in (`Roads`). */
  readonly roads?: NonNullable<PourReading["roads"]>;
  readonly why: readonly string[];
  /** What waits whole on the disk, by name: a folder whose wiki this face does not hold yet, and one that opens to nobody. */
  readonly waits?: readonly string[];
}

/**
 * THE VERDICT ON A POUR: whole only where no leaf failed, none stands unheld, and no leaf's island refused a carrier, refused
 * its wave, left a carrier standing off or answered none for one, and no file rests unread (each named by its path). A leaf outside the face's realms counts apart and fails nothing, and so
 * does a folder that waits for its wiki: its files stand whole on the disk, and the answer names it beside a whole pour.
 */
export function pourVerdict(outcome: PourOutcome): PourVerdict {
  const why: string[] = [], waits: string[] = [];
  let landed = 0, outside = 0, roads: NonNullable<PourVerdict["roads"]> = {};
  for (const l of outcome.leaves) {
    if (l.outside !== undefined) { if (l.nobody) waits.push(`${l.leaf}: ${l.outside}`); else outside++; continue; }
    if (l.failed !== undefined) { why.push(`${l.leaf}: the pour failed (${l.failed})`); continue; }
    if (l.unheld !== undefined) { why.push(`${l.leaf}: ${l.unheld}`); continue; }
    const r = l.reading;
    if (r === undefined) continue;
    landed += r.landed;
    roads = joinRoads(roads, r.roads);
    if (r.waveRefused !== undefined) why.push(`${l.leaf}: the island refused the wave (${r.waveRefused.why})`);
    if (r.refused.length > 0) why.push(`${l.leaf}: ${r.refused.length} carrier(s) refused (${r.refused.map((c) => `${c.uri}: ${c.why}`).join("; ")})`);
    for (const w of r.waits ?? []) waits.push(`${l.leaf}: its folder "${w.folder}" waits, whole on the disk: ${w.why}`);
    for (const f of r.left ?? []) why.push(`${l.leaf}: ${f.file} rests unread, whole on the disk: ${f.why}`);
    if (r.standsOff.length > 0) why.push(`${l.leaf}: ${r.standsOff.length} carrier(s) stand off (\`lares shore\` settles each: ${r.standsOff.map((c) => `${c.uri}: ${c.why}`).join("; ")})`);
    if (r.unanswered > 0) why.push(`${l.leaf}: ${r.unanswered} carrier(s) took no answer`);
  }
  return { whole: why.length === 0, landed, leaves: outcome.leaves.length, outside, ...(Object.keys(roads).length > 0 ? { roads } : {}), why, ...(waits.length > 0 ? { waits } : {}) };
}

/** One line per layer a pour wrote (`roadLine`). */
export function roadLines(roads: PourVerdict["roads"] = {}): string[] {
  return Object.entries(roads).sort(([a], [b]) => a.localeCompare(b)).map(([layer, r]) => roadLine(layer, r));
}

/**
 * WHETHER A POUR OWES THE HOUSEHOLD SEATS (household scope by default, operator ruling 2026-12-09): a leaf the cap kept out
 * (outside) or one the island finds no wiki for under this face (unheld: a sibling minted it, and this face's catalog names it
 * nowhere until the household landing hands its entries over), and a folder that waits for such a wiki. Such a pour lands the household seats, then pours again.
 */
export function pourOwesSeats(outcome: PourOutcome): boolean {
  return outcome.leaves.some(leafOwes);
}

/** Read an outcome back off a custody answer's JSON, or null where it carries none. */
export function pourOutcomeOf(raw: unknown): PourOutcome | null {
  const leaves = (raw as { leaves?: unknown } | null)?.leaves;
  if (!Array.isArray(leaves)) return null;
  return { leaves: leaves.filter((l): l is LeafPour => l !== null && typeof l === "object" && typeof (l as { leaf?: unknown }).leaf === "string") };
}
