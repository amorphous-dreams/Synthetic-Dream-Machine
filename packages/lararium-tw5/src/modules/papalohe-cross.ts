/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/papalohe-cross
type: application/javascript
module-type: startup
\*/
/**
 * papalohe-cross — THE CROSSING HAND kilo's `wire` pass routes to (lar:///ha.ka.ba/lares/docs/pono/spirit-circle/kilo #/passes
 * `wire`). A wire whose target names another realm lands its msg here carrying `place`; this hand carries it whole to that
 * realm's wiki along Path M (`../papalohe-cross.ts`). It loads in every wiki and acts only on a msg carrying `place`, which lands
 * only where the wiki's kilo pointer names `wire`.
 */
import { armCrossingHand, type CrossWiki } from "../papalohe-cross.js";

declare const $tw: { wiki?: CrossWiki } | undefined;

export const name = "lararium-papalohe-cross";
export const after = ["startup"];
export const synchronous = true;

export function startup(): void {
  const wiki = typeof $tw === "undefined" ? undefined : $tw?.wiki;
  if (!wiki || typeof wiki.addEventListener !== "function" || typeof wiki.dispatchEvent !== "function") return;
  armCrossingHand(wiki);
}
