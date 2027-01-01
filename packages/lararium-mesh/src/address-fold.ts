/**
 * address-fold — A SHORE SPEAKS THE ADDRESS, THE VESSEL RESOLVES IT ONCE (lar:///ha.ka.ba/memory/rulings/shores-speak-the-address;
 * lar:///ha.ka.ba/memory/forge/plans/address-absorbs-the-recipe, Build C).
 *
 * `<realm?>:lar://<wiki?>/<path>`: a blank realm and a blank wiki name here. One call's `title=` folds into the hostless title
 * and the space (`recipe`) its island word names, through the reader's own names the vessel's own wiki holds (`readQualifiedLar`, the one
 * parser). CLI, MCP, sigil and console share this fold because the call verb runs it before it picks a wiki to read.
 *
 * THE BEARING ROOT GOVERNS THE FIRST PATH SEGMENT, NEVER THE AUTHORITY (the operator, 2026-12-19): `lar://<wiki>/` carries no path
 * and names the wiki whole. Beside a `filter=` it picks that wiki and the title leaves the call; alone it refuses by name.
 *
 * A REALM WITH A BLANK WIKI FOLDS BY NAME (lar:///ha.ka.ba/memory/rulings/a-realm-always-holds-its-own-wiki): `forge:lar:///x`
 * reads as `forge:lar://forge/x`, since every realm holds a wiki of its own pet name; a face's realm keeps its daemon wiki as its
 * default (`faces` maps the face's pet name to that wiki's space); a realm the book holds no label for refuses by name.
 *
 * THE PREFIX NAMES THE REALM, WHO@ NAMES THE SEAT (lar:///ha.ka.ba/memory/rulings/the-prefix-names-the-realm-who-names-the-seat): in
 * `<realm>:lar://<who>@<wiki>/<path>` the prefix says which realm and never an asker, and who says whose seat and names the ask uses.
 * The worn face's own who folds away; another lit face's seat with its `default` wiki folds to the standing visit (`target=h<N>`); a dark
 * face's refuses `face-not-open`; a who nobody here answers to refuses `address-who-unknown`, or `address-not-here-yet`
 * while a face lit here still waits for its log or its name. Naming a seat grants none.
 *
 * A LOCAL NAME RIDES THE FRAGMENT (lar:///ha.ka.ba/memory/rulings/local-names-ride-the-fragment): on a wiki's empty path the
 * fragment reads as a title, byte for byte after decoding. `lar://herm/#Room%204` and `lar://herm/#Room 4` read `Room 4` in herm.
 * An unescaped colon divides a title from a filter in TiddlyWiki, so it refuses by name and names the `%3A` cure.
 *
 * Refusals by name, never a literal title: address-out-of-reach, island-recipe-crossed, address-never-stands, address-malformed,
 * address-owner-unknown, address-who-unknown, address-not-here-yet, face-not-open, address-target-crossed, address-names-a-wiki, address-fragment-colon, address-wikis-crossed. A speaker's session form (`lar://alias:grant@host/…`)
 * rides untouched. Pure: no IO, no clock.
 *
 * `target` RIDES INSIDE THE HOUSE ALONE: the fold writes it for the cross-face reactor, and no card takes it from a caller.
 *
 * THE FOLD READS BACKWARDS TOO (Build G): `addressOf` spells a record's local title as the reader would speak it, and
 * `spokenParams` spells a bound call that way for a cure. What either prints, `foldAddressParams` folds back to the same record.
 */
import { wikiCardOf } from "./lar-uris.js";
import { carriedRef, qualifiedLarText, readQualifiedLar, titleOfLar } from "./realm-prefix.js";
import type { IslandWord, RealmWord } from "./island.js";
import { wordKey } from "./place-book.js";
import { handedBy, landsOn, placeAt, readerHearing, sharersSaid, type BookReader, type LeadAsked, type Led } from "./book-reader.js";
export { placeAt };
import { spellsId } from "./place-book.js";
import { keyShaped, readSlot, type SlotBook, type SlotReading } from "./names-at-the-shore.js";
import { titleFragment, wikiTitle } from "./wiki-title.js";
import { isPlaceWiki } from "./wiki-recipe.js";
import { faceWho } from "./face-who.js";

/** The faces a house holds, as the caller sees them: its own ordinal, each other lit face by pet name and ordinal, each dark one by pet name. */
export interface FaceVisits {
  /** The caller's own ordinal, null where the island cannot tell which face calls. */
  readonly self: number | null;
  /** Each other lit face's pet name bound to its ordinal: its realm folds to a visit. */
  readonly lit: Readonly<Record<string, number>>;
  /** The pet names of faces the house holds that stand shut: their realms refuse `face-not-open`. */
  readonly dark: readonly string[];
  /** Each lit face whose pet name has not reached this house yet; a name nobody here knows may prove to belong to one of them. */
  readonly arriving?: readonly number[] | undefined;
  /** The caller's own book of names still travels here from another device of the same person, so a word it lacks may yet name a wiki of theirs. */
  readonly bookWaits?: boolean | undefined;
  /**
   * The pet name of the open face that signs by `id` in `wiki`, one asked at a time. AN ID READS BESIDE ITS OWN WIKI ALONE: answered
   * anywhere else, it would tell the members of one wiki which face of another belongs to the same person. A shut face's id reads as unknown.
   */
  readonly whoOf?: ((id: string, wiki: string) => string | null) | undefined;
  /** The same question put to whoever holds the faces, where this reader does not (a wiki's own thread): `reachAsking` hears it. */
  readonly askWho?: ((id: string, wiki: string) => Promise<string | null>) | undefined;
}

