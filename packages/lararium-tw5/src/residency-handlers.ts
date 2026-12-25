/**
 * residency-handlers — verb-tiddler handlers for operator-driven
 * residency read: residency (stats).
 *
 * Operators invoke it via `lares residency`. Each handler closes over the BagStowage
 * the daemon constructs at boot.
 */

import type { VerbReactor } from "./verb-dispatcher.js";
import type { BagStowage } from "@lararium/mesh/bag-residency";

export interface ResidencyHandlerOptions {
  readonly residency: BagStowage;
}

// `residency` reads on main, where the manager lives. A lit face holds what it needs warm (`holdLit`) and a face's hold list holds the
// wikis it names; no operator verb pins a bag or cools one, and compaction alone cools the bag it replaced.

export function makeResidencyStatsReactor(opts: ResidencyHandlerOptions): VerbReactor {
  return async () => {
    const stats = opts.residency.stats();
    return {
      clockKind: stats.clockKind,
      pinned:   [...stats.pinned],
      wela:     stats.wela.map((e) => ({
        url:         e.url,
        idleFor:     e.idleFor,
      })),
      anuCount: stats.anuCount,
      hotCap:   stats.hotCap,
    };
  };
}
