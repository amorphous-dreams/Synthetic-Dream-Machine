/**
 * share-config — WHO MAY READ AND WRITE A BAG, in one place (the share config, sealed-store#/the-share-config).
 *
 * Faces do not know each other: no face's hive or catalog names another face. The operator alone shares a bag, by
 * TW5-native entries `$:/config/lares/share/<owner>/<slug>` whose fields `read`, `write` and `owner` name faces by KEY (`ShareFace.key`; a
 * title list, or `*` for every face; empty for none) and whose `note` says why. The entries rest
 * authoritative in the vessel's fixed-title state (`vessel-state`, its secret home: the vessel's key; no face reads it) and write through to
 * `$LAR_ROOT/config/share.tid`, which survives a re-founding and a person edits by hand; each boot reconciles the file into
 * the vessel state, and the file wins.
 *
 * A PET-NAME TURNS INTO A KEY AT THE DOOR (`keyedShareEntry`), once: a person types a word at the terminal or in the file, the door
 * writes the key of the face that wears it, and every later reading weighs keys alone. So a face named again keeps its shares, and
 * another face that takes up that word gains none. A word no face wears waits in the FILE alone, where a founding reads it before the
 * faces stand; a line typed at the door asks instead (`share-cmd`), since the next face to take that word may belong to somebody else.
 *
 * A KEY PROVES, A WORD ONLY TELLS. A face founded again from its own card wears the key it wore (`face-relation`), so its shares find
 * it again. A face on a new card reads as somebody new: what an old key shared stays shut until its maker shares it again. The file
 * keeps the word beside each key (`faces`, `shareFileNames`) so a line can say who was left out; that word opens nothing. An equal
 * key says "the same face" inside one house alone: a face signs the key it wears, so it never proves one circle. The file
 * stays on this device, as the labels do (`face-label`); the vessel's records and every document hold keys alone.
 *
 * ONE RESOLVER answers "who may read or write this bag" (`resolveShare`), as MultiWikiServer keeps one ACL place: no second
 * policy surface. A house canon bag takes no entry: it rests in the Kahu realm, every face reads its floor snapshot, and the Kahu
 * steward alone writes it live (`requireKahuReach`), so no share entry ever lifts a write into it. A custom bag stays private to the face
 * that owns it until an entry shares it; a word or a key matching no face waits. Sharing rides by REFERENCE and DELEGATION, never
 * a copy: a face that lights reads each entry naming it, lifts the bag's catalog entry into its own catalog half, and the owner's
 * hive delegates the bag to it while both stand lit (`owedGrants`); a grant whose owner stands shut waits behind an opaque
 * flag (`sharePendingTitle`), naming no face.
 *
 * A WIKI'S ENTRY RIDES A PRIVATE CABAL (cabal-realm#/the-working-layer). A `kind: "wiki"` entry shares the wiki's WORKING layer: the
 * share door founds (once) a glamour-less, announce-less cabal realm whose Keyhive Document holds the faces the entry names, and
 * the wiki's working layer (one CRDT at the realm's address) syncs to every member face. The entry stays this TW5 surface; the realm
 * carries who reads. An entry may name a `workspace`: the operator-configured directory (`/lar/workspaces/<name>`) the working layer's
 * plaintext mirror rests in, else `<root>/realms/<pet name>/wikis/<slug>`. The daemon wiki holds one face's memory and takes no entry at
 * all (`share-face-private`), whatever its kind.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-share-config
 */
import { sha256 } from "@noble/hashes/sha2.js";
import { hex, utf8Bytes } from "./crypto.js";
import { houseKeeps } from "./house-canon.js";
import { handleWord } from "./island.js";
import { spellsId } from "./place-book.js";
import { bagUri } from "./lar-uris.js";
import { isFaceLabelRelation } from "./face-label.js";
import { isFacePrivateSlug, WORKSPACE_NAME_RE } from "./workspace-name.js";
import { WIKI_WORD } from "./realm-prefix.js";
import { isPlaceWiki } from "./wiki-recipe.js";
import { readSlot, type SlotReading } from "./names-at-the-shore.js";

/** The prefix every share entry titles under. */
export const SHARE_CONFIG_PREFIX = "$:/config/lares/share/";
/** The prefix of the vessel state's opaque flags: a grant owed behind a shut owner, naming no face. */
export const SHARE_PENDING_PREFIX = "$:/config/lares/share-pending/";
/** The file each entry writes through to, under `$LAR_ROOT/config`. */
export const SHARE_CONFIG_FILE = "share.tid";

