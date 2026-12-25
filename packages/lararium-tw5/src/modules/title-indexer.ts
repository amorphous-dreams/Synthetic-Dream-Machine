/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/title-indexer
type: application/javascript
module-type: indexer
\*/
/**
 * title-indexer: A PREFIX READS ONLY THE TITLES IT NAMES. TiddlyWiki indexes tags and field values and hands each iterator a
 * lookup (`each.byTag`, `each.byField`); this indexer hands each a `byPrefix` beside them, and the `prefix` operator
 * (`../filters/prefix.ts`) asks it. Without one, every prefix read walks the whole wiki.
 *
 * The titles stand sorted from the first lookup on. A write that adds or removes no title leaves them as they stand.
 */
import type { TW5Indexer, TW5Wiki } from "../types/tiddlywiki.js";

type Iterator = "each" | "eachShadow" | "eachTiddlerPlusShadows" | "eachShadowPlusTiddlers";

export class TitleIndexer implements TW5Indexer {
  private titles: string[] | null = null;
  constructor(private readonly wiki: TW5Wiki) {}

  init(): void {
    const own = (title: string): boolean => this.wiki.tiddlerExists(title), shadow = (title: string): boolean => this.wiki.isShadowTiddler(title);
    const lay = (iterator: Iterator, first: (title: string) => boolean, then?: (title: string) => boolean): void => {
      (this.wiki[iterator] as unknown as { byPrefix: (prefix: string) => string[] }).byPrefix = (prefix) => {
        const under = this.under(prefix), led = under.filter(first);
        return then === undefined ? led : [...led, ...under.filter((title) => !first(title) && then(title))];
      };
    };
    lay("each", own);
    lay("eachShadow", shadow);
    lay("eachTiddlerPlusShadows", own, shadow);
    lay("eachShadowPlusTiddlers", shadow, own);
  }

  rebuild(): void { this.titles = null; }

  update({ old, new: now }: Parameters<TW5Indexer["update"]>[0]): void {
    if (this.titles === null || (old.tiddler === undefined) === (now.tiddler === undefined)) return;
    const title = (now.tiddler ?? old.tiddler)!.fields.title, at = this.seat(title);
    if (now.tiddler === undefined) { if (this.titles[at] === title) this.titles.splice(at, 1); }
    else if (this.titles[at] !== title) this.titles.splice(at, 0, title);
  }

  /** The titles that begin with `prefix`, in the order the wiki's own iterators walk. */
  private under(prefix: string): string[] {
    this.titles ??= [...new Set([...this.wiki.allTitles(), ...this.wiki.allShadowTitles()])].sort();
    const from = this.seat(prefix);
    let to = from;
    while (to < this.titles.length && this.titles[to]!.startsWith(prefix)) to++;
    return this.titles.slice(from, to).sort((a, b) => a.localeCompare(b));
  }

  /** Where `title` stands among the sorted titles, or would. */
  private seat(title: string): number {
    let low = 0, high = this.titles!.length;
    while (low < high) { const mid = (low + high) >> 1; if (this.titles![mid]! < title) low = mid + 1; else high = mid; }
    return low;
  }
}
