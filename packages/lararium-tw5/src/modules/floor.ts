/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/floor
type: application/javascript
module-type: startup
\*/
/**
 * floor — TW5 startup module: the machine's work floor judges in the node daemon's wiki VM
 * (lar:///ha.ka.ba/lares/afford/engine.floor.paces; lar:///ha.ka.ba/kahua/memory/work/floor-in-the-wiki #/design §4, §5).
 *
 * It hears every change to the floor ledger (lar:///ha.ka.ba/herm/floor/…) through the wiki's change event (the one
 * `$tw.filterTracker` itself hears) and hands the changed titles to `floorPass` (`../floor-ledger.ts`): an ask judged, a
 * finished run folded into `last/`, a hold leaving waking the waiters. The Background Action the plugin ships
 * (`$:/config/lares/floor/readmit`) moves `$:/state/lares/floor/readmit` when a hold enters or leaves; this module hears that
 * move too and runs one re-admission pass, so a hand may retune or shadow the trigger in its working layer.
 *
 * The node island alone judges: admission must answer with no glass open, exactly once per house. The glass renders the
 * ledger and puts `stop=asked`; it never judges.
 */
import { floorPass, readmit, FLOOR_ROOT, type Fields, type LedgerWiki } from "../floor-ledger.js";
import type { LaresTw5Extension } from "../types/lares-globals.js";
import type { TW5Instance } from "../types/tiddlywiki.js";

declare const $tw: (Partial<TW5Instance> & LaresTw5Extension & { node?: unknown }) | undefined;

/** The slice of a TW5 wiki the adapter reaches. */
export interface FloorTw5Wiki {
  getTiddler(title: string): { fields: Record<string, unknown> } | undefined;
  addTiddler(fields: Record<string, unknown>): void;
  deleteTiddler(title: string): void;
  filterTiddlers(filter: string): string[];
  addEventListener(type: string, fn: (changes: Record<string, unknown>) => void): void;
}

/** The counter the shipped Background Action moves. */
export const READMIT_STATE = "$:/state/lares/floor/readmit";

const asString = (v: unknown): string => (Array.isArray(v) ? v.join(" ") : v instanceof Date ? v.toISOString() : String(v));

/** A TW5 wiki as the ledger's wiki: fields read as strings, titles listed by prefix. */
export function ledgerWikiOf(wiki: FloorTw5Wiki): LedgerWiki {
  return {
    get(title) {
      const t = wiki.getTiddler(title);
      if (!t) return undefined;
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(t.fields)) if (v !== undefined && v !== null) out[k] = asString(v);
      return out as Fields;
    },
    put(fields) { wiki.addTiddler({ ...fields }); },
    remove(title) { wiki.deleteTiddler(title); },
    titles(prefix) { return wiki.filterTiddlers(`[prefix[${prefix}]sort[title]]`); },
  };
}

/** Stand the floor on one wiki: every change to the ledger (or the readmit counter) runs one pass. Answers the hearer. */
export function standFloor(wiki: FloorTw5Wiki): (changes: Record<string, unknown>) => void {
  const ledger = ledgerWikiOf(wiki);
  let busy = false;
  const hear = (changes: Record<string, unknown>): void => {
    // The ledger's own writes raise a change of their own; the next tick hears them, never this pass.
    if (busy) return;
    const titles = Object.keys(changes);
    const floor = titles.filter((t) => t.startsWith(`${FLOOR_ROOT}/`));
    const nudged = titles.includes(READMIT_STATE);
    if (!floor.length && !nudged) return;
    busy = true;
    try {
      floorPass(ledger, floor);
      if (nudged) readmit(ledger);
    } finally { busy = false; }
  };
  wiki.addEventListener("change", hear);
  return hear;
}

export const name = "lararium-floor";
export const after = ["startup"];
export const synchronous = true;

export function startup(): void {
  // THE NODE ISLAND ALONE JUDGES: a browser glass renders the ledger and never folds it.
  if (!$tw?.wiki || !$tw.node) return;
  standFloor($tw.wiki as unknown as FloorTw5Wiki);
}
