/**
 * wiki-changes — HEAR EACH CHANGE A WIKI TAKES (lar:///door.stops.rewalking).
 *
 * TiddlyWiki's own change event dispatches on a later tick, too late for a reader that derived something over every record (the
 * call routes, the listing, the reach's bag survey). Every write, delete and shadow change reaches `enqueueTiddlerEvent` at once, so
 * a wrap there tells each heeder which title moved the moment it lands, and the heeder mends only what leaned on it.
 */

type Heed = (title: string | null) => void;

/** Every method that moves a title's record or its shadow: a write or delete, and the plugin paths that seat shadows without an event. */
const MOVES = ["enqueueTiddlerEvent", "readPluginInfo", "registerPluginTiddlers", "unregisterPluginTiddlers", "unpackPluginTiddlers"] as const;

const HOLD = Symbol.for("lararium.wiki-changes");

/** The wiki a reader's view stands over (a view names it as `laresViewBase`); a bare wiki answers itself. */
export function baseWikiOf(wiki: object): object {
  let base = wiki as { laresViewBase?: object };
  while (base.laresViewBase !== undefined) base = base.laresViewBase as { laresViewBase?: object };
  return base;
}

/** Hear the title that moved, or null where a plugin path moved many. A write tells it before and after it lands. */
export function heedChanges(wiki: object, heed: Heed): void {
  const base = baseWikiOf(wiki) as Record<string | symbol, unknown>;
  const standing = base[HOLD] as Set<Heed> | undefined;
  if (standing !== undefined) { standing.add(heed); return; }
  const heeders = new Set([heed]);
  for (const name of MOVES) {
    const original = base[name];
    if (typeof original !== "function") continue;
    base[name] = function (this: unknown, ...args: unknown[]) {
      const moved = (): void => { for (const each of heeders) each(name === "enqueueTiddlerEvent" ? String(args[0]) : null); };
      moved();
      try { return (original as (...a: unknown[]) => unknown).apply(this, args); } finally { moved(); }
    };
  }
  base[HOLD] = heeders;
}
