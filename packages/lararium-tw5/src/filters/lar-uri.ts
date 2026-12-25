/*\
title: lar:///ha.ka.ba/lararium/tw5/filters/lar-uri
type: application/javascript
module-type: filteroperator
\*/
/**
 * lar-uri — one part of an address, read in a filter. `[lar.uri:bare[]]` answers the address with its fragment dropped, the record a
 * slot stands in; a title without a fragment, or outside the address grammar, answers as written.
 *
 * AN UNKNOWN PART THROWS. TiddlyWiki answers an empty list for an unregistered operator, so a misspelled part would read like a part
 * that found nothing, and the author of a filter could not tell the two apart.
 *
 * DAM: no clock, no state; imports the one address reader.
 */
import { qualifiedLarOf } from "@lararium/mesh/realm-prefix";
import type { TW5FilterOperator, TW5FilterSource } from "../types/tiddlywiki.js";

export function larUri(source: TW5FilterSource, operator: TW5FilterOperator): string[] {
  const part = (operator.suffix ?? "").trim();
  if (part !== "bare") throw new Error(`[lar-uri] no such part "${part}" — this operator reads bare`);
  const results: string[] = [];
  source((_tiddler, title: string) => { results.push(qualifiedLarOf(title)?.fragment ? title.slice(0, title.indexOf("#")) : title); });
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
