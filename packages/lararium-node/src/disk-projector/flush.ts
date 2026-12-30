/**
 * THE FLUSH: render one carrier through the one render shore, site it, settle the homes a siting move left, skip a
 * byte-identical write, read the file's hash before the write (`capture.ts`), write body then sidecar, and sweep the mirrors
 * the carrier left. The `.meta` stages ahead of the body, so the gap between them shows on disk.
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
import { heldByLock, projectingLeg, refusalEnds } from "./capture.js";
import { lowerShadowAt } from "./dropped.js";
import { settleHomes, weighHomes } from "./homes.js";
import { _leavePending } from "./pending.js";
import { neverOnDisk, type StandingCarrier } from "./reconcile.js";
import { mirrorCarrierFiles, mirrorCarrierFilesAt, siteBase } from "./siting.js";
import { bytesAt, metaBeside, renderedOutput, landOver, stageWrite, stillHolds } from "./write.js";

/**
 * `signal`: the reconcile's own (the gate's settle aborts it). THE TOLD FLUSH TOUCHES NOTHING: each await may return after
 * the stop told it to end, so the flush reads the signal after each one and before every settle, write and unlink; the
 * record rests in the store, and the next start projects it.
 */
export async function flush(core: ProjectorCore, bagId: string, tiddlerUri: string, ownRecord = false, signal?: AbortSignal, stands?: StandingCarrier): Promise<void> {
  const mirror = core.mirrors.find((m) => m.bagId === bagId);
  if (!mirror || signal?.aborted) return;

  if (await neverOnDisk(core, mirror, tiddlerUri) || signal?.aborted) return;

  // Site the carrier by its own filetype — ONE render shore. The VM registry
  // hands back the chosen extension + bytes + any `.meta` sidecar, so a
  // memetic carrier sites `.mem` and a `.tid`/`.json`/`.md` record projects
  // back as its OWN file. The VM decides the type; the projector only sites.
  // A shadowed own record renders off its bag's own fields (`recordFileFn`), never the resolved view that hides it.
  const file = ownRecord ? await core.recordFileFn?.(bagId, tiddlerUri) ?? null
    : await (stands ? stands.draw() : core.carrierFileFn(tiddlerUri));
  if (file === null || signal?.aborted) return;
  const base = siteBase(core, mirror, file, tiddlerUri);
  if (!base) return;
  const relPath  = base + file.ext;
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
  const metaBody = metaBeside(candidate, file.metaBody);
  const metaHash = metaBody === undefined ? undefined : carrierHash("", metaBody);

  // Projection-side hash gate: bytes already on disk == would-write
  // bytes → skip the write entirely (no event for any watcher, no mtime
  // churn) — but still record the observation in the Synced tree. The gate
  // reads the MAIN body per-file; the Synced-tree OBSERVATION folds the `.meta`
  // in (the echo gate keys on the whole carrier, body + live metadata).
  const outputHash = contentHash(output);                       // body-only, for the per-file skip
  const obsHash    = carrierHash(output, metaBody);             // whole-carrier, for the Synced tree
  const metaPath   = metaBody !== undefined ? candidate + ".meta" : null;
  if (heldByLock(core, { bagId, uri: tiddlerUri, path: candidate }, metaPath)) return;
  const metaInSync = metaPath === null || (existsSync(metaPath) && safeReadEquals(metaPath, metaBody!));

  // ── THE HOMES THIS CARRIER LEFT ─────────────────────────────────────────
  // A siting rule that moved the carrier leaves its files at the earlier path. Two memories name that
  // path: this session's own siting, and the base, which stands at the content file its agreement held
  // and so remembers across a restart. A filetype change leaves one too, beside the fresh write (`.md` → `.tid`).
  // ONE FILE STANDS THROUGH THE WHOLE MOVE: each earlier home gets READ before anything writes, and leaves only once the
  // new file stands. A write the gate or the disk stops leaves the carrier at the home it had.
  const earlier: string[] = [];
  const previous = core.sited.get(sitedKey(bagId, tiddlerUri));
  if (previous !== undefined && previous !== base) {
    const was = confineMirrorWrite(mirror.mirrorRoot, previous, mirror.allowBagsRootFiles);
    if (was.ok) for (const f of carrierDiskFiles(was.path)) earlier.push(contentOf(f));
  }
  earlier.push(...basedHomes(core, mirror, tiddlerUri));
  earlier.push(...(mirrorCarrierFilesAt(mirror, base) ?? []).map((f) => contentOf(f)));
  const left = earlier.filter((home) => home !== candidate);
  const leaving = [left, bodyPending ? null : obsHash, candidate, `a move to ${candidate} takes ${tiddlerUri}`] as const;
  if (left.length > 0 && (await weighHomes(core, bagId, tiddlerUri, ...leaving)).held) return;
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
      if (!otherDocument(core, bagId, core.syncedTree.baseAt(syncedTreeKey(bagId, tiddlerUri), candidate))) pin(core, bagId, tiddlerUri, candidate, obsHash, metaHash);
      _leavePending(core, bagId, tiddlerUri);
      refusalEnds(core, { bagId, uri: tiddlerUri, path: candidate }, obsHash);
      if (!signal?.aborted && left.length > 0) await settleHomes(core, bagId, tiddlerUri, ...leaving);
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
  // WHAT THE GATE JUDGES, held to be read once more: the thread leaves this write while the disk confirms it, and a hand may save
  // the file meanwhile. The rename lands over the judged bytes alone; anything else asks a fresh reconcile, and the gate decides again.
  const judgedBody = bytesAt(candidate), judgedMeta = metaPath === null ? null : bytesAt(metaPath);
  const still = (): boolean => !signal?.aborted && stillHolds(candidate, judgedBody) && (metaPath === null || stillHolds(metaPath, judgedMeta));
  if (!await projectingLeg(core, { mirror, bagId, tiddlerUri, file, candidate, metaPath, isBinary, bodyPending, gateRecords, obsHash }) || signal?.aborted) return;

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
    // THE GAP SHOWS ON DISK: the `.meta` stages its temp before the body lands, so through the gap its temp stands beside the
    // fresh body, naming this writer; the face pool's watch (another thread) reads it and leaves the carrier unread (`sidecarStaged`).
    const sidecar = !bodyPending && metaPath !== null ? await stageWrite(core, metaPath, metaBody!) : null;
    let landed = true;
    try {
      if (!bodyPending) landed = await core.atomicWrite(candidate, writeBytes, still);
      if (sidecar !== null) {
        // The body's own confirmation gave a hand time to save the sidecar: it reads once more too.
        landed = landed && await landOver(sidecar, metaPath!, metaBody!, () => stillHolds(metaPath!, judgedMeta));
      }
      else if (metaPath !== null) landed = await core.atomicWrite(metaPath, metaBody!, still);
    } finally { await sidecar?.drop(); }
    if (!landed) {
      if (core.gate !== null && !core.stopping && !signal?.aborted) core.gate.mark(tiddlerUri);
      return;
    }
    // THE KĀPAE LOWERED: the carrier writes back, so a shadow standing at its stem leaves with the raise.
    lowerShadowAt(core, bagId, tiddlerUri, candidate.slice(0, candidate.length - extname(candidate).length) + KAPAE_EXT);
    // The observation names the WHOLE carrier; under a pending body it names the sidecar alone.
    pin(core, bagId, tiddlerUri, candidate, gateRecords, metaHash);
    // A SAVE BETWEEN THE BODY AND ITS `.meta` meets a watch that reads the pair as the house's own unfinished write and passes it by. The
    // hand worked over the body just written, so this agreement stands as its base, and the page owes one more look.
    if (sidecar !== null && !stillHolds(candidate, Buffer.from(writeBytes as string)) && core.gate !== null && !core.stopping) core.gate.mark(tiddlerUri);
    // The new file stands, so the homes it left leave now, each read once more.
    if (left.length > 0 && !signal?.aborted) await settleHomes(core, bagId, tiddlerUri, ...leaving);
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
