/**
 * canon-under-edit — A WORKING COPY LEAVES ONCE CANON SAYS THE SAME (lar:///ha.ka.ba/memory/rulings/canon-edits-rest-in-the-herm).
 *
 * An edit of a canon page rests whole in a working layer, over the canon the floor holds, and the recipe shows it. Canon that moves beneath
 * it changes nothing there: a layer holds invariant tiddlers, so nothing weaves the two
 * (lar:///ha.ka.ba/memory/rulings/three-layers-one-merge). Once a cut of canon carries the edit's own words the copy says nothing more, and it leaves.
 */
import { carrierHashOf } from "./carrier-form.js";
import { FLOOR_ADOPT_ORIGIN, FLOOR_BASE_META } from "./floor-overlay.js";
import { floorEntryOf } from "./floor-manifest.js";
import { floorEnvelopeCid } from "./floor-envelope.js";
import { OVERRIDE_BASE_META, basesEqual, headsMark } from "./override-base.js";
import type { FloorBag } from "./floor-bag.js";
import type { LarTiddlerRecord, LarTiddlerStore } from "./tiddler-store.js";
import { headsEqual } from "./wiki-recipe.js";

/** The marks a fork of `canon` carries: the version it began from by CID, its carrier hash, and the `heads` its document stood at. Every save road writes them in the edit's own change. */
export const forkMarks = (title: string, canon: LarTiddlerRecord, heads?: readonly string[] | null): Record<string, string> =>
  ({ ...headsMark(heads), [OVERRIDE_BASE_META]: carrierHashOf(canon.tiddler), [FLOOR_BASE_META]: floorEnvelopeCid(floorEntryOf(title, canon)!) });

/** What the watch over one working layer reads. */
export interface CanonUnderEditPorts {
  /** The canon bag whose index names a title, or null; one whose bytes still travel answers `has` false, and its edit waits. */
  readonly bagFor: (title: string) => FloorBag | null;
  /** Whether a layer between this one and the floor holds the title: the edit began from that record, and the floor's says nothing of it. */
  readonly heldBetween?: (title: string) => boolean;
  /** The titles each canon move touched. */
  readonly canonMoved: (fn: (titles: readonly string[]) => void) => () => void;
}

/** One pass over `titles` (absent: every live one). False where the layer moved under the pass: nothing landed, ask again. */
export async function settleEditsUnderCanon(layer: LarTiddlerStore, ports: Omit<CanonUnderEditPorts, "canonMoved">, titles?: readonly string[]): Promise<boolean> {
  const heads = layer.headsNow?.() ?? null;
  const leaves: string[] = [];
  for (const title of titles ?? await layer.listVisible()) {
    const edit = await layer.get(title);
    if (!edit || edit.meta?.deleted === true || ports.heldBetween?.(title)) continue;
    const canon = ports.bagFor(title)?.read(title) ?? null;
    if (canon !== null && basesEqual(carrierHashOf(edit.tiddler), carrierHashOf(canon.tiddler))) leaves.push(title);
  }
  if (leaves.length === 0) return true;
  if (!layer.writeFamily) throw new Error("canon-under-edit: a working layer drops its copies in one change, and this one writes no family");
  let moved = false;
  const guard = (): void => { if (heads !== null && !headsEqual(layer.headsNow?.() ?? [], heads)) { moved = true; throw new Error("the layer moved under the pass"); } };
  try { await layer.writeFamily([], [], FLOOR_ADOPT_ORIGIN, { retracts: leaves, guard }); }
  catch (error) { if (!moved) throw error; }
  return !moved;
}

/** Keep one working layer settled under canon: a whole pass now, then each title an edit or a canon move names. Returns the disarm. */
export function watchEditsUnderCanon(layer: LarTiddlerStore, ports: CanonUnderEditPorts, onFault?: (error: unknown) => void): () => void {
  let running = false, whole = true;
  const named = new Set<string>();
  const drain = async (): Promise<void> => {
    if (running) return;
    running = true;
    try {
      while (whole || named.size > 0) {
        const titles = whole ? undefined : [...named];
        whole = false;
        named.clear();
        if (await settleEditsUnderCanon(layer, ports, titles)) continue;
        if (titles) for (const title of titles) named.add(title); else whole = true;
      }
    } catch (error) { onFault?.(error); } finally { running = false; }
  };
  const hear = (titles: readonly string[]): void => { for (const title of titles) named.add(title); void drain(); };
  const offLayer = layer.subscribe((change) => { if (change.record !== null) hear([change.title]); });
  const offCanon = ports.canonMoved(hear);
  void drain();
  return () => { offLayer(); offCanon(); };
}
