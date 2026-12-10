/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/herm-eyes
type: application/javascript
module-type: startup
\*/
/**
 * herm-eyes: TW5 startup module, the herm's eyes in the wiki VM. It hears every change through the wiki's change event and, on a
 * seat mirror, lane-head fact, Spirit stream entry, dial entry or the held-out map moving (or a hand moving
 * `$:/state/lares/herm-eyes`), runs one `hermPass` (`../herm-eyes.ts`). The pass
 * proposes and acts nowhere; each proposal opens on `$:/StoryList`, which the face layout carries to the face's river.
 */
import { DIALS_ROOT } from "../flowstate-dials.js";
import { hermPass, waveOutOfBand, HELD_OUT_MAP, LANE_HEAD, PROPOSAL, SEAT, STREAM, WAVE, type HermWiki } from "../herm-eyes.js";
import type { LaresTw5Extension } from "../types/lares-globals.js";
import type { TW5Instance } from "../types/tiddlywiki.js";

declare const $tw: (Partial<TW5Instance> & LaresTw5Extension) | undefined;

/** The slice of a TW5 wiki the adapter reaches. */
export interface HermTw5Wiki {
  getTiddler(title: string): { fields: Record<string, unknown> } | undefined;
  addTiddler(fields: Record<string, unknown>): void;
  deleteTiddler(title: string): void;
  filterTiddlers(filter: string): string[];
  addEventListener(type: string, fn: (changes: Record<string, unknown>) => void): void;
}

/** The counter a hand moves to ask one pass. */
export const HERM_STATE = "$:/state/lares/herm-eyes";
const STORY = "$:/StoryList";

const asString = (v: unknown): string => (Array.isArray(v) ? v.map((x) => (/\s/.test(String(x)) ? `[[${x}]]` : String(x))).join(" ") : v instanceof Date ? v.toISOString() : String(v));

export function hermWikiOf(wiki: HermTw5Wiki): HermWiki {
  return {
    get(title) {
      const t = wiki.getTiddler(title);
      if (!t) return undefined;
      return Object.fromEntries(Object.entries(t.fields).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => [k, asString(v)]));
    },
    put(fields) { wiki.addTiddler({ ...fields }); },
    remove(title) {
      wiki.deleteTiddler(title);
      const river = wiki.filterTiddlers(`[list[${STORY}]]`);
      if (river.includes(title)) wiki.addTiddler({ ...(wiki.getTiddler(STORY)?.fields ?? { title: STORY }), title: STORY, list: river.filter((t) => t !== title) });
    },
    titles(prefix) { return wiki.filterTiddlers(`[prefix[${prefix}]sort[title]]`); },
    open(title) {
      const river = wiki.filterTiddlers(`[list[${STORY}]]`);
      if (!river.includes(title)) wiki.addTiddler({ ...(wiki.getTiddler(STORY)?.fields ?? { title: STORY }), title: STORY, list: [title, ...river] });
    },
  };
}

/** Stand the herm's eyes on one wiki; they open only while `judges()` answers true (the herm wiki's island holds the floor judge's grant), so a face's own wiki never takes the herm's records by fallback. Answers the hearer. */
export function standHerm(wiki: HermTw5Wiki, judges: () => boolean): (changes: Record<string, unknown>) => void {
  const view = hermWikiOf(wiki);
  let busy = false;
  const hear = (changes: Record<string, unknown>): void => {
    // The pass's own proposals and river moves raise changes of their own; the next tick hears them and answers standing.
    if (busy || !judges()) return;
    const heard = Object.keys(changes).some((t) => t.startsWith(SEAT) || t.startsWith(LANE_HEAD) || t.startsWith(STREAM) || t.startsWith(DIALS_ROOT) || t === HELD_OUT_MAP || t === HERM_STATE
      // a wave inside its band, with no proposal standing over it, asks no pass
      || (t.startsWith(WAVE) && (waveOutOfBand(view.get(t)) || view.get(`${PROPOSAL}wave/${t.slice(WAVE.length)}`) !== undefined)));
    if (!heard) return;
    busy = true;
    try { hermPass(view); } finally { busy = false; }
  };
  wiki.addEventListener("change", hear);
  return hear;
}

export const name = "lararium-herm-eyes";
export const after = ["startup"];
export const synchronous = true;

export function startup(): void {
  if (!$tw?.wiki) return;
  const tw = $tw;
  standHerm(tw.wiki as unknown as HermTw5Wiki, () => tw.lares?.floorJudge === true);
}
