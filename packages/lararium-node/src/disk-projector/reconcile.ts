/**
 * THE PER-ROOT RECONCILE: one carrier root read against the settled VM state, routed to the flush of each mirror that owns
 * it, to the unlink of each mirror it left, and to the orphan pass. The residency bar (`neverOnDisk`) and the pack-member
 * suppress decide what never reaches disk.
 * Heleuma ha: see lararium/mesh/disk-projector-reconcile.
 */

import { hasEffectRecordKind } from "@lararium/mesh/effect-record";
import { ORIGINAL_TIDDLER_PATHS, parseProvenance, packOfMember } from "@lararium/mesh/pack-provenance";
import { familyOf, rootAddressOf, FRAGMENT_PARENT_FIELD } from "@lararium/mesh/family";
import { projectionWithheld } from "@lararium/mesh/projection-filter";
import { FLOOR_BAG } from "@lararium/mesh/wiki-recipe";
import { wikiFamilyView } from "@lararium/tw5";
import type { ProjectionClass } from "@lararium/mesh/projection-filter";
import type { BagMirrorConfig } from "../bag-paths.js";
import type { ProjectorCore } from "./core.js";
import { _scheduleUnlinkByTitle } from "./dropped.js";
import { reconcileOrphans } from "./orphans.js";
import { _leavePendingExcept } from "./pending.js";

/** Reconcile one carrier root through the queue where it runs, and wait for the queue to drain. */
export async function reconcileNow(core: ProjectorCore, rootUri: string): Promise<void> {
  if (core.gate === null) { await core.reconcile(rootUri); return; }
  core.gate.mark(rootUri);
  await core.gate.idle();
}

/**
 * Level-triggered reconcile of ONE carrier root against the settled VM state
 * (the projector's authoritative view, per VM-Primacy). Live (a `$origin-bag`
 * naming a mirror) → flush that owner (render + write + cross-mirror cleanup).
 * Gone from the resolved view → unlink from every mirror whose bag does not
 * hold it (a true delete; a bag still holding the carrier keeps its file). A
 * MOVE shows its new owner here because this read observes settled VM state.
 * Idempotent: a later nudge re-reconciles, so a transient "gone" self-heals
 * when the destination lands — the unlink can never be the final word for a
 * carrier a bag still holds.
 */
export async function reconcile(core: ProjectorCore, rootUri: string, signal?: AbortSignal): Promise<void> {
  try {
    await reconcileCarrier(core, rootUri, signal);
    if (!signal?.aborted) await reconcileOrphans(core, rootUri, signal);
  } finally {
    // ONE CARRIER, ONE PASS: the next reconcile resolves each pool's HEAD afresh, so a new commit never waits on a drain.
    core.baseFromGit?.endPass?.();
  }
}