/** One share entry: the slug it shares (a bag's or a wiki's), the read and write title lists, and its note. */
export interface ShareEntry {
  readonly slug: string;
  /**
   * The id the wiki, or the bag, runs under, which a landing rests beside its maker's word as the file rests a face's key beside its name. THE ID
   * DECIDES: a wiki its maker calls by another word stays this one, and an id that matches nothing waits and never falls back to the word.
   */
  readonly wiki?: string;
  readonly kind: "bag" | "wiki";
  /** A title list of face keys (and words that wait for a face), `*`, or empty. */
  readonly read: string;
  readonly write: string;
  readonly note?: string;
  /** A wiki entry's workspace name: its workspace mirror rests at `/lar/workspaces/<name>` (else `<root>/realms/<pet name>/wikis/<slug>`). */
  readonly workspace?: string;
  /**
   * A wiki entry's OWNER, by key: the face whose realm holds the wiki's working layer, written by the share door once the
   * landing names it. VESSEL-LOCAL, as the whole entry stands (`config/share.tid`, the vessel state): it rides no document
   * published to another member or vessel. A seed reads it after a re-founding: the wiki re-stands at its owner's wear.
   */
  readonly owner?: string;
  /** An entry's PUBLISHED NAME, as its maker typed it: what its readers see. Renaming the wiki or the bag at home never moves it. */
  readonly handle?: string;
}

/**
 * A face as the share config reads it. `key`: its relation, which its own log pins, so each device of the face reads the same one
 * and no naming or key rotation moves it; null where none reads here. `petname`: the word this device calls it by.
 */
export interface ShareFace { readonly handleIndex: number; readonly key: string | null; readonly petname: string | null }

/** What a key's label says of a face: the word it wore and its handle index (`face-label`). */
export interface FormerFace { readonly petname: string; readonly handleIndex: number }
/** Read the label a key left on this device; null where none stands. */
export type FormerFaceOf = (key: string) => FormerFace | null;

/** One face as the file's `faces` field spells it: its key, its handle index, its word. */
const FILE_FACE = /\[\[(\S+) h(\d+) (.+?)\]\]/g;

/** The faces a share file names beside its keys, by key: what a founding that clears the labels still reads (`FormerFaceOf`). */
export function shareFileNames(text: string | null): FormerFaceOf {
  const names = new Map<string, FormerFace>();
  for (const line of (text ?? "").split("\n")) {
    if (line.startsWith("faces:")) for (const [, key, at, petname] of line.matchAll(FILE_FACE)) if (isFaceLabelRelation(key)) names.set(key, { petname: petname!, handleIndex: Number(at) });
  }
  return (key) => names.get(key) ?? null;
}

/**
 * Faces here that wear a key the file knows by a name another face here goes by now. A card gives its first place to whichever face
 * gets founded first, so a house founded in another order puts one face's key under another's name. This only tells; it opens nothing.
 */
export function namesTurned(text: string | null, faces: readonly ShareFace[]): ReadonlyArray<{ readonly face: string; readonly was: string }> {
  const named = shareFileNames(text);
  return faces.flatMap((f) => {
    const was = f.key === null ? undefined : named(f.key)?.petname;
    if (was === undefined || f.petname === null || faceNamedHere(was, [f]).found === "one") return [];
    return faceNamedHere(was, faces.filter((other) => other !== f)).found === "one" ? [{ face: f.petname, was }] : [];
  });
}

/** The one face here that carries a key. Two carrying one key prove neither, so the key then finds nobody. */
export function faceByKey<F extends Pick<ShareFace, "key">>(key: string, faces: readonly F[]): F | null {
  const wear = faces.filter((f) => f.key === key);
  return wear.length === 1 ? wear[0]! : null;
}

/** Which face a typed word names here, by the one rule an address reads a name by (`names-at-the-shore`): capitals and accents typed another way name the same person. */
export const faceNamedHere = (word: string, faces: readonly ShareFace[]): SlotReading<ShareFace> =>
  readSlot(word, { here: null, things: faces.map((face) => ({ thing: face, petname: face.petname })), holds: (id) => faceByKey(id, faces), idOf: (face) => face.key });

/**
 * THE KEY OF THE FACE A WORD NAMES: a key a face here carries stands for itself, and a pet-name a person typed names the one face
 * that wears it. A key no face here carries names nobody, whatever word it went by. Null where the word names no face, or two.
 */
