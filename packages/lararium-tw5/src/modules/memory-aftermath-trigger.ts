/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/memory-aftermath-trigger
type: application/javascript
module-type: startup
\*/
/**
 * memory-aftermath-trigger: TW5 startup module, the landed lane's Aftermath invitation in the wiki VM. It hears every change
 * through the wiki's change event and, on a lane-head fact or a seat mirror moving (or the shipped Background Action's counter,
 * `$:/config/lares/aftermath/trigger`, moving `$:/state/lares/aftermath/trigger`), runs one `triggerPass`
 * (`../memory-aftermath-trigger.ts`). The pass writes only where an invitation lacks, so peers converge on one record.
 * The one host fact, git ancestry, arrives as `lane-head/<lane>` from `tools/lane-ancestry.mjs`; this module reads no `$tw.node`
 * or `$tw.browser`.
 */
import { INVITATION, LANE_HEAD, SEAT, triggerPass, type TriggerWiki } from "../memory-aftermath-trigger.js";
import type { LaresTw5Extension } from "../types/lares-globals.js";
import type { TW5Instance } from "../types/tiddlywiki.js";

declare const $tw: (Partial<TW5Instance> & LaresTw5Extension) | undefined;

/** The slice of a TW5 wiki the adapter reaches. */
export interface TriggerTw5Wiki {
  getTiddler(title: string): { fields: Record<string, unknown> } | undefined;
  addTiddler(fields: Record<string, unknown>): void;
  filterTiddlers(filter: string): string[];
  addEventListener(type: string, fn: (changes: Record<string, unknown>) => void): void;
}

/** The counter the shipped Background Action moves. */
export const TRIGGER_STATE = "$:/state/lares/aftermath/trigger";

const asString = (v: unknown): string => (Array.isArray(v) ? v.join(" ") : v instanceof Date ? v.toISOString() : String(v));

export function triggerWikiOf(wiki: TriggerTw5Wiki): TriggerWiki {
  return {
    get(title) {
      const t = wiki.getTiddler(title);
      if (!t) return undefined;
      return Object.fromEntries(Object.entries(t.fields).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => [k, asString(v)]));
    },
    put(fields) { wiki.addTiddler({ ...fields }); },
    titles(prefix) { return wiki.filterTiddlers(`[prefix[${prefix}]sort[title]]`); },
  };
}

/** Stand the trigger on one wiki; answers the hearer. */
export function standTrigger(wiki: TriggerTw5Wiki): (changes: Record<string, unknown>) => void {
  const view = triggerWikiOf(wiki);
  let busy = false;
  const hear = (changes: Record<string, unknown>): void => {
    // The pass's own invitation raises a change of its own; the next tick hears it and answers standing.
    if (busy) return;
    const titles = Object.keys(changes);
    if (!titles.some((t) => t.startsWith(LANE_HEAD) || t.startsWith(SEAT) || t === TRIGGER_STATE) || titles.every((t) => t.startsWith(INVITATION))) return;
    busy = true;
    try { triggerPass(view); } finally { busy = false; }
  };
  wiki.addEventListener("change", hear);
  return hear;
}

export const name = "lararium-memory-aftermath-trigger";
export const after = ["startup"];
export const synchronous = true;

export function startup(): void {
  if (!$tw?.wiki) return;
  standTrigger($tw.wiki as unknown as TriggerTw5Wiki);
}