export async function reconcileCarrier(core: ProjectorCore, rootUri: string, signal?: AbortSignal): Promise<void> {
  // Pack-member projection-suppress — the loop-stopper. A member whose title
  // rides in a pack's aside provenance lives inside its pack file (`foo.json`)
  // and MUST NOT self-project: a per-member file explodes the pack into N files,
  // leaves `foo.json` stale, and the watcher then re-ingests both copies (once
  // from `foo.json`, once from the exploded files) — an unbounded doubling loop.
  // WITH the suppress: the pack file stays the one file on disk; a member edit
  // marks it stale-on-disk, and only a deliberate REPACK re-renders it. The guard
  // rides FIRST so it also holds the gone-branch (a vanished member never owns a
  // file to unlink — its home is the pack).
  if (signal?.aborted || isPackMember(core, rootUri)) return;
  const tiddler = core._tw5?.$tw.wiki.getTiddler?.(rootUri);
  const fields = tiddler?.fields as Record<string, string | string[] | undefined> | undefined;
  // The host's provenance stamp (nalu-engine) names the mirror; `bag` is the author's field.
  const origin = typeof fields?.["$origin-bag"] === "string" ? fields["$origin-bag"] as string : undefined;
  const winner = fields !== undefined && origin !== undefined
    ? core.mirrors.some((m) => m.bagId === origin) ? origin : origin === FLOOR_BAG ? overlayOwnerOf(core, rootUri) : undefined
    : undefined;
  // THE SHADOWED OWN RECORDS: each ordinary mirror whose bag holds a live record of this root the view does not show
  // from that bag projects that record, rendered off its own fields.
  const shadowed = await shadowedOwnRecords(core, rootUri, winner, signal);
  if (signal?.aborted) return;
  const keep = new Set<string>(shadowed);
  if (winner !== undefined) keep.add(winner);
  if (!tiddler) {
    // The resolved view holds no such carrier: nothing stands to write back, so no removal stays pending.
    _leavePendingExcept(core, rootUri, keep);
    if (!signal?.aborted) await _scheduleUnlinkByTitle(core, rootUri, keep);
  } else {
    _leavePendingExcept(core, rootUri, keep);
    if (winner !== undefined) await core.flush(winner, rootUri, false, signal);
    // THE VIEW ANSWERS FROM A BAG NO MIRROR HOLDS: each mirror whose own bag dropped the carrier (a draft that left, a record
    // tombstoned beneath another bag's record) settles its file as a dropped carrier's, since no flush of this root sweeps it.
    else if (!signal?.aborted) await _scheduleUnlinkByTitle(core, rootUri, keep);
  }
  for (const bagId of shadowed) { if (signal?.aborted) return; await core.flush(bagId, rootUri, true, signal); }
}

/** What the child index reads of a wiki: its live titles and each one's fields. */
interface ChildIndexWiki { allTitles(): string[]; getTiddler(title: string): { fields?: Record<string, unknown> } | undefined }

/**
 * THE PARENT EDGES ONE WIKI STATE HOLDS, read once: each parent names the live titles beneath its address whose
 * `$fragment-parent` names it, a draft standing apart (the family reading's own child law). A floor root's overlay read walks
 * its family through this index; walking it by scanning every title per member cost each of a mount's floor roots a pass over
 * the whole view, and the stop's flush waits on that queue. Every wiki change drops the index (`familyIndexMoved`), and the
 * change marks its root, so the next reconcile reads the index afresh.
 */
const childIndexes = new WeakMap<ProjectorCore, Map<string, string[]>>();

/** A wiki change drops the projector's child index; the next overlay read builds it again. */
export function familyIndexMoved(core: ProjectorCore): void { childIndexes.delete(core); }

function childIndexOf(core: ProjectorCore, wiki: ChildIndexWiki): Map<string, string[]> {
  const held = childIndexes.get(core);
  if (held) return held;
  const index = new Map<string, string[]>();
  for (const title of wiki.allTitles()) {
    const fields = wiki.getTiddler(title)?.fields;
    if (fields?.["draft.of"] !== undefined) continue;
    const parent = fields?.[FRAGMENT_PARENT_FIELD];
    if (typeof parent !== "string" || parent.length === 0 || title === parent || !title.startsWith(`${rootAddressOf(parent)}#`)) continue;
    const under = index.get(parent);
    if (under) under.push(title); else index.set(parent, [title]);
  }
  childIndexes.set(core, index);
  return index;
}

/**
 * THE OVERLAY OWNS ITS CARRIER (the-floor: a read falls through the overlay to the floor; the overlay above takes live writes).
 * A root the floor answers, one of whose family records a mirrored canon bag's overlay holds (a live edit of one slot, the
 * rest of the carrier standing as the floor holds it), projects to that bag's mirror, rendered whole off the view (overlay over
 * floor). A family no mirrored bag's overlay touches projects nowhere: the floor's own bytes never reach a mirror.
 */
export function overlayOwnerOf(core: ProjectorCore, rootUri: string): string | undefined {
  const wiki = core._tw5?.$tw.wiki;
  if (!wiki) return undefined;
  const originOf = (title: string): unknown => (wiki.getTiddler?.(title)?.fields as Record<string, unknown> | undefined)?.["$origin-bag"];
  const children = childIndexOf(core, wiki as unknown as ChildIndexWiki);
  for (const member of familyOf(wikiFamilyView(wiki as never, { childrenOf: (parent) => children.get(parent) ?? [] }), rootUri).members) {
    const origin = originOf(member);
    if (typeof origin === "string" && origin !== FLOOR_BAG && core.mirrors.some((m) => m.bagId === origin)) return origin;
  }
  return undefined;
}

