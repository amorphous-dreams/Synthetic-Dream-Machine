/**
 * papalohe-cross: THE CROSSING HAND, the papalohe wire's leg between wikis (lar:///ha.ka.ba/lares/api/pono/papalohe#/delivery,
 * lar:///ha.ka.ba/lares/api/pono/reaction-graph#/yin-collapse-target "Cross-island boundary (Path M)").
 *
 * Kilo's `wire` pass writes only its own wiki: a wire whose target names an island (`to=lar://<island>/<path>`) lands its msg
 * HERE, under the target's local address, carrying `place` (the island word). This hand reads the space that island reaches
 * through the island book (`spaceOf`, a port: the vessel-local labels, `@lararium/mesh/spirit-summons` `spaceOfIsland`, the ONE
 * resolver the CLI's absolute titles and the summons' stream addresses read too, crossing.reads.one-book; the home space answers
 * `default` there; an island word names a standpoint, never a realm or a recipe, lar:///ha.ka.ba/memory/rulings/who-at-island) and carries the msg whole there
 * along Path M: it fires ONE `tm-verse-event` carrying the verb `tiddler-put` (`recipe` that space, `title` the msg's own title,
 * `fields` the msg's fields), which the island kernel posts as `IslandMsg_Event`, the vessel routes to its `VerbDispatcher`
 * (`placeVerb`), and the put lands in the far wiki, where that wiki's own kilo and branches hear it. Passes route; hands act: the
 * pass never crosses, and this hand writes only its own receipt onto the msg it read: `crossed` (the head it carried), or
 * `unreached` (`<island> @ <head>`) where the book reaches no space for the island, so the refusal stands aloud and nothing fires.
 *
 * A leaf: it imports nothing; the startup module hands it the book.
 */

/** The event a verb leg fires at wiki scope; the island kernel's consumer posts it across the island boundary. */
export const VERSE_EVENT = "tm-verse-event";
/** The listenable the crossing fires under. */
export const CROSS_LISTENABLE = "papalohe-cross";
/** The verb the far wiki answers with. */
export const CROSS_VERB = "tiddler-put";
/** The segment every papalohe msg title carries (`wire-pass.ts` `PAPALOHE_MSG_SEGMENT`, repeated so this leaf imports nothing). */
const MSG_SEGMENT = "/msg/";
/**
 * The msg fields the far wiki takes; the hand's own receipt (`crossed`), the clock stamps and `place` stay home. The msg ARRIVES
 * with no `place` (crossing.reads.one-book): `place` names where a hand stands to run it, and the far wiki stands there now, so its
 * own crossing hand asks nothing (a carried `place` read there would cross the msg again, into the very wiki that holds it).
 */
const CARRIED = ["msg-from", "msg-to", "listenable", "subscribable", "caused-by"] as const;

/** The verse event one crossing fires: the verb leg's shape, as the reaction router's `lares-dispatch` summon fires it. */
export interface CrossingEvent {
  readonly uri: string;
  readonly listenable: typeof CROSS_LISTENABLE;
  readonly verb: typeof CROSS_VERB;
  readonly fromUri: string;
  readonly origin: "content";
  readonly args: { readonly recipe: string; readonly title: string; readonly fields: Readonly<Record<string, string>> };
}

/** The island book's read: the space (recipe) an island word reaches on this vessel, or null where it reaches none. */
export type SpaceOf = (island: string) => string | null;

/** The receipt an unreached crossing lays: the island and the head it refused. */
export const unreachedMark = (island: string, head: string): string => `${island} @ ${head}`;

/**
 * The crossing one record asks: null where it asks none (not a papalohe msg naming `msg-to`, `caused-by` and `place`, or its
 * receipt already names its head); `{ unreached }` where the book reaches no space for its island; else the verse event. Pure.
 */
export function crossingAsk(title: string, fields: Readonly<Record<string, unknown>> | undefined, spaceOf: SpaceOf): CrossingEvent | { readonly unreached: string } | null {
  if (!fields || !title.startsWith("lar:///") || !title.includes(MSG_SEGMENT)) return null;
  const place = fields["place"], head = fields["caused-by"], to = fields["msg-to"];
  if (typeof place !== "string" || !place || typeof head !== "string" || !head || typeof to !== "string" || !to) return null;
  if (fields["crossed"] === head || fields["unreached"] === unreachedMark(place, head)) return null;
  const space = spaceOf(place);
  if (!space) return { unreached: unreachedMark(place, head) };
  const carried: Record<string, string> = {};
  for (const k of CARRIED) if (typeof fields[k] === "string" && fields[k] !== "") carried[k] = fields[k] as string;
  return { uri: title, listenable: CROSS_LISTENABLE, verb: CROSS_VERB, fromUri: title, origin: "content", args: { recipe: space, title, fields: carried } };
}

/** The slice of a TW5 wiki the hand reaches. */
export interface CrossWiki {
  getTiddler(title: string): { fields: Record<string, unknown> } | undefined;
  addTiddler(fields: Record<string, unknown>): void;
  addEventListener(type: string, fn: (changes: Record<string, unknown>) => void): void;
  dispatchEvent(type: string, event: unknown): void;
}

/**
 * Arm the hand on one wiki: each change over a papalohe msg asking a crossing fires one verse event, then lays the receipt
 * (`crossed` = the head carried) so the msg's next change asks nothing until its next head; an island the book reaches no space
 * for lays `unreached` aloud and fires nothing. Answers the hearer.
 */
export function armCrossingHand(wiki: CrossWiki, spaceOf: SpaceOf): (changes: Record<string, unknown>) => void {
  const hear = (changes: Record<string, unknown>): void => {
    for (const title of Object.keys(changes)) {
      const fields = wiki.getTiddler(title)?.fields;
      const ask = crossingAsk(title, fields, spaceOf);
      if (!ask || !fields) continue;
      if ("unreached" in ask) { wiki.addTiddler({ ...fields, unreached: ask.unreached }); continue; }
      wiki.dispatchEvent(VERSE_EVENT, ask);
      const { unreached: _gone, ...kept } = fields;
      wiki.addTiddler({ ...kept, crossed: ask.args.fields["caused-by"] });
    }
  };
  wiki.addEventListener("change", hear);
  return hear;
}
