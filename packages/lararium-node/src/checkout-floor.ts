/**
 * checkout-floor — THE HOUSE'S OWN FLOOR, CUT FROM ITS CHECKOUT (floor-design §3, §14 Q4, §15 C0). A house whose canon source
 * stands in a checkout cuts the checkout's public house-canon `bags/` into a floor beneath every recipe: one record index per
 * bag named in the manifest (title -> envelope CID and fields, `floor-envelope`), and every record's envelope resting in the
 * house's runtime CAS under that CID, so a reader verifies one record by the one hash its index names. The manifest carries the
 * genesis floor's code fields (engine, plugins): canon changes and code changes never ride one step.
 *
 * ONE HOME PER MEMBER: the cut rests in the runtime CAS the islands read (`<vessel>/replica/cas`), and one pointer file beside it
 * names the manifest CID the house reads, with the checkout commit that cut stood at beside it (`canon-git-reader` asks that commit
 * first). Both outlive a restart, so a start over unmoved canon writes no member, and a checkout that refuses a cut finds the last
 * verified floor. The pointer moves whole (one rename), so a reader sees the floor and its commit before the move or after it, never
 * a mix. The commit never enters the manifest: a commit that moves no page renames no floor.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { cutFloor, floorBlobCids, floorCutMembers, floorManifestBytes, readFloorIndex, readFloorManifest, resolveFloor, type FloorBlob, type FloorIndex, type FloorManifest } from "@lararium/mesh/floor-manifest";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import type { LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { readVerifiedCasBlobFromFs, layReplicaEntriesFs } from "./node-cas.js";
import { atomicWriteFileSync } from "./fs-atomic.js";
import { checkoutCanonStands, readCheckoutCanon, type CheckoutCanon } from "./genesis-floor.js";
import { readGitHead } from "./git-tree-reader.js";

/** The pointer file: the manifest CID the house reads, then the commit its cut stood at, beside the CAS its members rest in. */
const pointerOf = (casDir: string): string => join(dirname(casDir), "checkout-floor");
const HEX64 = /^[0-9a-f]{64}$/, COMMIT = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;

/** Write the pointer where it says anything new. Answers whether it moved to another manifest. */
function pointAt(casDir: string, manifestCid: string, commit: string | null): boolean {
  const was = readPointer(casDir);
  if (was[0] !== manifestCid || was[1] !== commit) atomicWriteFileSync(pointerOf(casDir), `${[manifestCid, ...(commit === null ? [] : [commit])].join(" ")}\n`);
  return was[0] !== manifestCid;
}
function readPointer(casDir: string): readonly [manifestCid: string | null, commit: string | null] {
  try {
    const [cid = "", commit = ""] = readFileSync(pointerOf(casDir), "utf8").trim().split(" ");
    return HEX64.test(cid) ? [cid, COMMIT.test(commit) ? commit : null] : [null, null];
  } catch { return [null, null]; }
}

/** One member of a cut: bytes and the CID that names them. */
export type FloorMember = FloorBlob;

/** A bag's index off its own cut bytes. */
function readIndexOf(blob: FloorBlob): FloorIndex {
  const read = readFloorIndex(blob.bytes, blob.cid);
  if ("refusal" in read) throw new Error(`[checkout-floor] ${read.refusal}: ${read.reason}`);
  return read.index;
}

export interface CheckoutFloorCut {
  readonly manifest: FloorManifest;
  readonly manifestCid: string;
  /** The commit the checkout's HEAD named as the cut began; null where none stood. A page edited past it rests in no commit yet. */
  readonly commit: string | null;
  /** The members a mount reads whole: the manifest and each record index. */
  readonly mountMembers: readonly FloorMember[];
  /** Every record's envelope CID by title, across the bags the cut keys. */
  readonly bodies: Readonly<Record<string, string>>;
  /** Members this cut wrote into the floor's CAS (zero over unmoved canon). */
  readonly written: number;
  /** Whether the pointer moved to a new manifest. */
  readonly moved: boolean;
  /** The carrier paths this cut read (the next cut's `known`). */
  readonly paths: readonly string[];
  /** The canon this cut read, by its walk and each carrier's digest: what `checkoutFloorStands` reads the checkout against. */
  readonly canon: Pick<CheckoutCanon, "slugs" | "paths" | "digests">;
}

