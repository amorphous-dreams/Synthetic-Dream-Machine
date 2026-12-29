/**
 * canon-under-edit — CANON MOVES, AND AN EDIT OF ONE OF ITS PAGES MEETS IT (lar:///ha.ka.ba/memory/rulings/canon-edits-rest-in-the-herm).
 *
 * An edit of a canon page rests in a working layer, over the canon the floor holds. The edit names the canon version it began from by
 * CID (`meta.floorBase`, the id the floor's index gives that page), and every vessel opens it by the one road it opens any canon
 * page: its own store first, then the house's. A vessel holds each version a live edit names (`editBases`), so a superseded floor
 * lets every other page go and never that one. When canon moves, base, edit and new canon meet (`floorMerge`): edits of different fields
 * both stand, and one field moved twice shows canon with the edit's words whole in a draft beside it. An edit
 * canon now carries whole leaves.
 *
 * A BASE THAT DOES NOT OPEN HERE YET leaves the edit as it stands, and the next pass asks again. An edit naming no version (saved
 * before versions got named, or off a disk that kept the hash alone) takes the canon standing now where its hash agrees;
 * with another hash, or none, nobody knows what it began from: every differing field stands in the draft, never guessed.
 */
import { carrierHashOf } from "./carrier-form.js";
import { FLOOR_ADOPT_ORIGIN, FLOOR_BASE_META, floorBaseOf, floorDraftOf, floorMerge } from "./floor-overlay.js";
import { floorEntryOf } from "./floor-manifest.js";
import { canonText, floorEnvelopeCid, floorPlainForm } from "./floor-envelope.js";
import { OVERRIDE_BASE_META, basesEqual, headsMark, overrideBaseOf } from "./override-base.js";
import type { FloorBag } from "./floor-bag.js";
import type { LarTiddlerRecord, LarTiddlerStore } from "./tiddler-store.js";
import { headsEqual } from "./wiki-recipe.js";

/** The marks a fork of `canon` carries: the version it began from by CID, its carrier hash, and the `heads` its document stood at. Every save road writes them in the edit's own change. */
export const forkMarks = (title: string, canon: LarTiddlerRecord, heads?: readonly string[] | null): Record<string, string> =>
  ({ ...headsMark(heads), [OVERRIDE_BASE_META]: carrierHashOf(canon.tiddler), [FLOOR_BASE_META]: floorEnvelopeCid(floorEntryOf(title, canon)!) });

/** The words of `record`, as one text. */
const wordsOf = (title: string, record: LarTiddlerRecord): string => canonText((floorPlainForm(floorEntryOf(title, record)!) as { tiddler: unknown }).tiddler);

/** Every canon version the live edits of a layer name, by CID, with the page it holds: what a vessel holds while they stand. */
export function editBases(records: Iterable<LarTiddlerRecord>): Map<string, string> {
  const cids = new Map<string, string>();
  for (const record of records) { const cid = floorBaseOf(record); if (typeof cid === "string" && record.meta?.deleted !== true) cids.set(cid, String(record.tiddler.title)); }
  return cids;
}

/** What one edit does under the canon standing now: nothing, leave, or stand as `record` with `draft` beside it. */
export type EditUnderCanon =
  | { readonly act: "rest" }
  | { readonly act: "leave"; readonly draft?: LarTiddlerRecord }
  | { readonly act: "stand"; readonly record: LarTiddlerRecord; readonly draft?: LarTiddlerRecord };