/** What a fold may know beyond the book: the caller's own face and the faces beside it. */
export interface AddressFoldContext {
  /** The caller's own face: its pet name bound to its daemon wiki's space (`recipe=default`). */
  readonly faces?: Readonly<Record<string, string>> | undefined;
  /** The other faces this house holds: a lit one's realm folds to a visit (`target=h<N>`), a dark one's refuses by name. */
  readonly visits?: FaceVisits | undefined;
  /** A call that may leave a record for another face (a put): a dark face's realm then folds to `{ visit, dark }` and leaves the refusal to the caller, which asks whether the verb leaves or reads. */
  readonly leaving?: boolean | undefined;
  /** The realms the house's labels name (`config/realm-labels`): a label names a wiki and seats no one, so a refusal for a labelled wiki says the vessel stands none. */
  readonly realms?: ReadonlyArray<RealmWord> | undefined;
  /** The space the reader stands in; the door's own where none is named. */
  readonly here?: string | undefined;
  /** The call's card answers a wiki named whole with the words this call carries (a survey of its layers, a span rendered in it), so a bare `lar://<wiki>/` picks the wiki and `lar:///` picks here. */
  readonly whole?: boolean | undefined;
}
/** A target word as the cross-face reactor reads it: an ordinal, or `h<N>`; any other word names no ordinal here. */
const ordinalOf = (raw: unknown): number | null => {
  if (typeof raw === "number" && Number.isSafeInteger(raw) && raw >= 0) return raw;
  return typeof raw === "string" && /^h?(0|[1-9]\d*)$/.test(raw.trim()) ? Number(raw.trim().replace(/^h/, "")) : null;
};

/**
 * A RENAME'S `to=` READS THE SAME ADDRESS (the one fold, no second reader): `to=lar://<wiki>/…` folds as a title does. A rename moves a
 * record inside one wiki, so a `to` that names another wiki than the title's (or another face's visit) refuses `address-wikis-crossed`
 * by name; a hostless `to` rides the title's wiki, and an address that names the same wiki folds to its hostless title.
 */
export function foldRenameTarget(params: Readonly<Record<string, unknown>>, folded: AddressFold, names: BookReader, ctx: AddressFoldContext = {}): AddressFold {
  const to = params["to"];
  if (folded.refusal !== undefined || typeof to !== "string" || to.trim() === "") return folded;
  const read = foldAddressParams({ title: to }, names, ctx);
  if (read.refusal !== undefined) return { refusal: { reason: read.refusal.reason, detail: read.refusal.detail.replace(/^title=/, "to=") } };
  const named = (v: unknown): string | null => (blank(v) ? null : String(v));
  // A LOCKED FACE FOLDS TO NO TARGET, so the two ends compare by the face each one names: a `to=` in another face's realm crosses.
  if (read.visit !== undefined && read.visit !== folded.visit) {
    return { refusal: { reason: "address-wikis-crossed", detail: `title=${String(params["title"])} stands ${folded.visit === undefined ? "in this face's own realm" : `in the realm of the face ${folded.visit}`} and to=${to} names the realm of the face ${read.visit}; a rename moves a record inside one wiki, so name the wiki once (a hostless to= rides the title's wiki)` } };
  }
  const toSpace = named(read.params["recipe"]), toTarget = named(read.params["target"]);
  if (toSpace !== null || toTarget !== null) {
    const here = named(folded.params["recipe"]) ?? DOOR_SPACE, there = toSpace ?? DOOR_SPACE;
    if (here !== there || (named(folded.params["target"]) ?? "") !== (toTarget ?? "")) {
      return { refusal: { reason: "address-wikis-crossed", detail: `title=${String(params["title"])} stands in the wiki ${here} and to=${to} names the wiki ${there}; a rename moves a record inside one wiki, so name the wiki once (a hostless to= rides the title's wiki)` } };
    }
  }
  return { ...folded, params: { ...folded.params, to: read.params["title"] } };
}

/** Why a title reads as an address the ruling never stands, by name. */
const NEVER_STANDS: Readonly<Record<string, string>> = {
  "owner-lar": "`lar` never names an owner",
  "stacked-prefix": "one owner prefix at most",
  "dotted-slug": "a wiki slug carries zero dots",
};
/** Refusals of the reader that name an authority-bearing word no wiki can hold. */
const MALFORMED = new Set(["slug-malformed", "who-malformed", "no-bearing-root", "owner-malformed", "empty-segment", "dot-segment"]);

/** A refusal by name: the code, what stands in the way, and the params of the plain call that cures it. */
export interface AddressRefusal { readonly reason: string; readonly detail: string; readonly cure?: Readonly<Record<string, unknown>> }

/** The params a call sends once its address folds, or the refusal that names why it cannot. */
export type AddressFold = { readonly params: Record<string, unknown>; readonly visit?: string; readonly dark?: true; readonly refusal?: undefined } | { readonly refusal: AddressRefusal; readonly params?: undefined };

const blank = (v: unknown): boolean => v === undefined || v === null || v === "";

const runs = (word: RealmWord): string => word.space ?? word.slug;
/** The word that names a realm's starting place: the one its label marks, else the wiki of the realm's own name. */
function startOf(owner: string, ctx: AddressFoldContext): RealmWord | null {
  const words = (ctx.realms ?? []).filter((word) => word.owner === owner && word.maker !== true);
  return words.find((word) => word.starts === true) ?? words.find((word) => word.slug === owner) ?? null;
}
/** The names of the faces this ask may speak of. */
const facesOf = (ctx: AddressFoldContext): string[] => [...Object.keys(ctx.faces ?? {}), ...Object.keys(ctx.visits?.lit ?? {}), ...ctx.visits?.dark ?? []];

/** The word a realm's blank wiki slot reads as. */
export const startingWord = (owner: string, ctx: AddressFoldContext): string => startOf(owner, ctx)?.slug ?? owner;
/** The running word an address leaves a wiki with, for a reader's own word (`placeAt`). */
export const runsAt = (reach: AddressReach) => (word: string): string | null => placeAt(word, reach.names);
/** What a word names in the realm slot. */
export const readRealm = (word: string | null, ctx: AddressFoldContext): SlotReading<string> => readSlot(word, realmBook(ctx));
/** What a word names in the who slot beside one wiki. */
export const readWho = (word: string | null, wiki: string, ctx: AddressFoldContext): SlotReading<string> => readSlot(word, whoBook(wiki === DOOR_SPACE ? DAEMON_WORD : wiki, ctx));

