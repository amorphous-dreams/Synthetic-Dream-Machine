/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/papalohe-cross
type: application/javascript
module-type: startup
\*/
/**
 * papalohe-cross — THE CROSSING HAND kilo's `wire` pass routes to (lar:///ha.ka.ba/lares/docs/pono/spirit-circle/kilo #/passes
 * `wire`). A wire whose target names an island lands its msg here carrying `place`; this hand reads the space that island reaches
 * through the vessel-local island book (the one resolver every authority reader shares) and carries the msg whole there along Path M (`../papalohe-cross.ts`). It loads in every
 * wiki and acts only on a msg carrying `place`, which lands only where the wiki's kilo pointer names `wire`.
 */
import { spaceOfIsland } from "@lararium/mesh/spirit-summons";
import { armCrossingHand, type CrossWiki } from "../papalohe-cross.js";

declare const $tw: { wiki?: CrossWiki } | undefined;

export const name = "lararium-papalohe-cross";
export const after = ["startup"];
export const synchronous = true;

export function startup(): void {
  const wiki = typeof $tw === "undefined" ? undefined : $tw?.wiki;
  if (!wiki || typeof wiki.addEventListener !== "function" || typeof wiki.dispatchEvent !== "function") return;
  armCrossingHand(wiki, (island) => spaceOfIsland(island));
}
