/**
 * refused-words — WHAT THE HOUSE TURNED DOWN SAYS SO ON THE PAGE. A save the island refuses stays on screen as the person typed it
 * (`glass-port-adaptor.ts`), and a stock TiddlyWiki alert beside it says which tiddler has not reached the house and why. The alert goes
 * once a later save of the title lands, or once the title leaves.
 *
 * A refused delete stands the tiddler back, and its alert names the reason and, where the copy rests beneath, the other act a person has:
 * hide it here. TiddlyWiki renames with a save of the new title and a delete of the old, in one write: refused, the old title
 * stands back and the new one waits on screen.
 *
 * Meme: lar:///ha.ka.ba/kina/a-refused-page-write-takes-the-words
 */
import type { PortLeaveMode } from "@lararium/mesh/record-port";

/** One word from the port on a write the island turned down. */
export interface RefusedWrite { readonly title: string; readonly txId: string; readonly reason: string;
  /** How the write left, where it left: the page's own delete reveals, the hide-here act raises a kāpae. */
  readonly left?: PortLeaveMode;
  /** The title that would have left in the same write and stands, where that one kept these words back. */
  readonly beside?: string;
  /** The house took a later save of a title it had refused. */
  readonly kept?: true;
  /** The island answers every open with a reset, so nothing crosses: `title` names the wiki. */
  readonly shut?: true }

interface WordsWiki {
  tiddlerExists(title: string): boolean;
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
  "record-too-large": "it holds more than one tiddler may, about a million letters; split it into parts",
  "reveal-top-unwritable": "it rests in a layer beneath this wiki's own, which this wiki reads and does not change. To take it off this wiki alone, hide it here",
  "reveal-over-kapae": "another hand hid that one here",
  "title-too-long": "its title runs past 1024 letters, and no house reads one so long; shorten the title",
  "too-many-fields": "it carries more than 256 fields, and no house reads so many; split it into parts",
  "port-malformed": "no house could read it as it stands",
  "receipt-refused": "the house could not store it",
  "face-changed": "the face you wear changed while it was on its way",
};

/** Stand the hand over one page's engine: `keep` takes each word, `stop` lets the wiki go. */
export function standRefusedWords(tw: { readonly wiki: unknown; readonly Tiddler: unknown }): { keep(refused: RefusedWrite): void; stop(): void } {
  const wiki = tw.wiki as WordsWiki;
  const Tiddler = tw.Tiddler as new (...fields: unknown[]) => unknown;
  /** Each title an alert speaks for, and that alert. */
  const standing = new Map<string, string>();
  const settle = (title: string): void => { const alert = standing.get(title); if (standing.delete(title)) wiki.deleteTiddler(alert!); };
  const onChange = (changes: Record<string, unknown>): void => {
    for (const title of [...standing.keys()]) if (Object.hasOwn(changes, title) && !wiki.tiddlerExists(title)) settle(title);
  };
  wiki.addEventListener("change", onChange);
  return {
    keep({ title, reason, left, kept, shut, beside }) {
      if (shut) {
        // The page's own alert for a shut road, by the same title (`page-stand.ts`), so the road that opens again takes either one away.
        wiki.addTiddler(new Tiddler({ title: ROAD_ALERT, tags: ["$:/tags/Alert"], component: "lararium", modified: new Date(), reason, wiki: title,
          text: `The road to ''<$text text={{!!wiki}}/>'' stays shut (<$text text={{!!reason}}/>). What you changed since still stands in this page and has not reached the house.\n\n<$button message="tm-browser-refresh">Reload this page</$button>` }));
        return;
      }
      if (kept) { settle(title); return; }
      if (!wiki.tiddlerExists(title)) return;   // gone all the same: another hand took it or hid it
      settle(title);
      const act = left === "kapae" ? "hidden" : left ? "deleted" : "saved", at = left ? refusedDeleteAlertTitle(title) : refusedWordsAlertTitle(title);
      standing.set(title, at);
      wiki.addTiddler(new Tiddler({ title: at, tags: ["$:/tags/Alert"], component: `Not ${act}`, modified: new Date(), reason, why: `${beside === undefined ? "" : `${beside} would have left with it, and `}${WHY[reason] ?? reason}`, "refused-title": title,
        text: `<$link to={{!!refused-title}}><$text text={{!!refused-title}}/></$link> was not ${act}: <$text text={{!!why}}/>.${left ? "" : " What you typed still stands in this page, and has not reached the house."}` }));
    },
    stop() { wiki.removeEventListener("change", onChange); },
  };
}