/** The realm slot's book: the labelled realms, and each face as the realm it stands. A realm's id reads as its starting place's. */
function realmBook(ctx: AddressFoldContext): SlotBook<string> {
  const realms = [...new Set((ctx.realms ?? []).filter((word) => word.maker !== true).map((word) => word.owner))];
  const idOf = (owner: string): string | null => { const start = startOf(owner, ctx); return start === null ? null : runs(start); };
  return {
    here: null, idOf,
    things: [
      ...realms.map((owner) => ({ thing: owner, petname: owner, wore: (ctx.realms ?? []).flatMap((word) => (word.owner === owner ? word.wore ?? [] : [])) })),
      ...facesOf(ctx).filter((name) => !realms.includes(name)).map((name) => ({ thing: name, petname: name })),
    ],
    // A bare slug spells a word, which the rungs below read; only a computed one spells an id.
    holds: (id) => realms.find((owner) => { const start = startOf(owner, ctx); return start !== null && runs(start) !== start.slug && runs(start) === id; }) ?? null,
  };
}

/** The who slot's book beside one wiki: the faces by name, and an open face by the id it signs that wiki's pages with. */
function whoBook(wiki: string, ctx: AddressFoldContext): SlotBook<string> {
  const open = [...Object.keys(ctx.faces ?? {}), ...Object.keys(ctx.visits?.lit ?? {})];
  return {
    here: null, idOf: () => null,
    things: facesOf(ctx).map((name) => ({ thing: name, petname: name })),
    holds: (id) => { const name = keyShaped(id) ? ctx.visits?.whoOf?.(id, wiki) ?? null : null; return name !== null && open.includes(name) ? name : null; },
  };
}

/**
 * WHAT A READER CANNOT ANSWER GETS ASKED WHERE THE FACES STAND. A fold answers at once, and a wiki's own thread holds neither a face nor its
 * book. So `folds` runs, each id it met beside its wiki and each word its names lead nowhere gets asked one at a time, and it runs again until
 * it meets none unheard. What comes back reads those answers. Neither the ids a person signs by nor the words of their book ever cross as a
 * list. A book still on its way reads as `bookWaits`. A reach with nobody to ask passes as given.
 */
export async function reachAsking<R extends Pick<AddressFoldContext, "visits"> & { readonly names?: BookReader }>(reach: R, folds: (reach: R) => unknown): Promise<R> {
  const { visits, names } = reach, askWho = visits?.askWho, askWord = names?.ask;
  if (askWho === undefined && askWord === undefined) return reach;
  const signs = new Map<string, string | null>(), leads = new Map<string, Led>();
  for (;;) {
    const owed = new Map<string, () => Promise<void>>();
    const whoOf = (id: string, wiki: string): string | null => {
      const key = `${id}@${wiki}`;
      if (!signs.has(key)) owed.set(key, async () => { signs.set(key, await askWho!(id, wiki)); });
      return signs.get(key) ?? null;
    };
    const wordKeyed = (asked: LeadAsked): string => JSON.stringify([asked.realm, asked.who, asked.wiki]);
    const waits = [...leads.values()].some((led) => led.waits === true);
    const asked: R = {
      ...reach,
      ...(visits === undefined && !waits ? {} : { visits: { ...visits ?? { self: null, lit: {}, dark: [] }, ...(askWho === undefined ? {} : { whoOf }), ...(waits ? { bookWaits: true } : {}) } }),
      ...(names === undefined || askWord === undefined ? {} : { names: readerHearing(names, (one) => leads.get(wordKeyed(one)), (one) => { owed.set(`word ${wordKeyed(one)}`, async () => { leads.set(wordKeyed(one), await askWord(one)); }); }) }),
    };
    try { folds(asked); } catch { /* the caller's own fold speaks each refusal */ }
    if (owed.size === 0) return asked;
    for (const ask of owed.values()) await ask();
  }
}

/**
 * Fold `title` into the hostless title and the space the reader's own names binds its word to; every other param passes as given.
 * Hostless titles, titles outside the scheme (`Room 4`, `$:/config/x`) and session forms pass untouched.
 */
