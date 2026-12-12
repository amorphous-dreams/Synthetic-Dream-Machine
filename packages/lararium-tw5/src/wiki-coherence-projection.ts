/**
 * wiki-coherence-projection — the wiki-sensorium's consistency radius made a LIVE coherence
 * indicator. The SECOND projection-nalu over the same wiki island, twin of tw5-projection.
 *
 * The pattern integrity (projection-nalu):
 *   SOURCE (the wiki's own consistency read — the consistency keystone's {@link WikiStoreAdapter} over the live
 *           CompositeStore)
 *     → forward-pass (projectCoherenceIndicator, PURE — a `radius reading → indicator frame` map)
 *     → NALU (a COALESCE {@link CoalesceSeat} —newest-wins, a burst of wikistore changes collapses
 *             to one re-read; intermediates fade, a projection not a WAL)
 *     → SINK (a DOM coherence indicator — the ONLY platform shore; it lives in @lararium/browser,
 *             swapped per platform, `role = capability ≠ platform`).
 *
 * Where tw5-projection carries the RENDERED story river (HTML+CSS), this carries the sensorium's
 * SELF-READING: does the wiki COHERE (radius 0 → the li-planes glue) or FRACTURE (radius >0 → an
 * obstruction, localized to the offending tiddler(s) — the consistency keystone already names them). Same coalesce family,
 * same post→main-thread shape.
 *
 * THE ORGAN STAYS PLATFORM-BLIND. {@link projectCoherenceIndicator} touches no DOM — it maps a
 * radius reading to an indicator frame. {@link wireCoherenceProjection} owns only the gate and two
 * injected shores (read the source, emit the frame). The DOM write swaps in at the sink alone.
 *
 * Meme: lar:///ha.ka.ba/lares/api/wiki-coherence-projection
 */

import type { ConsistencyRadius } from "@lararium/mesh/sensorium-consistency";
import { CoalesceSeat, islandTap } from "@lararium/mesh/nalu";
import { yieldToHost } from "@lararium/mesh/host-task";
import type { IslandContext } from "./island-context.js";
import { WikiStoreAdapter } from "./wiki-store-adapter.js";
import { capLoci } from "./wiki-sense-fold.js";

/** The `IslandMsg_Event.listenable` discriminator for a coherence indicator frame. */
export const COHERENCE_FRAME = "coherence:frame";

/** How the wiki's cross-plane li-radius READS as a coherence posture — the three ways the planes stand. */
export type CoherenceStatus = "coherent" | "obstructed" | "indeterminate";

/**
 * The indicator FRAME — what the DOM sink renders. A pure projection of one {@link ConsistencyRadius}
 * reading; it carries no DOM and no platform. `obstructing` names the tiddler(s) where the planes
 * fracture (empty when they glue). The wire serializes `obstructing` (the event payload admits only
 * scalars); the sink receives it back as a list.
 */
export interface CoherenceIndicatorFrame {
  readonly status: CoherenceStatus;
  /** the Robinson radius the read carried (0 when it glues or reads vacuous). */
  readonly radius: number;
  /** a real global section stands — the li-planes glue (radius 0, non-vacuous). */
  readonly glues: boolean;
  /** no engineered overlap constrained the read — a vacuous 0 that says nothing (the consistency keystone's caution a). */
  readonly vacuous: boolean;
  /** the tiddler(s) where the planes disagree — the consistency keystone's localized obstruction locus
   *  (empty when coherent; capped at the boundary loci budget — `lociTotal` carries the true count). */
  readonly obstructing: readonly string[];
  /** the UNCAPPED obstruction count — how many tiddlers the full locus names. */
  readonly lociTotal: number;
  /** a human line the indicator surfaces, verb-forward. */
  readonly label: string;
}

/**
 * PURE ORGAN — map a consistency-radius reading to a coherence indicator frame. No DOM, no platform:
 * a `radius reading → indicator frame` function the node witnesses directly.
 *
 *   glues (radius 0, non-vacuous) → the planes GLUE → a coherent frame.
 *   radius > 0                    → the planes FRACTURE → an obstruction frame naming the tiddler(s).
 *   vacuous                       → no overlap constrained the read → an indeterminate frame (not a glue).
 */
export function projectCoherenceIndicator(reading: ConsistencyRadius): CoherenceIndicatorFrame {
  if (reading.vacuous) {
    return {
      status: "indeterminate",
      radius: 0,
      glues: false,
      vacuous: true,
      obstructing: [],
      lociTotal: 0,
      label: "coherence reads indeterminate — no engineered overlap constrains the planes (a vacuous read)",
    };
  }
  if (reading.glues) {
    return {
      status: "coherent",
      radius: 0,
      glues: true,
      vacuous: false,
      obstructing: [],
      lociTotal: 0,
      label: "the wiki coheres — structure and form glue on every tiddler",
    };
  }
  // the frame crosses a serialized boundary — the locus caps at the loci budget; the label names
  // the overflow so the operator still reads the true breadth.
  const lociTotal = reading.obstructionLocus.length;
  const obstructing = [...capLoci(reading.obstructionLocus)];
  const overflow = lociTotal - obstructing.length;
  const where = obstructing.length > 0
    ? obstructing.join(", ") + (overflow > 0 ? ` (and ${overflow} more)` : "")
    : "an unlocalized overlap";
  return {
    status: "obstructed",
    radius: reading.radius,
    glues: false,
    vacuous: false,
    obstructing,
    lociTotal,
    label: `the planes fracture (radius ${reading.radius}) at: ${where}`,
  };
}

