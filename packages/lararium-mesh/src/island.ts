/**
 * island — AN ISLAND NAMES A GROUP HOLDING A SPACE (lar:///ha.ka.ba/memory/rulings/who-at-island#/islands).
 *
 * `lar://<island>/t1.t2.t3/…` reads "the place, as the island I call <island> names it". The authority slot names a standpoint:
 * a GROUP (a face's fleet, its PersonaGroup; or a CabalGroup, when the space runs shared) holding a SPACE (a wiki's slug, the
 * recipe a reader runs). Each vessel runs a replica of that island as its own causal island, as of its last sync.
 *
 * THE KEY DERIVES FROM THE GROUP, NEVER FROM THE RECIPE FINGERPRINT. The fingerprint moves whenever the stack below canon moves,
 * which suits layer sharing (two stacks, two `draft`/`personal` layers) and would rename an island at every recipe edit. So the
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
import { sha256HexSync } from "./crypto.js";
import { ISLAND_KEY_DOMAIN } from "./domains.js";
import { HANDLE_WORD, OWNER_PETNAME, WIKI_WORD } from "./realm-prefix.js";
export { ISLAND_KEY_DOMAIN };

/** The group kinds an island names: a face's own fleet, or a group shared across faces. */
export const ISLAND_GROUP_KINDS = ["persona-group", "cabal-group"] as const;
export type IslandGroupKind = (typeof ISLAND_GROUP_KINDS)[number];
/** A group, read by its kind and its sentinel id, never by a roster. */
export interface IslandGroup { readonly kind: IslandGroupKind; readonly id: string }

/** A group's sentinel id as the house names it (hex, or a doc id's own spelling), read as written: one word, no case folding. */
const GROUP_ID = /^[0-9A-Za-z][0-9A-Za-z_-]{0,127}$/;
/** A space slug: a wiki's slug, the recipe a reader runs. It reads the one wiki word (realm-prefix): no dot, digits may open it. */
export const SPACE_SLUG = WIKI_WORD;
/** An island key as it rides the wire: 64 lowercase hex. */
export const ISLAND_KEY = /^[0-9a-f]{64}$/;

/** THE STABLE ISLAND KEY: one group holding one space. Throws on a malformed group or space (a key over a typo names no island). */
export function islandKeyOf(group: IslandGroup, space: string): string {
  if (!(ISLAND_GROUP_KINDS as readonly string[]).includes(group.kind)) throw new Error(`island-group-kind: ${String(group.kind)} names no group kind (${ISLAND_GROUP_KINDS.join(", ")})`);
  if (!GROUP_ID.test(group.id)) throw new Error(`island-group-id: ${group.id} reads no group sentinel id (one word)`);
  if (!SPACE_SLUG.test(space)) throw new Error(`island-space: ${space} reads no space slug`);
  return sha256HexSync(`${ISLAND_KEY_DOMAIN}\n${group.kind}\n${group.id}\n${space}`);
}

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
function wordsBySpace(islands: readonly Island[], crossed: ReadonlyMap<string, IslandWord> = new Map()): ReadonlyMap<string, IslandWord> {
  const rank = (island: Island): number => (island.petname === island.space ? 0 : crossed.has(island.petname) ? 2 : 1);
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
  /** The island a petname or a key names, or null where none stands in this book. */
  islandOf(word: string | null | undefined): Island | null;
  /** The space a reader runs to reach the island a petname or key names: hostless reads `here`; unknown reads null. */
  spaceOf(word: string | null | undefined, here?: string): string | null;
  /** The petnames this book answers to, for a refusal that names the reach. */
  petnames(): readonly string[];
  /**
   * The word an address speaks for a space, `spaceOf` read backwards: the petname an authority carries, under its owner where a
   * foreign wiki's bare slug stands taken (`{ owner: "kahu", slug: "default" }`). Null where no island here reaches the space.
   */
  wordOf(space: string): IslandWord | null;
}

