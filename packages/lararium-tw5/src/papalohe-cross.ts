/**
 * papalohe-cross: THE CROSSING HAND, the papalohe wire's leg between wikis (lar:///ha.ka.ba/lares/api/pono/papalohe#/delivery,
 * lar:///ha.ka.ba/lares/api/pono/reaction-graph#/yin-collapse-target "Cross-island boundary (Path M)").
 *
 * Kilo's `wire` pass writes only its own wiki: a wire whose target names another realm (`to=lar://<realm>/<path>`) lands its msg
 * HERE, under the target's local address, carrying `place` (the realm). This hand hears that msg and carries it whole to `place`
 * along Path M: it fires ONE `tm-verse-event` carrying the verb `tiddler-put` (`recipe` the place, `title` the msg's own title,
 * `fields` the msg's fields), which the island kernel posts as `IslandMsg_Event`, the vessel routes to its `VerbDispatcher`
 * (`placeVerb`), and the put lands in the far wiki, where that wiki's own kilo and branches hear it. Passes route; hands act: the
 * pass never crosses, and this hand writes only its own receipt (`crossed`, the head it carried) onto the msg it carried.
 *
 * A leaf: it imports nothing, so the startup module bundles it alone.
 */

/** The event a verb leg fires at wiki scope; the island kernel's consumer posts it across the island boundary. */
export const VERSE_EVENT = "tm-verse-event";
/** The listenable the crossing fires under. */
export const CROSS_LISTENABLE = "papalohe-cross";
/** The verb the far wiki answers with. */
export const CROSS_VERB = "tiddler-put";
/** The segment every papalohe msg title carries (`wire-pass.ts` `PAPALOHE_MSG_SEGMENT`, repeated so this leaf imports nothing). */
const MSG_SEGMENT = "/msg/";
/** The msg fields the far wiki takes; the hand's own receipt (`crossed`) and the clock stamps stay home. */
const CARRIED = ["msg-from", "msg-to", "listenable", "subscribable", "caused-by", "place"] as const;

/** The verse event one crossing fires: the verb leg's shape, as the reaction router's `lares-dispatch` summon fires it. */
export interface CrossingEvent {
  readonly uri: string;
  readonly listenable: typeof CROSS_LISTENABLE;
  readonly verb: typeof CROSS_VERB;
  readonly fromUri: string;
  readonly origin: "content";
  readonly args: { readonly recipe: string; readonly title: string; readonly fields: Readonly<Record<string, string>> };
}

/**
 * The crossing one record asks, or null: a papalohe msg (its title carries `/msg/`, it names `msg-to`, `caused-by` and `place`)
 * whose `crossed` receipt does not yet name its head. Pure.
 */
export function crossingAsk(title: string, fields: Readonly<Record<string, unknown>> | undefined): CrossingEvent | null {
  if (!fields || !title.startsWith("lar:///") || !title.includes(MSG_SEGMENT)) return null;
  const place = fields["place"], head = fields["caused-by"], to = fields["msg-to"];
  if (typeof place !== "string" || !place || typeof head !== "string" || !head || typeof to !== "string" || !to) return null;
  if (fields["crossed"] === head) return null;
  const carried: Record<string, string> = {};
  for (const k of CARRIED) if (typeof fields[k] === "string" && fields[k] !== "") carried[k] = fields[k] as string;
  return { uri: title, listenable: CROSS_LISTENABLE, verb: CROSS_VERB, fromUri: title, origin: "content", args: { recipe: place, title, fields: carried } };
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
 * (`crossed` = the head carried) so the msg's next change asks nothing until its next head. Answers the hearer.
 */
export function armCrossingHand(wiki: CrossWiki): (changes: Record<string, unknown>) => void {
  const hear = (changes: Record<string, unknown>): void => {
    for (const title of Object.keys(changes)) {
      const fields = wiki.getTiddler(title)?.fields;
      const ask = crossingAsk(title, fields);
      if (!ask || !fields) continue;
      wiki.dispatchEvent(VERSE_EVENT, ask);
      wiki.addTiddler({ ...fields, crossed: ask.args.fields["caused-by"] });
    }
  };
  wiki.addEventListener("change", hear);
  return hear;
}
