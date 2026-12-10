/**
 * THE FLUSH: render one carrier through the one render shore, site it, settle the homes a siting move left, skip a
 * byte-identical write, read the file's hash before the write (`capture.ts`), write body then sidecar, and sweep the mirrors
 * the carrier left.
 * Heleuma ha: see lararium/mesh/disk-projector-flush.
 */

import { writeFileSync, mkdirSync, existsSync, readFileSync } from "fs";
import { dirname, extname, resolve as resolvePath } from "path";
import { carrierHash } from "@lararium/mesh/crypto";
import { confineMirrorWrite } from "../bag-paths.js";
import { KAPAE_EXT } from "../kapae-shadow.js";
import { contentHash, syncedTreeKey } from "../synced-tree.js";
import type { ProjectorCore } from "./core.js";
import { sitedKey, safeReadEquals, contentOf } from "./entries.js";
import { carrierDiskFiles } from "./disk-files.js";
import { otherDocument, pin, basedHomes, mountsBag } from "./bases.js";
import { projectingLeg } from "./capture.js";
import { lowerShadowAt } from "./dropped.js";
import { settleHomes } from "./homes.js";
import { _leavePending } from "./pending.js";
import { neverOnDisk } from "./reconcile.js";
import { mirrorCarrierFiles, mirrorCarrierFilesAt, siteBase } from "./siting.js";
import { renderedOutput } from "./write.js";

/**
 * `signal`: the reconcile's own (the gate's settle aborts it). THE TOLD FLUSH TOUCHES NOTHING: each await may return after
 * the stop told it to end, so the flush reads the signal after each one and before every settle, write and unlink; the
 * record rests in the store, and the next start projects it.
 */
