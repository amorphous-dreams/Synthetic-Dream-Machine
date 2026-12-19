/**
 * address-fold — A SHORE SPEAKS THE ADDRESS, THE VESSEL RESOLVES IT ONCE (lar:///ha.ka.ba/memory/rulings/shores-speak-the-address;
 * lar:///ha.ka.ba/memory/forge/plans/address-absorbs-the-recipe, Build C).
 *
 * `<realm?>:lar://<wiki?>/<path>`: a blank realm and a blank wiki name here. One call's `title=` folds into the hostless title
 * and the space (`recipe`) its island word names, through the island book the vessel's own wiki holds (`readQualifiedLar`, the one
 * parser). CLI, MCP, sigil and console share this fold because the call verb runs it before it picks a wiki to read.
 *
 * THE BEARING ROOT GOVERNS THE FIRST PATH SEGMENT, NEVER THE AUTHORITY (the operator, 2026-12-19): `lar://<wiki>/` carries no path
 * and names the wiki whole. Beside a `filter=` it picks that wiki and the title leaves the call; alone it refuses by name.
 *
 * Refusals by name, never a literal title: address-out-of-reach, island-recipe-crossed, address-never-stands, address-malformed,
 * address-owner-needs-wiki, address-names-a-wiki. A speaker's session form (`lar://alias:grant@host/…`) rides untouched.
 * Pure: no IO, no clock.
 */
import { readQualifiedLar } from "./realm-prefix.js";
import type { IslandBook } from "./island.js";

/** A handle petname as a `<who>@<slug>` word speaks it: one lowercase word, no colon (a session form's `alias:grant` reads as none). */
const HANDLE_WORD = /^[a-z][a-z0-9-]{0,62}$/;
/** A title that opens on `lar://`, with an optional owner prefix: the authority word captured. */
const LAR_OPENING = /^(?:[a-z][a-z0-9-]*:)*lar:\/\/([^/]*)/;

/** Why a title reads as an address the ruling never stands, by name. */
const NEVER_STANDS: Readonly<Record<string, string>> = {
  "owner-lar": "`lar` never names an owner",
  "stacked-prefix": "one owner prefix at most",
  "dotted-slug": "a wiki slug carries zero dots",
};
/** Refusals of the reader that name an authority-bearing word no wiki can hold. */
const MALFORMED = new Set(["slug-malformed", "who-malformed", "no-bearing-root", "owner-malformed"]);

/** A refusal by name: the code, what stands in the way, and the params of the plain call that cures it. */
export interface AddressRefusal { readonly reason: string; readonly detail: string; readonly cure?: Readonly<Record<string, unknown>> }

/** The params a call sends once its address folds, or the refusal that names why it cannot. */
export type AddressFold = { readonly params: Record<string, unknown>; readonly refusal?: undefined } | { readonly refusal: AddressRefusal; readonly params?: undefined };

const blank = (v: unknown): boolean => v === undefined || v === null || v === "";

/**
 * Fold `title` into the hostless title and the space the island book binds its word to; every other param passes as given.
 * Hostless titles, titles outside the scheme (`Room 4`, `$:/config/x`) and session forms pass untouched.
 */
export function foldAddressParams(params: Readonly<Record<string, unknown>>, book: IslandBook): AddressFold {
  const title = params["title"];
  if (typeof title !== "string") return { params: { ...params } };
  const said = title.trim();
  const opening = LAR_OPENING.exec(said);
  if (opening === null) return { params: { ...params } };
  const read = readQualifiedLar(said);
  if (!read.ok) {
    if (read.refusal in NEVER_STANDS) {
      return { refusal: { reason: "address-never-stands", detail: `title=${said} reads ${read.refusal} (${NEVER_STANDS[read.refusal]}) (lar:///ha.ka.ba/memory/rulings/realm-prefixes-the-crossing); write <realm>:lar://<wiki>/<path>` } };
    }
    // A hostless word and a session form (`alias:grant@host`) keep their present reading; an authority that names a wiki and fails the grammar never lands as a literal title.
    const authority = opening[1] ?? "";
    if (authority !== "" && !authority.includes(":") && MALFORMED.has(read.refusal)) {
      return { refusal: { reason: "address-malformed", detail: `title=${said} reads ${read.refusal}: an authority names a wiki, and its path opens on a three-term bearing root (lar://<wiki>/t1.t2.t3/…) or stands empty for the wiki whole` } };
    }
    return { params: { ...params } };
  }
  const { owner, who, slug, root, path, fragment } = read.lar;
  // A speaker's session form names a turn's speaker, never an island.
  if (who !== null && !HANDLE_WORD.test(who)) return { params: { ...params } };
  const whole = root === "";
  const hostless = `lar:///${path}${fragment === null ? "" : `#${fragment}`}`;
  if (slug === null) {
    if (owner !== null) {
      return { refusal: { reason: "address-owner-needs-wiki", detail: `title=${said} names the realm ${owner} and no wiki: a realm prefixes a wiki's address and never a blank one (a realm's default wiki stays open with the operator)` } };
    }
    if (!whole) return { params: { ...params } };
    return wholeWiki(params, said, params["recipe"]);
  }
  const island = `${who === null ? "" : `${who}@`}${slug}`;
  const word = owner === null ? island : `${owner}:${island}`;
  const space = book.spaceOf(word);
  if (space === null) {
    const islands = book.petnames();
    return { refusal: { reason: "address-out-of-reach", detail: `title=${said} names the island ${word}, and this vessel's island book binds no space to it (${islands.length > 0 ? `it binds ${islands.join(", ")}` : "it binds none"}; a realm never stands in an authority slot and rides beside it as <realm>:lar://<wiki>/…); read the hostless title=${hostless} with the recipe that holds it`, cure: { title: hostless } } };
  }
  const named = params["recipe"];
  if (!blank(named) && named !== space) {
    return { refusal: { reason: "island-recipe-crossed", detail: `title=${said} names the ${word} island (its space recipe=${space}), and the call named recipe=${String(named)}; drop recipe=, or read title=${hostless} recipe=${String(named)}`, cure: { title: said } } };
  }
  if (whole) return wholeWiki(params, said, space);
  return { params: { ...params, title: hostless, recipe: space } };
}

/** A title naming a wiki whole: beside a filter it picks the wiki and leaves the call; alone it refuses by name. */
function wholeWiki(params: Readonly<Record<string, unknown>>, said: string, space: unknown): AddressFold {
  if (blank(params["filter"])) {
    return { refusal: { reason: "address-names-a-wiki", detail: `title=${said} names a wiki whole and carries no path, so no one record answers; pair it with filter= to read the wiki's records`, cure: { title: said, filter: "[all[tiddlers]limit[20]]" } } };
  }
  const { title: _title, ...rest } = params;
  return { params: blank(space) ? { ...rest } : { ...rest, recipe: space } };
}