export function faceKeyOf(word: string, faces: readonly ShareFace[]): string | null {
  if (faceByKey(word, faces) !== null) return word;
  if (isFaceLabelRelation(word)) return null;
  const got = faceNamedHere(word, faces.filter((f) => f.key !== null));
  return got.found === "one" ? got.thing.key : null;
}

/** An entry with each word that names a face turned into that face's key; a word no face wears stays and waits. The same entry, untouched, where nothing turns. */
export function keyedShareEntry(entry: ShareEntry, faces: readonly ShareFace[]): ShareEntry {
  const keyed = (filter: string): string => {
    const { all, names } = parseShareFilter(filter), keys = names.map((name) => faceKeyOf(name, faces) ?? name);
    return keys.every((key, i) => key === names[i]) ? filter : shareFilterOf(all, keys);
  };
  const read = keyed(entry.read), write = keyed(entry.write), owner = entry.owner ? faceKeyOf(entry.owner, faces) ?? entry.owner : entry.owner;
  return read === entry.read && write === entry.write && owner === entry.owner ? entry : { ...entry, read, write, ...(owner ? { owner } : {}) };
}

/** Every entry keyed. Two that then speak for one maker's wiki contradict each other, so they refuse by name and neither wins. */
export function keyedShareEntries(entries: readonly ShareEntry[], faces: readonly ShareFace[]): ShareEntry[] {
  const keyed = entries.map((entry) => keyedShareEntry(entry, faces));
  assertSharesOnce(keyed);
  return keyed;
}
function assertSharesOnce(entries: readonly ShareEntry[]): void {
  const seen = new Set<string>();
  for (const entry of entries) {
    const key = shareEntryKey(entry);
    if (seen.has(key)) throw new ShareConfigRefusal("share-entry-twice", `two entries share one maker's "${entry.slug}"; take out the one that no longer holds`);
    seen.add(key);
  }
}

/**
 * The entries one maker's next word on a wiki replaces: of that wiki, under an owner no face here matches, who went by the maker's own
 * pet name. Left standing, a founding from the older card would match one again and open the wiki past the maker's newer word.
 */
export function orphanedShares(entries: readonly ShareEntry[], maker: ShareFace, slug: string, faces: readonly ShareFace[], former: FormerFaceOf = () => null): ShareEntry[] {
  return entries.filter((entry) => entry.slug === slug && entry.owner !== undefined && !faces.some((f) => f.key === entry.owner)
    && faceNamedHere(former(entry.owner)?.petname ?? entry.owner, [maker]).found === "one");
}

/** A share entry whose filter reads outside the title-list subset refuses by name, never a guess. */
export class ShareConfigRefusal extends Error {
  override readonly name = "ShareConfigRefusal";
  constructor(readonly reason: "share-filter-unsupported" | "share-slug-malformed" | "share-file-malformed" | "share-face-private" | "share-workspace-malformed" | "share-kind-standing" | "share-name-wordless" | "share-name-kept" | "share-entry-twice", detail: string) { super(`${reason}: ${detail}`); }
}

/** A BAG's slug: a bag rests at a path (`bags/<slug>`) and never fills an authority, so its dots stay. A wiki's slug reads the one wiki word. */
const BAG_SLUG = /^[a-z0-9][a-z0-9._-]*$/;
const slugReads = (slug: string, kind: ShareEntry["kind"]): boolean => (kind === "wiki" ? WIKI_WORD : BAG_SLUG).test(slug);

/**
 * WHICH ENTRY: the owner's key, then the slug, so two faces of one house each share a wiki of their own under one word. An entry
 * no owner claimed yet answers by its slug alone, and the first landing that finds its owner gives it one.
 */
export function shareEntryKey(entry: Pick<ShareEntry, "slug" | "owner">): string { return entry.owner ? `${entry.owner}/${entry.slug}` : entry.slug; }

/** The entry of a slug that a face reads as its own: the one it owns, else the one no owner claimed; undefined where neither stands. */
export function shareEntryOwnedBy<E extends Pick<ShareEntry, "slug" | "owner">>(entries: readonly E[], slug: string, owner: string | null | undefined): E | undefined {
  const named = entries.filter((r) => r.slug === slug);
  return (owner ? named.find((r) => r.owner === owner) : undefined) ?? named.find((r) => !r.owner);
}

