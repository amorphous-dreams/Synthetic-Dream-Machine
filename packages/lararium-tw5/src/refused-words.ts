/**
 * refused-words — A REFUSED SAVE KEEPS THE PERSON'S WORDS. The island turns a page's write down, and the port adaptor lands the
 * version that stands over the one on screen. The words it takes off the screen come back here as TiddlyWiki's own draft of
 * that tiddler, open in the story where the tiddler stood, beside a stock alert that says which tiddler and why. The alert goes
 * once its draft goes: saved again, or thrown away by the person.
 *
 * The draft leaves for the island as any draft does. Where the island refuses the draft too, the adaptor leaves it on screen
 * (`glass-port-adaptor.ts`), so the words rest in this page alone and the alert stands.
 *
 * Meme: lar:///ha.ka.ba/kina/a-refused-page-write-takes-the-words
 */
/** One refused write: the fields it took off the screen, where it took any. */
export interface RefusedWrite { readonly title: string; readonly txId: string; readonly reason: string; readonly words?: Readonly<Record<string, string>> }

interface Tiddler { readonly fields: Record<string, unknown> }
interface WordsWiki {
  getTiddler(title: string): Tiddler | undefined;
  getTiddlerList(title: string): string[];
  addTiddler(tiddler: unknown): void;
  deleteTiddler(title: string): void;
  generateDraftTitle(title: string): string;
  addEventListener(type: "change", listener: (changes: Record<string, unknown>) => void): void;
  removeEventListener(type: "change", listener: (changes: Record<string, unknown>) => void): void;
}
const STORY = "$:/StoryList";
export const refusedWordsAlertTitle = (draft: string): string => `$:/temp/lares/alert/refused-words/${draft}`;

/** The refusal in a person's words; a reason with none here speaks its own name. */
const WHY: Readonly<Record<string, string>> = {
  "stale-basis": "it changed somewhere else after you opened it",
  "edits-not-granted": "the face you wear may read this wiki and not write in it",
  "bag-not-granted": "the face you wear may not write where this one rests",
  "kahu-reach": "the face you wear may not write where this one rests",
  "record-too-large": "it holds more than one tiddler may, about a million letters; split it into parts",
  "face-changed": "the face you wear changed while it was on its way",
};

/** Stand the hand over one mirror's engine: `keep` takes each refusal, `stop` lets the wiki go. */
export function standRefusedWords(tw: { readonly wiki: unknown; readonly Tiddler: unknown }): { keep(refused: RefusedWrite): void; stop(): void } {
  const wiki = tw.wiki as WordsWiki;
  const Tiddler = tw.Tiddler as new (...fields: unknown[]) => unknown;
  /** Each draft this hand stood, by title, and its alert. */
  const standing = new Map<string, string>();
  const onChange = (changes: Record<string, unknown>): void => {
    for (const [draft, alert] of standing) if (Object.hasOwn(changes, draft) && !wiki.getTiddler(draft)) { standing.delete(draft); wiki.deleteTiddler(alert); }
  };
  wiki.addEventListener("change", onChange);
  return {
    keep({ title, reason, words }) {
      if (!words) return;
      const draft = wiki.generateDraftTitle(title);
      wiki.addTiddler(new Tiddler({ ...words, title: draft, "draft.of": title, "draft.title": title }));
      const story = wiki.getTiddlerList(STORY);
      if (story.includes(title)) wiki.addTiddler(new Tiddler(wiki.getTiddler(STORY), { title: STORY, list: story.map((t) => (t === title ? draft : t)) }));
      const alert = refusedWordsAlertTitle(draft);
      standing.set(draft, alert);
      wiki.addTiddler(new Tiddler({ title: alert, tags: ["$:/tags/Alert"], component: "Not saved", modified: new Date(), "refused-title": title, "refused-draft": draft, reason, why: WHY[reason] ?? reason,
        text: `<$text text={{!!refused-title}}/> was not saved: <$text text={{!!why}}/>. Your words rest in <$link to={{!!refused-draft}}><$text text={{!!refused-draft}}/></$link>.` }));
    },
    stop() { wiki.removeEventListener("change", onChange); },
  };
}
