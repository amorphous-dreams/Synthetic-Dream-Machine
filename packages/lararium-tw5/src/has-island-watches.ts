/**
 * has-island-watches — the shared drift-watch caps a TW5 VM causal island composes.
 *
 * Both the daemon and wiki islands ran `startEngineWatch` in onEa and stopped it in onHooAnu; the
 * wiki island also ran `startRecipeWatch`. These extract those into `#has` caps so a nameless
 * island stacks them like any other component — the watch is a capability, not a behavior-class
 * member. Each cap's onEa returns the watch's stop fn, which composeIsland registers as a LIFO
 * teardown.
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/island-caps
 */

import { startEngineWatch } from "./engine-watch.js";
import { startRecipeWatch } from "./recipe-watch.js";
import { wikiHandBoundary, wikiHandBoundaryAfterAct } from "./island-recipe.js";
import { followsFaceCatalog, type IslandCap } from "./island-caps.js";
import type { IslandContext } from "./island-context.js";

/** `#has` engine-epoch drift watch — self-writes the engine-waiting alert when a new genesis
 *  merges into the live lararium doc under this running island (alert-only; reboot adopts). */
export function hasEngineWatch(): IslandCap {
  return { name: "engine-watch", onEa: (ctx) => startEngineWatch(ctx) };
}

/**
 * `#has` hand-boundary — the shore's one drain (`drain.ts`) writes owed titles one at a time; this cap asks it for an
 * island boundary on every signal a person's act or a port rides in on: a placed verb, a port message. It claims nothing (returns false), so it stands FIRST in a
 * stack and the signal still reaches its owner. Every TW5 VM island that takes hands composes it — the pool wiki and
 * the daemon surface alike — or a single saved tiddler stays in the wiki alone and the composite never holds it.
 *
 * The boundary fires twice per signal: at arrival, so the hands earlier acts left land ahead of this one, and once the
 * act's owner has applied it and the wiki has dispatched its change (`wikiHandBoundaryAfterAct`), so the hand the act
 * itself made (an edit frame's save) lands with that act rather than waiting on a later one.
 */
export function hasHandBoundary(): IslandCap {
  return {
    name: "wiki-hand-boundary",
    onSignal(type, _raw, ctx) {
      if (type === "wiki:place-verb" || type.startsWith("port:")) {
        wikiHandBoundary(ctx.tw5);
        wikiHandBoundaryAfterAct(ctx.tw5);
      }
      return false;
    },
  };
}

/** `#has` recipe/composition watch — applies recipe membership + oracle moves live, no reboot. */
export function hasRecipeWatch(): IslandCap {
  return followsFaceCatalog({ name: "recipe-watch", onEa: (ctx) => startRecipeWatch(ctx) });
}

/**
 * `#has` wiki-projection — the OUT=coalesce render (the `onBoot` shore mounts it). ANY TW5 VM island composes this to become surfaceable — the daemon
 * inherits the SAME cap the pinned wiki carries, so "pin the daemon" and "pin any wiki" ride one path (it's all
 * the same VM under the hood). role = capability ≠ platform: the caller's onBoot supplies the disk or DOM mount;
 * the cap stays the same.
 */
export function hasProjection(onBoot?: (ctx: IslandContext) => (() => void | Promise<void>) | undefined): IslandCap {
  return {
    name: "wiki-projection",
    onEa: (ctx) => onBoot?.(ctx),
  };
}