export async function flush(core: ProjectorCore, bagId: string, tiddlerUri: string, ownRecord = false, signal?: AbortSignal): Promise<void> {
  const mirror = core.mirrors.find((m) => m.bagId === bagId);
  if (!mirror || signal?.aborted) return;

  if (await neverOnDisk(core, mirror, tiddlerUri) || signal?.aborted) return;

  // Site the carrier by its own filetype — ONE render shore. The VM registry
  // hands back the chosen extension + bytes + any `.meta` sidecar, so a
  // memetic carrier sites `.mem` and a `.tid`/`.json`/`.md` record projects
  // back as its OWN file. The VM decides the type; the projector only sites.
  // A shadowed own record renders off its bag's own fields (`recordFileFn`), never the resolved view that hides it.
  const file = ownRecord ? await core.recordFileFn?.(bagId, tiddlerUri) ?? null
    : await core.carrierFileFn(tiddlerUri);
  if (file === null || signal?.aborted) return;
  const base = siteBase(core, mirror, file, tiddlerUri);
  if (!base) return;
  const relPath  = base + file.ext;
  const metaBody = file.metaBody;
  const isBinary  = file.encoding === "base64";
  // A POINTER carries no body: its raw bytes come from the local cid/ tier, verified by hash.
  // The whole file lands beside the `.meta`; a miss or a fault lands the `.meta` alone (the
  // content file neither written nor swept — a file the projector did not write is not its own).
  const { pointerBytes, bodyPending, output } = await renderedOutput(core, tiddlerUri, file);
  if (signal?.aborted) return;
  const writeBytes: string | Buffer = pointerBytes ?? (isBinary ? Buffer.from(output, "base64") : output);

  // The disk ward — sovereign-island write confinement (bag-paths). Cascade
  // output counts as untrusted; refusals surface LOUDLY, never silently.
  const gate = confineMirrorWrite(mirror.mirrorRoot, relPath, mirror.allowBagsRootFiles);
  if (!gate.ok) {
    console.error(`[disk-ward] write refused (${mirror.bagId} <- ${tiddlerUri}): ${gate.reason}`);
    core.onRefusal?.({ bagId: mirror.bagId, uri: tiddlerUri, reason: gate.reason });
    return;
  }
  const candidate = gate.path;

  // Projection-side hash gate: bytes already on disk == would-write
  // bytes → skip the write entirely (no event for any watcher, no mtime
  // churn) — but still record the observation in the Synced tree. The gate
  // reads the MAIN body per-file; the Synced-tree OBSERVATION folds the `.meta`
  // in (the echo gate keys on the whole carrier, body + live metadata).
  const outputHash = contentHash(output);                       // body-only, for the per-file skip
  const obsHash    = carrierHash(output, metaBody);             // whole-carrier, for the Synced tree
  const metaPath   = metaBody !== undefined ? candidate + ".meta" : null;
  const metaInSync = metaPath === null || (existsSync(metaPath) && safeReadEquals(metaPath, metaBody!));

  // ── THE HOMES THIS CARRIER LEFT ─────────────────────────────────────────
  // A siting rule that moved the carrier leaves its files at the earlier path. Two memories name that
  // path: this session's own siting, and the base, which stands at the content file its agreement held
  // and so remembers across a restart. Each earlier home gets READ before anything unlinks or writes.
  const earlier: string[] = [];
  const previous = core.sited.get(sitedKey(bagId, tiddlerUri));
  if (previous !== undefined && previous !== base) {
    const was = confineMirrorWrite(mirror.mirrorRoot, previous, mirror.allowBagsRootFiles);
    if (was.ok) for (const f of carrierDiskFiles(was.path)) earlier.push(contentOf(f));
  }
  earlier.push(...basedHomes(core, mirror, tiddlerUri));
  const left = earlier.filter((home) => home !== candidate);
  if (left.length > 0 && !await settleHomes(core, bagId, tiddlerUri, left, bodyPending ? null : obsHash, candidate, `a siting moves ${tiddlerUri}`)) return;
  if (signal?.aborted) return;
  core.sited.set(sitedKey(bagId, tiddlerUri), base);
  try {
    // The body-skip reads BYTES for a binary file (a utf8 read would mangle the
    // raw bytes and never match), else hashes the utf8 text against the carrier.
    // A pending pointer body never compares — nothing to write, nothing to skip.
    const bodyInSync = !bodyPending && existsSync(candidate) && (isBinary
      ? readFileSync(candidate).equals(writeBytes as Buffer)
      : contentHash(readFileSync(candidate, "utf-8")) === outputHash);
    if (bodyInSync && metaInSync) {
      // Another document's file already says what these records render: its own base stays, and nothing writes.
      if (!otherDocument(core, bagId, core.syncedTree.baseAt(syncedTreeKey(bagId, tiddlerUri), candidate))) pin(core, bagId, tiddlerUri, candidate, obsHash);
      _leavePending(core, bagId, tiddlerUri);
      if (!signal?.aborted) await sweepLeftMirrors(core, bagId, tiddlerUri, candidate, bodyPending ? null : obsHash);
      return;
    }
  } catch { /* unreadable existing file — fall through to the gate */ }
  // A pointer whose bytes the tier lacks, and which declares no sidecar, holds nothing to write.
  if (bodyPending && metaPath === null) return;

  // ── THE HASH BEFORE THE WRITE ───────────────────────────────────────────
  // The byte-skip above answers only the cheap identity (disk bytes == would-write bytes). Everything it did not
  // answer reads the file against the base at its path: a file a hand moved goes to capture, and nothing writes over it.
  // A POINTER WHOSE BYTES THE TIER LACKS projects its sidecar alone, and that sidecar meets the same read.
  const gateRecords = bodyPending ? carrierHash("", metaBody) : obsHash;
  if (!await projectingLeg(core, { mirror, bagId, tiddlerUri, file, candidate, metaPath, isBinary, bodyPending, gateRecords, obsHash }) || signal?.aborted) return;

  // ── A SIBLING AT AN EARLIER EXTENSION ───────────────────────────────────
  // A filetype change re-sites the carrier at a new extension (`.md` → `.tid`), and the file at the
  // earlier one would orphan beside the fresh write. It gets READ before this write lands: agreed, it
  // leaves; holding a hand's bytes, it goes to capture first, and nothing writes this reading.
  const siblings = (mirrorCarrierFilesAt(mirror, base) ?? []).map((f) => contentOf(f)).filter((home) => home !== candidate);
  if (siblings.length > 0 && !await settleHomes(core, bagId, tiddlerUri, siblings, bodyPending ? null : obsHash, candidate, `a filetype change moves ${tiddlerUri}`)) return;
  if (signal?.aborted) return;
  core.writing.add(tiddlerUri);
  try {
    mkdirSync(dirname(candidate), { recursive: true });
    // Atomic write (§2 law): temp in the SAME dir, fsync, rename, fsync the dir — no watcher or
    // editor ever observes a torn carrier; a crash leaves only a temp file.
    // A pointer whose bytes the tier lacks writes no content file at all.
    //
    // THE ORDER: BODY FIRST, THEN `.meta`. Each lands atomically and durably before the next starts, so a crash
    // between them leaves the fresh body beside the prior sidecar, never a fresh sidecar over a prior body: a
    // `.meta` names the fields of the body it sits beside, and a stale body under fresh fields would read as a carrier
    // nobody wrote. The Synced-tree agreement lands after both, so a crash between them leaves no agreement
    // claiming the pair, and the next reconcile reads the disk against the records afresh.
    if (!bodyPending) core.atomicWrite(candidate, writeBytes);
    if (metaPath !== null) core.atomicWrite(metaPath, metaBody!);
    // THE KĀPAE LOWERED: the carrier writes back, so a shadow standing at its stem leaves with the raise.
    lowerShadowAt(core, bagId, tiddlerUri, candidate.slice(0, candidate.length - extname(candidate).length) + KAPAE_EXT);
    // The observation names the WHOLE carrier; under a pending body it names the sidecar alone.
    pin(core, bagId, tiddlerUri, candidate, gateRecords);
    // A bag counts as projected once a file of it stands: a pending body with no sidecar wrote nothing yet.
    if ((!bodyPending || metaPath !== null) && !core.projectedBags.has(bagId)) {
      core.projectedBags.add(bagId);
      const projected = { bagId, path: mirror.mirrorRoot };
      core.journal?.append("bag-projected", projected);
      core.onBagProjected?.(projected);
    }
    if (core.debugJson && core._tw5) {
      const jsonStr = (core._tw5.$tw.wiki as { getTiddlerAsJson?: (t: string) => string })
        .getTiddlerAsJson?.(tiddlerUri);
      if (jsonStr) {
        // Ride as a `.json` AFTER the full filename (`base.mem.json`), not
        // `base.json` — a bare-stem sibling would be a carrier of stem `base`,
        // and the straggler sweep would delete it every flush. The double
        // extension keeps it OUT of `carrierDiskFiles`' single-segment match.
        const jsonPath = candidate + ".json";
        writeFileSync(jsonPath, jsonStr, "utf-8");
      }
    }
    if (!core._firstFlushDone) {
      core._firstFlushDone = true;
      core.readinessMap?.mark("disk-projector");
    }
  } finally {
    core.writing.delete(tiddlerUri);
  }

  if (!signal?.aborted) await sweepLeftMirrors(core, bagId, tiddlerUri, candidate, bodyPending ? null : obsHash);
}