/** Whether the checkout still stands as `cut` read it: a walk and a digest of each carrier, and no cut. */
export const checkoutFloorStands = (repoRoot: string, cut: CheckoutFloorCut): boolean => checkoutCanonStands(repoRoot, cut.canon);

/** The checkout moved between the cut's read and its publication: the pointer stays, and the cut asks another pass. */
export class CheckoutMovedMidCut extends Error {
  constructor() { super("[checkout-floor] the checkout moved while the cut read it; the pointer stays for another pass"); }
}

/** The checkout holds source this house never got built from (`house-source`): its canon waits for the house that runs that code. */
export class CheckoutAheadOfCode extends Error {
  constructor(packages: readonly string[]) { super(`the checkout holds other code than this house runs (${packages.join(", ")}), so its canon pages wait for the next raise, which takes both together`); }
}

/** The manifest CID the pointer names, or null where no cut rests there yet (or the pointer names no CID). */
export const readCheckoutFloorPointer = (casDir: string): string | null => readPointer(casDir)[0];

/** The checkout commit the pointer's cut stood at, or null where the pointer names none. */
export const readCheckoutFloorCommit = (casDir: string): string | null => readPointer(casDir)[1];

/** One member off the CAS, verified against its CID; null where it rests nowhere or its bytes hash elsewhere. */
export function readCheckoutFloorMember(casDir: string, cid: string): Uint8Array | null {
  return HEX64.test(cid) ? readVerifiedCasBlobFromFs(cid, casDir) : null;
}

/**
 * CUT THE CHECKOUT INTO THE HOUSE FLOOR: read the checkout's canon (`readCheckoutCanon`), assemble it through the one floor cut
 * (`cutFloor`: one record index per bag), rest every record's envelope and every mount member in
 * the runtime CAS, then move the pointer whole.
 * `engine` and `plugins` carry the genesis floor's code fields. Throws where the checkout refuses a cut (a torn frame, a title
 * two bags carry); the pointer then keeps the floor it named.
 */
export function cutCheckoutFloor(opts: {
  readonly repoRoot: string; readonly casDir: string; readonly engine: string; readonly plugins: string;
  /** Which of the house's packages the checkout holds in another shape than it runs (`sourceAheadOf`): any one refuses the cut. */
  readonly ahead?: () => readonly string[];
  /** Whether git still writes this checkout (`checkoutMoves`): the cut then asks another pass. */
  readonly moving?: () => boolean;
  /** Stage every member (envelopes, indexes, manifest) where islands read them, BEFORE the pointer moves (§18 G8); a throw keeps the pointer. */
  readonly stage?: (members: readonly FloorMember[]) => void;
  /** The carrier paths the last published cut read: a known path still on disk that declares nothing refuses the cut (§18 G8). */
  readonly known?: readonly string[];
}): CheckoutFloorCut {
  if (opts.moving?.()) throw new CheckoutMovedMidCut();
  const ahead = opts.ahead?.() ?? [];
  if (ahead.length > 0) throw new CheckoutAheadOfCode(ahead);
  const commit = readGitHead(opts.repoRoot);
  // ONE READ, CAPTURED: a fresh walk, every carrier's bytes read once; the cut, the staging and the verify all answer to it.
  const canon = readCheckoutCanon(opts.repoRoot, { fresh: true, ...(opts.known ? { known: opts.known } : {}) });
  const { bags } = canon;
  const cut = cutFloor({ bags: bags as unknown as Record<string, Record<string, LarTiddlerRecord>>, engine: opts.engine, plugins: opts.plugins });
  const { mount, envelopes } = floorCutMembers(cut);
  const mountMembers: FloorMember[] = [...mount];
  const bodies: Record<string, string> = {};
  for (const slug of Object.keys(cut.bags)) for (const [title, entry] of Object.entries(readIndexOf(cut.bags[slug]!.index))) bodies[title] = entry.cid;
  const { manifest, manifestCid } = cut;
  // PRESENCE PROVES NOTHING (floor-design §18 G1): a member at rest counts only where its bytes still hash to its name.
  const written = layReplicaEntriesFs([...envelopes, ...mountMembers], opts.casDir);
  opts.stage?.([...envelopes, ...mountMembers]);
  // THE SECOND LOOK before publication (§18 G8): the walk and every read file's bytes must stand as the read captured them.
  if (opts.moving?.() || !checkoutCanonStands(opts.repoRoot, canon)) throw new CheckoutMovedMidCut();
  const moved = pointAt(opts.casDir, manifestCid, commit);
  return { manifest, manifestCid, commit, mountMembers, bodies, written, moved, paths: canon.paths, canon: { slugs: canon.slugs, paths: canon.paths, digests: canon.digests } };
}