/** The entry of another kind that a share of this one would shadow, by its word or by the id beside it: under the same owner, or where either names none. */
export function shareEntryAgainst<E extends Pick<ShareEntry, "slug" | "owner" | "kind" | "wiki">>(entries: readonly E[], entry: Pick<ShareEntry, "slug" | "owner" | "kind" | "wiki">): E | undefined {
  return entries.find((r) => (r.slug === entry.slug || (r.wiki ?? r.slug) === (entry.wiki ?? entry.slug)) && r.kind !== entry.kind && (!r.owner || !entry.owner || r.owner === entry.owner));
}

/** The entry title for a slug of one kind. The daemon wiki (and each face's `daemon-<F>`) refuses `share-face-private`: it never shares. */
export function shareEntryTitle(slug: string, kind: ShareEntry["kind"] = "bag", owner?: string): string {
  if (!slugReads(slug, kind)) throw new ShareConfigRefusal("share-slug-malformed", `"${slug}" names no ${kind} slug${kind === "wiki" ? " (a wiki word: lowercase letters, digits, '-' and '_', never a dot)" : ""}`);
  if (isFacePrivateSlug(slug)) throw new ShareConfigRefusal("share-face-private", `"${slug}" holds one face's memory (the daemon wiki), a named exception: it takes no share entry`);
  return `${SHARE_CONFIG_PREFIX}${owner ? `${encodeURIComponent(owner)}/` : ""}${slug}`;
}

/**
 * ONE ENTRY PER OWNER AND SLUG, ONE KIND PER ENTRY: a share of a kind other than the entry standing for the slug would overwrite that entry (a
 * wiki entry's owner and its private cabal among it), so it refuses `share-kind-standing` and names the unshare. The same kind
 * replaces its entry. `standing` reads the kind the entry for the slug carries, or null where none stands.
 */
export function assertShareKindFree(slug: string, kind: ShareEntry["kind"], standing: ShareEntry["kind"] | null | undefined): void {
  if (standing === null || standing === undefined || standing === kind) return;
  throw new ShareConfigRefusal("share-kind-standing", `"${slug}" stands shared as a ${standing} entry, and a ${kind} share would overwrite it (one entry per owner and slug): unshare it first (\`lares ${standing} share ${slug} remove=true\`), then share the ${kind}`);
}

/** An entry's workspace name, checked: empty or absent reads none; a name outside the grammar refuses `share-workspace-malformed`. */
export function shareEntryWorkspace(entry: Pick<ShareEntry, "workspace">): string | null {
  const name = (entry.workspace ?? "").trim();
  if (name === "") return null;
  if (!WORKSPACE_NAME_RE.test(name)) throw new ShareConfigRefusal("share-workspace-malformed", `"${name}" names no workspace (lower-case letters, digits, '.', '_' and '-')`);
  return name;
}

/**
 * The name an entry publishes for its wiki, checked: absent or empty reads none. An address spells it by a plain word (`handleWord`),
 * so a name that grows none refuses `share-name-wordless`, and a reader never falls back on the maker's own word in silence. A word
 * every house keeps for itself refuses `share-name-kept`.
 */
export function shareEntryHandle(entry: Pick<ShareEntry, "handle">): string | null {
  const handle = (entry.handle ?? "").trim();
  if (handle === "") return null;
  if (/\p{Cc}/u.test(handle) || handleWord(handle) === null) throw new ShareConfigRefusal("share-name-wordless", `${JSON.stringify(handle)} gives an address no plain word; a shared name needs at least one letter a-z or a digit, and no letter an address cannot spell`);
  if (houseKeeps(handleWord(handle)!)) throw new ShareConfigRefusal("share-name-kept", `${JSON.stringify(handle)} spells a word every house keeps for itself, so no link of theirs could reach yours by it; publish another name`);
  return handle;
}

/** The bag an entry shares: a wiki's entry shares its canon bag. */
export function shareEntryBag(entry: Pick<ShareEntry, "slug">): string { return bagUri(entry.slug); }

/**
 * Read a share filter as the title list a TW5 filter of bare titles reads as: bare words, `[[bracketed names]]`, and `*` for
 * every face. Any filter operator (`[tag[x]]`, a run prefix) refuses `share-filter-unsupported`: the share config names faces,
 * and a filter that computes them lands no second policy surface.
 */
