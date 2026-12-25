/**
 * refused-words — A REFUSED SAVE KEEPS THE PERSON'S WORDS. The island turns a page's write down, and the port adaptor lands the
 * version that stands over the one on screen. The words it takes off the screen come back here as TiddlyWiki's own draft of
 * that tiddler, open in the story where the tiddler stood, beside a stock alert that says which tiddler and why. The alert goes
 * once its draft goes: saved again, or thrown away by the person.
 *
 * The draft leaves for the island as any draft does. Where the island refuses the draft too, the adaptor leaves it on screen
 * (`glass-port-adaptor.ts`), so the words rest in this page alone and the alert stands.
 *
 * A REFUSED DELETE SAYS WHY TOO. The adaptor stands the tiddler back, and a stock alert names the reason and, where the copy rests
 * beneath, the other act a person has: hide it here. The alert goes once the title does.
 *
 * A RENAME COMES BACK WHOLE. TiddlyWiki renames with a save of the new title and a delete of the old, two writes the island answers
 * apart. Where it refuses either, this hand undoes the other: one title stands, and the words wait in a draft that holds the new name.
 *
 * No undo raises a title another hand took: the old title stands again only where this page's own delete took it.
 *
 * Meme: lar:///ha.ka.ba/kina/a-refused-page-write-takes-the-words
 */
import type { PortLeaveMode } from "@lararium/mesh/record-port";

/** One refused write: the fields it took off the screen, where it took any. */
export interface RefusedWrite { readonly title: string; readonly txId: string; readonly reason: string; readonly words?: Readonly<Record<string, string>>;
  /** How the write left, where it left: the page's own delete reveals, the hide-here act raises a kāpae. */
  readonly left?: PortLeaveMode;
  /** The island answers every open with a reset, so nothing crosses: `title` names the wiki. */
  readonly shut?: true;
  /** Take back a delete this page sent beside the refused save (`glass-port-adaptor.ts`): it never raises a title another hand took. */
  readonly giveBack?: (title: string, tiddler: unknown) => void }

interface Tiddler { readonly fields: Record<string, unknown> }
interface WordsWiki {
  getTiddler(title: string): Tiddler | undefined;
  tiddlerExists(title: string): boolean;
  getTiddlerText(title: string, otherwise?: string): string | undefined;
  relinkTiddler(from: string, to: string): void;
  getTiddlerList(title: string): string[];
  addTiddler(tiddler: unknown): void;
  deleteTiddler(title: string): void;
  generateDraftTitle(title: string): string;
  addEventListener(type: "change", listener: (changes: Record<string, unknown>) => void): void;
  removeEventListener(type: "change", listener: (changes: Record<string, unknown>) => void): void;
}
interface Hooks { addHook(name: string, hand: unknown): void; removeHook(name: string, hand: unknown): void }
/** One rename the page made: the title it took, what stood at each title before, and whether TiddlyWiki turned the references. */
interface Rename { readonly to: string; readonly was: Tiddler; readonly prior: Tiddler | undefined; readonly relinked: boolean; heard: number }
const STORY = "$:/StoryList";
export const ROAD_ALERT = "$:/temp/lares/alert/page/port";
export const refusedWordsAlertTitle = (draft: string): string => `$:/temp/lares/alert/refused-words/${draft}`;
export const refusedDeleteAlertTitle = (title: string): string => `$:/temp/lares/alert/refused-delete/${title}`;

/** The refusal in a person's words; a reason with none here speaks its own name. */
const WHY: Readonly<Record<string, string>> = {
  "stale-basis": "it changed somewhere else after you opened it",
  "edits-not-granted": "the face you wear may read this wiki and not write in it",
  "bag-not-granted": "the face you wear may not write where this one rests",
  "kahu-reach": "the face you wear may not write where this one rests",
  "record-too-large": "it holds more than one tiddler may, about a million letters; split it into parts",
  "reveal-top-unwritable": "it rests in a layer beneath this wiki's own, which this wiki reads and does not change. To take it off this wiki alone, hide it here",
  "title-too-long": "its title runs past 1024 letters, and no house reads one so long; shorten the title",
  "too-many-fields": "it carries more than 256 fields, and no house reads so many; split it into parts",
  "port-malformed": "no house could read it as it stands",
  "reveal-layer-unnamed": "more than one layer of this wiki holds it, and this page had not yet read which copy it shows; it reads it now, so try again",
  "face-changed": "the face you wear changed while it was on its way",
};

