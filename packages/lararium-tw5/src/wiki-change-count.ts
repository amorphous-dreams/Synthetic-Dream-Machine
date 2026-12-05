/**
 * wiki-change-count — THE WIKI'S OWN CHANGE COUNT (lar:///door.stops.rewalking).
 *
 * TiddlyWiki counts changes per title and offers no whole-wiki count, so a reader that derived something over every record (the
 * call routes, the listing, the reach's bag survey) re-derived it each call. Every write, delete and shadow change reaches
 * `enqueueTiddlerEvent` at once (the change event itself dispatches on a later tick), so a wrap there counts each change the
 * moment it lands. A reader keys its derivation on this count and rebuilds only after a change moved it.
 */

interface CountableWiki { enqueueTiddlerEvent?(title: string, isDeleted?: boolean): void }
interface Holder { n: number }

const HOLD = Symbol.for("lararium.wiki-change-count");

/** The wiki a reader's view stands over (a view names it as `laresViewBase`); a bare wiki answers itself. */
export function baseWikiOf(wiki: object): object {
  let base = wiki as { laresViewBase?: object };
  while (base.laresViewBase !== undefined) base = base.laresViewBase as { laresViewBase?: object };
  return base;
}

/** The change count of a wiki (or of a view over one); seats the counting wrap on the base wiki on first ask. */
export function changeCountOf(wiki: object): number {
  const seated = baseWikiOf(wiki) as CountableWiki & { [HOLD]?: Holder };
  const held = seated[HOLD];
  if (held !== undefined) return held.n;
  const holder: Holder = { n: 0 };
  const enqueue = seated.enqueueTiddlerEvent;
  if (typeof enqueue === "function") {
    seated.enqueueTiddlerEvent = function (this: unknown, ...args: [string, boolean?]) {
      holder.n++;
      return enqueue.apply(this, args);
    };
  }
  seated[HOLD] = holder;
  return holder.n;
}