/**
 * A tiddler that belongs to a PACK — its title rides in the pack's aside
 * provenance map (`$:/config/OriginalTiddlerPaths`, the same map INGEST wrote,
 * read here from the settled VM view). A pack member's bytes live INSIDE its
 * pack file (`foo.json`), so the member NEVER owns its own disk file. Reads
 * false when no $tw is mounted or the map is absent/malformed (degrades to "no
 * packs" — a forgotten observation never suppresses a legitimate projection).
 */
export function isPackMember(core: ProjectorCore, title: string): boolean {
  const provFields = core._tw5?.$tw.wiki.getTiddler?.(ORIGINAL_TIDDLER_PATHS)?.fields as
    | Record<string, unknown>
    | undefined;
  const provText = provFields?.["text"];
  if (typeof provText !== "string") return false;
  return packOfMember(parseProvenance(provText), title) !== undefined;
}

/** The ordinary mirrors that read their own bag's records: present only with a record renderer and a bag store. */
export function ownRecordMirrors(core: ProjectorCore): BagMirrorConfig[] {
  if (!core.recordFileFn || !core.bagStore) return [];
  return core.mirrors.filter((m) => core.bagStore!(m.bagId) !== null);
}

/**
 * The ordinary mirrored bags (other than the view's winner) holding a live, projecting record of `rootUri`. None where a
 * tombstone tops the composition (a deliberate deletion shadows by intent), and none for a pack member: a member
 * lives inside its pack file, read off the bag's own provenance aside, since the view may not hold it yet.
 */
export async function shadowedOwnRecords(core: ProjectorCore, rootUri: string, winner: string | undefined, signal?: AbortSignal): Promise<string[]> {
  const mirrors = ownRecordMirrors(core);
  if (mirrors.length === 0) return [];
  if ((await core.topRecordFn?.(rootUri))?.meta?.deleted) return [];
  const out: string[] = [];
  for (const mirror of mirrors) {
    if (signal?.aborted) return out;
    if (mirror.bagId === winner || out.includes(mirror.bagId)) continue;
    const store = core.bagStore!(mirror.bagId)!;
    const record = await store.get(rootUri);
    if (signal?.aborted) return out;
    if (!record || record.meta?.deleted) continue;
    const provenance = await store.get(ORIGINAL_TIDDLER_PATHS);
    if (signal?.aborted) return out;
    const provText = provenance && !provenance.meta?.deleted ? provenance.tiddler["text"] : undefined;
    if (typeof provText === "string" && packOfMember(parseProvenance(provText), rootUri) !== undefined) continue;
    out.push(mirror.bagId);
  }
  return out;
}

/**
 * Disk residency comes from this mirror's bag. The effect ledger shape stays audit metadata and never becomes a file;
 * the ProjectionFilter only provides operator-configurable TW5 temp/state and temp-layer preferences.
 */
export async function neverOnDisk(core: ProjectorCore, mirror: BagMirrorConfig, uri: string, fields?: Record<string, unknown>): Promise<boolean> {
  let recordFields = fields;
  if (recordFields === undefined) {
    const record = await core.bagStore?.(mirror.bagId)?.get(uri);
    if (record && !record.meta?.deleted) recordFields = record.tiddler as Record<string, unknown>;
    else recordFields = core._tw5?.$tw.wiki.getTiddler?.(uri)?.fields as Record<string, unknown> | undefined;
  }
  if (recordFields && hasEffectRecordKind(recordFields)) return true;
  const classes: ProjectionClass[] = [
    ...(mirror.tempLayer ? ["temp" as const] : []),
  ];
  const wiki = core._tw5?.$tw.wiki as { getTiddlerText?: (t: string) => string | undefined } | undefined;
  return projectionWithheld(uri, classes, wiki?.getTiddlerText ? (t: string) => wiki.getTiddlerText!(t) || undefined : undefined);
}