/**
 * Unlink stale files from OTHER mirrors once this flush settled its own mirror, whether it wrote bytes
 * or found them already standing, but ONLY where the carrier has genuinely LEFT that bag (a true MOVE,
 * e.g. promotion wiki-bag → lares-bag, cleaning the scratch file it left). The seed's leaf-bag road LOADs onto
 * a working layer and MOVEs it into canon, whose mirror already holds the bytes: that flush writes nothing
 * and still clears the working mirror's copy here.
 */
export async function sweepLeftMirrors(core: ProjectorCore, bagId: string, tiddlerUri: string, candidate: string, settleHash: string | null): Promise<void> {
  // A carrier that STILL LIVES in a bag — a working edit SHADOWING its canon copy — keeps
  // its file there: `bagsHolding` reports every bag holding it, and a bag on
  // that list never gets its file unlinked. Without the callback, the unlink
  // clears every other mirror by path. One gate, one choke-point: the unlink
  // path routes through the ward like every other mirror touch.
  if (core.bagsHolding) core.measure.holdsSinceChange++;
  const holdingBags = core.bagsHolding ? new Set(await core.bagsHolding(tiddlerUri)) : null;
  // A MIRROR ROOT A HOLDING BAG SHARES STAYS WHOLE: two mirrors over one root resolve one carrier to one file, and the bag
  // that left proves nothing about a file its neighbour still owns (the same law `_scheduleUnlinkByTitle` reads).
  const keptRoots = new Set(core.mirrors.filter((m) => holdingBags?.has(m.bagId)).map((m) => resolvePath(m.mirrorRoot)));
  for (const otherMirror of core.mirrors) {
    // This flush's own mirror settled its homes above.
    if (otherMirror.bagId === bagId) continue;
    // The carrier still lives in this bag (shadowed, not moved) → keep its file.
    if (holdingBags?.has(otherMirror.bagId)) continue;
    if (keptRoots.has(resolvePath(otherMirror.mirrorRoot))) continue;
    // A mirror over a bag this composition never mounted proves nothing about its files, and household canon at its source
    // never leaves because a carrier left the bag: the checkout keeps it until a hand's `git checkout` takes it.
    if (!mountsBag(core, otherMirror.bagId) || otherMirror.canonSource === true) continue;
    const staleFiles = mirrorCarrierFiles(core, otherMirror, tiddlerUri);
    if (staleFiles === null) continue;
    // Never unlink what THIS flush just wrote. Path identity — not bag
    // identity — marks the live file: the base derives from the URI alone,
    // so the current bag, AND any mirror sharing this mirrorRoot, resolves to
    // the SAME files. The path guard closes the co-rooted self-deletion
    // structurally — no mirror config can trigger it (the `.meta` sidecar
    // rides beside the body under the same guard).
    const homes = staleFiles.map((f) => contentOf(f)).filter((home) => home !== candidate);
    // The carrier left this mirror's bag: each file it left there gets read first. One that says what the
    // records render (or stands where its base left it) leaves; one a hand edited goes to capture first.
    if (await settleHomes(core, otherMirror.bagId, tiddlerUri, homes, settleHash, null, `${tiddlerUri} left ${otherMirror.bagId} for ${bagId}`)) {
      core.sited.delete(sitedKey(otherMirror.bagId, tiddlerUri));
    }
  }
}

