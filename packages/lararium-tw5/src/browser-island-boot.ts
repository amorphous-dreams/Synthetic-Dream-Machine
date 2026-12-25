/**
 * browser-island-boot — what a browser vessel's wiki island stands at its boot, beside its behavior.
 *
 * A BROWSER ISLAND RENDERS NO PAGE. The page boots its own stock TiddlyWiki engine over a real document and reads records by
 * the port; it reads no `lar:frame`. A worker island holds TW5's fake document, whose elements lack the DOM a page-chrome
 * widget calls (`append`, layout, focus), so a story camera mounted there rendered the page template for no reader, and one
 * shelf plugin's widget threw inside that render and failed the island's `ea` (2026-12-25: the command palette's input, on
 * every wiki once the shelf six mounted everywhere). The island keeps the one projection something reads: the wiki's own
 * coherence radius, which reads the store and renders nothing.
 *
 * The node vessel's islands render no page either; this names the same standing for the browser's, isomorphic by intent.
 */
import type { IslandContext } from "./island-context.js";
import { mountCoherenceProjection } from "./wiki-coherence-projection.js";

/** The browser wiki island's `onBoot`: the coherence projection alone. Returns its teardown. */
export function browserWikiIslandOnBoot(ctx: IslandContext): () => void {
  return mountCoherenceProjection(ctx);
}
