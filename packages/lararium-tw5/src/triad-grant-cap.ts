/**
 * triad-grant-cap — THE TRIAD STANDS IN EVERY WIKI AS A GRANT (lar:///ha.ka.ba/memory/rulings/addressing-reads-as-one #triad).
 *
 * Papalohe wires, Kilo delivers, Nalu surfaces: the inter-island triad belongs to every wiki the vessel boots, as a grant and never
 * as a has-stack item a wiki opts into. Nalu lands every wave and the reaction router keeps every wiki's graph already; this cap
 * lends the third leg: `$tw.lares.triad`, which kilo's `wire` pass reads at every change, so the pass delivers (and crosses) in
 * every wiki with no pointer naming it. The kilo pointer names a space's sprite passes alone (placement, talos, vulcan,
 * aftermath, proposals, pulama, floor, grade).
 *
 * It lends beside the grant the island's own SPACE WORD (`$tw.lares.space`): the word the island book reads for this wiki (its
 * recipe name; `default` for the worn face's daemon wiki), which a crossing carries so the far space's arrival can answer home.
 *
 * On lending it asks kilo's seat (`$tw.lares.kiloWire`) to run the pass over every standing record (each wire's source, each msg
 * entry, each arrival and receipt), so what stood before the grant still delivers; delivery writes only what lacks. At teardown it withdraws both.
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/triad-grant-cap
 */
import type { IslandCap } from "./island-caps.js";

/** The grant's seat on `$tw.lares`. */
export const TRIAD_GRANT = "triad";
/** The island's own space word on `$tw.lares`. */
export const SPACE_WORD = "space";
/** Kilo's seat a lending asks to deliver every standing wire. */
export const KILO_WIRE_SEAT = "kiloWire";

/** Lend the triad to this island; `space` names the island's word (absent: the recipe's wiki slug). */
export function hasTriad(opts: { readonly space?: string } = {}): IslandCap {
  return {
    name: "triad-grant",
    onEa(ctx) {
      if (!ctx.tw5?.ready) return;
      const tw = ctx.tw5.$tw as { lares?: Record<string, unknown> };
      const lares = (tw.lares ??= {});
      lares[TRIAD_GRANT] = true;
      const space = opts.space ?? ctx.recipe?.wikiSlug;
      if (typeof space === "string" && space !== "") lares[SPACE_WORD] = space;
      const deliver = lares[KILO_WIRE_SEAT];
      if (typeof deliver === "function") (deliver as () => void)();
      return () => {
        if (tw.lares?.[TRIAD_GRANT] === true) delete tw.lares[TRIAD_GRANT];
        if (tw.lares?.[SPACE_WORD] === space) delete tw.lares[SPACE_WORD];
      };
    },
  };
}