export function foldAddressParams(params: Readonly<Record<string, unknown>>, names: BookReader, ctx: AddressFoldContext = {}): AddressFold {
  const title = params["title"];
  if (typeof title !== "string") return { params: { ...params } };
  const said = title.trim();
  // A WIKI'S CARD STANDS HERE, under its realm's word (`forge:lar:///ha.ka.ba/wikis/notes`): the title names a card in the reader's own
  // wiki, so it keeps its bytes and never folds into the realm it names. `forge:lar://notes/` goes in.
  if (wikiCardOf(said) !== null) return { params: { ...params, title: said } };
  const read = readQualifiedLar(said);
  if (!read.ok) {
    if (read.refusal === "not-lar") return { params: { ...params } };
    if (read.refusal in NEVER_STANDS) {
      return { refusal: { reason: "address-never-stands", detail: `title=${said} reads ${read.refusal} (${NEVER_STANDS[read.refusal]}) (lar:///ha.ka.ba/memory/rulings/realm-prefixes-the-crossing); write <realm>:lar://<wiki>/<path>` } };
    }
    // A hostless word and a session form (`alias:grant@host`) keep their present reading; an authority that names a wiki and fails the grammar never lands as a literal title.
    const authority = said.slice(said.indexOf("lar://") + "lar://".length).split("/")[0] ?? "";
    if (authority !== "" && !authority.includes(":") && MALFORMED.has(read.refusal)) {
      return { refusal: { reason: "address-malformed", detail: `title=${said} reads ${read.refusal}: an authority names a wiki, and its path opens on a root of lowercase words, best formed as three terms (lar://<wiki>/t1.t2.t3/…), or stands empty for the wiki whole` } };
    }
    return { params: { ...params } };
  }
  const { grant, slug, root, fragment } = read.lar;
  // THE ONE RULE READS EACH SLOT (`names-at-the-shore`); past here only the reader's own names ride.
  const standing = slug ?? (blank(params["recipe"]) ? ctx.here ?? DOOR_SPACE : String(params["recipe"]));
  const seatRead = readWho(read.lar.who, standing, ctx);
  const who = seatRead.found === "one" ? seatRead.thing : read.lar.who;
  const realmRead = readRealm(read.lar.owner, ctx);
  const bound = (word: string): boolean => landsOn(names.lead({ realm: word, wiki: slug ?? "" })) !== null;
  // A word the book itself binds stands ahead of a name some realm wore before.
  const owner = realmRead.found === "one" && !(realmRead.by === "earlier" && bound(read.lar.owner!)) ? realmRead.thing : read.lar.owner;
  if (realmRead.found === "several" && !bound(read.lar.owner!)) {
    return { refusal: { reason: "address-word-shared", detail: `title=${said} names the realm ${owner}, and ${realmRead.things.length} realms wore that name; name one: ${realmRead.things.map((name) => `${name}:lar:///`).join(", ")}` } };
  }
  // A speaker's session form (`alias:grant@…`) names a turn's speaker, never an island.
  if (grant !== null) return { params: { ...params } };
  const whole = root === "";
  const hostless = titleOfLar(read.lar);
  // A blank wiki under a realm names that realm's own wiki (a face's realm: its daemon wiki).
  let space: string | null = null;
  let word = "";
  // THE PREFIX ALWAYS HOLDS A REALM, and a daemon face reads as a realm inside the house, so its pet name stands in that slot (the operator, 2026-12-19).
  // ANOTHER FACE'S REALM IS A VISIT (lar:///ha.ka.ba/memory/forge/design/lit-faces; faces-are-one-human): every face belongs to one human,
  // a lit face answers and a dark one refuses. The fold hands the standing cross-face reactor its own form (`target=h<N>`), whose laws
  // hold unchanged: the face's own engine answers, its personal layers refuse, a write asks that face.
  // WHO@ NAMES THE SEAT (lar:///ha.ka.ba/memory/rulings/the-prefix-names-the-realm-who-names-the-seat): the prefix names a realm and never an
  // asker; who@ names the face whose seat and names the ask uses, and a blank who means the worn face. Naming a seat never grants it: a
  // lit face answers through the standing visit, a dark one refuses, and the house's own check of that seat stands at the door.
  const seatKnown = who !== null && ctx.visits !== undefined && (ctx.faces?.[who] !== undefined || ctx.visits.lit[who] !== undefined || ctx.visits.dark.includes(who));
  const seat = seatKnown ? who : null;
  // A NAME THAT MAY STILL BE ON ITS WAY: a face lit here whose log or name has not come yet could be the one this address means.
  const waits = ctx.visits?.arriving ?? [];
  const notYet = (name: string): AddressFold | null => waits.length === 0 ? null : { refusal: { reason: "address-not-here-yet", detail: `title=${said} names ${name}, and nothing here answers to that name yet; ${waits.map((ordinal) => faceWho(ordinal)).join(", ")}, lit here, still ${waits.length === 1 ? "waits" : "wait"} for a log and a name from another device of the same person, and this address answers by itself once they arrive` } };
  // ONE ANSWER FOR A STRANGER AND FOR A LOCKED FACE THE READER'S BOOK DOES NOT NAME, so asking tells nobody which stands here.
  const unsaved = ctx.leaving === true ? "; the words were not saved" : "";
  const unknownSeat: AddressFold = (who === null ? null : notYet(who)) ?? { refusal: { reason: "address-who-unknown", detail: `title=${said} names ${who}, and nobody answers to that name here${unsaved}; drop ${who}@, or say a name your own book holds` } };
  if (seat === null && who !== null && ctx.visits !== undefined && keyShaped(who)) return unknownSeat;
  if (seat === null && who !== null && slug !== null && ctx.visits !== undefined && names.from(who, slug).length === 0) return unknownSeat;
  // A face named by the prefix (its realm) or by who@ (its seat); the worn face folds away, so its own name beside the other reads as none.
  const face = seat ?? owner;
  const own = face !== null && ctx.faces?.[face] !== undefined;
  // ONE HERM STANDS UNDER EVERY FACE, shared with them all (lar:///ha.ka.ba/memory/rulings/one-herm-per-vessel): no face holds one of its own, so
  // a face's name in front of a wiki the place holds falls away, lit or dark, and the ask reads that one wiki.
  if (slug !== null && isPlaceWiki(slug) && face !== null && (own || ctx.visits?.lit[face] !== undefined || ctx.visits?.dark.includes(face) === true)) {
    return foldAddressParams({ ...params, title: said.slice(said.indexOf("lar://")).replace(/^lar:\/\/[^/@]*@/, "lar://") }, names, ctx);
  }
  // `daemon` PETNAMES A FACE'S OWN WIKI INSIDE ITS REALM, as the disk holds it (`faces/<pet-name>/wikis/daemon`); with no face named, the
  // worn face's. A blank wiki, and `default` in a seat, name that same wiki.
  const daemonWord = slug === DAEMON_WORD && (own || (owner === null && who === null));
  const wikiOfFace = slug === DAEMON_WORD || (seat !== null && slug === "default") ? null : slug;
  if (seat !== null && owner !== null && owner !== seat && (ctx.faces?.[seat] === undefined)) {
    return { refusal: { reason: "address-target-crossed", detail: `title=${said} names the realm ${owner} and the seat of ${seat}, two faces at once; a realm names where the ask stands and who@ whose seat it uses, so name one face` } };
  }
  if (face !== null && ctx.visits !== undefined && !own) {
    const ordinal = ctx.visits.lit[face];
    const how = seat !== null ? `the seat of the face ${face}` : `the realm of the face ${face}`;
    if (ctx.visits.dark.includes(face)) {
      if (ctx.leaving === true) {
        const folded = whole ? wholeOrFragment(params, said, wikiOfFace ?? undefined, fragment, ctx.whole === true) : { params: { ...params, title: hostless, ...(wikiOfFace !== null ? { recipe: wikiOfFace } : {}) } } as AddressFold;
        return folded.refusal === undefined ? { params: folded.params, visit: face, dark: true } : folded;
      }
      return { refusal: { reason: "face-not-open", detail: `title=${said} names ${how}, which stands shut on this island; a visit reads a lit face alone, and nothing ran` } };
    }
    if (ordinal !== undefined) {
      // A realm with a blank wiki, or a seat's default wiki, names the face's daemon wiki; any other wiki word names that face's
      // NAMED wiki, which the visit composes under the face's own catalog and layer (the island decides: a wiki whose layer the
      // place holds refuses `cross-face-wiki-unseated`, a wiki the house cannot reach `cross-face-wiki-unreached`).
      const named = wikiOfFace;
      if (named !== null && !blank(params["recipe"]) && params["recipe"] !== named) {
        return { refusal: { reason: "address-target-crossed", detail: `title=${said} names the wiki ${named} through ${how}, and the call named recipe=${String(params["recipe"])}; drop recipe=, or name the one wiki`, cure: { title: said } } };
      }
      const visit = `h${ordinal}`;
      if (whole) {
        const folded = wholeOrFragment(params, said, named ?? undefined, fragment, ctx.whole === true);
        return folded.refusal === undefined ? { params: { ...folded.params, target: visit }, visit: face } : folded;
      }
      return { params: { ...params, title: hostless, target: visit, ...(named !== null ? { recipe: named } : {}) }, visit: face };
    }
  }
  if (slug === null) {
    if (who !== null && seat === null) return unknownSeat;
    if (owner === null) {
      if (!whole) return { params: { ...params, title: hostless } };
      return wholeOrFragment(params, said, params["recipe"], fragment, ctx.whole === true);
    }
    const faceSpace = ctx.faces?.[owner];
    if (faceSpace !== undefined) { space = faceSpace; word = owner; }
    else {
      // THE LABEL SAYS WHERE A REALM STARTS, so a rename moves no page and a wiki that shares the realm's name takes no blank from it.
      const start = startingWord(owner, ctx);
      word = `${owner}:${start}`;
      space = landsOn(names.lead({ realm: owner })) ?? landsOn(names.lead({ realm: owner, wiki: start }));
      if (space === null) {
        const labelled = labelledRefusal(said, owner, start, ctx);
        if (labelled !== null) return labelled;
        return notYet(owner) ?? { refusal: { reason: "address-owner-unknown", detail: `title=${said} names the realm ${owner} and no wiki, and nothing here answers to that name${unsaved} (a typing slip mints no realm); name the wiki: ${owner}:lar://<wiki>/…` } };
      }
    }
  } else {
    // The worn face's own seat folds away: its names are the ones the book already reads.
    const island = `${who === null || seat !== null ? "" : `${who}@`}${slug}`;
    word = owner === null ? island : `${owner}:${island}`;
    if (daemonWord) space = (face === null ? null : ctx.faces?.[face]) ?? DOOR_SPACE;
    else space = placeAt(word, names);
  }
  if (space === null) {
    const labelled = owner !== null && slug !== null ? labelledRefusal(said, owner, slug, ctx) : null;
    if (labelled !== null) return labelled;
    // A WORD TWO MAKERS SHARE never picks one of them: the refusal names both.
    const choices = who === null && slug !== null ? names.shared({ realm: owner ?? "", wiki: slug }) : [];
    if (choices.length > 0) return { refusal: { reason: "address-word-shared", detail: `title=${said} names a wiki ${slug}, and ${choices.length} wikis here go by that word or went by it before; name one: ${sharersSaid(choices)}` } };
    const islands = names.near();
    // THE CURE KEEPS THE WIKI: a cure without it would read, and write, the asker's own daemon wiki. The worn face's realm alone falls away.
    const cure = own && slug !== null && placeAt(slug, names) !== null ? said.slice(said.indexOf("lar://")) : null;
    const awaited = owner !== null && !own ? notYet(owner) : null;
    if (awaited !== null) return awaited;
    // A DEVICE THAT JUST JOINED lacks its person's names: "no such wiki" would send them to make a second one of it.
    if (slug !== null && (owner === null || own) && cure === null && ctx.visits?.bookWaits === true) {
      return { refusal: { reason: "address-not-here-yet", detail: `title=${said} names ${slug}, and this face's own names have not reached this device yet; the address answers by itself once another device of the same person links to this one, and a wiki made here under that name meanwhile stands as a second one${unsaved}` } };
    }
    return { refusal: { reason: "address-out-of-reach", detail: `title=${said} names the wiki ${word}, and nothing by that name answers here (${islands.length > 0 ? `these do: ${islands.join(", ")}` : "nothing here wears a name yet"}; a realm never stands in an authority slot and rides beside it as <realm>:lar://<wiki>/…)${cure === null ? "" : `; that wiki stands outside the face ${face}: read title=${cure}`}`, ...(cure === null ? {} : { cure: { title: cure } }) } };
  }
  const named = params["recipe"];
  if (!blank(named) && named !== space) {
    return { refusal: { reason: "island-recipe-crossed", detail: `title=${said} names the ${word} island (its space recipe=${space}), and the call named recipe=${String(named)}; drop recipe=, or read title=${hostless} recipe=${String(named)}`, cure: { title: said } } };
  }
  if (whole) return wholeOrFragment(params, said, space, fragment, ctx.whole === true);
  return { params: { ...params, title: hostless, recipe: space } };
}

/** What a word names where an act takes a whole wiki: the space that wiki runs under, or why it names none. */
export type WikiNamed = { readonly space: string } | { readonly refusal: AddressRefusal };

/**
 * A WHOLE WIKI READS ITS NAME BY THE ONE FOLD a page's address rides, so `garden`, `Garden`, `lar://garden/` and `ben@garden` name for an act
 * what they name for a read. A bare word reads as `lar://<word>/`.
 *
 * AN ACT RUNS ON WHAT THIS FACE HOLDS, so a name that leads to another face finds the wiki that face handed over, and refuses where it handed
 * none. A plain word the book binds to nothing rides on as read: a wiki just made, or one a guest left, stands in no book yet, and the act
 * itself answers for it. A word two makers share, a page's address and a blank wiki refuse here.
 */
export function wikiNamed(word: string, reach: AddressReach): WikiNamed {
  const said = word.trim(), address = /(?:^|:)lar:\/\//.test(said) ? said : `lar://${said}/`;
  const read = readQualifiedLar(address);
  if (!read.ok) return address === said ? { refusal: { reason: "address-malformed", detail: `${said} names no wiki (${read.refusal}); write lar://<wiki>/` } } : { space: said };
  if (read.lar.root !== "" || read.lar.fragment !== null) return { refusal: { reason: "address-names-a-page", detail: `${said} names a page, and this act takes a wiki alone; write lar://<wiki>/` } };
  const { owner, slug } = read.lar;
  if (slug === null && owner === null) return { refusal: { reason: "address-names-no-wiki", detail: `${said} names no wiki; write lar://<wiki>/` } };
  const seat = readWho(read.lar.who, slug ?? DOOR_SPACE, reach), who = seat.found === "one" ? seat.thing : read.lar.who;
  const mine = (name: string | null): boolean => name !== null && reach.faces?.[name] !== undefined;
  const face = [who, owner].find((name) => name !== null && !mine(name) && facesOf(reach).includes(name)) ?? null;
  if (face !== null) {
    const handed = slug === null ? null : handedBy(face, slug, reach.names) ?? landsOn(reach.names.lead({ realm: face, wiki: slug }))
      // One this reader left stands in no book, and the house still knows the word its maker made it under.
      ?? (reach.realms ?? []).find((made) => made.maker === true && made.owner === face && made.slug === slug)?.space ?? null;
    return handed !== null ? { space: handed } : { refusal: { reason: "address-who-unknown", detail: `${said} names a wiki of ${face}, and ${face} shared none of that name with this face` } };
  }
  const folded = foldAddressParams({ title: address }, reach.names, { ...reach, whole: true });
  if (folded.refusal === undefined) return { space: blank(folded.params["recipe"]) ? DOOR_SPACE : String(folded.params["recipe"]) };
  const plain = owner === null && read.lar.who === null && slug !== null && folded.refusal.reason === "address-out-of-reach";
  return plain ? { space: slug } : { refusal: { ...folded.refusal, detail: folded.refusal.detail.replace(/^title=/, "") } };
}

/** A wiki a realm label names whose space this vessel's book binds to none: out of reach, saying the label names it and no recipe stands it here. */
function labelledRefusal(said: string, owner: string, slug: string, ctx: AddressFoldContext): AddressFold | null {
  if (!(ctx.realms ?? []).some((r) => r.owner === owner && r.slug === slug)) return null;
  return { refusal: { reason: "address-out-of-reach", detail: `title=${said} names the wiki ${slug} of the realm ${owner}: the house's realm label names it (a label names a wiki and seats no one), and this vessel stands no wiki of that name, so no space binds to it; ask again once the wiki stands here` } };
}

/** A wiki named whole: a fragment there reads as the plain local title (a colon refuses), a bare one as the whole wiki. */
function wholeOrFragment(params: Readonly<Record<string, unknown>>, said: string, space: unknown, fragment: string | null, stands: boolean): AddressFold {
  if (fragment === null || fragment === "") return wholeWiki(params, said, space, stands);
  if (fragment.includes(":")) {
    const cure = `${said.slice(0, said.indexOf("#"))}#${fragment.replace(/:/g, "%3A")}`;
    return { refusal: { reason: "address-fragment-colon", detail: `title=${said} carries an unescaped colon in its fragment, where TiddlyWiki divides a title from a filter; write %3A for each colon: ${cure}`, cure: { title: cure } } };
  }
  let title: string;
  try { title = decodeURIComponent(fragment); }
  catch { return { refusal: { reason: "address-malformed", detail: `title=${said} carries a fragment that reads as no percent-encoded title` } }; }
  return { params: blank(space) ? { ...params, title } : { ...params, title, recipe: space } };
}

/** A title naming a wiki whole: where the call reads a wiki with no one title it picks the wiki and leaves the call; alone it refuses by name. */
function wholeWiki(params: Readonly<Record<string, unknown>>, said: string, space: unknown, stands: boolean): AddressFold {
  if (!stands && !listsWiki(params)) {
    return { refusal: { reason: "address-names-a-wiki", detail: `title=${said} names a wiki whole and carries no path, so no one record answers; pair it with filter= to read the wiki's records, or with meme=true to list its memes`, cure: { title: said, filter: "[all[tiddlers]limit[20]]" } } };
  }
  const { title: _title, ...rest } = params;
  // A card that reads no title and no wiki two ways (a survey beside one wiki's layers) hears here by name.
  if (blank(space)) return { params: stands ? { ...rest, recipe: DOOR_SPACE } : { ...rest } };
  return { params: { ...rest, recipe: space } };
}

/** The words that read a wiki with no one title: `filter=` pages its records, `meme=true` lists its memes. */
const listsWiki = (params: Readonly<Record<string, unknown>>): boolean => !blank(params["filter"]) || params["meme"] === true || params["meme"] === "true";

/** The word a face's own wiki answers to inside its realm. */
export const DAEMON_WORD = "daemon";
/** The space a vessel's door reads where a call names none: the worn face's daemon wiki. */
const DOOR_SPACE = "default";

/** Where an answer's reader stands and what it can reach: the reader's own names, each face's daemon space, and the reader's own space. */
export interface AddressReach extends AddressFoldContext { readonly names: BookReader }

/** A place an address names whole, by the words its speaker typed (`""` where they left one blank), and the id that stands there now. `beside`: where
 * nothing of mine stands, the address of each wiki another face of this house made under that word. */
export interface PlaceAsked { readonly realm: string; readonly wiki: string; readonly id: string | null; readonly beside?: readonly string[] }

/**
 * A PLACE NAMED WHOLE, FOR AN ACT THAT MAKES, MOVES OR RENAMES ONE: `garden:lar:///` a realm, `garden:lar://notes/` a wiki in it. It reads by
 * the one fold, and only a word nothing here wears answers with no id. A word two things wear, a shut face, another face's realm, a
 * malformed address and a book of names still on its way all refuse, so an act never makes a twin of what it could not see.
 */
export function placeAsked(title: string, names: BookReader, ctx: AddressFoldContext = {}): { readonly place: PlaceAsked; readonly refusal?: undefined } | { readonly refusal: AddressRefusal; readonly place?: undefined } {
  const said = title.trim(), read = readQualifiedLar(said);
  if (read.ok && (read.lar.root !== "" || !blank(read.lar.fragment))) return { refusal: { reason: "address-names-a-page", detail: `title=${said} names a page inside a wiki; a place ends at its slash: ${read.lar.owner === null ? "" : `${read.lar.owner}:`}lar://${read.lar.slug ?? ""}/` } };
  const fold = foldAddressParams({ title: said }, names, { ...ctx, whole: true, leaving: false });
  if (!read.ok) return { refusal: fold.refusal ?? { reason: "address-malformed", detail: `title=${said} names no place; write <realm>:lar:/// or <realm>:lar://<wiki>/` } };
  const { owner, slug, who } = read.lar, words = { realm: owner ?? "", wiki: slug ?? "" };
  // A label names a wiki no engine stands here yet: that wiki exists, so a making over it would part one wiki in two. Where the house knows
  // another face made it, it never was this speaker's, and their own of the same word may begin beside it.
  const realms = ctx.realms ?? [], mine = new Set(Object.keys(ctx.faces ?? {}).map(wordKey));
  const makersOf = (one: RealmWord): readonly string[] => realms.flatMap((made) => (made.maker === true && runs(made) === runs(one) ? [wordKey(made.owner)] : []));
  const anothers = (one: RealmWord): boolean => { const makers = makersOf(one); return makers.length > 0 && !makers.some((who) => mine.has(who)); };
  const labelled = realms.some((one) => one.maker !== true && one.owner === owner && (slug === null || one.slug === slug) && !anothers(one));
  const word = wordKey(words.wiki || words.realm), beside = [...new Set(realms.flatMap((one) => (one.maker === true && wordKey(one.slug) === word && !mine.has(wordKey(one.owner)) ? [`${one.owner}:lar://${one.slug}/`] : [])))].sort();
  if (fold.refusal !== undefined) return NOTHING_THERE.has(fold.refusal.reason) && who === null && !labelled ? { place: { ...words, id: null, ...(beside.length > 0 ? { beside } : {}) } } : { refusal: fold.refusal };
  if (fold.visit !== undefined || who !== null) return { refusal: { reason: "address-target-crossed", detail: `title=${said} names another face's own place; wear that face to make or move one there` } };
  return { place: { ...words, id: blank(fold.params["recipe"]) ? ctx.here ?? DOOR_SPACE : String(fold.params["recipe"]) } };
}
/** The refusals that say nothing here wears the word. */
const NOTHING_THERE: ReadonlySet<string> = new Set(["address-owner-unknown", "address-out-of-reach"]);

/** The pet name a visit's target reads as: another lit face's, null where no lit face bears that ordinal; undefined where the word names no visit. */
export function faceOfVisit(target: unknown, reach: AddressReach): string | null | undefined {
  const ordinal = ordinalOf(target);
  if (ordinal === null || ordinal === reach.visits?.self) return undefined;
  return Object.entries(reach.visits?.lit ?? {}).find(([, lit]) => lit === ordinal)?.[0] ?? null;
}

/** A wiki as an address spells it: an owner or none, a slug or a blank. */
interface WikiWord { readonly owner: string | null; readonly slug: string | null }

/** The words that may reach a space from elsewhere, in the order to try: a face's blank, a realm's own wiki blank under its owner, the book's word. */
function wordsFor(space: string, reach: AddressReach): readonly WikiWord[] {
  const face = Object.entries(reach.faces ?? {}).find(([, held]) => held === space)?.[0];
  if (face !== undefined) return [{ owner: face, slug: null }];
  const started = (reach.realms ?? []).filter((word) => word.maker !== true && runs(word) === space && startOf(word.owner, reach) === word).map((word) => ({ owner: word.owner, slug: null }));
  const word: IslandWord | null = reach.names.wordOf(space);
  if (word === null) return started;
  // A realm's own wiki, by the realm's name or by the wiki's word alone, reads blank under its owner first (`herm:lar:///…`).
  const own = word.owner === word.slug || (word.owner === null && word.slug === space && !spellsId(space) && landsOn(reach.names.lead({ realm: word.slug })) === space);
  return [...started, ...(own ? [{ owner: word.slug, slug: null }] : []), word];
}

/**
 * THE ADDRESS A READER HANDS BACK for the record a wiki holds at `title`: the title itself where the reader stands in that wiki,
 * `<realm>:lar:///…` for a realm's own wiki or a face's daemon wiki, `lar://<wiki>/…` for another, the realm in front where the book
 * reaches it under an owner alone (`<owner>:lar://<wiki>/…`). A title no path can carry (`Room 4`, `$:/config/x`, a title that itself
 * spells another wiki's address) rides the fragment. Null where no word of this book reaches the space, or no fold reads it back.
 *
 * AN ANSWER NAMES WHERE A RECORD STANDS, NEVER WHO ASKED: no spelling here carries `who@`, which belongs in an ask. A realm's own wiki
 * (the one of its pet name) reads blank under its owner, `kahu:lar:///…`; its other wikis keep their word, `kahu:lar://notes/…`.
 *
 * `visited` names the lit face whose wiki answered a visit: its realm stands in front, `<realm>:lar:///…` for its daemon wiki and
 * `<realm>:lar://<wiki>/…` for a named wiki it seats the caller in; a spelling that folds back elsewhere answers null.
 */
export function addressOf(title: string, space: string, reach: AddressReach, visited?: string): string | null {
  const blankHere = visited === undefined && space === (reach.here ?? DOOR_SPACE);
  return spelled(title, space, reach, visited, blankHere ? [{ owner: null, slug: null }] : placeWords(space, reach, visited));
}

/**
 * THE FULL PLACE A RECORD STANDS IN, the reader's own wiki included (`<realm>:lar:///…` for the worn face's daemon wiki): the words of
 * an answer whose reader must see whose wiki took a write or held no record. A blank would name whichever face wears at the next
 * read, and so would the book's own word for the door's wiki (`lar://default/…`). Falls to `addressOf` where no word names the wiki.
 */
export const placeOf = (title: string, space: string, reach: AddressReach, visited?: string): string | null =>
  spelled(title, space, reach, visited, placeWords(space, reach, visited).filter((word) => word.owner !== null || word.slug !== DOOR_SPACE)) ?? addressOf(title, space, reach, visited);

const placeWords = (space: string, reach: AddressReach, visited?: string): readonly WikiWord[] =>
  visited !== undefined ? [{ owner: visited, slug: space === DOOR_SPACE ? null : space }] : wordsFor(space, reach);

/** The first of `words` whose spelling of the title folds back to that very record, or null. */
function spelled(title: string, space: string, reach: AddressReach, visited: string | undefined, words: readonly WikiWord[]): string | null {
  // A wiki's card already spells the address that reads it, in whichever wiki it stands.
  if (wikiCardOf(title) !== null) return title;
  const here = reach.here ?? DOOR_SPACE;
  // A VISIT TO A FACE'S NAMED WIKI answers under that wiki's word (`<realm>:lar://notes/…`); its daemon wiki stays blank (`<realm>:lar:///…`).
  const lands = (address: string): boolean => {
    const folded = foldAddressParams({ title: address }, reach.names, reach);
    if (folded.refusal !== undefined) return false;
    const { params, visit } = folded;
    return visit === visited && params["title"] === title && (blank(params["recipe"]) ? here : params["recipe"]) === space;
  };
  for (const word of words) {
    let local: string;
    try { local = qualifiedLarText({ owner: word.owner, who: null, slug: word.slug, path: "", fragment: titleFragment(title) }); }
    catch { return null; } // a lone surrogate encodes to no fragment
    // THE CARRIAGE SPEAKS A BEARING ROOT'S CROSSING; it names no blank wiki under an owner, so that one form writes through its parts.
    const read = readQualifiedLar(title);
    const carried = word.owner !== null && word.slug === null
      ? read.ok && read.lar.owner === null && read.lar.slug === null ? qualifiedLarText({ ...read.lar, owner: word.owner }) : title
      : carriedRef(title, { realm: word.owner, wiki: word.slug }, { realm: null, wiki: null });
    // A PLAIN TITLE CARRIES NO WIKI, so where a word names one the title rides that wiki's fragment.
    if ((carried !== title || (word.owner === null && word.slug === null)) && lands(carried)) return carried;
    if (lands(local)) return local;
  }
  return null;
}

/**
 * THE ADDRESS OF A WIKI NAMED WHOLE, for an answer about the wiki itself: its realm leads wherever one reaches it, the reader's own
 * face included (`<realm>:lar:///`), so the answer says whose wiki it read. Null where no word of this book reaches the wiki.
 */
export function wikiAddressOf(space: string, reach: AddressReach, visited?: string): string | null {
  for (const word of placeWords(space, reach, visited)) {
    const address = `${word.owner === null ? "" : `${word.owner}:`}lar://${word.slug ?? ""}/`;
    const folded = foldAddressParams({ title: address }, reach.names, { ...reach, whole: true });
    const recipe = folded.params?.["recipe"];
    if (folded.refusal === undefined && folded.visit === visited && (blank(recipe) ? DOOR_SPACE : recipe) === space) return address;
  }
  return space === DOOR_SPACE && visited === undefined ? "lar:///" : null;
}

/**
 * A CALL AS ITS CALLER WOULD SPEAK IT, for a cure: the wiki rides in the title, so `recipe=` leaves wherever an address says it, and
 * a wiki read by filter or listed by `meme=true` leads with its bare address. A layer (`bag=`) reads beneath the daemon wiki
 * where no wiki leads it, so a spelled default leaves there too.
 * A wiki no word reaches keeps its `recipe=`. A placeholder title (`<title>`) rides the named
 * wiki's fragment, where a caller's plain title lands.
 * A visit's `target=h<N>` leaves the same way: the visited face's realm stands in front of the title.
 */
export function spokenParams(params: Readonly<Record<string, unknown>>, reach: AddressReach): Record<string, unknown> {
  const visited = faceOfVisit(params["target"], reach);
  if (visited === null) return { ...params };
  if (visited !== undefined) {
    const { target: _target, title, ...more } = params;
    if (blank(title) && (listsWiki(more) || reach.whole === true)) return { title: `${visited}:lar:///`, ...more };
    const address = typeof title === "string" && blank(more["recipe"]) ? addressOf(title, DOOR_SPACE, reach, visited) : null;
    return address === null ? { ...params } : { ...more, title: address };
  }
  const { recipe, ...rest } = params;
  const here = reach.here ?? DOOR_SPACE;
  const space = typeof recipe === "string" && recipe.trim() !== "" ? recipe.trim() : here;
  const title = rest["title"];
  const placeholder = typeof title === "string" && /^<[^<>]*>$/.test(title);
  if (typeof title === "string" && title !== "" && !placeholder) {
    const address = addressOf(title, space, reach);
    return address === null ? { ...params } : { ...rest, title: address };
  }
  if (blank(recipe)) return { ...params };
  if (space === here) return rest;
  if (placeholder || (title === undefined && (listsWiki(rest) || reach.whole === true))) {
    for (const word of wordsFor(space, reach)) {
      const wiki = qualifiedLarText({ ...word, who: null, path: "", fragment: null });
      if (foldAddressParams({ title: wiki, filter: "[[x]]" }, reach.names, reach).params?.["recipe"] === space) return { ...rest, title: placeholder ? `${wiki}#${title}` : wiki };
    }
  }
  return { ...params };
}

/**
 * A CALL THAT SPOKE `recipe=`, SAID AGAIN AS AN ADDRESS: the same call with the wiki in its title and no `recipe`, for the refusal a
 * door that retired the word hands back. A title that already names a place wins over the word beside it. Every call gets a spelling:
 * a wiki this book reaches by no word still rides as `lar://<word>/…`, whose own refusal then names what stands in reach.
 */
export function addressedParams(params: Readonly<Record<string, unknown>>, reach: AddressReach): Record<string, unknown> {
  const { recipe, ...rest } = params;
  const word = typeof recipe === "string" && recipe.trim() !== "" ? recipe.trim() : DOOR_SPACE;
  const title = typeof rest["title"] === "string" ? rest["title"] : "";
  const read = readQualifiedLar(title);
  if (read.ok && (read.lar.owner !== null || read.lar.slug !== null || read.lar.who !== null)) return rest;
  const spoken = spokenParams(params, reach);
  if (!("recipe" in spoken)) return spoken;
  return word === DOOR_SPACE ? rest : { ...rest, title: wikiTitle(word, title) };
}
