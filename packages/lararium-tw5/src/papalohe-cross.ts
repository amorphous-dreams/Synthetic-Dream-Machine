/**
 * papalohe-cross: THE CROSSING'S PURE SHAPES, read by kilo's `wire` pass (`wire-pass.ts`), the papalohe wire's leg between wikis
 * (lar:///ha.ka.ba/lares/api/pono/papalohe#/delivery, lar:///ha.ka.ba/lares/api/pono/reaction-graph#/yin-collapse-target
 * "Cross-island boundary (Path M)").
 *
 * NO CROSSING HAND (the operator, 2026-12-16; lar:///ha.ka.ba/memory/rulings/addressing-reads-as-one #triad): the crossing reads as
 * the triad itself. Papalohe names an island target (`to=lar://<island>/<path>`); Kilo's `wire` pass, woken only by the pointer,
 * hears the Nalu wave of the source, lands ONE msg HERE under the target's local address carrying `place` (the island word), and in
 * the same pass fires the one Path M verb: a `tm-verse-event` carrying `tiddler-put` (`recipe` the space the island book reads for
 * that word, `title` the msg's own, `fields` the msg's fields), which the island kernel posts as `IslandMsg_Event`, the vessel routes
 * to its `VerbDispatcher` (`placeVerb`), and the far space hears as its own wave. The pass lays its receipt on the msg it writes:
 * `crossed` (the head it carried) or `unreached` (`<island> @ <head>`) where the book binds no space, firing nothing.
 *
 * The word names a SPACE by its recipe name (`default` the worn face's wiki, `forge` the forge's) and reads through the ONE island
 * book (`@lararium/mesh` `spaceOfIsland`, crossing.reads.one-book), never as a realm (lar:///ha.ka.ba/memory/rulings/who-at-island).
 * A leaf: it imports nothing.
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
 * The msg fields the far wiki takes; the pass's own receipt (`crossed`), the clock stamps and `place` stay home. The msg ARRIVES
 * with no `place` (crossing.reads.one-book): `place` names where a hand stands to run it, and the far wiki stands there now, so its
 * own `wire` pass asks nothing of it (a carried `place` read there would cross the msg again, into the very wiki that holds it).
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
