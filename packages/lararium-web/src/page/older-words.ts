/**
 * older-words — WHAT AN OLDER PAGE LEFT UNSENT IN THIS BROWSER LANDS AS DRAFTS. No page writes here any more.
 *
 * An older page kept each save the house had not answered in `localStorage`, one entry per title:
 * `lares:unsent:<tab>:<wiki>:<title>`, with `@<face>` ahead of the wiki where a worn face stood. The page that stands now turns
 * each entry of its own face into a TiddlyWiki draft of the page it changed, says so in one notice, and takes the entry away
 * only once the draft rests. A delete, and an entry whose words the older page could not keep, leave no words to draft: the
 * notice names them.
 *
 * WHAT STAYS WHERE IT RESTS: another face's entries (the faces pane counts them), those of a tab that still lives, one no hand
 * here can read, and a face's own words for its other wikis while its page stands on the shared herm.
 */
import { documentTabClaim, tabLockName } from "./tab-name.js";

const PREFIX = "lares:unsent:", ORDINAL = "lares:unsent-face:", TAKE_LOCK = "lares:unsent-take";
type Store = Pick<Storage, "getItem" | "removeItem" | "key" | "length">;
interface Left { readonly key: string; readonly tab: string; readonly face: string; readonly wiki: string; readonly title: string }

/** An encoded face or wiki word holds no colon and no `@`, so the `@` segment reads as a face alone. */
const leftOf = (key: string): Left | null => {
  const read = /^lares:unsent:([^:]*):(?:@([^:]*):)?([^:]*):([\s\S]*)$/.exec(key);
  try { return read && { key, tab: read[1]!, face: decodeURIComponent(read[2] ?? ""), wiki: decodeURIComponent(read[3]!), title: read[4]! }; } catch { return null; }
};
const all = (local: Store): Left[] => Array.from({ length: local.length }, (_, i) => local.key(i) ?? "").filter((key) => key.startsWith(PREFIX)).flatMap((key) => leftOf(key) ?? []);
/** One entry's words: null where no hand can read it. */
const wordsOf = (text: string | null): { fields: Record<string, string>; gone: boolean; lost: boolean } | null => {
  try {
    const read = JSON.parse(text ?? "null") as { fields?: unknown; tombstone?: unknown; lost?: unknown } | null;
    if (!read || typeof read.fields !== "object" || read.fields === null || Object.values(read.fields).some((value) => typeof value !== "string")) return null;
    return { fields: read.fields as Record<string, string>, gone: read.tombstone === true, lost: read.lost !== undefined };
  } catch { return null; }
};

/** How many entries wait for each face this page does not wear, by the ordinal an older page noted; null where none did. */
export function wordsWaiting(face: string | null, store: () => Store = () => localStorage): { readonly h: number | null; readonly n: number }[] {
  try {
    const local = store(), counts = new Map<string, number>();
    for (const at of all(local)) if (at.face !== (face ?? "")) counts.set(at.face, (counts.get(at.face) ?? 0) + 1);
    return [...counts].map(([of, n]) => { const h = of === "" ? null : local.getItem(`${ORDINAL}${encodeURIComponent(of)}`); return { h: h === null ? null : Number(h), n }; });
  } catch { return []; }
}

export interface OlderWordsPage {
  /** The page's engine. */
  readonly tw: { readonly wiki: any; readonly Tiddler: new (...fields: unknown[]) => unknown };
  /** The wiki the page stands in, and the shared one every face reads. */
  readonly here: string;
  readonly shared: string;
  readonly face: string | null;
  /** A page of another wiki, at its address. */
  readonly address: (wiki: string, title: string) => string;
  /** True once these titles rest. */
  readonly rested: (titles: readonly string[]) => Promise<boolean>;
  /** Say one notice to the person. */
  readonly say: (wikitext: string) => void;
}
export interface OlderWordsStore {
  /** This tab's own name: its last page ended, so what that page left lands too. */
  readonly mine: () => Promise<string>;
  readonly local: () => Store;
  readonly locks: { request(name: string, act: () => Promise<void>): Promise<unknown>; query(): Promise<{ held?: ReadonlyArray<{ name?: string }>; pending?: ReadonlyArray<{ name?: string }> }> } | undefined;
}
const ambient: OlderWordsStore = { mine: async () => (await documentTabClaim()).name, local: () => localStorage, locks: typeof navigator === "undefined" ? undefined : navigator.locks as unknown as OlderWordsStore["locks"] };

/** Land what older pages left for this page's face. One tab lands at a time; a browser that withholds the store left nothing. */
export async function landOlderWords(page: OlderWordsPage, { local: store, locks, mine }: OlderWordsStore = ambient): Promise<void> {
  let local: Store;
  try { local = store(); if (all(local).length === 0) return; } catch { return; }
  const { wiki, Tiddler } = page.tw, worn = page.face ?? "";
  const land = async (): Promise<void> => {
    const said = await locks?.query(), living = new Set([...(said?.held ?? []), ...(said?.pending ?? [])].map(({ name }) => name)), own = await mine();
    const drafted: string[] = [], unworded: string[] = [], ends: { key: string; draft?: string }[] = [];
    for (const { key, tab, face, wiki: of, title } of all(local)) {
      if (face !== worn || (tab !== own && living.has(tabLockName(tab))) || (worn !== "" && page.here === page.shared && of !== page.here)) continue;
      const words = wordsOf(local.getItem(key));
      if (words === null) continue;
      const target = of === page.here ? title : page.address(of, title);
      if (words.gone || words.lost) { unworded.push(`<$text text=${quoted(target)}/> (${words.gone ? "a delete" : "its words did not fit in this browser"})`); ends.push({ key }); continue; }
      const same = (title: string): boolean => Object.entries(words.fields).every(([name, value]) => name === "title" || (wiki.getTiddler(title)?.getFieldString(name) ?? "") === value);
      // The house took these words after all, and its answer went astray.
      if (of === page.here && wiki.tiddlerExists(title) && same(title)) { ends.push({ key }); continue; }
      // A load that ended before the entry left finds its own draft again.
      const standing = (wiki.filterTiddlers(`[all[tiddlers]has[draft.of]]`) as string[]).find((draft) => wiki.getTiddler(draft).fields["draft.of"] === target && same(draft));
      const draft = standing ?? wiki.generateDraftTitle(target) as string;
      if (standing === undefined) wiki.addTiddler(new Tiddler({ ...words.fields, title: draft, "draft.of": target, "draft.title": target }));
      drafted.push(draft); ends.push({ key, draft });
    }
    if (drafted.length + unworded.length > 0) page.say([
      ...(drafted.length ? [`An earlier version of this page left ${drafted.length === 1 ? "a change" : `${drafted.length} changes`} it never sent. The words rest here as drafts, for you to save or discard: ${drafted.map((title) => `<$link to=${quoted(title)}><$text text=${quoted(title)}/></$link>`).join(", ")}.`] : []),
      ...(unworded.length ? [`It also left these, and no words of them stand in this browser: ${unworded.join(", ")}.`] : []),
    ].join("\n\n"));
    for (const { key, draft } of ends) if (draft === undefined || await page.rested([draft])) local.removeItem(key);
  };
  await (locks ? locks.request(TAKE_LOCK, land) : land());
}
/** One attribute value: wikitext reads no escape inside quotes, so the title picks marks it does not hold. */
const quoted = (title: string): string => { const mark = !title.includes('"') ? '"' : !title.includes("'") ? "'" : '"""'; return `${mark}${title}${mark}`; };
