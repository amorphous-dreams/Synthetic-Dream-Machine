/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/save-takes-sections
type: application/javascript
module-type: startup
\*/
/**
 * save-takes-sections: A RENAME BY THE CHECK MARK TAKES THE SECTIONS ALONG. The navigator hands the page to `th-saving-tiddler` while the
 * root stands under its first name, whether or not the hand ticked the relink box: here every section goes to the new name, and the page's own calls with
 * them. A draft waiting on the page or on a section follows its page, so its check mark lands the words where they show. `sections-follow` then
 * relinks the readers, where the hand asked for that.
 *
 * DAM: no clock, no state. The hook names no wiki, so the draft itself says which store holds it.
 */
import { retitled } from "../ingest-gate.js";
import { retitleSlotsInWiki, type FamilyRenameWiki } from "../place-meme.js";

interface Saved { readonly fields: Readonly<Record<string, unknown>> }
declare const $tw: {
  readonly wiki: FamilyRenameWiki;
  readonly lares?: { readonly wikis?: { list(): ReadonlyArray<{ readonly wiki: FamilyRenameWiki }> } };
  readonly hooks: { addHook(name: "th-saving-tiddler", hear: (next: Saved, draft?: Saved) => Saved): void };
  readonly Tiddler: new (...parts: unknown[]) => Saved;
};

export const name = "lararium-save-takes-sections";
export const after = ["load-modules"];
export const synchronous = true;

export function startup(): void {
  $tw.hooks.addHook("th-saving-tiddler", (next, draft) => {
    const from = String(draft?.fields["draft.of"] ?? "").trim(), to = String(next.fields["title"] ?? "");
    if (!from.startsWith("lar:") || !to.startsWith("lar:") || from === to || from.includes("#")) return next;
    const wiki = [$tw.wiki, ...($tw.lares?.wikis?.list() ?? []).map((one) => one.wiki)].find((one) => one.getTiddler(String(draft!.fields["title"])) === draft);
    if (!wiki?.getTiddler(from)) return next;
    const moved = new Map(retitleSlotsInWiki(wiki, from, to).map((title) => [from + title.slice(to.length), title]));
    moved.set(from, to);
    for (const title of wiki.allTitles()) {
      const fields = (wiki.getTiddler(title) as Saved | undefined)?.fields, page = moved.get(String(fields?.["draft.of"] ?? ""));
      if (fields === undefined || page === undefined || title === draft!.fields["title"]) continue;
      wiki.addTiddler({ ...fields, "draft.of": page, ...(fields["draft.title"] === fields["draft.of"] ? { "draft.title": page } : {}) });
    }
    return new $tw.Tiddler(retitled({ ...next.fields, title: from }, to));
  });
}