/** What a fold answers: the canon carrier file it wrote, or a named refusal that wrote nothing. */
export type FoldOutcome =
  | { readonly ok: true; readonly path: string }
  | { readonly ok: false; readonly refusal: "floor-fold-unavailable"; readonly why: string };

/**
 * THE FOLD (floor-design §6, §7, §18 G5): a person folds a moved-under overlay entry into canon. The carrier renders off the
 * resolved view (the overlay over the floor), sites in its bag's checkout canon mirror and writes over whatever the file holds
 * now, since a person named this record and this file; the agreement pins what it wrote. The fold clears nothing itself: the
 * checkout's next hint re-cuts the floor, the floor then carries these bytes, and adoption (G7) retracts the entry.
 * Only a mirror at the house's checkout canon source folds: every other mirror answers `floor-fold-unavailable`.
 */
export async function foldCarrier(core: ProjectorCore, bagId: string, tiddlerUri: string): Promise<FoldOutcome> {
  const unavailable = (why: string): FoldOutcome => ({ ok: false, refusal: "floor-fold-unavailable", why });
  const mirror = core.mirrors.find((m) => m.bagId === bagId);
  if (!mirror || mirror.canonSource !== true) return unavailable(`${bagId} projects to no checkout canon source here; a release house keeps the edit as its overlay until it proposes the change upstream`);
  const file = await core.carrierFileFn(tiddlerUri);
  if (file === null) return unavailable(`${tiddlerUri} renders no carrier file`);
  const base = siteBase(core, mirror, file, tiddlerUri);
  if (!base) return unavailable(`${tiddlerUri} sites no file in ${bagId}'s mirror`);
  const gate = confineMirrorWrite(mirror.mirrorRoot, base + file.ext, mirror.allowBagsRootFiles);
  if (!gate.ok) return unavailable(`the disk ward refuses ${tiddlerUri}: ${gate.reason}`);
  const { pointerBytes, bodyPending, output } = await renderedOutput(core, tiddlerUri, file);
  if (bodyPending) return unavailable(`${tiddlerUri}'s body rests by pointer and this vessel's tier lacks its bytes`);
  const candidate = gate.path;
  const metaPath = file.metaBody !== undefined ? candidate + ".meta" : null;
  core.writing.add(tiddlerUri);
  try {
    mkdirSync(dirname(candidate), { recursive: true });
    core.atomicWrite(candidate, pointerBytes ?? (file.encoding === "base64" ? Buffer.from(output, "base64") : output));
    if (metaPath !== null) core.atomicWrite(metaPath, file.metaBody!);
    core.sited.set(sitedKey(bagId, tiddlerUri), base);
    pin(core, bagId, tiddlerUri, candidate, carrierHash(output, file.metaBody));
  } finally {
    core.writing.delete(tiddlerUri);
  }
  return { ok: true, path: candidate };
}