/** Stand the hand over one page's engine: `keep` takes each refusal, `stop` lets the wiki go. */
export function standRefusedWords(tw: { readonly wiki: unknown; readonly Tiddler: unknown; readonly hooks?: unknown }): { keep(refused: RefusedWrite): void; stop(): void } {
  const wiki = tw.wiki as WordsWiki, hooks = tw.hooks as Hooks | undefined;
  const Tiddler = tw.Tiddler as new (...fields: unknown[]) => unknown;
  /** Each title an alert speaks for (a draft this hand stood, or a tiddler a refused delete left standing), and that alert. */
  const standing = new Map<string, string>();
  /** The page's renames by their old title. One goes once its old title stands again, by whatever hand. */
  const renames = new Map<string, Rename>();
  const onChange = (changes: Record<string, unknown>): void => {
    for (const [title, alert] of standing) if (Object.hasOwn(changes, title) && !wiki.getTiddler(title)) { standing.delete(title); wiki.deleteTiddler(alert); }
    for (const [from, rename] of renames) {
      if (Object.hasOwn(changes, rename.to)) rename.heard++;
      if (Object.hasOwn(changes, from) && wiki.tiddlerExists(from)) renames.delete(from);
    }
  };
  wiki.addEventListener("change", onChange);
  // TiddlyWiki calls each hook before it touches the store, so both titles still read as they stood.
  const note = (from: unknown, to: unknown, relinked: boolean): void => {
    if (typeof from !== "string" || typeof to !== "string" || from === to || !wiki.tiddlerExists(from)) return;
    renames.set(from, { to, was: wiki.getTiddler(from)!, prior: wiki.tiddlerExists(to) ? wiki.getTiddler(to) : undefined, relinked, heard: 0 });
  };
  const onSaving = <T extends Tiddler>(next: T, draft: Tiddler): T => {
    note(draft.fields["draft.of"], next.fields["title"], wiki.getTiddlerText("$:/config/RelinkOnRename", "no")!.trim().toLowerCase() === "yes");
    return next;
  };
  const onRenaming = <T extends Tiddler>(next: T, old: Tiddler | undefined): T => { note(old?.fields["title"], next.fields["title"], true); return next; };
  hooks?.addHook("th-saving-tiddler", onSaving);
  hooks?.addHook("th-renaming-tiddler", onRenaming);
  /** `subject` names the title whose leaving takes the alert along. */
  const alert = (at: string, subject: string, component: string, reason: string, fields: Record<string, unknown>, text: string): void => {
    standing.set(subject, at);
    wiki.addTiddler(new Tiddler({ title: at, tags: ["$:/tags/Alert"], component, modified: new Date(), reason, why: WHY[reason] ?? reason, ...fields, text }));
  };
  /** The words as TiddlyWiki's own draft of `of`, in the story where `shown` stood. */
  const standDraft = (fields: Readonly<Record<string, unknown>>, of: string, shown: string, name: string = shown): string => {
    const draft = wiki.generateDraftTitle(of);
    wiki.addTiddler(new Tiddler({ ...fields, title: draft, "draft.of": of, "draft.title": name }));
    const story = wiki.getTiddlerList(STORY);
    if (story.includes(shown)) wiki.addTiddler(new Tiddler(wiki.getTiddler(STORY), { title: STORY, list: story.map((t) => (t === shown ? draft : t)) }));
    return draft;
  };
  /** The rename this refusal broke, by its old title. A save counts only while the renamed words stand as the rename wrote them. */
  const brokenBy = ({ title, left, words }: RefusedWrite): string | undefined => {
    if (left) { const rename = renames.get(title); return left === "reveal" && rename && wiki.tiddlerExists(rename.to) ? title : undefined; }
    return words && [...renames].find(([, rename]) => rename.to === title && rename.heard <= 1)?.[0];
  };
  return {
    keep(refused) {
      const { title, reason, words, left } = refused;
      if (refused.shut) {
        // The page's own alert for a shut road, by the same title (`page-stand.ts`), so the road that opens again takes either one away.
        wiki.addTiddler(new Tiddler({ title: ROAD_ALERT, tags: ["$:/tags/Alert"], component: "lararium", modified: new Date(), reason, wiki: title,
          text: `The road to ''<$text text={{!!wiki}}/>'' stays shut (<$text text={{!!reason}}/>). What you changed since still stands in this page and has not reached the house.\n\n<$button message="tm-browser-refresh">Reload this page</$button>` }));
        return;
      }
      if (left && !wiki.tiddlerExists(title)) return;   // gone all the same: another hand took it or hid it
      const from = brokenBy(refused);
      if (from !== undefined) {
        const { to, was, prior, relinked } = renames.get(from)!;
        renames.delete(from);
        const draft = standDraft(words ?? wiki.getTiddler(to)!.fields, from, to);
        if (relinked && !prior) wiki.relinkTiddler(to, from);
        if (!left) refused.giveBack?.(from, was);   // the refusal already stood the new title back
        else if (prior) wiki.addTiddler(prior); else wiki.deleteTiddler(to);
        alert(refusedWordsAlertTitle(draft), draft, "Not renamed", reason, { "refused-title": from, "refused-name": to, "refused-draft": draft },
          `<$text text={{!!refused-title}}/> was not renamed to <$text text={{!!refused-name}}/>: <$text text={{!!why}}/>. Your words rest in <$link to={{!!refused-draft}}><$text text={{!!refused-draft}}/></$link>.`);
      } else if (left) {
        const act = left === "kapae" ? "hidden" : "deleted";
        alert(refusedDeleteAlertTitle(title), title, `Not ${act}`, reason, { "refused-title": title }, `<$text text={{!!refused-title}}/> was not ${act}: <$text text={{!!why}}/>.`);
      } else if (words) {
        // Words that stood as a draft stay one of the same tiddler, beside the copy that now shows under the draft's own title.
        const of = words["draft.of"], draft = of ? standDraft(words, of, title, words["draft.title"]) : standDraft(words, title, title);
        alert(refusedWordsAlertTitle(draft), draft, "Not saved", reason, { "refused-title": title, "refused-draft": draft },
          `<$text text={{!!refused-title}}/> was not saved: <$text text={{!!why}}/>. Your words rest in <$link to={{!!refused-draft}}><$text text={{!!refused-draft}}/></$link>.`);
      }
    },
    stop() {
      wiki.removeEventListener("change", onChange);
      hooks?.removeHook("th-saving-tiddler", onSaving);
      hooks?.removeHook("th-renaming-tiddler", onRenaming);
    },
  };
}