export function parseShareFilter(filter: string): { readonly all: boolean; readonly names: readonly string[] } {
  const names: string[] = [];
  let all = false;
  const text = filter.trim();
  let i = 0;
  while (i < text.length) {
    if (/\s/.test(text[i]!)) { i++; continue; }
    if (text.startsWith("[[", i)) {
      const end = text.indexOf("]]", i + 2);
      if (end < 0) throw new ShareConfigRefusal("share-filter-unsupported", `"${filter}" opens [[ and never closes it`);
      const name = text.slice(i + 2, end).trim();
      if (name) names.push(name);
      i = end + 2;
      continue;
    }
    let j = i;
    while (j < text.length && !/\s/.test(text[j]!)) j++;
    const word = text.slice(i, j);
    if (/[[\]{}<>|+~:=]/.test(word) || word.startsWith("-")) throw new ShareConfigRefusal("share-filter-unsupported", `"${word}" in "${filter}" reads as a filter operator; the share config names faces, \`*\`, or none`);
    if (word === "*") all = true; else names.push(word);
    i = j;
  }
  return { all, names: [...new Set(names)] };
}

/** A title list from its parts: `*` first, each name once, bracketed where it holds a space. */
export function shareFilterOf(all: boolean, names: readonly string[]): string {
  const quoted = [...new Set(names)].map((n) => (/\s/.test(n) ? `[[${n}]]` : n));
  return [...(all ? ["*"] : []), ...quoted].join(" ");
}

/** The answer the one resolver gives for a bag: the faces that read and write it, and each name that matches no face. */
export interface ShareAnswer {
  readonly bag: string;
  readonly read: readonly number[];
  readonly write: readonly number[];
  /** Each word or key an entry names that no face here carries: it waits until a face does. */
  readonly waiting: readonly string[];
  /** Why the answer reads as it does: `house-canon` (every face reads the floor, no face writes by an entry: the Kahu steward's
   *  reach decides), `entry` (the entry decides), `private` (no entry: the owner alone). */
  readonly source: "house-canon" | "entry" | "private";
}

/**
 * THE ONE RESOLVER. A house canon bag reads for every face (its floor snapshot) and writes for none by an entry, whatever an entry
 * names: the Kahu steward's reach alone writes it. A bag with an entry reads and writes for the faces its filters name by key, the owner always among them;
 * a bag with no entry stays the owner's alone. A face that writes also reads. Where several faces each share a bag of one word, the
 * owner's own entry answers; with no owner asked, the first does, so a caller weighing one entry passes that entry alone.
 */
export function resolveShare(input: {
  readonly bag: string;
  readonly entries: readonly ShareEntry[];
  readonly faces: readonly ShareFace[];
  readonly owner?: number | null;
  readonly houseCanon?: boolean;
}): ShareAnswer {
  const every = input.faces.map((f) => f.handleIndex);
  const owner = input.owner ?? null;
  const named = input.entries.filter((r) => shareEntryBag(r) === input.bag);
  const entry = named.length < 2 || owner === null ? named[0] ?? null
    : shareEntryOwnedBy(named, named[0]!.slug, input.faces.find((f) => f.handleIndex === owner)?.key) ?? null;
  const pick = (filter: string, waiting: Set<string>): number[] => {
    const parsed = parseShareFilter(filter);
    if (parsed.all) return every;
    const out: number[] = [];
    for (const name of parsed.names) {
      const face = faceByKey(name, input.faces);
      if (face) out.push(face.handleIndex); else waiting.add(name);
    }
    return out;
  };
  const sorted = (xs: Iterable<number>): number[] => [...new Set(xs)].sort((a, b) => a - b);
  if (input.houseCanon === true) return { bag: input.bag, read: every, write: [], waiting: [], source: "house-canon" };
  if (entry === null) {
    const own = owner !== null ? [owner] : [];
    return { bag: input.bag, read: own, write: own, waiting: [], source: "private" };
  }
  const waiting = new Set<string>();
  const write = sorted([...pick(entry.write, waiting), ...(owner !== null ? [owner] : [])]);
  const read = sorted([...pick(entry.read, waiting), ...write]);
  return { bag: input.bag, read, write, waiting: [...waiting].sort(), source: "entry" };
}

/**
 * THE WIKIS WHOSE ENTRY FOUND NO OWNER HERE, by word: a founding gave the owner a new key, and the file names no word at that handle a
 * face wears now. The entry still says somebody narrowed the wiki, so it stays with its maker until a person shares it again. A word
 * another entry answers for, by an owner standing here or by naming none, reads as answered.
 */