/**
 * THE BOOK A READER HOLDS. `labels` binds petnames to spaces on this vessel (the forge's `forge` → `forge`). Where a `ring`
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
  const byPet = new Map(islands.map((i) => [i.petname, i] as const));
  const byKey = new Map(islands.flatMap((i) => (i.key === null ? [] : [[i.key, i] as const])));
  const islandOf = (word: string | null | undefined): Island | null => {
    const w = String(word ?? "").trim();
    return byPet.get(w) ?? byKey.get(w) ?? null;
  };
  const words = wordsBySpace(islands);
  return Object.freeze({
    islands: Object.freeze(islands),
    islandOf,
    wordOf: (space: string) => words.get(space) ?? null,
    spaceOf: (word: string | null | undefined, here = "default") => (!word ? here : islandOf(word)?.space ?? null),
    petnames: () => islands.map((i) => i.petname),
  });
}

/**
 * THE BOOK RESTS AS RECORDS (the operator's catma: "if it CAN live in the wikis, it MUST live in the wikis"). Each label is one
 * record in the triad's own namespace, keyed by its owner and its slug (lar:///ha.ka.ba/memory/rulings/realm-prefixes-the-crossing:
 * the island book keys each space by (owner, slug)): `lar:///ha.ka.ba/lararium/islands/<owner>/<slug>`, carrying `petname` (the word
 * an authority speaks), `space` (the recipe a reader runs to reach it), `owner` and `slug`. The plugin ships the house's labels as
 * shadow records every wiki holds; a record authored in a wiki overrides its shadow or adds a space, and reads reachable at once,
 * with no rebuild. A ring's PersonaGroup, a cabal's group and a handle join a label by its (owner, slug) key.
 */
