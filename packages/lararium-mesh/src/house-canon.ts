/**
 * house-canon: which holdings a vessel counts as house canon, as plain names. `kahu-canon-reach` judges who may write them; a
 * reader that only asks for the names (a wiki's recipe) loads this file and no signature board.
 */
import { bagUri, CATALOG_DOC_URI, CROSSROADS_WIKI_SLUG, FLOOR_DOC_URI, HERM_WIKI_SLUG, LIBRARY_DOC_URI } from "./lar-uris.js";
import { namesTw5Docs } from "./tw5-docs-name.js";
import { VerbRefusal } from "./verb-refusal.js";

/**
 * THE HOUSE CANON — ONE SET, DERIVED. Every holding whose canon source stands on disk (the checkout's `bags/<slug>`, read
 * by the vessel at boot) rests in the Kahu realm at CONTRACT, and the Kahu steward alone writes it live. A holding whose own
 * `meta.mem` declares `cap-tier = "public"` also publishes to every DreamNet user as a floor snapshot by CID
 * (`floorCarriesTier`); one declared tighter (a referee's `contract` bag) stays house canon and keys no snapshot. Two names stand apart from the derivation: the system canon (`lares`,
 * `lararium`) belongs to the set on every vessel, a checkout or none, and the Nexus's public board (`crossroads`, a floor
 * entry every face reads) never joins it.
 */
export const SYSTEM_CANON_SLUGS: readonly string[] = ["lararium"];
/** The holdings a checkout carries that stay the Nexus's public board, never house canon. */
export const PUBLIC_BOARD_SLUGS: readonly string[] = ["crossroads"];

/** The bags every house lays under one word, its canon apart: the floor, the catalog, the library realm's shelves. */
const HOUSE_LAID: readonly string[] = [FLOOR_DOC_URI, CATALOG_DOC_URI, LIBRARY_DOC_URI];
/** Whether every house lays a bag under this word, with no checkout and no list asked. */
export const houseLays = (word: string): boolean => HOUSE_LAID.includes(bagUri(word)) || SYSTEM_CANON_SLUGS.includes(word) || PUBLIC_BOARD_SLUGS.includes(word) || namesTw5Docs(word);
/** The wikis every house stands with nobody asking: the place's own two, and each face's daemon wiki under both its names. */
const HOUSE_STANDS: readonly string[] = [HERM_WIKI_SLUG, CROSSROADS_WIKI_SLUG, "daemon", "default"];
/** Refuse a door that would make a second wiki under the word of one every house stands already. */
export function refuseStandingWiki(word: string, verb: string): void {
  if (HOUSE_STANDS.includes(word)) throw new VerbRefusal("wiki-word-kept", `wiki-word-kept: ${verb} — every house already stands a wiki called "${word}", so a second one would hide behind it; choose another word`);
}
/** The words every house keeps for itself: the bags it lays and the wikis it stands. A published name never takes one, whatever a reader's list happens to show. */
export const houseKeeps = (word: string): boolean => houseLays(word) || HOUSE_STANDS.includes(word);

/** The house canon's slugs over a vessel's disk-sourced holdings: the system canon, plus every sourced slug but the board. */
export function houseCanonSlugs(sourcedSlugs: Iterable<string> = []): string[] {
  const out = new Set(SYSTEM_CANON_SLUGS);
  for (const slug of sourcedSlugs) if (/^[a-z0-9][a-z0-9-]*$/.test(slug) && !PUBLIC_BOARD_SLUGS.includes(slug) && !namesTw5Docs(slug)) out.add(slug);
  return [...out].sort();
}

/** The house canon's bag URIs over a vessel's disk-sourced holdings. */
export function houseCanonBags(sourcedSlugs: Iterable<string> = []): string[] {
  return houseCanonSlugs(sourcedSlugs).map((slug) => bagUri(slug));
}

const BAG_PREFIX = bagUri("");

/**
 * THE SEATED SET. A vessel seats its house canon ONCE at boot, off its own disk-sourced holdings (`seatHouseCanon`); every
 * door that asks `isHouseCanonBag` reads the seat. A process that seats nothing (a browser vessel, which reads no checkout;
 * a unit test) holds the system canon alone, so the seat only ever WIDENS the set past `lararium`.
 */
let SEATED: ReadonlySet<string> = new Set(houseCanonSlugs());

/**
 * THE HOUSEHOLD READING (operator ruling 2026-11-28, fork 1): a vessel whose canon source stands in a checkout keeps a household's
 * canon, which follows that checkout; a vessel seated off no checkout keeps a shared tier. The seat records which it reads.
 */
let HOUSEHOLD = false;

/**
 * Seat this process's house canon off its disk-sourced holdings, and whether those holdings come from a household's checkout.
 * Idempotent; returns the seated bag URIs.
 */
export function seatHouseCanon(sourcedSlugs: Iterable<string>, opts: { readonly household?: boolean } = {}): string[] {
  SEATED = new Set(houseCanonSlugs(sourcedSlugs));
  HOUSEHOLD = opts.household === true;
  return houseCanonBagsSeated();
}

/** Whether the seated house canon follows a household's checkout (`seatHouseCanon`'s `household`). */
export function houseCanonIsHousehold(): boolean { return HOUSEHOLD; }

/** The seated house canon's slugs (sorted). */
export function houseCanonSlugsSeated(): string[] { return [...SEATED].sort(); }

/** The seated house canon's bag URIs (sorted by slug). */
export function houseCanonBagsSeated(): string[] { return houseCanonSlugsSeated().map((slug) => bagUri(slug)); }

/** Whether `bag` names a house canon bag, by its URI or its bare slug, against the seated set. */
export function isHouseCanonBag(bag: string): boolean {
  const slug = bag.startsWith(BAG_PREFIX) ? bag.slice(BAG_PREFIX.length) : bag;
  return SEATED.has(slug);
}
