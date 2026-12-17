/**
 * realm-title — AN ADDRESS THE HOUSE PRINTS RESOLVES WHERE A HAND HANDS IT BACK (lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens/lar.reads.its-realm),
 * THROUGH THE ISLAND BOOK ALONE (lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens/crossing.reads.one-book).
 *
 * The house prints absolute addresses (`lar://forge/ha.ka.ba/shrine/spirit/…`, the who-at-island ruling: absolute where the record
 * breathes apart from the reader), and a body hands them straight back as a `title=`. No record carries that title: the record
 * stands at the hostless `lar:///<path>` inside the island's own space. So an absolute title reads as `lar:///<path>` under
 * `recipe=<the island's space>`, on the CLI and the door child alike.
 *
 * The authority word names a SPACE, a wiki its recipe defines, the recipe's name serving as its word (`lar://forge/…` the forge
 * wiki, `lar://default/…` the worn face's memory-stage wiki; the operator, 2026-12-16), and never a realm: realms keep custody on
 * bags and leave the address (lar:///ha.ka.ba/memory/rulings/who-at-island). The word reads through the island book, the ONE
 * resolver every authority reader shares, whose labels rest as records in each wiki (`island-book-door.ts` reads the worn face's
 * daemon wiki's through the door; kilo's `wire` pass reads its own wiki's in the VM). A `recipe=` naming another space refuses by name (the call named two wikis); a word the book binds
 * no space to refuses as out of reach. A hostless title, a session-form authority (`alias:grant@host`) or any word that
 * names no island passes untouched.
 *
 * A REALM PREFIXES THE CROSSING (lar:///ha.ka.ba/memory/rulings/realm-prefixes-the-crossing): `<owner>:lar://<slug>/<path>` reads
 * through the one parser (`@lararium/mesh` `readQualifiedLar`) and asks the book for `<owner>:<slug>`, the word kilo's `wire` pass
 * lays in `place` for the same end. A word the ruling never stands (`lar` as owner, a stacked prefix, a dotted slug) refuses by name.
 */
import { ISLAND_WORD, type IslandBook } from "@lararium/mesh/spirit-summons";
/** A handle petname as a `<who>@<slug>` word speaks it (who-at-island): one lowercase word, no colon (a session form's `alias:grant` reads as none). */
const HANDLE_WORD = /^[a-z][a-z0-9-]{0,62}$/;
import { readQualifiedLar } from "@lararium/mesh/realm-prefix";

/** The params a call sends once an absolute title reads hostless, or the refusal that names why it cannot. */
export type RealmTitleRead = { readonly params: Record<string, unknown>; readonly refusal?: undefined } | { readonly refusal: string; readonly params?: undefined };

/** Why a title reads as an address the ruling never stands, by name. */
const NEVER_STANDS: Readonly<Record<string, string>> = {
  "owner-lar": "`lar` never names an owner",
  "stacked-prefix": "one owner prefix at most",
  "dotted-slug": "a wiki slug carries zero dots",
};

/**
 * An absolute title read apart: the island word its authority names (`<owner>:<slug>` where an owner prefix rides beside it) and
 * the hostless title; `{ never }` where the title spells an address the ruling never stands; null where it names no island.
 */