/**
 * THE SAME CANON UNDER OTHER CODE: a cut's record indexes named by a manifest carrying `engine` and `plugins`. The manifest alone
 * holds the code fields, so no carrier reads again and every envelope rests where the cut laid it; the bytes equal a whole re-cut's
 * over unmoved canon. The mount members stage and the pointer moves whole, as a cut's do.
 */
export function restampCheckoutFloor(cut: CheckoutFloorCut, opts: {
  readonly casDir: string; readonly engine: string; readonly plugins: string; readonly stage?: (members: readonly FloorMember[]) => void;
}): CheckoutFloorCut {
  const manifest: FloorManifest = { ...cut.manifest, engine: opts.engine, plugins: opts.plugins };
  const bytes = floorManifestBytes(manifest);
  const manifestCid = sha256HexBytesSync(bytes);
  const mountMembers: FloorMember[] = [{ cid: manifestCid, bytes }, ...cut.mountMembers.filter((m) => m.cid !== cut.manifestCid)];
  const written = layReplicaEntriesFs(mountMembers, opts.casDir);
  opts.stage?.(mountMembers);
  const moved = pointAt(opts.casDir, manifestCid, cut.commit);
  return { ...cut, manifest, manifestCid, mountMembers, written, moved };
}

/**
 * THE LAST VERIFIED CHECKOUT FLOOR (floor-design §18 G4): where a recut refuses, the floor the pointer still names, read whole
 * through `body` (the vessel hands its one house reader; the runtime CAS alone by default), every member verified by CID, and staged
 * where islands read it. Null names
 * no verified floor (no pointer, or a member gone or corrupt), with the reason: the caller then mounts the baked floor and
 * names the cut failure, never an unrelated release.
 */
export async function lastVerifiedCheckoutFloor(casDir: string, stage?: (members: readonly FloorMember[]) => void, body: (cid: string) => Uint8Array | null = (cid) => readCheckoutFloorMember(casDir, cid)): Promise<{ readonly cid: string } | { readonly cid: null; readonly reason: string }> {
  const cid = readCheckoutFloorPointer(casDir);
  if (cid === null) return { cid: null, reason: "no checkout floor cut rests in this house" };
  const floor = await resolveFloor(cid, async (c) => body(c));
  if ("refusal" in floor) return { cid: null, reason: `the last checkout floor ${cid.slice(0, 12)}… reads no longer whole (${floor.refusal}): ${floor.reason}` };
  const members: FloorMember[] = [];
  // The plugins offering rests with genesis in the runtime CAS, never in the floor's own: every member the floor cut wrote stages.
  for (const member of floorBlobCids(cid, floor.manifest, undefined, floor.indexes)) {
    const bytes = body(member);
    if (bytes) members.push({ cid: member, bytes });
  }
  stage?.(members);
  return { cid };
}

/** The code fields (engine, plugins) a manifest's bytes name, or null where the bytes read as no floor manifest. */
export function floorCodeFieldsOf(manifestBytes: Uint8Array | null): { readonly engine: string; readonly plugins: string } | null {
  if (!manifestBytes) return null;
  const read = readFloorManifest(manifestBytes);
  return "refusal" in read ? null : { engine: read.manifest.engine, plugins: read.manifest.plugins };
}

/** What a person reads about pages git has never met: the first by name, the rest by count, and the act that lands them. */
export function untrackedWords(pages: readonly string[]): string | null {
  const [first] = pages;
  if (first === undefined) return null;
  return pages.length === 1
    ? `git tracks no ${first} yet; \`git add ${first}\` lets it in`
    : `git tracks no ${first} yet, nor ${pages.length - 1} more; \`git add\` each one you mean to keep (\`git status bags\` lists them)`;
}

