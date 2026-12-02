/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/floor
type: application/javascript
module-type: startup
\*/
/**
 * floor — TW5 startup module: the machine's work floor judges in the daemon's wiki VM
 * (lar:///ha.ka.ba/lares/afford/engine.floor.paces; lar:///ha.ka.ba/kahua/memory/work/floor-in-the-wiki #/design §4, §5).
 *
 * It hears every change to the floor ledger (lar:///ha.ka.ba/herm/floor/…) through the wiki's change event (the one
 * `$tw.filterTracker` itself hears) and hands the changed titles to `floorPass` (`../floor-ledger.ts`): an ask judged, a
 * finished run folded into `last/`, a hold leaving waking the waiters. The Background Action the plugin ships
 * (`$:/config/lares/floor/readmit`) moves `$:/state/lares/floor/readmit` when a hold enters or leaves; this module hears that
 * move too and runs one re-admission pass, so a hand may retune or shadow the trigger in its working layer.
 *
 * PLACEMENT (operator, 2026-12-02): the house runs TW5 as causal-island VMs over a CRDT virtual server, never as TW5's
 * node or browser platform, so this module reads no `$tw.node` / `$tw.browser` and the Background Action carries no
 * `platforms` field. The ledger's records live in the herm wiki, and every island mounting herm hears them, so the module
 * judges only where the vessel granted the judge role (familiar's ruling, 2026-12-02): the vessel's own herm island alone
 * carries `floorJudge` in its manifest, and `hasFloorJudge` (`../floor-judge-cap.ts`) lends it here as `$tw.lares.floorJudge`.
 * A browser view open on herm holds no grant and judges nothing.
 */
import { floorPass, readmit, FLOOR_ROOT, type Fields, type LedgerWiki } from "../floor-ledger.js";
import type { LaresTw5Extension } from "../types/lares-globals.js";
import type { TW5Instance } from "../types/tiddlywiki.js";

declare const $tw: (Partial<TW5Instance> & LaresTw5Extension) | undefined;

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

/** Stand the floor on one wiki: every change to the ledger (or the readmit counter) runs one pass while `judges()` answers
 *  true. Answers the hearer. */
export function standFloor(wiki: FloorTw5Wiki, judges: () => boolean): (changes: Record<string, unknown>) => void {
  const ledger = ledgerWikiOf(wiki);
  let busy = false;
  const hear = (changes: Record<string, unknown>): void => {
    // The ledger's own writes raise a change of their own; the next tick hears them, never this pass.
    if (busy || !judges()) return;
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
  if (!$tw?.wiki) return;
  const tw = $tw;
  standFloor(tw.wiki as unknown as FloorTw5Wiki, () => tw.lares?.floorJudge === true);
}