export function realmTitleOf(title: unknown): { readonly island: string; readonly title: string } | { readonly never: string } | null {
  if (typeof title !== "string") return null;
  const read = readQualifiedLar(title);
  if (!read.ok) return read.refusal in NEVER_STANDS ? { never: `${read.refusal} (${NEVER_STANDS[read.refusal]})` } : null;
  const { owner, who, slug, path, fragment } = read.lar;
  // A speaker's session form (`lar://alias:grant@host/…`) names a turn's speaker, never an island: it reads as none.
  if (slug === null || (who !== null && !HANDLE_WORD.test(who)) || (owner === null && who === null && !ISLAND_WORD.test(slug))) return null;
  // `<who>@<slug>` (who-at-island): the space as the handle the reader's handle book binds `who` to names it; the book's handle
  // labels answer the word.
  const word = `${who === null ? "" : `${who}@`}${slug}`;
  return { island: owner === null ? word : `${owner}:${word}`, title: `lar:///${path}${fragment === null ? "" : `#${fragment}`}` };
}

const blank = (v: unknown): boolean => v === undefined || v === null || v === "";

/** Fold an absolute `title` into the hostless title and the space the island book binds its word to; every other call passes as given. */
export function realmTitleParams(params: Readonly<Record<string, unknown>>, book: IslandBook): RealmTitleRead {
  const read = realmTitleOf(params["title"]);
  if (read === null) return { params: { ...params } };
  if ("never" in read) return { refusal: `address-never-stands: title=${String(params["title"])} reads ${read.never} (lar:///ha.ka.ba/memory/rulings/realm-prefixes-the-crossing); write <realm>:lar://<slug>/<path>` };
  const said = String(params["title"]);
  const space = book.spaceOf(read.island);
  if (space === null) {
    const islands = book.petnames();
    return { refusal: `address-out-of-reach: title=${said} names the island ${read.island}, and this vessel's island book binds no space to it (${islands.length > 0 ? `it binds ${islands.join(", ")}` : "it binds none"}; a realm never stands in an authority slot and rides beside it as <realm>:lar://<slug>/…); read the hostless title=${read.title} with the recipe that holds it` };
  }
  const named = params["recipe"];
  if (!blank(named) && named !== space) {
    return { refusal: `island-recipe-crossed: title=${said} names the ${read.island} island (its space recipe=${space}), and the call named recipe=${String(named)}; drop recipe=, or read title=${read.title} recipe=${String(named)}` };
  }
  return { params: { ...params, title: read.title, recipe: space } };
}

/** The same fold, reading the book only where the title names an island: a hostless call asks the door for nothing. */
export async function realmTitleRead(params: Readonly<Record<string, unknown>>, book: () => Promise<IslandBook>): Promise<RealmTitleRead> {
  return realmTitleOf(params["title"]) === null ? { params: { ...params } } : realmTitleParams(params, await book());
}

/**
 * A MSG'S `to` READS ITS SPACE THROUGH THE SAME BOOK (lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens/msg.names.another-island):
 * `lares msg to=lar://<slug>/<root>/…` (or `<realm>:lar://<slug>/…`) names a place on another island. The `to` rides to the VM
 * unchanged, where kilo's `wire` pass lands the one-shot here carrying `place` and crosses it by the one road; the door reads the
 * island word first, so a word this vessel's book binds no space to refuses by name before any entry lands, rather than landing an
 * `unreached` drop. A bare pet, a hostless address, a branch or a session form passes untouched.
 */
export function msgToParams(params: Readonly<Record<string, unknown>>, book: IslandBook): RealmTitleRead {
  const read = realmTitleOf(params["to"]);
  if (read === null) return { params: { ...params } };
  const said = String(params["to"]);
  if ("never" in read) return { refusal: `address-never-stands: to=${said} reads ${read.never} (lar:///ha.ka.ba/memory/rulings/realm-prefixes-the-crossing); write <realm>:lar://<slug>/<path>` };
  if (book.spaceOf(read.island) === null) {
    const islands = book.petnames();
    return { refusal: `address-out-of-reach: to=${said} names the island ${read.island}, and this vessel's island book binds no space to it (${islands.length > 0 ? `it binds ${islands.join(", ")}` : "it binds none"}); name an island the book binds, or a Spirit by its pet` };
  }
  return { params: { ...params } };
}

/** The same read, asking the book only where `to` names an island: a pet or a hostless `to` asks the door for nothing. */
export async function msgToRead(params: Readonly<Record<string, unknown>>, book: () => Promise<IslandBook>): Promise<RealmTitleRead> {
  return realmTitleOf(params["to"]) === null ? { params: { ...params } } : msgToParams(params, await book());
}
