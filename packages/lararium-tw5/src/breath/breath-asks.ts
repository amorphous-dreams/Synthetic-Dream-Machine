/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/breath-asks
type: application/javascript
module-type: library
\*/
/**
 * breath-asks: WHICH STREAM ASKS A BODY, AND AT WHICH PLACE (the summons IS the stream). A stream tiddler asks while it breathes `ask`
 * or `owed` and its msg fields name `subscribable: om`; `place` names the hand it asks, and the herm lanai answers where it names none.
 */
/** The breaths a stream asks a body under: a summons's `ask`, and an owed stream kilo placed (rulings/an-owed-act-is-a-stream-tiddler). */
export const ASKING: readonly string[] = ["ask", "owed"];
/** The place that answers a stream naming none. */
export const LANAI_PLACE = "herm-lanai";

export type StreamFields = Readonly<Record<string, string | undefined>>;
export const asksBody = (fields: StreamFields | null | undefined, place: string): boolean =>
  typeof fields?.["title"] === "string" && fields["title"] !== "" && ASKING.includes(fields["breath"] ?? "") && fields["subscribable"] === "om" && (fields["place"] || LANAI_PLACE) === place;
