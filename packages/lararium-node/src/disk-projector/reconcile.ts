/**
 * THE PER-ROOT RECONCILE: one carrier root read against the settled VM state, routed to the flush of each mirror that owns
 * it, to the unlink of each mirror it left, and to the orphan pass. The residency bar (`neverOnDisk`) and the pack-member
 * suppress decide what never reaches disk.
 * Heleuma ha: see lararium/mesh/disk-projector-reconcile.
 */

import { hasEffectRecordKind } from "@lararium/mesh/effect-record";
import { ORIGINAL_TIDDLER_PATHS, parseProvenance, packOfMember } from "@lararium/mesh/pack-provenance";
import { projectionWithheld } from "@lararium/mesh/projection-filter";
import { FLOOR_BAG } from "@lararium/mesh/wiki-recipe";
import type { CarrierFile } from "@lararium/tw5";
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
  const stands = await carrierNow(core, rootUri);
  if (signal?.aborted) return;
  const winner = stands?.owner;
  // THE SHADOWED OWN RECORDS: each ordinary mirror whose bag holds a live record of this root the view does not show
  // from that bag projects that record, rendered off its own fields.
  const shadowed = await shadowedOwnRecords(core, rootUri, winner, signal);
  if (signal?.aborted) return;
  const keep = new Set<string>(shadowed);
  if (winner !== undefined) keep.add(winner);
  _leavePendingExcept(core, rootUri, keep);
  if (winner !== undefined) await core.flush(winner, rootUri, false, signal, stands!);
  // NOTHING STANDS, OR A BAG NO MIRROR HOLDS ANSWERS: each mirror whose own bag dropped the carrier (a draft that left, a record
  // tombstoned beneath another bag's record) settles its file as a dropped carrier's, since no flush of this root sweeps it.
  else if (!signal?.aborted) await _scheduleUnlinkByTitle(core, rootUri, keep);
  for (const bagId of shadowed) { if (signal?.aborted) return; await core.flush(bagId, rootUri, true, signal); }
}

/** One carrier as it stands now: the mirrored bag it belongs to, the bag that answers its root, and its file. */
export interface StandingCarrier { readonly owner: string | undefined; readonly origin: string; draw(): Promise<CarrierFile | null> }

/**
 * WHOSE A CARRIER IS, AND WHAT IT SAYS, OFF ONE READ (`composition.draw`); null where nothing stands at the root. The bag that
 * answers the root owns it where a mirror holds that bag. THE OVERLAY OWNS ITS CARRIER: canon rests in the floor, and an edit of
 * one slot rests in a layer above it, so a root the floor answers belongs to the mirrored bag that answers one of the members its
 * file draws, rendered whole (overlay over floor). A family no mirrored bag touches projects nowhere: the floor's own bytes never reach a mirror.
 */
export async function carrierNow(core: ProjectorCore, rootUri: string): Promise<StandingCarrier | null> {
  const mirrored = (bagId: string): boolean => core.mirrors.some((m) => m.bagId === bagId);
  const origin = await bagNow(core, rootUri);
  if (origin === null) return null;
  // Only the floor's answer needs the members to say whose the file is; every other draw waits until a caller wants the file.
  if (origin !== FLOOR_BAG || mirrored(origin)) return { owner: mirrored(origin) ? origin : undefined, origin, draw: async () => (await core.composition.draw(rootUri))?.file ?? null };
  const drawn = await core.composition.draw(rootUri);
  return drawn === null ? null : { owner: [...drawn.bags.values()].find(mirrored), origin, draw: async () => drawn.file };
}

/** The bag whose live record answers `title`, off the stores; null where none does, a kāpae included. */
export async function bagNow(core: ProjectorCore, title: string): Promise<string | null> {
  const found = await core.composition.resolve(title);
  return found === null || found.record?.meta?.deleted === true ? null : found.bagId;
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