export const ISLAND_LABEL_PREFIX = "lar:///ha.ka.ba/lararium/islands/";
/** A label's key segments: its owner (a realm or a face, opening on a letter as an owner prefix does; the shipped `worn` stands too) and its wiki slug. */
const LABEL_OWNER = OWNER_PETNAME;
const LABEL_SLUG = WIKI_WORD;
/** A petname a label answers to: the wiki word an authority speaks. A handle's `who` reads HANDLE_WORD apart. */
const PETNAME = WIKI_WORD;
/** The title one label rests at: keyed by its owner and its slug. */
export function islandLabelTitle(owner: string, slug: string): string {
  if (!LABEL_OWNER.test(owner)) throw new Error(`island-label-owner: ${owner} reads no owner petname`);
  if (!LABEL_SLUG.test(slug)) throw new Error(`island-label-slug: ${slug} reads no wiki slug`);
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
  if (rest.length > 0 || !owner || !slug || !LABEL_OWNER.test(owner) || !LABEL_SLUG.test(slug)) return null;
  const petname = String(fields?.["petname"] ?? slug);
  const space = String(fields?.["space"] ?? slug);
  if (!PETNAME.test(petname) || !SPACE_SLUG.test(space)) return null;
  const group = groupOfFields(fields);
  if (group === undefined) return null;
  const who = fields?.["who"];
  if (who !== undefined && who !== "" && (typeof who !== "string" || !HANDLE_WORD.test(who))) return null;
  const nym = fields?.["nym"];
  return {
    owner, slug, petname, space,
    ...(group !== null ? { group } : {}),
    ...(typeof who === "string" && who !== "" ? { who } : {}),
    ...(typeof nym === "string" && nym !== "" ? { nym } : {}),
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
 */
export function derivedIslandLabels(slugs: Iterable<string>, standing: Iterable<Readonly<Record<string, unknown>>>): Record<string, string>[] {
  const labels = [...standing].flatMap((fields) => islandLabelOf(fields) ?? []);
  const claimed = new Set(labels.map((l) => l.petname));
  const held = new Set(labels.map((l) => `${l.owner}/${l.slug}`));
  const out: Record<string, string>[] = [];
  for (const slug of [...new Set(slugs)].sort()) {
    if (!LABEL_SLUG.test(slug)) continue;
    if (slug === DAEMON_SLUG) continue;
    const displaced = claimed.has(slug);
    if (labels.some((l) => l.space === slug && (l.petname === slug || (l.slug === slug && (displaced || l.owner === WORN_OWNER))))) continue;
    let owner = WORN_OWNER;
    for (let n = 2; held.has(`${owner}/${slug}`); n++) owner = `${WORN_OWNER}-${n}`;
    out.push({ title: islandLabelTitle(owner, slug), owner, slug, ...(displaced ? {} : { petname: slug }), space: slug, type: "text/vnd.tiddlywiki" });
  }
  return out;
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
  readonly realms?: ReadonlyArray<{ readonly owner: string; readonly slug: string }>;
} = {}): IslandBook {
  const all = [...records];
  const ring = opts.ring !== undefined ? opts.ring : all.map(islandRingOf).find((r) => r !== null) ?? null;
  const read = all.flatMap((fields) => {
    const label = islandLabelOf(fields);
    const named = typeof fields["petname"] === "string" && fields["petname"] !== "";
    return label === null ? [] : [{ label, named }];
  }).sort((a, b) => `${a.label.owner}/${a.label.slug}`.localeCompare(`${b.label.owner}/${b.label.slug}`));
  const claims = new Map<string, IslandLabel>();
  // A label whose bare slug stood taken answers `<owner>-<slug>`; an address spells it `<owner>:lar://<slug>/…`.
  const crossed = new Map<string, IslandWord>();
  const waiting: IslandLabel[] = [];
  for (const { label } of read.filter((r) => r.named)) {
    if (claims.has(label.petname)) waiting.push(label); else claims.set(label.petname, label);
  }
  for (const label of [...read.filter((r) => !r.named).map((r) => r.label), ...waiting]) {
    const bare = claims.has(label.petname) ? `${label.owner}-${label.slug}` : label.petname;
    let word = bare;
    for (let n = 2; claims.has(word); n++) word = `${bare}-${n}`;
    claims.set(word, { ...label, petname: word });
    if (word !== label.petname) crossed.set(word, { owner: label.owner, slug: label.slug });
  }
  const islands: Island[] = [];
  const byLabel = new Map<string, Island>();
  for (const petname of [...claims.keys()].sort()) {
    const label = claims.get(petname)!;
    const group = label.group ?? ring?.group ?? null;
    const key = label.group ? islandKeyOf(label.group, label.space) : group === null ? null : ring!.islandKeyOf(label.space);
    const island: Island = { petname, space: label.space, group: key === null ? null : group, key };
    islands.push(island);
    byLabel.set(`${label.owner}:${label.slug}`, island);
    if (label.who) { byLabel.set(`${label.who}@${label.slug}`, island); byLabel.set(`${label.owner}:${label.who}@${label.slug}`, island); }
  }
  for (const petname of Object.keys(opts.cabals ?? {}).sort()) {
    if (claims.has(petname)) throw new Error(`island-petname-twice: ${petname} names a label and a cabal island both; a petname names one island`);
    const { space, groupId } = opts.cabals![petname]!;
    const group: IslandGroup = { kind: "cabal-group", id: groupId };
    islands.push({ petname, space, group, key: islandKeyOf(group, space) });
  }
  for (const { owner, slug } of opts.realms ?? []) {
    if (!LABEL_OWNER.test(owner) || !LABEL_SLUG.test(slug) || byLabel.has(`${owner}:${slug}`)) continue;
    const reaching = islands.filter((i) => i.space === slug && !i.petname.includes("@"));
    const island = reaching.find((i) => i.petname === slug) ?? reaching[0];
    if (island !== undefined) byLabel.set(`${owner}:${slug}`, island);
  }
  const byPet = new Map(islands.map((i) => [i.petname, i] as const));
  const byKey = new Map(islands.flatMap((i) => (i.key === null ? [] : [[i.key, i] as const])));
  // THE PREFIXED WORD (realm-prefixes-the-crossing): `<owner>:<slug>` names the label its (owner, slug) key rests at, the word a
  // crossing lays in `place` and a door reads off `<owner>:lar://<slug>/…`; `<who>@<slug>` names the label a handle's petname
  // binds (who-at-island). Each reads the label's island; it lists no second one.
  const islandOf = (word: string | null | undefined): Island | null => {
    const w = String(word ?? "").trim();
    return byPet.get(w) ?? byKey.get(w) ?? byLabel.get(w) ?? null;
  };
  const words = wordsBySpace(islands, crossed);
  return Object.freeze({
    islands: Object.freeze(islands),
    islandOf,
    wordOf: (space: string) => words.get(space) ?? null,
    spaceOf: (word: string | null | undefined, here = "default") => (!word ? here : islandOf(word)?.space ?? null),
    petnames: () => islands.map((i) => i.petname),
  });
}
