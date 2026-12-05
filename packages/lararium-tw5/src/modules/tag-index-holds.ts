/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/tag-index-holds
type: application/javascript
module-type: startup
\*/
/**
 * tag-index-holds: TW5 startup module. It wraps the wiki's tag sub-indexers so a write that moves no tag keeps the index the
 * core would drop (`../tag-index-holds.ts`); a daemon wiki's per-change tag filters then read the index it holds, never a
 * whole-wiki rebuild per change event.
 */
import { holdTagIndex, type TagSubIndexerLike } from "../tag-index-holds.js";
import type { LaresTw5Extension } from "../types/lares-globals.js";
import type { TW5Instance } from "../types/tiddlywiki.js";

declare const $tw: (Partial<TW5Instance> & LaresTw5Extension) | undefined;

export const name = "lararium-tag-index-holds";
export const after = ["load-modules"];
export const before = ["startup"];
export const synchronous = true;

export function startup(): void {
  const wiki = $tw?.wiki as unknown as { getIndexer?(name: string): { subIndexers?: TagSubIndexerLike[] } | null } | undefined;
  const subs = wiki?.getIndexer?.("TagIndexer")?.subIndexers;
  if (subs) holdTagIndex(subs);
}
