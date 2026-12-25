/**
 * THE QUESTION A WIKI ASKS ITS LAYERS: which bag holds the copy that shows (lar:///ha.ka.ba/course/a-page-carries-no-place). A connector seats
 * the answer on its wiki as `bagOf`, as TiddlyWiki's own store answers `getShadowSource`; `lar.bag[]` (filters/lar-beside) carries it to
 * wikitext. A vessel asks the composition here; a page answers from the table its port keeps.
 */
import type { CompositeStore } from "@lararium/mesh/composite-store";

/** The bag's `lar:` address; null where no layer holds the title; undefined where a layer cannot answer in this breath. */
export type BagOf = (title: string) => string | null | undefined;

/**
 * The bag a title rests in, for code inside the wiki: the connector's answer where one sits. A wiki nobody connected (a bare engine, a boot
 * before its shore) reads the note the landing left, and that reading leaves with the note.
 */
export function restsIn(wiki: { bagOf?: BagOf }, title: string, fields: Record<string, unknown> | null | undefined): string | null | undefined {
  if (wiki.bagOf) return wiki.bagOf(title);
  const note = fields?.["$origin-bag"];
  return typeof note === "string" && note !== "" ? note : null;
}

export function bagOfLayers(layers: Pick<CompositeStore, "standsNow">): BagOf {
  return (title) => {
    const stands = layers.standsNow(title);
    return stands === undefined ? undefined : stands === null || stands.record.meta?.deleted ? null : stands.bagId;
  };
}

/** What a page says of canon: `held` says canon's words, `edited` holds an edit residency has yet to carry; undefined where canon never held it. */
export type CanonWord = "held" | "edited";
/** `alone` weighs the title's own copy; without it a page whose section stands edited reads `edited` too. */
export type CanonOf = (title: string, alone?: boolean) => CanonWord | undefined;

/**
 * WHAT A CONNECTOR ANSWERS FOR ITS WIKI, WHOLE. A vessel asks its layers, a page asks the table its port fills, and both seat every answer
 * here: the type refuses a connector that brings half, so no filter speaks on one host and stays silent on another.
 */
export interface LayerAnswers { readonly bagOf: BagOf; readonly canonOf: CanonOf }

/** Seat the answers on the wiki; the returned hand takes away these answers alone, never another connector's. */
export function seatLayerAnswers(wiki: object, { bagOf, canonOf }: LayerAnswers): () => void {
  const seat = wiki as { bagOf?: BagOf; canonOf?: CanonOf };
  seat.bagOf = bagOf; seat.canonOf = canonOf;
  return () => { if (seat.bagOf === bagOf) delete seat.bagOf; if (seat.canonOf === canonOf) delete seat.canonOf; };
}
