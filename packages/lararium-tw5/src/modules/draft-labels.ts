/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/draft-labels
type: application/javascript
module-type: startup
\*/
/**
 * draft-labels: WHAT A DRAFT SAYS ABOUT TWO VERSIONS LEAVES WITH THE DRAFT. The house marks a parallel draft with `lar-conflict-*` fields (who
 * wrote it, which fields differ, why the house turned it down). TiddlyWiki's save copies every field but its own two, and hands the page
 * to `th-saving-tiddler` first, so one hook drops the marks before the page lands, in every wiki the page holds.
 *
 * A WAITING VERSION NEVER ANSWERS AS THE HAND'S OWN DRAFT. TiddlyWiki's pencil asks `findDraft` for a page's draft and opens the one it
 * hears, so another hand's version would open as if the page itself did, and the check mark would put it over the page unasked. Here
 * `findDraft` passes over every draft that carries a mark: a writer's (`lar-conflict-actor`), or the words' own (`lar-conflict-words`), which
 * a copy kept by an accept carries alone. The badge and the notice open those by name.
 *
 * NOR DOES THE COPY A SAVE KEEPS OF ITS WORDS until another wiki answers (`far-writes.ts`): the save takes it away, so no hand should stand in it.
 *
 * NOR DOES ANOTHER PERSON'S DRAFT. Every member of a shared wiki sees the drafts that rest beside its pages, and a draft's title names whose
 * it is by key. The pencil opens this face's own, or one that names nobody.
 */
import { drafterOf } from "@lararium/mesh/draft-title";

interface Saved { readonly fields: Readonly<Record<string, unknown>> }
interface Drafts { each(see: (tiddler: Saved, title: string) => void): void; findDraft(target: string): string | undefined; getTiddlerText(title: string): string | undefined; underWay?(title: string): boolean }
declare const $tw: { readonly Wiki: { readonly prototype: Drafts }; readonly hooks: { addHook(name: "th-saving-tiddler", hear: (next: Saved) => Saved): void }; readonly Tiddler: new (...parts: unknown[]) => Saved };

export const name = "lararium-draft-labels";
export const after = ["load-modules"];
export const synchronous = true;

export function startup(): void {
  $tw.Wiki.prototype.findDraft = function (target) {
    const me = this.getTiddlerText("$:/status/UserName");
    let own: string | undefined;
    this.each(({ fields }, title) => { if (fields["draft.title"] && fields["draft.of"] === target && !fields["lar-conflict-actor"] && !fields["lar-conflict-words"] && !this.underWay?.(title) && [null, me].includes(drafterOf(title))) own = title; });
    return own;
  };
  $tw.hooks.addHook("th-saving-tiddler", (next) => {
    const marks = Object.keys(next.fields).filter((field) => field.startsWith("lar-conflict-"));
    return marks.length === 0 ? next : new $tw.Tiddler(next, Object.fromEntries(marks.map((field) => [field, undefined])));
  });
}
