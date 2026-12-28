/**
 * override-bases — the instrument that tells a person canon moved under a working copy that shadows it.
 *
 * A wiki composes its working layer (`wikis/<slug>/working`) over its canon bag (`bags/<slug>`), and the recipe stack
 * alone decides what shows: a top layer always shadows the layers under it. A working record of a title canon holds
 * shadows canon's record, and names the carrier identity of the canon record it forked from (`overrideBase`, `@lararium/mesh`
 * `override-base.ts`).
 *
 * When canon moves past that base, nothing writes: the working copy keeps shadowing canon, its bytes untouched. The
 * instrument reads the move and WARNS per title, "canon is fresher than the working copy above it", so a person who
 * wants the fresher canon removes the copy with the ordinary verbs. A working-only title never takes part, and nothing
 * here promotes, retracts or writes any layer.
 *
 * ONE OWNER PER GATE. INGEST's three-way gate (disk, synced base, canon render) decides what canon takes; this module
 * never weighs a disk byte. It reads canon under each working copy before and after the gate ran.
 */

import { basesEqual, canonOfWorkingLayer, overrideBaseOf } from "@lararium/mesh/override-base";
import type { CompositeStore } from "@lararium/mesh/composite-store";
import { isEffectRecordUri } from "@lararium/mesh/effect-record";
import { carrierHashOf } from "@lararium/mesh/carrier-form";
import { type LarTiddlerRecord, type LarTiddlerStore } from "@lararium/mesh/tiddler-store";

/** One working copy that shadows a canon record fresher than the one it forked from. */
export interface FresherCanon {
  readonly bag: string;
  readonly working: string;
  readonly title: string;
  /** The carrier identity (`sha256:<hex>`) of the canon record the working copy forked from, or null where it names none. */
  readonly base: string | null;
  /** The carrier identity of the canon record standing now, or null where canon holds no live record of the title. */
  readonly canonHash: string | null;
}

const live = (r: LarTiddlerRecord | null | undefined): r is LarTiddlerRecord => r !== null && r !== undefined && r.meta?.deleted !== true;
const carrierOf = (r: LarTiddlerRecord | null | undefined): string | null => (live(r) ? carrierHashOf(r.tiddler) : null);

/** Whether canon stands fresher than one working copy's base: null where the copy names no base or canon still says it. */
export function fresherThanBase(bag: string, working: string, title: string, copy: LarTiddlerRecord, canon: LarTiddlerRecord | null): FresherCanon | null {
  const base = overrideBaseOf(copy);
  if (base === null) return null;
  const canonHash = carrierOf(canon);
  return basesEqual(canonHash, base) ? null : { bag, working, title, base, canonHash };
}

/** The live non-ledger titles a working layer holds, with their records. */
async function copiesIn(working: LarTiddlerStore): Promise<Map<string, LarTiddlerRecord>> {
  const out = new Map<string, LarTiddlerRecord>();
  for (const title of await working.listVisible()) {
    if (isEffectRecordUri(title)) continue;
    const record = await working.get(title);
    if (live(record)) out.set(title, record);
  }
  return out;
}

/** Read what canon holds under each title the working layer shadows, BEFORE a canon change. */
export async function snapshotUnderOverrides(working: LarTiddlerStore, canon: LarTiddlerStore): Promise<Map<string, LarTiddlerRecord | null>> {
  const prior = new Map<string, LarTiddlerRecord | null>();
  for (const title of (await copiesIn(working)).keys()) prior.set(title, await canon.get(title));
  return prior;
}

/**
 * AFTER A CANON CHANGE: each working copy whose canon record this change moved, read against its base (or, where it names
 * none, against the canon record the snapshot read). Reads alone; every copy stands as it stood.
 */
export async function fresherAfterChange(
  bag: string, workingBag: string, working: LarTiddlerStore, canon: LarTiddlerStore, prior: ReadonlyMap<string, LarTiddlerRecord | null>,
): Promise<FresherCanon[]> {
  const out: FresherCanon[] = [];
  for (const [title, before] of prior) {
    const now = await canon.get(title);
    const nowHash = carrierOf(now);
    const beforeHash = carrierOf(before);
    if (beforeHash === nowHash || basesEqual(beforeHash, nowHash)) continue;   // canon did not move under this title
    const copy = await working.get(title);
    if (!live(copy)) continue;
    const base = overrideBaseOf(copy);
    if (basesEqual(base, nowHash)) continue;                     // canon moved back to the copy's own base
    out.push({ bag, working: workingBag, title, base, canonHash: nowHash });
  }
  return out;
}

/** One working copy over canon that wants a person's look, as `lar.fresher[]` hands it to a page. */
export interface FresherWord extends FresherCanon {
  /** `fresher`: canon moved past the base this copy names. `base-unknown`: it names none and differs from the canon beneath it. `unread`: a layer cannot answer in this breath. */
  readonly state: "fresher" | "base-unknown" | "unread";
}

/** What a wiki answers of one title's working copy; undefined where canon still says the copy's base, or no copy lies over canon. */
export type FresherOf = (title: string) => FresherWord | undefined;

/**
 * ASKED OF THE LAYERS AS THEY STAND: does this title's working copy shadow a fresher canon record? It reads the two layers and writes nothing.
 *
 * A COPY THAT NAMES NO BASE can never raise the fresher warning, and its true base cannot be recovered after the fact (a door wrote it
 * straight into the layer, or a carry brought it so). Where its bytes differ from live canon it reads `base-unknown`, for a person to
 * review. A copy equal to canon and a working-only title stay out.
 */
export function fresherOfLayers(layers: Pick<CompositeStore, "storeForBag" | "layerIds">): FresherOf {
  type Now = { readNow?(title: string): { record: LarTiddlerRecord | null } };
  const now = (bag: string, title: string): LarTiddlerRecord | null | undefined => {
    const store = layers.storeForBag(bag) as Now | null;
    return store === null ? null : store.readNow?.(title).record;
  };
  return (title) => {
    if (isEffectRecordUri(title)) return undefined;
    for (const working of layers.layerIds) {
      const bag = canonOfWorkingLayer(working);
      if (bag === null || !layers.layerIds.includes(bag)) continue;
      const copy = now(working, title);
      if (copy !== undefined && !live(copy)) continue;
      const canon = copy === undefined ? undefined : now(bag, title);
      if (copy === undefined || canon === undefined) return { bag, working, title, base: null, canonHash: null, state: "unread" };
      const fresher = fresherThanBase(bag, working, title, copy, canon);
      if (fresher !== null) return { ...fresher, state: "fresher" };
      const canonHash = carrierOf(canon);
      if (overrideBaseOf(copy) !== null || canonHash === null || basesEqual(carrierHashOf(copy.tiddler), canonHash)) continue;
      return { bag, working, title, base: null, canonHash, state: "base-unknown" };
    }
    return undefined;
  };
}

/** Seat the answer on the wiki its layers feed; the returned hand takes away this answer alone. */
export function seatFresher(wiki: object, layers: Parameters<typeof fresherOfLayers>[0]): () => void {
  const seat = wiki as { fresherOf?: FresherOf }, fresherOf = fresherOfLayers(layers);
  seat.fresherOf = fresherOf;
  return () => { if (seat.fresherOf === fresherOf) delete seat.fresherOf; };
}