export function matchlessShares(entries: readonly ShareEntry[], faces: readonly Pick<ShareFace, "key">[]): string[] {
  const wikis = entries.filter((e) => e.kind === "wiki"), stands = (e: ShareEntry): boolean => !e.owner || faceByKey(e.owner, faces) !== null;
  return [...new Set(wikis.filter((e) => !stands(e) && !wikis.some((o) => o.slug === e.slug && stands(o))).map((e) => e.slug))].sort();
}

/** The household wikis this landing seats nobody in though no entry narrowed them: no open face here made one of that name. */
export const unseatedHousehold = (household: readonly string[], landing: readonly ShareEntry[], faces: readonly Pick<ShareFace, "key">[]): string[] => {
  const spoken = new Set([...landing.map((entry) => entry.slug), ...matchlessShares(landing, faces)]);
  return [...new Set(household)].filter((slug) => WIKI_WORD.test(slug) && !isFacePrivateSlug(slug) && !isPlaceWiki(slug) && !spoken.has(slug)).sort();
};

/** Whom a wiki reads and writes for until somebody writes its first share line: every face of the house. */
export const HOUSEHOLD_DEFAULT = { read: "*", write: "*" } as const;
/** Whether that default still opens a wiki `owner` made: no line stands for it, by its word or by its id. Another maker's line speaks for their own. */
export const opensToHouse = (entries: readonly Pick<ShareEntry, "slug" | "wiki" | "kind" | "owner">[], wiki: { readonly slug: string; readonly called?: string }, owner: string | null | undefined): boolean =>
  !entries.some((e) => e.kind === "wiki" && [e.slug, e.wiki].some((word) => word !== undefined && (word === wiki.slug || word === wiki.called)) && (!e.owner || !owner || e.owner === owner));

/**
 * HOUSEHOLD SCOPE BY DEFAULT (operator ruling 2026-12-09): every face of the one human seats in every household realm. Each
 * realm wiki `household` names (the slugs the house's realm labels hold) with no entry of its own takes the default entry, every
 * face reading and writing it (`*`), so the one landing seats its working layer for each face by the road a share walks. The
 * default entry names its OWNER (`ownerOf`: the key of the face whose realm binds the wiki's working layer), so a grantee
 * whose own half names the wiki by reference never reads as its owner; where no owner answers, the wiki takes no default entry
 * this landing. An entry the share config holds stands as the exception and narrows it; a face-private or malformed slug takes no default.
 * A wiki whose entry names an owner no face here matches takes none either (`matchlessShares`): somebody narrowed it once.
 * Every face here wears one human's hats, so the maker's own word (`wordOf`) rides along and each face opens the wiki by it.
 */
export function householdShareEntries(entries: readonly ShareEntry[], household: readonly string[], ownerOf: (slug: string) => string | null, faces: readonly Pick<ShareFace, "key">[], wordOf: (slug: string) => string | null = () => null): ShareEntry[] {
  const out = [...entries], shut = new Set(matchlessShares(entries, faces));
  for (const slug of [...new Set(household)].sort()) {
    if (!WIKI_WORD.test(slug) || isFacePrivateSlug(slug) || shut.has(slug)) continue;
    const owner = ownerOf(slug);
    if (owner === null || owner === "" || shareEntryOwnedBy(entries, slug, owner)) continue;
    // A word no address can spell rides along nowhere, and the id still opens the wiki.
    const word = wordOf(slug), plain = word === null ? null : handleWord(word);
    out.push({ slug, kind: "wiki", ...HOUSEHOLD_DEFAULT, owner, ...(word !== null && plain !== null && !houseKeeps(plain) ? { handle: word } : {}), note: "household scope: every face of the one human (the default; an entry in config/share.tid narrows it)" });
  }
  return out;
}

/** The entries under the names their wikis run by: the id where a landing rested one, else the slug as typed. */
export const sharesAsRun = (entries: readonly ShareEntry[]): ShareEntry[] => entries.map((entry) => entry.wiki === undefined ? entry : { ...entry, slug: entry.wiki });

/** One grant the owner's hive owes a face: the bag, the face it delegates to, and the access. */
export interface OwedGrant { /** The entry that owes it (`shareEntryKey`). */ readonly share?: string; readonly bag: string; readonly owner: number; readonly grantee: number; readonly access: "read" | "edit" }

