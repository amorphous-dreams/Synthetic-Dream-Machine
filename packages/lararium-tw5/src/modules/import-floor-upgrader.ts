/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/import-floor-upgrader
type: application/javascript
module-type: upgrader
\*/
/**
 * import-floor-upgrader — the quoteblock floor, made visible where TiddlyWiki's own import doors land.
 *
 * Import, drag-drop, paste and the boot-folder load all read a carrier through the registered
 * `text/memetic-wikitext+tiddlywiki` deserializer, which lays the floor (`ahu.mem#/quoteblock-floor`)
 * and holds a torn frame verbatim. Import and drop then stage every incoming record in `$:/Import` for
 * the operator to review, and TiddlyWiki hands that staging to every `upgrader` module: a message an
 * upgrader answers for a title stands beside that title in the import listing (`message-<title>`).
 *
 * So the fence speaks there, before anything lands. A fenced carrier names the faults its fence holds;
 * a torn carrier names the frame faults it was held verbatim under; a page arriving as a tiddler (`.tid`, JSON) that the
 * cutter will leave whole says which mark stopped it. Nothing is unchecked or changed —
 * the operator reads the account and decides; an upgrader that edited the payload would decide for them.
 */

import { CARRIER_TYPE } from "@lararium/mesh/carrier-type";

import { BARE_DATA_TYPE, fencedFaults, tearIn, uncuttable } from "../deserializer.js";

/** TiddlyWiki's upgrader contract: incoming titles and their fields in, a message per title out. */
export function upgrade(
  _wiki: unknown,
  titles: readonly string[],
  tiddlers: Readonly<Record<string, Readonly<Record<string, unknown>> | undefined>>,
): Record<string, string> {
  const messages: Record<string, string> = {};
  for (const title of titles) {
    const fields = tiddlers[title];
    if (!fields) continue;
    const text = typeof fields["text"] === "string" ? fields["text"] : "";
    const torn = fields["type"] === BARE_DATA_TYPE ? tearIn(text) : null;
    const fenced = fields["type"] === CARRIER_TYPE ? fencedFaults(title, text) : null;
    const held = fields["type"] === CARRIER_TYPE && fenced === null ? uncuttable(text) : null;
    if (torn !== null) messages[title] = `Torn frame — held verbatim as plain text, never read as a meme: ${torn}`;
    else if (fenced !== null) messages[title] = `Quoteblocked — ${fenced}`;
    else if (held !== null) messages[title] = `Lands whole, as written: its sections cannot be cut (${held})`;
  }
  return messages;
}
