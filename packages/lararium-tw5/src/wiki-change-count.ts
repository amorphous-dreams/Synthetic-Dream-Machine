/**
 * wiki-change-count — THE WIKI'S OWN CHANGE COUNT (lar:///door.stops.rewalking).
 *
 * TiddlyWiki counts changes per title and offers no whole-wiki count, so a reader that derived something over every record (the
 * call routes, the listing, the reach's bag survey) re-derived it each call. Every write, delete and shadow change reaches
 * `enqueueTiddlerEvent` at once (the change event itself dispatches on a later tick), so a wrap there counts each change the
 * moment it lands. A reader keys its derivation on this count and rebuilds only after a change moved it.
 */

interface Holder { n: number }

/** Every method that moves a title's record or its shadow: a write or delete, and the plugin paths that seat shadows without an event. */
const COUNTED = ["enqueueTiddlerEvent", "readPluginInfo", "registerPluginTiddlers", "unregisterPluginTiddlers", "unpackPluginTiddlers"] as const;

const HOLD = Symbol.for("lararium.wiki-change-count");

/** The wiki a reader's view stands over (a view names it as `laresViewBase`); a bare wiki answers itself. */
export function baseWikiOf(wiki: object): object {
  let base = wiki as { laresViewBase?: object };
  while (base.laresViewBase !== undefined) base = base.laresViewBase as { laresViewBase?: object };
  return base;
}

/** The change count of a wiki (or of a view over one); seats the counting wraps on the base wiki on first ask. */
export function changeCountOf(wiki: object): number {
  const seated = baseWikiOf(wiki) as Record<string | symbol, unknown>;
  const held = seated[HOLD] as Holder | undefined;
  if (held !== undefined) return held.n;
  const holder: Holder = { n: 0 };
  for (const name of COUNTED) {
    const original = seated[name];
    if (typeof original !== "function") continue;
    seated[name] = function (this: unknown, ...args: unknown[]) {
      holder.n++;
      try { return (original as (...a: unknown[]) => unknown).apply(this, args); } finally { holder.n++; }
    };
  }
  seated[HOLD] = holder;
  return holder.n;
}
