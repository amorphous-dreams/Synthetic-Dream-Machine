/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/said-words
type: application/javascript
module-type: startup
\*/
/**
 * said-words: WORDS ONCE SAID STAY AS SAID. TiddlyWiki hands every record a rename rewrites to `th-relinking-tiddler` and saves what
 * comes back, from the core's relinker and Relink's alike, so one hook holds the law for a page, a door and a file. A record
 * `$:/config/lares/rename/said` names (a session summary, an ah, a msg, a cast) keeps its text, and the forwarder answers the old
 * name there. Its tags and lists still follow, since they file it.
 */
interface Said { readonly fields: Readonly<Record<string, unknown>>; hasField(name: string): boolean; isEqual(other: Said, exclude?: readonly string[]): boolean }
interface Engine {
  readonly hooks: { addHook(name: "th-relinking-tiddler", hear: (next: Said, held: Said) => Said): void };
  readonly Tiddler: new (...parts: unknown[]) => Said;
  readonly wiki: { getTiddlerText(title: string, fallback: string): string; filterTiddlers(filter: string, widget: undefined, source: unknown): string[]; makeTiddlerIterator(titles: string[]): unknown };
}
declare const $tw: Engine;

const SAID = "$:/config/lares/rename/said";

export const name = "lararium-said-words";
export const after = ["load-modules"];
export const synchronous = true;

export function startup(): void {
  $tw.hooks.addHook("th-relinking-tiddler", (next, held) => {
    if (next.fields["text"] === held.fields["text"]) return next;
    const filter = $tw.wiki.getTiddlerText(SAID, "").trim();
    if (filter === "" || $tw.wiki.filterTiddlers(filter, undefined, $tw.wiki.makeTiddlerIterator([String(held.fields["title"])])).length === 0) return next;
    const kept = new $tw.Tiddler(next, { text: held.fields["text"] });
    return kept.isEqual(held, ["modified", "modifier"]) ? held : kept;
  });
}