/**
 * THE GRANTS AN ENTRY OWES: for each custom bag an entry shares, every face its answer names other than the owner takes a
 * delegation from the owner's hive (`edit` for a writer, else `read`). A house canon bag owes none: it rests in the Kahu realm.
 */
export function owedGrants(input: { readonly entries: readonly ShareEntry[]; readonly faces: readonly ShareFace[]; readonly ownerOf: (bag: string, entry: ShareEntry) => number | null; readonly houseCanon: (bag: string) => boolean }): OwedGrant[] {
  const out: OwedGrant[] = [];
  for (const entry of input.entries) {
    const bag = shareEntryBag(entry);
    if (input.houseCanon(bag)) continue;
    const owner = input.ownerOf(bag, entry);
    if (owner === null) continue;
    const answer = resolveShare({ bag, entries: [entry], faces: input.faces, owner });
    for (const grantee of answer.read) {
      if (grantee === owner) continue;
      out.push({ share: shareEntryKey(entry), bag, owner, grantee, access: answer.write.includes(grantee) ? "edit" : "read" });
    }
  }
  return out;
}

/** The opaque flag a grant owed behind a shut owner rests under: a digest that names no face, no bag and no access. */
export function sharePendingTitle(grant: OwedGrant, vesselSalt: string): string {
  const digest = sha256(utf8Bytes(`share-pending\n${vesselSalt}\n${grant.bag}\n${grant.owner}\n${grant.grantee}\n${grant.access}`));
  return `${SHARE_PENDING_PREFIX}${hex(digest).slice(0, 32)}`;
}

/** An entry as its vessel-state record's fields. */
export function shareEntryFields(entry: ShareEntry): Record<string, string> {
  return {
    title: shareEntryTitle(entry.slug, entry.kind, entry.owner), kind: entry.kind, read: entry.read, write: entry.write,
    ...(shareEntryWorkspace(entry) !== null ? { workspace: shareEntryWorkspace(entry)! } : {}),
    ...(entry.owner ? { owner: entry.owner } : {}),
    ...(entry.wiki ? { wiki: entry.wiki } : {}),
    ...(shareEntryHandle(entry) !== null ? { handle: shareEntryHandle(entry)! } : {}),
    ...(entry.note ? { text: entry.note } : {}), type: "text/vnd.tiddlywiki",
  };
}

/** The slug a share title ends on, and the owner before it. The `owner` field decides where the two disagree: a person edits the field. */
function titleParts(title: string): { readonly slug: string; readonly owner: string } {
  const rest = title.slice(SHARE_CONFIG_PREFIX.length), at = rest.lastIndexOf("/");
  if (at < 0) return { slug: rest, owner: "" };
  try { return { slug: rest.slice(at + 1), owner: decodeURIComponent(rest.slice(0, at)) }; } catch { return { slug: rest, owner: "" }; }
}

/** Read an entry back off its record's fields; null for a title outside the share prefix. */
export function shareEntryOf(fields: Readonly<Record<string, unknown>>): ShareEntry | null {
  const title = typeof fields["title"] === "string" ? fields["title"] : "";
  if (!title.startsWith(SHARE_CONFIG_PREFIX)) return null;
  const { slug, owner: titled } = titleParts(title);
  const str = (k: string): string => (typeof fields[k] === "string" ? fields[k] as string : "");
  if (!slugReads(slug, str("kind") === "wiki" ? "wiki" : "bag")) return null;
  // A face-private slug reads as no entry: whatever a hand wrote under its title shares nothing.
  if (isFacePrivateSlug(slug)) return null;
  const note = str("text");
  const workspace = str("workspace").trim(), owner = str("owner").trim() || titled, handle = str("handle").trim(), wiki = str("wiki").trim();
  return { slug, kind: str("kind") === "wiki" ? "wiki" : "bag", read: str("read"), write: str("write"), ...(workspace ? { workspace } : {}), ...(owner ? { owner } : {}), ...(spellsId(wiki) ? { wiki } : {}), ...(handle ? { handle } : {}), ...(note ? { note } : {}) };
}

/**
 * THE FILE (`$LAR_ROOT/config/share.tid`): each entry as a TW5 `.tid` record (field lines, a blank line, the note), records
 * apart by a line of three dashes. A person edits it by hand; the boot reads it whole and the file wins. `nameOf` says the word
 * each key goes by here, and the file keeps it beside the key (`shareFileNames`); no entry reads it back as a field of its own.
 */
