/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/save-keeps-its-body
type: application/javascript
module-type: startup
\*/
/**
 * save-keeps-its-body: A PAGE NAMED BY HASH STAYS SO WHERE NOBODY CHANGED ITS WORDS. Its draft holds the whole text for the box
 * (`draft-takes-words.ts`). A person who changes a tag, a field or the title and presses the check mark saves the very text the page names,
 * so the page keeps its hash and no second copy of the text enters the record.
 *
 * It hears the save before `save-cuts-sections`, which would cut a page nobody typed in.
 *
 * DAM: no clock, no state. The hook names no wiki, so the draft itself says which store holds it.
 */
import { HANDLE_ONLY_FIELDS } from "@lararium/mesh/content-handle";
import { bodyCid } from "../bodies-by-cid.js";
import { cidOfWords } from "../draft-takes-words.js";

type Fields = Readonly<Record<string, unknown>>;
interface Saved { readonly fields: Fields }
interface Store { getTiddler(title: string): Saved | undefined }

declare const $tw: {
  readonly wiki: Store;
  readonly lares?: { readonly wikis?: { list(): ReadonlyArray<{ readonly wiki: Store }> } };
  readonly hooks: { addHook(name: "th-saving-tiddler", hear: (next: Saved, draft?: Saved) => Saved): void };
  readonly Tiddler: new (...parts: unknown[]) => Saved;
};

export const name = "lararium-save-keeps-its-body";
export const after = ["load-modules"];
export const before = ["lararium-save-cuts-sections"];
export const synchronous = true;

export function startup(): void {
  $tw.hooks.addHook("th-saving-tiddler", (next, draft) => {
    const text = next.fields["text"], of = draft?.fields["draft.of"];
    if (typeof text !== "string" || text === "" || typeof of !== "string") return next;
    const wiki = [$tw.wiki, ...($tw.lares?.wikis?.list() ?? []).map((one) => one.wiki)].find((one) => one.getTiddler(String(draft!.fields["title"])) === draft) ?? $tw.wiki;
    const page = wiki.getTiddler(of)?.fields, cid = page ? bodyCid(page) : null;
    if (cid === null || cidOfWords(text) !== cid) return next;
    return new $tw.Tiddler(next, Object.fromEntries([...HANDLE_ONLY_FIELDS, "size"].map((name) => [name, page![name]])), { text: undefined });
  });
}