/** The shores a coherence projector injects — the SOURCE read and the frame EMIT, plus the gate window. */
export interface CoherenceProjectionShores {
  /** SOURCE: read the wiki's current consistency radius (async — the adapter folds the live store). */
  readonly read: () => Promise<ConsistencyRadius>;
  /** deliver a coalesced frame toward the main-thread sink; `rev` rides monotone so a stale frame drops. */
  readonly emit: (frame: CoherenceIndicatorFrame, rev: number) => void;
  /** the host-task yield one burst folds under (deterministic tests); `yieldToHost` when absent. */
  readonly yieldHost?: () => Promise<void>;
}

/** A running coherence projector — `mark()` on each source move; `dispose()` at teardown. */
export interface CoherenceProjector {
  /** the SOURCE moved — coalesce a re-read (a burst collapses to one flush, newest-wins). */
  mark(): void;
  /** stop the projector — drops any armed flush (teardown). */
  dispose(): void;
}

/**
 * PLATFORM-BLIND WIRING — hold a {@link CoalesceSeat} over the injected read/emit shores. Each `mark()`
 * owes one coalesced flush; once the host comes back the gate re-reads the SOURCE lazily (a burst collapsed to one
 * read), projects the indicator, and emits it with the gate's monotone `rev`. One read stands in flight: a flush
 * that lands while it reads owes one re-read once it lands, so reads never stack beside each other.
 */
export function wireCoherenceProjection(shores: CoherenceProjectionShores): CoherenceProjector {
  let disposed = false;
  let frames = 0;
  // ONE READ IN FLIGHT: a whole-corpus read folds every title, so a flush that lands while one still reads owes ONE re-read
  // once it lands, never a second read beside it. Reads stacked beside each other (one per host task of a seed burst) held
  // the island's loop until a port's own snapshot read starved behind them (V1, the mirror waiting on its handoff).
  let reading = false;
  let owed = false;
  const read = (): void => {
    reading = true;
    const rev = ++frames;
    shores.read()
      .then((radius) => {
        // a read resolving past dispose() emits nothing — the projector's teardown holds.
        if (disposed) return;
        shores.emit(projectCoherenceIndicator(radius), rev);
      })
      .catch((err) => {
        // a failed read DROPS its frame and names the fault — never an unhandled rejection.
        console.warn(`[wiki-coherence-projection] the consistency read failed — frame ${rev} dropped:`, err);
      })
      .finally(() => {
        reading = false;
        if (owed && !disposed) { owed = false; gate.mark("frame"); }
      });
  };
  const gate = new CoalesceSeat<"frame">({
    yieldPort: shores.yieldHost ?? yieldToHost,
    report: (error) => console.warn("[wiki-coherence-projection] the frame failed:", error),
    start: "host-task",
    wave: islandTap("coherence"),
    run: () => { if (reading) owed = true; else read(); },
  });
  return {
    mark: () => gate.mark("frame"),
    dispose: () => { disposed = true; void gate.settle(); },
  };
}

/**
 * Mount the coherence projection on a live wiki island (the browser twin runs alongside
 * `mountProjection`). Reads the island's OWN composite through {@link WikiStoreAdapter}, coalesces on
 * the wikistore change beat, and posts each frame as a {@link COHERENCE_FRAME} event to the main
 * thread. `obstructing` serializes to JSON on the wire (the event payload admits only scalars); the
 * main side parses it back for the sink. Returns the `onBoot` teardown.
 */
export function mountCoherenceProjection(ctx: IslandContext): () => void {
  const adapter = new WikiStoreAdapter(ctx.composite);
  const projector = wireCoherenceProjection({
    // No fold holds the island's loop while a save waits to rest: the read waits for the receipt capability to go idle.
    read: async () => { await ctx.receipt?.idle(); return adapter.consistency(); },
    emit: (frame, rev) => {
      ctx.post({
        type: "event",
        wikiUri: ctx.wikiUri,
        listenable: COHERENCE_FRAME,
        payload: {
          status: frame.status,
          radius: frame.radius,
          glues: frame.glues,
          vacuous: frame.vacuous,
          obstructing: JSON.stringify([...frame.obstructing]),
          lociTotal: frame.lociTotal,
          label: frame.label,
          rev,
        },
      });
    },
  });

  // Widen the booted $tw for the loose wiki surface (the same loose-access the cameras + tw5-projection
  // take) — the change beat the projector coalesces on.
  const tw = ctx.tw5.$tw as unknown as Record<string, any>;
  const onChange = (): void => projector.mark();
  tw.wiki.addEventListener("change", onChange);

  // First frame — the island's coherence the moment it breathes.
  projector.mark();

  return () => {
    projector.dispose();
    tw.wiki.removeEventListener("change", onChange);
  };
}
