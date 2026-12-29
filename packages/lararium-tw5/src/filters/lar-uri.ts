/*\
title: lar:///ha.ka.ba/lararium/tw5/filters/lar-uri
type: application/javascript
module-type: filteroperator
\*/
/**
 * lar-uri — one part of an address, read in a filter through the one address reader.
 *
 *   [[lar://herm/ha.ka.ba/notes#/entry]lar.uri:bare[]]      -> lar://herm/ha.ka.ba/notes   the record a slot stands in
 *   [[lar://herm/ha.ka.ba/notes#/entry]lar.uri:name[]]      -> notes                       the last segment, as written
 *   [[lar://herm/ha.ka.ba/notes#/entry]lar.uri:fragment[]]  -> #/entry
 *   [[lar://herm/ha.ka.ba/notes#/entry]lar.uri:trail[]]     -> lar://herm/ lar://herm/ha.ka.ba lar://herm/ha.ka.ba/notes, then the address
 *
 * `bare` answers a title without a fragment, or outside the address grammar, as written; every other part says nothing of a title
 * outside the grammar, or of an address that lacks the part. An address with no path names a wiki, so its name reads the wiki's
 * word (`elyncia:kahu@forge`), and `lar:///` alone holds no name.
 *
 * A PLAIN TITLE HOLDS SECTIONS TOO. `Soup#/salt` reads as a section of `Soup` where a page `Soup` stands; where none does, a title that
 * happens to carry `#/` (`C#/Java`) stays one title.
 *
 * AN UNKNOWN PART THROWS. TiddlyWiki answers an empty list for an unregistered operator, so a misspelled part would read like a part
 * that found nothing, and the author of a filter could not tell the two apart.
 *
 * DAM: no clock, no state; imports the one address reader.
 */
import { islandWordOf, qualifiedLarOf, qualifiedLarText, type QualifiedLar } from "@lararium/mesh/realm-prefix";
import type { TW5FilterOperator, TW5FilterSource, TW5Wiki } from "../types/tiddlywiki.js";

/** An address's last segment as written, or its wiki's word where it carries no path. `lar.name` reads this too. */
export const nameOf = (lar: QualifiedLar): string =>
  lar.path !== "" ? lar.path.slice(lar.path.lastIndexOf("/") + 1) : `${lar.owner === null ? "" : `${lar.owner}:`}${islandWordOf(lar) ?? ""}`;

/** Each address on the way to this one: its wiki, then one per segment, then the address itself where a fragment names a section. */
function trailOf(lar: QualifiedLar, title: string): string[] {
  const at = (path: string): string => qualifiedLarText({ ...lar, path, pin: null, fragment: null });
  const segments = lar.path === "" ? [] : lar.path.split("/");
  return [at(""), ...segments.map((_segment, n) => at(segments.slice(0, n + 1).join("/"))), ...(lar.fragment ? [title] : [])];
}

const PARTS: Readonly<Record<string, (lar: QualifiedLar | null, title: string, page: string | null) => string[]>> = {
  bare:     (lar, title, page) => [lar?.fragment ? title.slice(0, title.indexOf("#")) : page ?? title],
  name:     (lar) => (lar === null ? [] : [nameOf(lar)].filter((name) => name !== "")),
  fragment: (lar, title, page) => (lar?.fragment ? [`#${lar.fragment}`] : page !== null ? [title.slice(page.length)] : []),
  trail:    (lar, title) => (lar === null ? [] : trailOf(lar, title)),
};

export function larUri(source: TW5FilterSource, operator: TW5FilterOperator, options: { readonly wiki: Pick<TW5Wiki, "tiddlerExists" | "isShadowTiddler"> }): string[] {
  const part = (operator.suffix ?? "").trim(), read = Object.hasOwn(PARTS, part) ? PARTS[part] : undefined;
  if (read === undefined) throw new Error(`lar.uri:${part}[] names no such part; write ${Object.keys(PARTS).map((word) => `lar.uri:${word}[]`).join(", ")}`);
  const results: string[] = [];
  source((_tiddler, title: string) => { 
    const lar = qualifiedLarOf(title), at = lar === null ? title.indexOf("#/") : -1, page = at > 0 ? title.slice(0, at) : null;
    results.push(...read(lar, title, page !== null && (options.wiki.tiddlerExists(page) || options.wiki.isShadowTiddler(page)) ? page : null));
  });
  return results;
}

/**
 * THE OPERATOR'S NAME IS ITS EXPORTED NAME, and this one cannot be an identifier.
 *
 * TW5 registers filter operators by walking a module's exports (`applyMethods("filteroperator", …)`),
 * so the binding name IS the name an author types in a filter. The single-word operators — `toml`,
 * `wikisense`, `stack` — never meet the rule. `lar.uri` carries a dot, so
 * a plain `export function larUri` registers `larUri` and the filter an author writes resolves to
 * nothing: no throw, no warning, an empty result set that reads exactly like a filter matching nothing.
 *
 * The arbitrary-string export binds the name the grammar means. Any future operator whose name carries
 * a dot or a hyphen needs this line too.
 */
export { larUri as "lar.uri" };