/** THE ONE DECISION, pure: `edit` meets `canon` (null where canon carries the page no more: the edit stands on its own); `base` holds the version it names, opened, null where none opens. */
export function editUnderCanon(title: string, edit: LarTiddlerRecord, canon: LarTiddlerRecord | null, base: LarTiddlerRecord | null): EditUnderCanon {
  const marked = (tiddler: unknown, marks: Record<string, string | null>): LarTiddlerRecord =>
    ({ tiddler: tiddler as LarTiddlerRecord["tiddler"], meta: { ...(edit.meta ?? {}), ...marks } });
  const cid = floorBaseOf(edit) ?? null, hash = overrideBaseOf(edit);
  if (canon === null) return cid === null && hash === null ? { act: "rest" } : { act: "stand", record: marked(edit.tiddler, { [OVERRIDE_BASE_META]: null, [FLOOR_BASE_META]: null }) };
  const now = forkMarks(title, canon);
  if (basesEqual(carrierHashOf(edit.tiddler), now[OVERRIDE_BASE_META])) return { act: "leave" };
  if (cid === now[FLOOR_BASE_META]) return { act: "rest" };
  if (cid === null && basesEqual(hash, now[OVERRIDE_BASE_META])) return { act: "stand", record: marked(edit.tiddler, now) };
  if (cid !== null && base === null) return { act: "rest" };
  const merge = floorMerge(title, base, edit, canon);
  const draft = merge.conflicts.length > 0 ? { draft: floorDraftOf(title, merge) } : {};
  return merge.settlesToTheirs ? { act: "leave", ...draft } : { act: "stand", record: marked(merge.merged, now), ...draft };
}

/** Whether two drafts of one page say the same words. */
const sameWords = (a: LarTiddlerRecord, b: LarTiddlerRecord): boolean => wordsOf(a.tiddler.title, a) === wordsOf(b.tiddler.title, b);

/** What the watch over one working layer reads. */
export interface CanonUnderEditPorts {
  /** The canon bag whose index names a title, or null; one whose bytes still travel answers `has` false, and its edit waits. */
  readonly bagFor: (title: string) => FloorBag | null;
  /** Whether a layer between this one and the floor holds the title: the edit began from that record, and the floor's says nothing of it. */
  readonly heldBetween?: (title: string) => boolean;
  /** A canon version by its CID, from this vessel's store or a peer's; null where none answers now. */
  readonly openBase: (cid: string) => Promise<LarTiddlerRecord | null>;
  /** The titles each canon move touched. */
  readonly canonMoved: (fn: (titles: readonly string[]) => void) => () => void;
}

/** One pass over `titles` (absent: every live one). False where the layer moved under the pass: nothing landed, ask again. */
export async function settleEditsUnderCanon(layer: LarTiddlerStore, ports: Omit<CanonUnderEditPorts, "canonMoved">, titles?: readonly string[]): Promise<boolean> {
  const heads = layer.headsNow?.() ?? null;
  const puts: LarTiddlerRecord[] = [], leaves: string[] = [];
  for (const title of titles ?? await layer.listVisible()) {
    const edit = await layer.get(title);
    if (!edit || edit.meta?.deleted === true || ports.heldBetween?.(title)) continue;
    const bag = ports.bagFor(title);
    if (bag !== null && !bag.has(title)) continue;
    const cid = floorBaseOf(edit), canon = bag?.read(title) ?? null;
    const base = typeof cid === "string" && canon !== null && bag!.cidOf(title) !== cid ? await ports.openBase(cid).catch(() => null) : null;
    const does = editUnderCanon(title, edit, canon, base);
    if (does.act === "rest") continue;
    // A DRAFT A PERSON HAS NOT SETTLED KEEPS ITS WORDS: one draft stands per page, so an edit that would stand other words in it waits.
    const standing = does.draft ? await layer.get(does.draft.tiddler.title) : null;
    if (does.draft && standing && standing.meta?.deleted !== true && !sameWords(standing, does.draft)) continue;
    if (does.draft) puts.push(does.draft);
    if (does.act === "leave") leaves.push(title); else puts.push(does.record);
  }
  if (puts.length === 0 && leaves.length === 0) return true;
  if (!layer.writeFamily) throw new Error("canon-under-edit: a working layer writes an edit and its draft in one change, and this one writes no family");
  let moved = false;
  const guard = (): void => { if (heads !== null && !headsEqual(layer.headsNow?.() ?? [], heads)) { moved = true; throw new Error("the layer moved under the pass"); } };
  try { await layer.writeFamily(puts, [], FLOOR_ADOPT_ORIGIN, { ...(leaves.length > 0 ? { retracts: leaves } : {}), guard }); }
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
  // A page that leaves may name the draft an edit waits on, so every edit gets read again.
  const offLayer = layer.subscribe((change) => { if (change.record !== null) hear([change.title]); else { whole = true; void drain(); } });
  const offCanon = ports.canonMoved(hear);
  void drain();
  return () => { offLayer(); offCanon(); };
}
