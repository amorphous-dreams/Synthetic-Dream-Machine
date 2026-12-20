/*\
title: lar:///ha.ka.ba/lararium/tw5/filters/all-wikis
type: application/javascript
module-type: allfilteroperator
\*/
import type { TW5Wiki } from "../types/tiddlywiki.js";
import { WIKI_CARD_TAG } from "@lararium/mesh/lar-uris";

/** [all[wikis]] — every wiki the lit faces reach, one card each: the shorter spelling of `[tag[lar:///ha.ka.ba/wikis]]`. */
export function wikis(_source: unknown, _prefix: string, options: { wiki: TW5Wiki }): string[] {
  return options.wiki.getTiddlersWithTag(WIKI_CARD_TAG);
}
