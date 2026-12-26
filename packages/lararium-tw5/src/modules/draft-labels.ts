/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/draft-labels
type: application/javascript
module-type: startup
\*/
/**
 * draft-labels: WHAT A DRAFT SAYS ABOUT TWO VERSIONS LEAVES WITH THE DRAFT. The house marks a parallel draft with `lar-conflict-*` fields (who
 * wrote it, which fields differ, why the house turned it down). TiddlyWiki's save copies every field but its own two, and hands the page
 * to `th-saving-tiddler` first, so one hook drops the marks before the page lands, in every wiki the page holds.
 */
interface Saved { readonly fields: Readonly<Record<string, unknown>> }
declare const $tw: { readonly hooks: { addHook(name: "th-saving-tiddler", hear: (next: Saved) => Saved): void }; readonly Tiddler: new (...parts: unknown[]) => Saved };

export const name = "lararium-draft-labels";
export const after = ["load-modules"];
export const synchronous = true;

export function startup(): void {
  $tw.hooks.addHook("th-saving-tiddler", (next) => {
    const marks = Object.keys(next.fields).filter((field) => field.startsWith("lar-conflict-"));
    return marks.length === 0 ? next : new $tw.Tiddler(next, Object.fromEntries(marks.map((field) => [field, undefined])));
  });
}
