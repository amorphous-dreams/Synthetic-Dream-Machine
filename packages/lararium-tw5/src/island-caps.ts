/**
 * island-caps — the RUNTIME twin of the has-stack law (lar:///ha.ka.ba/lares/api/pono/has-stack).
 *
 * has-stack models a DATA entity as nameless: a carrier tiddler whose `tags` are a stack of
 * component memes. This models a RUNTIME entity the same way — a sovereign **causal island** is a
 * nameless entity whose behavior is a STACK OF CAPS. There is no per-worker behavior class; an
 * island IS its cap stack. A wiki island HAS dispatch + projection; a telemetry island HAS capture;
 * the daemon island HAS dispatch; any island MAY HAVE a servo. `composeIsland([...caps])` folds the
 * `#has` stack into the one `IslandBehavior` the sovereign kernel drives.
 *
 * Each island breathes like a cell (the metaphor, not the noun): IN = accumulate (the axon —
 * hasCapture / the wiki nalu), OUT = coalesce (the dendrite — hasProjection). Dispatch (hasDispatch)
 * is the third, non-gate channel; self-regulation rides inside the family it tunes. role =
 * capability ≠ platform: a cap injects its substrate shore, never imports it — the same stack
 * composes on node, browser, or any vessel.
 *
 * A cap contributes any of the three lifecycle hooks; composeIsland folds them:
 *   - onEa     — every cap sets up; a returned fn registers as LIFO teardown.
 *   - onSignal — first cap to CLAIM a message wins (returns true); order = stack order.
 *   - onHooAnu — teardown: LIFO cleanups first (awaited), then each cap's onHooAnu.
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/island-caps
 */

import { composeSensoriumContract, type SensoriumContract } from "@lararium/mesh/sensorium-contract";
import type { ComposedIslandContext, IslandBehavior, IslandContext, WritableOutcome } from "./island-context.js";

/** A teardown returned from a cap's onEa — sync or async (e.g. a final flush). */
export type CapTeardown = () => void | Promise<void>;

/** One runtime cap — a composable component of a causal island's behavior (the `#has` unit). Every
 *  hook is optional: a cap contributes only the lifecycle phases it needs. */
export interface IslandCap {
  /** Trace/debug label only — the island itself stays nameless (the stack is the identity). */
  readonly name?: string;
  /** Open sensorium fragment this cap contributes when the island composes it. */
  readonly sensorium?: SensoriumContract;
  /** Start what reads no engine once the composition lays (see `IslandBehavior.onComposed`). */
  onComposed?(ctx: ComposedIslandContext): void;
  /** Claim a signal over the composed context, before the whole one stands (see `IslandBehavior.onComposedSignal`). */
  onComposedSignal?(type: string, raw: unknown, ctx: ComposedIslandContext): boolean;
  /** Stand the working route inside the writable marker (see `IslandBehavior.onWritable`). */
  onWritable?(ctx: IslandContext): Promise<WritableOutcome>;
  /** Set up on ea. A returned function registers as a LIFO teardown run (awaited) on hooʻanu. */
  onEa?(ctx: IslandContext): void | CapTeardown | Promise<void | CapTeardown>;
  /** Claim a non-lifecycle message — return true if handled. First cap in stack order wins. */
  onSignal?(type: string, raw: unknown, ctx: IslandContext): boolean;
  /** Tear down before the drain loop stops. */
  onHooAnu?(ctx: IslandContext): void | Promise<void>;
}

/** A cap that reads the catalog once as it stands: it stands again where a face's catalog joins the island, and the first standing goes down. */
export function followsFaceCatalog(cap: IslandCap): IslandCap {
  return {
    ...cap,
    async onEa(ctx) {
      let stop = await cap.onEa?.(ctx);
      const off = ctx.faceCatalogWatch?.(async () => {
        const before = stop;
        stop = undefined;
        if (typeof before === "function") await before();
        stop = await cap.onEa?.(ctx);
      });
      return async () => { off?.(); if (typeof stop === "function") await stop(); };
    },
  };
}

/**
 * Fold a `#has` cap stack into one IslandBehavior — the nameless causal island. Stack order is
 * signal precedence (earlier caps claim first) and teardown is the mirror (LIFO), so a cap never
 * tears down before a later cap that may depend on it.
 */
export function composeIsland(caps: readonly IslandCap[]): IslandBehavior {
  const teardowns: CapTeardown[] = [];
  const sensorium = composeSensoriumContract(caps.flatMap((cap) => cap.sensorium ? [cap.sensorium] : []));
  const drainTeardowns = async () => {
    while (teardowns.length) {
      try {
        await teardowns.pop()!();
      } catch (err) {
        // One failed cleanup cannot strand the earlier caps that already hold
        // resources.  The primary setup or drain failure stays visible to its
        // caller; this record carries the additional cleanup witness.
        console.error("[island-caps] cap teardown failed", err);
      }
    }
  };
  const publish = (ctx: IslandContext) => {
    if (!ctx.tw5?.ready) return;
    const tw = ctx.tw5.$tw as { lares?: Record<string, unknown> };
    tw.lares ??= {};
    tw.lares.sensoriumContract = sensorium;
  };
  const withdraw = (ctx: IslandContext) => {
    if (!ctx.tw5?.ready) return;
    const tw = ctx.tw5.$tw as { lares?: Record<string, unknown> };
    if (tw.lares?.sensoriumContract === sensorium) delete tw.lares.sensoriumContract;
  };
  return {
    onComposed(ctx: ComposedIslandContext): void {
      for (const cap of caps) cap.onComposed?.(ctx);
    },
    onComposedSignal(type: string, raw: unknown, ctx: ComposedIslandContext): boolean {
      for (const cap of caps) {
        if (cap.onComposedSignal?.(type, raw, ctx) === true) return true;
      }
      return false;
    },
    async onWritable(ctx: IslandContext): Promise<WritableOutcome> {
      // Every cap stands its part in stack order; the first refusal names the outcome and the rest still run.
      let outcome: WritableOutcome = { state: "standing" };
      for (const cap of caps) {
        const one = await cap.onWritable?.(ctx);
        if (one && one.state === "no-route" && outcome.state === "standing") outcome = one;
      }
      return outcome;
    },
    async onEa(ctx: IslandContext) {
      try {
        for (const cap of caps) {
          const t = await cap.onEa?.(ctx);
          if (typeof t === "function") teardowns.push(t);
        }
      } catch (err) {
        await drainTeardowns();
        throw err;
      }
      publish(ctx);
    },
    onSignal(type: string, raw: unknown, ctx: IslandContext): boolean {
      for (const cap of caps) {
        if (cap.onSignal?.(type, raw, ctx) === true) return true;
      }
      return false;
    },
    async onHooAnu(ctx: IslandContext) {
      await drainTeardowns();
      try {
        for (const cap of caps) await cap.onHooAnu?.(ctx);
      } finally {
        withdraw(ctx);
      }
    },
  };
}