/** A pass reads afresh this many times while the checkout keeps moving under it; the next hint runs it again. */
const MOVING_REREADS = 3;

/**
 * THE CHECKOUT'S HINTS RE-CUT ITS FLOOR (floor-design §4, §17 C0b, §18 G8): a disk event under `bags/` only hints; each settled
 * wave and the arm's catch-up request a pass, and the hash decides whether the floor moved (unmoved canon writes nothing and
 * leaves the pointer). Passes run ONE AT A TIME: a hint heard during a pass asks one more pass after it, and a cut that finds the
 * checkout moved under its read (`CheckoutMovedMidCut`) reads afresh. Each pass hands the cut the carrier paths the last
 * published cut read (`known`), so a known carrier that loses its frame refuses rather than vanishing, and a withdrawn path names
 * itself. A moved floor reaches `moved` once; a refused cut names why and keeps the floor that stands. No clock decides: no
 * timer re-reads the disk, and the seat only folds a host task's hints into one wave. The seam commits nothing.
 */
export function checkoutFloorPorts(o: {
  readonly cut: (known: readonly string[] | null) => CheckoutFloorCut;
  readonly moved: (cut: CheckoutFloorCut) => void | Promise<void>;
  /** The carrier paths the floor standing now was cut from (the boot's cut), where one stands. */
  readonly known?: readonly string[];
  /** Hears why the checkout's canon waits, and null once a pass finds it standing in the floor again; a person reads it there. */
  readonly waits?: (why: string | null) => void;
  /** Whether the checkout still stands as the floor standing now read it: a pass that finds it so cuts nothing. */
  readonly stands?: () => boolean;
  /** The canon pages saved in the checkout that git tracks nowhere (`untrackedCanonPages`): no cut reads them, so a landed pass says them. */
  readonly untracked?: () => readonly string[];
  readonly log?: (line: string) => void;
}): { catchUp: () => Promise<void>; wave: (files: readonly string[]) => Promise<void>; commit: () => Promise<{ committed: false; why: "checkout-history" }> } {
  const log = o.log ?? ((line: string) => console.log(`[floor] ${line}`));
  let known: readonly string[] | null = o.known ?? null;
  // The floor reads what git tracks. A page outside git moves no floor and refuses none, so only these words tell its writer.
  // A cut that refused says its own reason first, and the pages git never met beside it.
  const settled = (refused: string | null = null): void => {
    let pages: string | null = null;
    try { pages = untrackedWords(o.untracked?.() ?? []); }
    catch (error) { pages = error instanceof Error ? error.message : String(error); }
    o.waits?.([refused, pages].filter((why) => why !== null && why !== "").filter((why, at, all) => all.indexOf(why) === at).join("; ") || null);
  };
  const pass = async (): Promise<boolean> => {
    // THE BOOT'S CUT ANSWERS THE ARM'S CATCH-UP: over canon nothing moved since, a pass reads digests and cuts nothing.
    if (o.stands?.() === true) { settled(); return true; }
    let cut: CheckoutFloorCut;
    try { cut = o.cut(known); }
    catch (error) {
      if (error instanceof CheckoutMovedMidCut) return false;
      const why = error instanceof Error ? error.message : String(error);
      log(`the checkout refused a floor cut; the standing floor keeps: ${why}`);
      settled(why);
      return true;
    }
    const withdrawn = known ? known.filter((path) => !cut.paths.includes(path)) : [];
    if (withdrawn.length > 0) log(`the checkout withdrew ${withdrawn.length} carrier(s) from the floor: ${withdrawn.join(", ")}`);
    known = cut.paths;
    if (cut.moved) await o.moved(cut);
    settled();
    return true;
  };
  let running: Promise<void> | null = null;
  let again = false;
  const drain = async (): Promise<void> => {
    let moving = 0;
    while (again) {
      again = false;
      if (await pass()) { moving = 0; continue; }
      if (++moving >= MOVING_REREADS) { log("the checkout kept moving under the cut; the standing floor keeps until the next hint"); continue; }
      again = true;
    }
  };
  const request = (): Promise<void> => {
    again = true;
    running ??= drain().finally(() => { running = null; });
    return running;
  };
  return { catchUp: request, wave: async () => { await request(); }, commit: async () => ({ committed: false, why: "checkout-history" }) };
}
