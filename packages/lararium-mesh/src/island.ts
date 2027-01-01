/**
 * island — AN ISLAND NAMES A GROUP HOLDING A SPACE (lar:///ha.ka.ba/memory/rulings/who-at-island#/islands).
 *
 * `lar://<island>/t1.t2.t3/…` reads "the place, as the island I call <island> names it". The authority slot names a standpoint:
 * a GROUP (a face's fleet, its PersonaGroup; or a CabalGroup, when the space runs shared) holding a SPACE (a wiki's slug, the
 * recipe a reader runs). Each vessel runs a replica of that island as its own causal island, as of its last sync.
 *
 * THE KEY DERIVES FROM THE GROUP, NEVER FROM THE RECIPE FINGERPRINT. The fingerprint moves whenever the stack below canon moves,
 * which suits layer sharing (two stacks, two `personal` layers) and would rename an island at every recipe edit. So the
 * fingerprint keeps guarding which replicas share a layer, and the island's stable key reads `sha256(ISLAND_KEY_DOMAIN, group kind, group
 * id, space slug)`: the same group running the same space names one island across every device and every recipe edit.
 *
 * THE RING HOLDS THE PERSONAGROUP (`persona-group-ring.ts`): a vessel that stood its face's identity ring reads its face's group
 * off the ring, so the island key it speaks for a space derives from the ring. A reader that holds no ring reads the LABEL
 * RECORD alone (`islandBookOfRecords`): a petname bound to a space, carrying no key (`key: null`), which the wire carries as
 * written until a ring stands.
 *
 * WHAT IT HOLDS NO FIELD FOR: a realm (custody stays on bags), an owner, a host, a roster (the group reads as a closure over signed
 * edges elsewhere; here it rides as its sentinel id alone), a time (no form fixes a time; only a pin fixes bytes).
 *
 * Every island in a book derives from its causes (a label table, a ring's group, a cabal's group) and keys by them, so it rests in
 * temp state and never syncs: two replicas holding the same causes derive the same book (causes-cross-derivations-stay).
 */
import { spellsId } from "./place-book.js";
import { sha256HexSync } from "./crypto.js";
import { ISLAND_KEY_DOMAIN } from "./domains.js";
import { houseKeeps } from "./house-canon.js";
import { nameFor, shortKey } from "./name-for.js";
import { readSlot, type Named, type SlotReading } from "./names-at-the-shore.js";
import { HANDLE_WORD, OWNER_PETNAME, WIKI_WORD } from "./realm-prefix.js";
export { ISLAND_KEY_DOMAIN };

/** The kinds an island's key grows from: a face's own fleet, a group shared across faces, or a face itself by the relation its own log pins. */
export const ISLAND_GROUP_KINDS = ["persona-group", "cabal-group", "face"] as const;
export type IslandGroupKind = (typeof ISLAND_GROUP_KINDS)[number];
/** A group, read by its kind and its sentinel id, never by a roster. */
export interface IslandGroup { readonly kind: IslandGroupKind; readonly id: string }

/** A group's sentinel id as the house names it (hex, or a doc id's own spelling), read as written: one word, no case folding. */
const GROUP_ID = /^[0-9A-Za-z][0-9A-Za-z_-]{0,127}$/;
/** An island key as it rides the wire: 64 lowercase hex. */
export const ISLAND_KEY = /^[0-9a-f]{64}$/;

/** THE STABLE ISLAND KEY: one group holding one space. Throws on a malformed group or space (a key over a typo names no island). */
export function islandKeyOf(group: IslandGroup, space: string): string {
  if (!(ISLAND_GROUP_KINDS as readonly string[]).includes(group.kind)) throw new Error(`island-group-kind: ${String(group.kind)} names no group kind (${ISLAND_GROUP_KINDS.join(", ")})`);
  if (!GROUP_ID.test(group.id)) throw new Error(`island-group-id: ${group.id} reads no group sentinel id (one word)`);
  if (!WIKI_WORD.test(space)) throw new Error(`island-space: ${space} reads no space slug`);
  return sha256HexSync(`${ISLAND_KEY_DOMAIN}\n${group.kind}\n${group.id}\n${space}`);
}

