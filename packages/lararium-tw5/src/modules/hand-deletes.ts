/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/hand-deletes
type: application/javascript
module-type: startup
\*/
/**
 * hand-deletes: EVERY DELETE A PERSON PRESSES SPEAKS ONE HOOK. TiddlyWiki names the toolbar's delete at `th-deleting-tiddler`, while a
 * button that carries `$action-deletetiddler` drops its pages unsaid. Both press for one thing, so the widget names each page at the same
 * hook first. The shore hears it there and lets go of that one copy; a page that house code drops stays unnamed and stays hidden.
 */
interface Acting { readonly wiki: { filterTiddlers(filter: string, widget: unknown): string[]; getTiddler(title: string): unknown }; readonly actionFilter?: string; readonly actionTiddler?: string }
declare const $tw: { readonly hooks: { invokeHook(name: "th-deleting-tiddler", tiddler: unknown): unknown } };
declare function require(name: string): Record<string, { prototype: { invokeAction(this: Acting, ...from: unknown[]): boolean } }>;

export const name = "lararium-hand-deletes";
export const after = ["load-modules"];
export const synchronous = true;

export function startup(): void {
  const widget = require("$:/core/modules/widgets/action-deletetiddler.js")["action-deletetiddler"]!.prototype, deletes = widget.invokeAction;
  widget.invokeAction = function (...from) {
    for (const title of [...(this.actionFilter ? this.wiki.filterTiddlers(this.actionFilter, this) : []), ...(this.actionTiddler ? [this.actionTiddler] : [])]) {
      const tiddler = this.wiki.getTiddler(title);
      if (tiddler) $tw.hooks.invokeHook("th-deleting-tiddler", tiddler);
    }
    return deletes.apply(this, from);
  };
}