export function serializeShareFile(entries: readonly ShareEntry[], nameOf: FormerFaceOf = () => null): string {
  const spelled = (r: ShareEntry): string => [...new Set([...(r.owner ? [r.owner] : []), ...parseShareFilter(r.read).names, ...parseShareFilter(r.write).names])].flatMap((key) => {
    const face = isFaceLabelRelation(key) ? nameOf(key) : null;
    return face && !/[\r\n]|\]\]|^\s|\s$|^$/.test(face.petname) ? [`[[${key} h${face.handleIndex} ${face.petname}]]`] : [];
  }).join(" ");
  const sorted = [...entries].sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : (a.owner ?? "") < (b.owner ?? "") ? -1 : 1));
  return sorted.map((r) => {
    const f: Record<string, string> = { ...shareEntryFields(r), faces: spelled(r) };
    const head = ["title", "kind", "read", "write", ...(f["workspace"] ? ["workspace"] : []), ...(f["owner"] ? ["owner"] : []), ...(f["wiki"] ? ["wiki"] : []), ...(f["handle"] ? ["handle"] : []), ...(f["faces"] ? ["faces"] : []), "type"].map((k) => `${k}: ${f[k] ?? ""}`).join("\n");
    return `${head}\n\n${r.note ?? ""}\n`;
  }).join("---\n");
}

/** Parse the file; a record that names no share title refuses `share-file-malformed` by its place. */
export function parseShareFile(text: string): ShareEntry[] {
  const entries: ShareEntry[] = [];
  const records = text.split(/^---\s*$/m).map((r) => r.replace(/^\n+/, "")).filter((r) => r.trim().length > 0);
  records.forEach((record, n) => {
    const blank = record.search(/\n\s*\n/);
    const head = blank < 0 ? record : record.slice(0, blank);
    const body = blank < 0 ? "" : record.slice(blank).replace(/^\n\s*\n/, "").replace(/\n+$/, "");
    const fields: Record<string, string> = {};
    for (const line of head.split("\n")) {
      const at = line.indexOf(":");
      if (at > 0) fields[line.slice(0, at).trim()] = line.slice(at + 1).trim();
    }
    if (body) fields["text"] = body;
    const title = fields["title"] ?? "";
    if (title.startsWith(SHARE_CONFIG_PREFIX) && isFacePrivateSlug(titleParts(title).slug)) {
      throw new ShareConfigRefusal("share-face-private", `record ${n + 1} shares "${titleParts(title).slug}", the daemon wiki: it holds one face's memory and takes no share entry`);
    }
    const entry = shareEntryOf(fields);
    if (entry === null) throw new ShareConfigRefusal("share-file-malformed", `record ${n + 1} names no share entry (a title under ${SHARE_CONFIG_PREFIX})`);
    parseShareFilter(entry.read);
    parseShareFilter(entry.write);
    shareEntryWorkspace(entry);
    shareEntryHandle(entry);
    entries.push(entry);
  });
  assertSharesOnce(entries);
  return entries;
}

/**
 * THE BOOT'S RECONCILE: the file wins. Answers the entries the vessel state must hold and each title to remove (an entry the
 * vessel state holds that the file does not name). With no file standing, the vessel state's entries stand.
 */
export function reconcileShareEntries(file: readonly ShareEntry[] | null, held: readonly ShareEntry[]): { readonly put: readonly ShareEntry[]; readonly remove: readonly string[] } {
  if (file === null) return { put: [], remove: [] };
  const titleOf = (r: ShareEntry): string => shareEntryTitle(r.slug, r.kind, r.owner);
  const named = new Set(file.map(titleOf));
  const same = (a: ShareEntry, b: ShareEntry): boolean => a.kind === b.kind && a.read === b.read && a.write === b.write && (a.note ?? "") === (b.note ?? "") && (a.workspace ?? "") === (b.workspace ?? "") && (a.owner ?? "") === (b.owner ?? "");
  const put = file.filter((r) => { const standing = held.find((c) => titleOf(c) === titleOf(r)); return standing === undefined || !same(standing, r); });
  const remove = held.map(titleOf).filter((t) => !named.has(t));
  return { put, remove };
}

/** A seat a person ended here that another device's word holds: the card of the owner's face ends it, on each lock. No grantee where no face here wears the circle. */
export interface SeatHeld { readonly slug: string; readonly kind: ShareEntry["kind"]; readonly owner: number; readonly grantee?: number; readonly circle: string; readonly locks: readonly string[] }
