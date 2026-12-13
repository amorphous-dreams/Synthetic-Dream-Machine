/**
 * THE HEADS A FLUSH WAITS FOR: a vessel's flush reads the heads every writing island's replica held when the flush began, and
 * each island that projects waits here until its own replica holds them and its pipeline has carried them to the projector,
 * before its drain. A record a put landed through another island's engine reaches this one only by sync, and automerge-repo's
 * DocSynchronizer throttles each hop (`syncDebounceRate`, 100 ms behind a change burst), so a drain that ran at once found the
 * queue empty while the records still crossed. The wait names heads, never a span: the document's own change event, then the
 * island's own delivery and landing drains. No clock decides.
 * Heleuma ha: see lararium/mesh/disk-projector-settle-word.
 */

import type { ProjectorCore } from "./core.js";
import { nextWake } from "./watches.js";

/** One head set a flush waits for, in the bag this projector mirrors whose document it names. */
export interface HeadsWant { readonly bagId: string; readonly document: string }

/** What the wait read: how many head sets arrived, and those that never did because the far side closed or the projector stopped. */
export interface HeadsArrival {
  readonly arrived: number;
  readonly closed: readonly HeadsWant[];
  readonly stopped: readonly HeadsWant[];
}

/** The heads this island's replica holds now, by document id (none where the island names no Repo port). */
export function documentHeadsNow(core: ProjectorCore): ReadonlyMap<string, readonly string[]> {
  return core.replicaHeads?.() ?? new Map();
}

/**
 * WAIT UNTIL THIS ISLAND HOLDS THE NAMED HEADS AND HAS CARRIED THEM TO ITS PROJECTOR. `holds` names, per document id, the head
 * sets the writing islands held. For each bag this projector mirrors and its composition mounts, whose document `holds` names,
 * the wait looks until the replica holds every named set (`docHolds`), waking on each change the document takes
 * (`docMoved`). It ends early, naming what never came, where the far side closes while the replica still lacks a set (nothing
 * more can come), or the projector stops. Then the island's pipeline settles (`pipelineQuiet`: the store's deliveries, the
 * wiki's landing, the wiki's change dispatch), so every reconcile those changes mark stands in the queue the drain reads.
 */
export async function headsArrived(core: ProjectorCore, holds: ReadonlyMap<string, ReadonlyArray<readonly string[]>>): Promise<HeadsArrival> {
  const wants: Array<HeadsWant & { readonly heads: readonly string[] }> = [];
  for (const bagId of new Set(core.mirrors.map((m) => m.bagId))) {
    if (core.layerIndexOf !== undefined && core.layerIndexOf(bagId) < 0) continue;
    const document = core.documentOf?.(bagId) ?? null;
    if (document === null) continue;
    for (const heads of holds.get(document) ?? []) if (heads.length > 0) wants.push({ bagId, document, heads });
  }
  if (wants.length === 0 || core.docHolds === undefined) return { arrived: 0, closed: [], stopped: [] };
  const docHolds = core.docHolds;
  const lacks = (w: (typeof wants)[number]): boolean => !docHolds(w.bagId, w.heads);
  let waiting = wants.filter(lacks);
  const closedAt: HeadsWant[] = [];
  const stoppedAt: HeadsWant[] = [];
  if (waiting.length > 0) {
    const far = core.farSideClosed?.(waiting[0]!.bagId) ?? null;
    let closed = false as boolean;
    const farClosed = far === null ? null : far.promise.then(() => { closed = true; });
    try {
      while (waiting.length > 0) {
        // Arm every wake BEFORE the look, so a change that comes between the look and the await wakes the next look.
        const wake = nextWake(core);
        let moved: () => void = () => {};
        const docMoved = new Promise<void>((resolve) => { moved = resolve; });
        const unhear = [...new Set(waiting.map((w) => w.bagId))].map((bagId) => core.docMoved?.(bagId, moved) ?? (() => {}));
        try {
          const afterClose = closed;
          waiting = waiting.filter(lacks);
          if (waiting.length === 0) break;
          if (core.stopping) { stoppedAt.push(...waiting.map(({ bagId, document }) => ({ bagId, document }))); break; }
          // A look that followed the close ends the wait: a set the replica still lacks can never come.
          if (afterClose) { closedAt.push(...waiting.map(({ bagId, document }) => ({ bagId, document }))); break; }
          await Promise.race([wake.promise, docMoved, ...(farClosed === null || closed ? [] : [farClosed])]);
        } finally {
          wake.cancel();
          for (const off of unhear) off();
        }
      }
    } finally {
      far?.cancel();
    }
  }
  // THE REPLICA HOLDS THE HEADS; THE PIPELINE CARRIES THEM: each mirrored bag's deliveries reach the projector's own-record
  // marks and the wiki's landing, the landing writes the view, and the view's change dispatch marks the rest.
  if (core.pipelineQuiet !== undefined) {
    for (const bagId of new Set(wants.map((w) => w.bagId))) await core.pipelineQuiet(bagId);
  }
  return { arrived: wants.length - closedAt.length - stoppedAt.length, closed: closedAt, stopped: stoppedAt };
}
