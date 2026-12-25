/**
 * refused-words — WHAT THE HOUSE TURNED DOWN SAYS SO ON THE PAGE. A save the island refuses stays on screen as the person typed it
 * (`glass-port-adaptor.ts`), and a stock TiddlyWiki alert beside it says which tiddler has not reached the house and why. The alert goes
 * once a later save of the title lands, or once the title leaves.
 *
 * A refused delete stands the tiddler back beside an alert that names the reason. TiddlyWiki renames with a save of the target title and a
 * delete of the source title, in one write: refused, the source title stands back and the target title waits on screen.
 *
 * Meme: lar:///ha.ka.ba/kina/a-refused-page-write-takes-the-words
 */
import type { PortLeaveMode } from "@lararium/mesh/record-port";
import { tw5List } from "./glass-port-adaptor.js";

/** One word from the port on a write the island turned down. */
export interface RefusedWrite { readonly title: string; readonly reason: string;
  /** How the write left, where it left: the page's own delete reveals, the hide-here act raises a kāpae. */
  readonly left?: PortLeaveMode;
  /** The deletes of the same write, held back with this save: their titles stand here still. */
  readonly behind?: readonly string[];
  /** The house took a later save of a title it had refused, or the shut road to a wiki stands open again. */
  readonly kept?: true;
  /** The house refused to open the wiki `title` names, so nothing crosses; this asks once more. */
  readonly shut?: () => void }

interface WordsWiki {
  tiddlerExists(title: string): boolean;
  getTiddlerList(title: string, field: string): string[];
  getTiddler(title: string): { readonly fields: Record<string, unknown> } | undefined;
  addTiddler(tiddler: unknown): void;
  deleteTiddler(title: string): void;
  addEventListener(type: "change", listener: (changes: Record<string, unknown>) => void): void;
  removeEventListener(type: "change", listener: (changes: Record<string, unknown>) => void): void;
}
export const ROAD_ALERT = "$:/temp/lares/alert/page/port";
export const refusedWordsAlertTitle = (title: string): string => `$:/temp/lares/alert/refused-words/${title}`;
export const refusedDeleteAlertTitle = (title: string): string => `$:/temp/lares/alert/refused-delete/${title}`;

/** The refusal in a person's words; a reason with none here speaks its own name. */
const WHY: Readonly<Record<string, string>> = {
  "edits-not-granted": "the face you wear may read this wiki and not write in it",
  "bag-not-granted": "the face you wear may not write where this one rests",
  "kahu-reach": "the face you wear may not write where this one rests",
  "canon-rests-in-git": "the house's shared pages take no edit in place; save it in the herm, where every face reads it",
  "record-too-large": "it holds more than one tiddler may, about a million letters; split it into parts",
  "title-too-long": "its title runs past 1024 letters, and no house reads one so long; shorten the title",
  "too-many-fields": "it carries more than 256 fields, and no house reads so many; split it into parts",
  "port-malformed": "no house could read it as it stands",
  "save-refused": "the words saved beside it did not reach the house",
  "receipt-refused": "the house could not store it",
  "face-changed": "the face you wear changed while it was on its way",
};

/** What an alert says of the deletes held back beside its save. */
const HELD_BACK = ` Until it does, these stay too: <$list filter="[list[!!behind]]" variable="held"><$link to=<<held>>><$text text=<<held>>/></$link> </$list>`
  + `\n\n<$button><$action-setfield $tiddler=<<currentTiddler>> again="yes"/>Try again</$button>`;

/** Stand the hand over one page's engine: `keep` takes each word, `stop` lets the wiki go. */
export function standRefusedWords(tw: { readonly wiki: unknown; readonly Tiddler: unknown }): { keep(refused: RefusedWrite): void; stop(): void } {
  const wiki = tw.wiki as WordsWiki;
  const Tiddler = tw.Tiddler as new (...fields: unknown[]) => unknown;
  /** Each title an alert speaks for, and that alert. */
  const standing = new Map<string, string>();
  const settle = (title: string): void => { const alert = standing.get(title); if (standing.delete(title)) wiki.deleteTiddler(alert!); };
  let again: (() => void) | undefined;
  /**
   * WHAT CHANGED TOGETHER GOES AGAIN TOGETHER: the held deletes, and every refused save that names one of them. All of it happens in one
   * tick, as the first time, so the port sends one write.
   */
  const together = (alert: string): void => {
    const held = wiki.getTiddlerList(alert, "behind");
    for (const [title, at] of standing) if (at !== ROAD_ALERT && wiki.getTiddlerList(at, "behind").some((each) => held.includes(each))) wiki.addTiddler(wiki.getTiddler(title));
    for (const title of held) if (wiki.tiddlerExists(title)) wiki.deleteTiddler(title);
  };
  const pressed = (changes: Record<string, unknown>, alert: string): boolean => Object.hasOwn(changes, alert) && wiki.getTiddler(alert)?.fields["again"] === "yes";
  const onChange = (changes: Record<string, unknown>): void => {
    const alert = [...standing.values()].find((at) => at !== ROAD_ALERT && pressed(changes, at));
    if (alert !== undefined) together(alert);
    // "Try again" marks the road's own alert, and the alert stands until the road opens.
    if (pressed(changes, ROAD_ALERT)) { const ask = again; again = undefined; ask?.(); }
    for (const title of [...standing.keys()]) if (Object.hasOwn(changes, title) && !wiki.tiddlerExists(title)) settle(title);
  };
  wiki.addEventListener("change", onChange);
  return {
    keep({ title, reason, left, kept, shut, behind = [] }) {
      if (shut) {
        // The page's own alert for a shut road, by the same title (`page-stand.ts`), so the road that opens again takes either one away.
        again = shut;
        standing.set(title, ROAD_ALERT);
        wiki.addTiddler(new Tiddler({ title: ROAD_ALERT, tags: ["$:/tags/Alert"], component: "lararium", modified: new Date(), reason, wiki: title,
          text: `The road to ''<$text text={{!!wiki}}/>'' stays shut (<$text text={{!!reason}}/>). What you changed since still stands in this page and has not reached the house. Your next edit asks again too.\n\n<$button><$action-setfield $tiddler="${ROAD_ALERT}" again="yes"/>Try again</$button>` }));
        return;
      }
      if (kept) { settle(title); return; }
      if (!wiki.tiddlerExists(title)) return;   // gone all the same: another hand took it or hid it
      settle(title);
      const act = left === "kapae" ? "hidden" : left ? "deleted" : "saved", at = left ? refusedDeleteAlertTitle(title) : refusedWordsAlertTitle(title);
      standing.set(title, at);
      wiki.addTiddler(new Tiddler({ title: at, tags: ["$:/tags/Alert"], component: `Not ${act}`, modified: new Date(), reason, why: WHY[reason] ?? reason, "refused-title": title, ...(behind.length ? { behind: tw5List(behind) } : {}),
        text: `<$link to={{!!refused-title}}><$text text={{!!refused-title}}/></$link> was not ${act}: <$text text={{!!why}}/>.${left ? "" : " What you typed still stands in this page, and has not reached the house."}${behind.length ? HELD_BACK : ""}` }));
    },
    stop() { wiki.removeEventListener("change", onChange); },
  };
}