/**
 * A WIKI ANOTHER FACE HANDED OVER, as its reader's catalog names it: the word its maker made it under, the maker's relation, and the
 * one word this reader's vessel runs it under (`slug`). Two makers may choose one word, and two devices of one reader may hear of
 * them in either order, so the running word computes from the wiki's key and never from what else stands here.
 */
export interface HandedWiki {
  readonly slug: string; readonly word: string; readonly maker: string;
  /** The name its maker published for it in the act of sharing, as they typed it. Its readers see this one; `word` keys the wiki. */
  readonly handle?: string;
  /** Each word this reader called it by before its maker published another. A link written then still leads here. */
  readonly wore?: readonly string[];
}

/**
 * The plain word an address spells a published name by: `Ana's Garden` reads `anas-garden`. Null where its letters grow none, so the
 * door asks for another and guesses at no alphabet.
 */
export function handleWord(handle: string): string | null {
  const plain = handle.normalize("NFKD").replace(/[\p{M}'\u2018\u2019\u02bb\u02bc]/gu, "").toLowerCase().trim();
  if (/[^\p{ASCII}]/u.test(plain)) return null;
  const word = plain.replace(/[^a-z0-9_]+/g, "-").replace(/^[-_]+|-+$/g, "").slice(0, 63);
  return WIKI_WORD.test(word) ? word : null;
}
/** What a reader calls a handed wiki: the word of its published name, else the word its maker made it under. */
export const calledOf = (handed: Pick<HandedWiki, "word" | "handle">): string => (handed.handle === undefined ? null : handleWord(handed.handle)) ?? handed.word;

/** A wiki's key: its maker's relation and the word at its making. No renaming, no key turn and no restore moves it. */
const wikiKeyOf = (maker: string, word: string): string => islandKeyOf({ kind: "face", id: maker }, word);

/** The word a vessel runs a handed wiki under: its own word, then the head of its key, alike on every device. */
const KEY_HEAD = 10;
export const handedSlugOf = (maker: string, word: string): string => `${word.slice(0, 63 - 1 - KEY_HEAD)}-${wikiKeyOf(maker, word).slice(0, KEY_HEAD)}`;

/**
 * An island as one reader holds it: the petname it calls the island by, the space it runs to reach it, and, where a group stands
 * behind it, that group and the stable key. A label no group stands behind holds `group: null, key: null`.
 */
export interface Island {
  readonly petname: string;
  readonly space: string;
  readonly group: IslandGroup | null;
  readonly key: string | null;
}

/** The slice of a ring an island book reads: the group it holds, and the key that group names a space by. */
export interface IslandRing {
  readonly group: IslandGroup | null;
  islandKeyOf(space: string): string | null;
}

/** An island as an address spells it: the wiki word, and the owner prefix where one leads it. */
export interface IslandWord { readonly owner: string | null; readonly slug: string }

/** A petname as a word: a book bound by hand may name an island by its prefixed word (`kahu:notes`). */
function wordOfPetname(petname: string): IslandWord {
  const colon = petname.indexOf(":");
  return colon < 0 ? { owner: null, slug: petname } : { owner: petname.slice(0, colon), slug: petname.slice(colon + 1) };
}

/**
 * One word per space: the petname that spells the space itself first, then a bare word, then title order. A petname holding `@` names a
 * seat beside its wiki; a seat belongs in an ask, so no such word spells a space.
 */
function wordsBySpace(islands: readonly Island[], crossed: ReadonlyMap<string, IslandWord> = new Map(), long: ReadonlySet<string> = new Set()): ReadonlyMap<string, IslandWord> {
  const rank = (island: Island): number => (island.petname === island.space ? 0 : crossed.has(island.petname) || long.has(island.petname) ? 2 : 1);
  const best = new Map<string, Island>();
  for (const island of islands) {
    if (island.petname.includes("@")) continue;
    const held = best.get(island.space);
    if (held === undefined || rank(island) < rank(held)) best.set(island.space, island);
  }
  return new Map([...best].map(([space, island]) => [space, crossed.get(island.petname) ?? wordOfPetname(island.petname)]));
}

/** The islands one reader reaches: by petname (what shows) and by key (what rides the wire). */
export interface IslandBook {
  readonly islands: readonly Island[];
  /** What a wiki word names in this book, and by which mark (`names-at-the-shore`, the one rule every slot reads by). */
  read(word: string | null | undefined): SlotReading<Island>;
  /** The island a petname or a key names, or null where none stands in this book. */
  islandOf(word: string | null | undefined): Island | null;
  /** The space a reader runs to reach the island a petname or key names: hostless reads `here`; unknown reads null. */
  spaceOf(word: string | null | undefined, here?: string): string | null;
  /** The petnames this book answers to, for a refusal that names the reach. */
  petnames(): readonly string[];
  /** The words that pick one wiki where several makers' wikis share `word` and none answers to it bare; empty for every other word. */
  choices(word: string): readonly string[];
  /**
   * The word an address speaks for a space, `spaceOf` read backwards: the petname an authority carries, under its owner where a
   * foreign wiki's bare slug stands taken (`{ owner: "kahu", slug: "default" }`). Null where no island here reaches the space.
   */
  wordOf(space: string): IslandWord | null;
}

/** The wiki slot's reader over a book's islands: ids first, then the names each island wears. */
function wikiReader(things: readonly Named<Island>[], holds: (id: string) => Island | null): (word: string | null | undefined) => SlotReading<Island> {
  const slot = { here: null, things, holds, idOf: (island: Island) => island.key };
  return (word) => readSlot(word, slot);
}

/**
 * THE BOOK A READER HOLDS. `labels` binds petnames to spaces on this vessel (`garden` → the id that wiki runs under). Where a `ring`
 * stands, each label's island takes the ring's group and the key the ring derives for its space; where none stands, the label
 * holds no key. `cabals` names shared islands (a CabalGroup holding a space), keyed by their own group, ring or no ring.
 */
export function islandBookOf(opts: {
  readonly labels: Readonly<Record<string, string>>;
  readonly ring?: IslandRing | null;
  readonly cabals?: Readonly<Record<string, { readonly space: string; readonly groupId: string }>>;
}): IslandBook {
  const own = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k);
  const islands: Island[] = [];
  for (const petname of Object.keys(opts.labels).sort()) {
    const space = opts.labels[petname]!;
    const group = opts.ring?.group ?? null;
    const key = group === null ? null : opts.ring!.islandKeyOf(space);
    islands.push({ petname, space, group: key === null ? null : group, key });
  }
  for (const petname of Object.keys(opts.cabals ?? {}).sort()) {
    if (own(opts.labels, petname)) throw new Error(`island-petname-twice: ${petname} names a label and a cabal island both; a petname names one island`);
    const { space, groupId } = opts.cabals![petname]!;
    const group: IslandGroup = { kind: "cabal-group", id: groupId };
    islands.push({ petname, space, group, key: islandKeyOf(group, space) });
  }
  const byKey = new Map(islands.flatMap((i) => (i.key === null ? [] : [[i.key, i] as const])));
  const read = wikiReader(islands.map((i) => ({ thing: i, petname: i.petname })), (id) => byKey.get(id) ?? null);
  const islandOf = (word: string | null | undefined): Island | null => { const got = read(word); return got.found === "one" ? got.thing : null; };
  const words = wordsBySpace(islands);
  return Object.freeze({
    islands: Object.freeze(islands),
    read,
    islandOf,
    wordOf: (space: string) => words.get(space) ?? null,
    spaceOf: (word: string | null | undefined, here = "default") => (!word ? here : islandOf(word)?.space ?? null),
    petnames: () => islands.map((i) => i.petname),
    choices: () => [],
  });
}

/**
 * THE BOOK RESTS AS RECORDS (the operator's catma: "if it CAN live in the wikis, it MUST live in the wikis"). Each label is one
 * record in the triad's own namespace, keyed by its owner and its slug (lar:///ha.ka.ba/memory/rulings/realm-prefixes-the-crossing:
 * the island book keys each space by (owner, slug)): `lar:///ha.ka.ba/lararium/islands/<owner>/<slug>`, carrying `petname` (the word
 * an authority speaks), `space` (the recipe a reader runs to reach it), `owner` and `slug`. The plugin ships one label,
 * `worn/default`, as a shadow record every wiki holds; a record authored in a wiki overrides its shadow or adds a space, and reads reachable at once,
 * with no rebuild. A ring's PersonaGroup, a cabal's group and a handle join a label by its (owner, slug) key.
 */
export const ISLAND_LABEL_PREFIX = "lar:///ha.ka.ba/lararium/islands/";
/** A label's key segments: its owner (a realm or a face, opening on a letter as an owner prefix does; the shipped `worn` stands too) and its wiki slug. */
const LABEL_OWNER = OWNER_PETNAME;
/** The title one label rests at: keyed by its owner and its slug. */
export function islandLabelTitle(owner: string, slug: string): string {
  if (!LABEL_OWNER.test(owner)) throw new Error(`island-label-owner: ${owner} reads no owner petname`);
  if (!WIKI_WORD.test(slug)) throw new Error(`island-label-slug: ${slug} reads no wiki slug`);
  return `${ISLAND_LABEL_PREFIX}${owner}/${slug}`;
}
/**
 * One label record as a reader holds it: its key (owner, slug), the word it answers to and the space it runs. Where the record
 * names a group (`group-kind`, `group-id`), the label's island keys by that group (a cabal's shared space, another fleet's); where
 * it names a handle (`who`, the handle petname the reader's handle book binds; `nym`, the handle's prefix), it answers the
 * address grammar's `<who>@<slug>` word: the space, as who names it.
 */
export interface IslandLabel {
  readonly owner: string; readonly slug: string; readonly petname: string; readonly space: string;
  readonly group?: IslandGroup; readonly who?: string; readonly nym?: string;
  /** The relation of the face that handed the wiki over; absent for a wiki this reader made. `lone`: no wiki of the reader's own bears the word. */
  readonly maker?: string; readonly lone?: boolean;
  /** Another wiki this reader made wears the same word, so the word answers for neither and a person hears both. */
  readonly twin?: boolean;
  /** What readers call it where its maker published another name than the word it was made under. */
  readonly called?: string;
  /** The words readers called it by earlier. */
  readonly wore?: readonly string[];
}
/** A group a record names in its `group-kind` and `group-id` fields: null where none rides, undefined where it reads malformed. */
function groupOfFields(fields: Readonly<Record<string, unknown>> | undefined): IslandGroup | null | undefined {
  const kind = fields?.["group-kind"];
  const id = fields?.["group-id"];
  if ((kind === undefined || kind === "") && (id === undefined || id === "")) return null;
  if (typeof kind !== "string" || !(ISLAND_GROUP_KINDS as readonly string[]).includes(kind) || typeof id !== "string" || !GROUP_ID.test(id)) return undefined;
  return { kind: kind as IslandGroupKind, id };
}
/** A label record read apart: null where the title or a field reads no label (a malformed record binds nothing). */
export function islandLabelOf(fields: Readonly<Record<string, unknown>> | undefined): IslandLabel | null {
  const title = String(fields?.["title"] ?? "");
  if (!title.startsWith(ISLAND_LABEL_PREFIX)) return null;
  const [owner, slug, ...rest] = title.slice(ISLAND_LABEL_PREFIX.length).split("/");
  if (rest.length > 0 || !owner || !slug || !LABEL_OWNER.test(owner) || !WIKI_WORD.test(slug)) return null;
  const petname = String(fields?.["petname"] ?? slug);
  const space = String(fields?.["space"] ?? slug);
  if (!WIKI_WORD.test(petname) || !WIKI_WORD.test(space)) return null;
  const group = groupOfFields(fields);
  if (group === undefined) return null;
  const who = fields?.["who"];
  if (who !== undefined && who !== "" && (typeof who !== "string" || !HANDLE_WORD.test(who))) return null;
  const nym = fields?.["nym"], maker = fields?.["maker"], called = fields?.["called"];
  return {
    owner, slug, petname, space,
    ...(group !== null ? { group } : {}),
    ...(typeof who === "string" && who !== "" ? { who } : {}),
    ...(typeof nym === "string" && nym !== "" ? { nym } : {}),
    ...(typeof maker === "string" && GROUP_ID.test(maker) ? { maker, lone: fields?.["lone"] === "yes", ...(typeof called === "string" && WIKI_WORD.test(called) ? { called } : {}),
      ...(typeof fields?.["wore"] === "string" && fields["wore"] !== "" ? { wore: fields["wore"].split(" ").filter((word) => WIKI_WORD.test(word)) } : {}) } : {}), ...(fields?.["twin"] === "yes" ? { twin: true } : {}),
  };
}

/**
 * THE RING RESTS AS A RECORD BESIDE THE LABELS: `lar:///ha.ka.ba/lararium/islands/ring`, carrying the PersonaGroup the vessel's
 * identity ring holds (`group-kind`, `group-id`). The vessel lays it where its face stood its ring, so a wiki's book (the VM's,
 * and a Node seat's through the door) keys each label no other group claims under the worn fleet. One segment, so it binds no label.
 */
export const ISLAND_RING_TITLE = `${ISLAND_LABEL_PREFIX}ring`;
/** The ring a ring record carries: its group, and the key that group names a space by. Null where the record names none. */
export function islandRingOf(fields: Readonly<Record<string, unknown>> | undefined): IslandRing | null {
  if (String(fields?.["title"] ?? "") !== ISLAND_RING_TITLE) return null;
  const group = groupOfFields(fields);
  if (!group) return null;
  return { group, islandKeyOf: (space: string) => islandKeyOf(group, space) };
}
/** The ring record a vessel lays for its ring's group (the fields a reader's `islandRingOf` reads back). */
export function islandRingRecord(group: IslandGroup): Record<string, string> {
  islandKeyOf(group, "default");                                       // a malformed group throws here, never on a reader
  return { title: ISLAND_RING_TITLE, "group-kind": group.kind, "group-id": group.id, type: "text/vnd.tiddlywiki" };
}

/** The owner the vessel lays its derived labels under: the worn face, as the shipped `worn/default` names it. */
export const WORN_OWNER = "worn";
/** The daemon wiki's slug: its word reads `default` (the shipped `worn/default`), so no label derives under its slug. */
const DAEMON_SLUG = "daemon";
/**
 * THE VESSEL DERIVES A LABEL PER RECIPE: every wiki slug its recipe planes stand (floor and catalog) reads reachable by its own
 * word, laid as a label record under the worn face (`worn/<slug>`), except a slug whose own wiki a standing label already reaches by
 * that word (the shipped `default` and `forge`, or a label a hand authored) and the daemon wiki's own slug, whose word reads `default`.
 * NO WIKI STANDS WITHOUT A WORD: where another wiki's label claims the slug as its petname, the derived label names no petname, so the
 * book answers it `<owner>-<slug>` (`worn:lar://<slug>/…`); where another wiki's label rests at `worn/<slug>` itself, the derivation
 * takes the next free owner (`worn-2`). A derivation rests beside the records it derives from and never syncs: two vessels holding the
 * same recipes derive the same labels.
 *
 * A WIKI ITS READER MADE RUNS UNDER ITS ID, and `words` says what their own book calls it (`place-book`): the label claims that word and
 * leads to the id, so a rename moves a label and no wiki. Two wikis of one word claim it for neither, and each answers by its owner's
 * label. A slug the book does not name reads as its own word: the house's wikis, and the daemon's.
 *
 * A HANDED WIKI'S LABEL carries the word its maker made it under beside the slug it runs under, its maker's relation, and the name its
 * maker published where that reads otherwise (`called`). It claims the bare word a reader calls it by only where this reader made no wiki of that word (`lone`). A label this reader authored for it stands instead.
 *
 * INSIDE A HANDED WIKI (`within`, its maker's relation) the words read as its maker wrote them: that maker's wikis answer to their own
 * words first, and the reader's wiki of the same word steps back to `worn-<word>`.
 */
export function derivedIslandLabels(slugs: Iterable<string>, standing: Iterable<Readonly<Record<string, unknown>>>, handed: Iterable<HandedWiki> = [], within: string | null = null, words: ReadonlyMap<string, string> = new Map()): Record<string, string>[] {
  const labels = [...standing].flatMap((fields) => islandLabelOf(fields) ?? []);
  const claimed = new Set(labels.map((l) => l.petname));
  const held = new Set(labels.map((l) => `${l.owner}/${l.slug}`));
  const out: Record<string, string>[] = [];
  const given = [...handed].filter((h) => WIKI_WORD.test(h.slug) && WIKI_WORD.test(h.word)).sort((a, b) => (a.slug < b.slug ? -1 : 1));
  const runs = new Set(given.map((h) => h.slug)), own = new Set([...slugs].filter((slug) => !runs.has(slug)));
  const makers = new Set(given.filter((h) => h.maker === within).map((h) => h.word));
  // The label wears the word's plain key. A word no address spells (`my songs`) leaves its wiki answering by the id, so none stands unreached.
  const wordOf = (space: string): string => { const word = words.get(space)?.toLowerCase() ?? space; return WIKI_WORD.test(word) ? word : space; };
  const mine = [...own].filter((space) => WIKI_WORD.test(space) && space !== DAEMON_SLUG).sort();
  const mineCalled = (word: string): boolean => mine.some((space) => wordOf(space) === word);
  for (const space of mine) {
    const slug = wordOf(space), twin = mine.some((other) => other !== space && wordOf(other) === slug), displaced = twin || claimed.has(slug) || makers.has(slug);
    if (!makers.has(slug) && labels.some((l) => l.space === space && (l.petname === slug || (l.slug === slug && (displaced || l.owner === WORN_OWNER))))) continue;
    let owner = WORN_OWNER;
    for (let n = 2; held.has(`${owner}/${slug}`); n++) owner = `${WORN_OWNER}-${n}`;
    held.add(`${owner}/${slug}`);
    out.push({ title: islandLabelTitle(owner, slug), owner, slug, ...(displaced ? {} : { petname: slug }), ...(twin ? { twin: "yes" } : {}), space, type: "text/vnd.tiddlywiki" });
  }
  for (const one of given) {
    const { slug, word, maker } = one, called = maker === within ? word : calledOf(one);
    if (labels.some((l) => l.space === slug)) continue;
    const by = `by-${shortKey(maker)}`.toLowerCase().replace(/[^a-z0-9-]/g, "-");
    let owner = by;
    for (let n = 2; held.has(`${owner}/${word}`); n++) owner = `${by}-${n}`;
    held.add(`${owner}/${word}`);
    const wore = (one.wore ?? []).filter((word) => !makers.has(word) && !mineCalled(word));
    const lone = makers.has(called) ? maker === within : !mineCalled(called) && !houseKeeps(called);
    out.push({ title: islandLabelTitle(owner, word), owner, slug: word, space: slug, maker, ...(called === word ? {} : { called }), ...(maker === within || wore.length === 0 ? {} : { wore: wore.join(" ") }), ...(lone ? { lone: "yes" } : {}), type: "text/vnd.tiddlywiki" });
  }
  return out;
}

/** A wiki word a house names on this device: the realm or face it reads under, the word, and, where they differ, the slug it runs under. */
export interface RealmWord {
  readonly owner: string; readonly slug: string; readonly space?: string;
  /** `owner` names the face that made the wiki, never a realm that holds it. */
  readonly maker?: true;
  /** This wiki serves as its realm's starting place, whatever word it wears. Where no word says so, the wiki of the realm's own name serves. */
  readonly starts?: true;
  /** The pet names the realm wore before. They rest on this device and never travel. */
  readonly wore?: readonly string[];
}

/**
 * THE BOOK FROM ITS RECORDS: every label record a reader's wiki holds, read in title order. A petname a label NAMES (its `petname`
 * field) claims first, in title order; a label whose petname defaults to its slug claims that bare word only where it stands free,
 * else it answers `<owner>-<slug>`, so a foreign `kahu/default` never claims `default`. A label whose named petname stands taken
 * answers `<owner>-<slug>` too, and a taken `<owner>-<slug>` takes the next free numeral: no two wikis share a word, and no label
 * loses its own. Each label answers its petname and its
 * prefixed word `<owner>:<slug>`; a label naming a handle answers `<who>@<slug>` too. A label naming its own group keys by it
 * (a cabal's shared space); every other label keys by the ring: `opts.ring` where the caller holds the vessel's live ring, else the
 * ring record the vessel laid (`ISLAND_RING_TITLE`); no ring, no key.
 *
 * A WIKI ANOTHER FACE HANDED OVER answers `<maker>-<word>` always, and the bare word where this reader made none of that word and one
 * maker alone handed one over. A label that names the word itself then leads to it. Where two makers' wikis share
 * the word and none stands of the reader's own, the bare word binds nothing and `choices` names both. A word one handed wiki wore
 * before and another maker hands over now counts as shared the same way.
 */
export function islandBookOfRecords(records: Iterable<Readonly<Record<string, unknown>>>, opts: {
  readonly ring?: IslandRing | null;
  readonly cabals?: Readonly<Record<string, { readonly space: string; readonly groupId: string }>>;
  /**
   * THE REALMS A HOUSE LABELS (`config/realm-labels`): each (owner, slug) a realm label names. A label NAMES a wiki and seats no one, so
   * it adds the prefixed word `<owner>:<slug>` to the island that already reaches the wiki's slug (the space a derived or shipped label
   * binds), and claims no petname and spells no address: the book's printed words stay as they stood. A label whose wiki no island here
   * reaches binds nothing, so its word reads out of reach.
   */
  readonly realms?: ReadonlyArray<RealmWord>;
} = {}): IslandBook {
  const all = [...records];
  const ring = opts.ring !== undefined ? opts.ring : all.map(islandRingOf).find((r) => r !== null) ?? null;
  const labels = all.flatMap((fields) => {
    const label = islandLabelOf(fields);
    const named = typeof fields["petname"] === "string" && fields["petname"] !== "";
    return label === null ? [] : [{ label, named }];
  }).sort((a, b) => `${a.label.owner}/${a.label.slug}`.localeCompare(`${b.label.owner}/${b.label.slug}`));
  const claims = new Map<string, IslandLabel>();
  const given = labels.map((r) => r.label).filter((l) => l.maker !== undefined);
  // A label whose bare slug stood taken answers `<owner>-<slug>`; an address spells it `<owner>:lar://<slug>/…`.
  const crossed = new Map<string, IslandWord>();
  const waiting: IslandLabel[] = [];
  for (const { label } of labels.filter((r) => r.named && r.label.maker === undefined)) {
    if (claims.has(label.petname)) waiting.push(label); else claims.set(label.petname, label);
  }
  // THE WORD OF A HANDED WIKI: a named label that spells the word itself, with no wiki of the reader's own behind it, means the handed one.
  const lone = new Map<string, IslandLabel[]>();
  const said = (label: IslandLabel): string => label.called ?? label.slug;
  for (const label of given) if (label.lone) lone.set(said(label), [...lone.get(said(label)) ?? [], label]);
  const woreOf = (label: IslandLabel): readonly string[] => (label.wore ?? []).filter((word) => !houseKeeps(word));
  const shared = (label: IslandLabel): boolean => (lone.get(said(label))?.length ?? 0) > 1 || given.some((other) => other.space !== label.space && woreOf(other).includes(said(label)));
  // A shipped label of the word steps back for a handed wiki that wears it or wore it, so it never settles a word two makers share.
  for (const word of new Set([...lone.keys(), ...given.flatMap(woreOf)])) if (claims.get(word)?.space === word) {
    const [one] = lone.get(word) ?? [];
    if (one !== undefined && !shared(one)) claims.set(word, { ...claims.get(word)!, space: one.space }); else claims.delete(word);
  }
  const makerOf = new Map(given.map((label) => {
    const said = (opts.realms ?? []).find((r) => r.maker === true && r.space === label.space && r.slug === label.slug && LABEL_OWNER.test(r.owner))?.owner;
    return [label.space, said ?? label.owner] as const;
  }));
  const beside = (label: IslandLabel): string => {
    const bare = `${makerOf.get(label.space)}-${said(label)}`.slice(0, 63);
    let word = bare;
    for (let n = 2; claims.has(word) && claims.get(word)!.space !== label.space; n++) word = `${bare.slice(0, 60)}-${n}`;
    return word;
  };
  const long = new Set<string>();
  for (const label of given) {
    const full = beside(label), makers = label.lone && !shared(label) ? lone.get(said(label))! : [];
    const word = nameFor({ key: label.space, nickname: makers.length === 1 ? said(label) : null, taken: claims, beside: full });
    long.add(full);
    for (const petname of new Set([word, full])) claims.set(petname, { ...label, owner: makerOf.get(label.space)!, petname });
  }
  for (const label of [...labels.filter((r) => !r.named && r.label.maker === undefined).map((r) => r.label), ...waiting]) {
    const bare = label.twin || claims.has(label.petname) ? `${label.owner}-${label.slug}` : label.petname;
    let word = bare;
    for (let n = 2; claims.has(word); n++) word = `${bare}-${n}`;
    claims.set(word, { ...label, petname: word });
    if (word !== label.petname) crossed.set(word, { owner: label.owner, slug: label.slug });
  }
  const islands: Island[] = [];
  const things: Named<Island>[] = [];
  const byLabel = new Map<string, Island>();
  for (const petname of [...claims.keys()].sort()) {
    const label = claims.get(petname)!;
    const group = label.maker !== undefined ? { kind: "face" as const, id: label.maker } : label.group ?? ring?.group ?? null;
    const key = label.maker !== undefined ? wikiKeyOf(label.maker, label.slug) : label.group ? islandKeyOf(label.group, label.space) : group === null ? null : ring!.islandKeyOf(label.space);
    const island: Island = { petname, space: label.space, group: key === null ? null : group, key };
    islands.push(island);
    // A handed wiki wears the word its maker chose, and the long word beside it; where two makers chose one word, both wear it and neither answers.
    things.push(label.twin ? { thing: island, beside: petname, handle: label.slug } : label.maker === undefined ? { thing: island, petname } : !long.has(petname) ? { thing: island, handle: petname }
      : { thing: island, beside: petname, ...(lone.has(said(label)) && shared(label) && !claims.has(said(label)) ? { handle: said(label) } : {}) });
    byLabel.set(`${label.owner}:${said(label)}`, island);
    if (label.who) { byLabel.set(`${label.who}@${label.slug}`, island); byLabel.set(`${label.owner}:${label.who}@${label.slug}`, island); }
  }
  for (const petname of Object.keys(opts.cabals ?? {}).sort()) {
    if (claims.has(petname)) throw new Error(`island-petname-twice: ${petname} names a label and a cabal island both; a petname names one island`);
    const { space, groupId } = opts.cabals![petname]!;
    const group: IslandGroup = { kind: "cabal-group", id: groupId };
    const island: Island = { petname, space, group, key: islandKeyOf(group, space) };
    islands.push(island); things.push({ thing: island, petname });
  }
  // A word whose running slug the house names binds first, so it never falls to the reader's own wiki of that word.
  for (const { owner, slug, space } of [...opts.realms ?? []].sort((a, b) => Number(a.space === undefined) - Number(b.space === undefined))) {
    // A realm called `Ana's Kitchen` spells no address prefix, and the names it wore still lead to its wikis through this word.
    if (owner === "" || !WIKI_WORD.test(slug) || byLabel.has(`${owner}:${slug}`)) continue;
    const reaching = islands.filter((i) => i.space === (space ?? claims.get(slug)?.space ?? slug) && !i.petname.includes("@"));
    const island = reaching.find((i) => i.petname === slug) ?? reaching[0];
    if (island !== undefined) byLabel.set(`${owner}:${slug}`, island);
  }
  // A WORD IT WORE EARLIER leads to a handed wiki still, until something else wears it.
  for (const label of given) {
    const wore = woreOf(label), at = islands.filter((i) => i.space === label.space);
    const island = at.find((i) => !long.has(i.petname)) ?? at[0];
    if (wore.length > 0 && island !== undefined) things.push({ thing: island, wore });
  }
  const byKey = new Map(islands.flatMap((i) => (i.key === null ? [] : [[i.key, i] as const])));
  // The slug a handed wiki runs under reads back, so an answer that names one already settles; no address here prints it. So does the id
  // of a wiki this reader made: a saved link carries it, whatever word they call the wiki by.
  const bySlug = new Map(islands.filter((i) => i.group?.kind === "face" || spellsId(i.space)).map((i) => [i.space, i] as const));
  // THE PREFIXED WORD (realm-prefixes-the-crossing): `<owner>:<slug>` names the label its (owner, slug) key rests at, the word a
  // crossing lays in `place` and a door reads off `<owner>:lar://<slug>/…`; `<who>@<slug>` names the label a handle's petname
  // binds (who-at-island). Each reads the label's island; it lists no second one.
  const read = wikiReader(things, (id) => byKey.get(id) ?? bySlug.get(id) ?? null);
  const islandOf = (word: string | null | undefined): Island | null => {
    const got = read(word);
    return got.found === "one" ? got.thing : byLabel.get(String(word ?? "").trim()) ?? null;
  };
  const words = wordsBySpace(islands, crossed, long);
  return Object.freeze({
    islands: Object.freeze(islands),
    read,
    islandOf,
    wordOf: (space: string) => words.get(space) ?? null,
    spaceOf: (word: string | null | undefined, here = "default") => (!word ? here : islandOf(word)?.space ?? null),
    petnames: () => islands.map((i) => i.petname),
    choices: (word: string) => { const got = read(word); return got.found === "several" ? got.things.map((i) => i.petname) : []; },
  });
}
