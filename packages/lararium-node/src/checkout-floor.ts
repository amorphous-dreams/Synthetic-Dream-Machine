/**
 * checkout-floor — THE HOUSE'S OWN FLOOR, CUT FROM ITS CHECKOUT (floor-design §3, §14 Q4, §15 C0). A house whose canon source
 * stands in a checkout cuts the checkout's public house-canon `bags/` into a floor beneath every recipe: one record index per
 * bag named in the manifest (title -> envelope CID and fields, `floor-envelope`), and every record's envelope resting in the
 * floor's own CAS under that CID, so a reader verifies one record by the one hash its index names. The manifest carries the
 * genesis floor's code fields (engine, plugins): canon changes and code changes never ride one step.
 *
 * The cut rests under `<root>/cache/floor/`, never tracked: `cas/<cid>` holds every member, and `manifest` names the manifest
 * CID the house reads. The pointer moves whole (one rename), so a reader sees the floor before the move or the floor after it, never a mix. A cut
 * over unmoved canon writes no member and leaves the pointer's bytes as they stand.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { cutFloor, floorBlobCids, floorCutMembers, floorManifestBytes, readFloorIndex, readFloorManifest, resolveFloor, type FloorBlob, type FloorIndex, type FloorManifest } from "@lararium/mesh/floor-manifest";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import type { LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { larCacheHome } from "./vessel-paths.js";
import { atomicWriteFileSync } from "./fs-atomic.js";
import { checkoutCanonStands, readCheckoutCanon, type CheckoutCanon } from "./genesis-floor.js";

/** The floor cut's home under the house cache: `<root>/cache/floor`. */
export function checkoutFloorDir(cacheHome: string = larCacheHome()): string { return join(cacheHome, "floor"); }
/** The members' home inside a floor dir: every blob by its CID. */
export function checkoutFloorCasDir(floorDir: string): string { return join(floorDir, "cas"); }
/** The pointer file naming the manifest CID the house reads. */
const POINTER = "manifest";
const HEX64 = /^[0-9a-f]{64}$/;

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

/** Write one member under its CID unless it already rests there: a temp beside it, one rename. Bytes that hash elsewhere refuse. */
function restMember(casDir: string, member: FloorMember): boolean {
  const path = join(casDir, member.cid);
  if (sha256HexBytesSync(member.bytes) !== member.cid) throw new Error(`[checkout-floor] member bytes fail their CID ${member.cid}`);
  // PRESENCE PROVES NOTHING (floor-design §18 G1): a member at rest counts only where its bytes still hash to its name; a corrupt
  // one gets rewritten.
  if (existsSync(path)) {
    try { if (sha256HexBytesSync(new Uint8Array(readFileSync(path))) === member.cid) return false; } catch { /* unreadable: rewrite */ }
  }
  const tmp = `${path}.${process.pid}.tmp`;
  writeFileSync(tmp, member.bytes);
  renameSync(tmp, path);
  return true;
}

/** The manifest CID the floor dir's pointer names, or null where no cut rests there yet (or the pointer names no CID). */
export function readCheckoutFloorPointer(floorDir: string): string | null {
  try {
    const cid = readFileSync(join(floorDir, POINTER), "utf8").trim();
    return HEX64.test(cid) ? cid : null;
  } catch { return null; }
}

/** One member off the floor's CAS, verified against its CID; null where it rests nowhere or its bytes hash elsewhere. */
export function readCheckoutFloorMember(floorDir: string, cid: string): Uint8Array | null {
  if (!HEX64.test(cid)) return null;
  try {
    const bytes = new Uint8Array(readFileSync(join(checkoutFloorCasDir(floorDir), cid)));
    return sha256HexBytesSync(bytes) === cid ? bytes : null;
  } catch { return null; }
}

/**
 * CUT THE CHECKOUT INTO THE HOUSE FLOOR: read the checkout's canon (`readCheckoutCanon`), assemble it through the one floor cut
 * (`cutFloor`: one record index per bag), rest every record's envelope and every mount member in
 * `<floorDir>/cas/`, then move the pointer whole.
 * `engine` and `plugins` carry the genesis floor's code fields. Throws where the checkout refuses a cut (a torn frame, a title
 * two bags carry); the pointer then keeps the floor it named.
 */
export function cutCheckoutFloor(opts: {
  readonly repoRoot: string; readonly floorDir: string; readonly engine: string; readonly plugins: string;
  /** Stage every member (envelopes, indexes, manifest) where islands read them, BEFORE the pointer moves (§18 G8); a throw keeps the pointer. */
  readonly stage?: (members: readonly FloorMember[]) => void;
  /** The carrier paths the last published cut read: a known path still on disk that declares nothing refuses the cut (§18 G8). */
  readonly known?: readonly string[];
}): CheckoutFloorCut {
  // ONE READ, CAPTURED: a fresh walk, every carrier's bytes read once; the cut, the staging and the verify all answer to it.
  const canon = readCheckoutCanon(opts.repoRoot, { fresh: true, ...(opts.known ? { known: opts.known } : {}) });
  const { bags } = canon;
  const casDir = checkoutFloorCasDir(opts.floorDir);
  mkdirSync(casDir, { recursive: true });
  const cut = cutFloor({ bags: bags as unknown as Record<string, Record<string, LarTiddlerRecord>>, engine: opts.engine, plugins: opts.plugins });
  const { mount, envelopes } = floorCutMembers(cut);
  const mountMembers: FloorMember[] = [...mount];
  const bodies: Record<string, string> = {};
  for (const slug of Object.keys(cut.bags)) for (const [title, entry] of Object.entries(readIndexOf(cut.bags[slug]!.index))) bodies[title] = entry.cid;
  const { manifest, manifestCid } = cut;
  let written = 0;
  for (const member of [...envelopes, ...mountMembers]) if (restMember(casDir, member)) written += 1;
  opts.stage?.([...envelopes, ...mountMembers]);
  // THE SECOND LOOK before publication (§18 G8): the walk and every read file's bytes must stand as the read captured them.
  if (!checkoutCanonStands(opts.repoRoot, canon)) throw new CheckoutMovedMidCut();
  const moved = readCheckoutFloorPointer(opts.floorDir) !== manifestCid;
  if (moved) atomicWriteFileSync(join(opts.floorDir, POINTER), `${manifestCid}\n`);
  return { manifest, manifestCid, mountMembers, bodies, written, moved, paths: canon.paths, canon: { slugs: canon.slugs, paths: canon.paths, digests: canon.digests } };
}

/**
 * THE SAME CANON UNDER OTHER CODE: a cut's record indexes named by a manifest carrying `engine` and `plugins`. The manifest alone
 * holds the code fields, so no carrier reads again and every envelope rests where the cut laid it; the bytes equal a whole re-cut's
 * over unmoved canon. The mount members stage and the pointer moves whole, as a cut's do.
 */
export function restampCheckoutFloor(cut: CheckoutFloorCut, opts: {
  readonly floorDir: string; readonly engine: string; readonly plugins: string; readonly stage?: (members: readonly FloorMember[]) => void;
}): CheckoutFloorCut {
  const manifest: FloorManifest = { ...cut.manifest, engine: opts.engine, plugins: opts.plugins };
  const bytes = floorManifestBytes(manifest);
  const manifestCid = sha256HexBytesSync(bytes);
  const mountMembers: FloorMember[] = [{ cid: manifestCid, bytes }, ...cut.mountMembers.filter((m) => m.cid !== cut.manifestCid)];
  let written = 0;
  for (const member of mountMembers) if (restMember(checkoutFloorCasDir(opts.floorDir), member)) written += 1;
  opts.stage?.(mountMembers);
  const moved = readCheckoutFloorPointer(opts.floorDir) !== manifestCid;
  if (moved) atomicWriteFileSync(join(opts.floorDir, POINTER), `${manifestCid}\n`);
  return { ...cut, manifest, manifestCid, mountMembers, written, moved };
}

/**
 * THE LAST VERIFIED CHECKOUT FLOOR (floor-design §18 G4): where a recut refuses, the floor the pointer still names, read whole off
 * the floor's own CAS (manifest, indexes, every envelope verified by CID) and staged where islands read it. Null names
 * no verified floor (no pointer, or a member gone or corrupt), with the reason: the caller then mounts the baked floor and
 * names the cut failure, never an unrelated release.
 */
export async function lastVerifiedCheckoutFloor(floorDir: string, stage?: (members: readonly FloorMember[]) => void): Promise<{ readonly cid: string } | { readonly cid: null; readonly reason: string }> {
  const cid = readCheckoutFloorPointer(floorDir);
  if (cid === null) return { cid: null, reason: "no checkout floor cut rests in the house cache" };
  const floor = await resolveFloor(cid, async (c) => readCheckoutFloorMember(floorDir, c));
  if ("refusal" in floor) return { cid: null, reason: `the last checkout floor ${cid.slice(0, 12)}… reads no longer whole (${floor.refusal}): ${floor.reason}` };
  const members: FloorMember[] = [];
  // The plugins offering rests with genesis in the runtime CAS, never in the floor's own: every member the floor cut wrote stages.
  for (const member of floorBlobCids(cid, floor.manifest, undefined, floor.indexes)) {
    const bytes = readCheckoutFloorMember(floorDir, member);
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
  /** Whether the checkout still stands as the floor standing now read it: a pass that finds it so cuts nothing. */
  readonly stands?: () => boolean;
  readonly log?: (line: string) => void;
}): { catchUp: () => Promise<void>; wave: (files: readonly string[]) => Promise<void>; commit: () => Promise<{ committed: false; why: "checkout-history" }> } {
  const log = o.log ?? ((line: string) => console.log(`[floor] ${line}`));
  let known: readonly string[] | null = o.known ?? null;
  const pass = async (): Promise<boolean> => {
    // THE BOOT'S CUT ANSWERS THE ARM'S CATCH-UP: over canon nothing moved since, a pass reads digests and cuts nothing.
    if (o.stands?.() === true) return true;
    let cut: CheckoutFloorCut;
    try { cut = o.cut(known); }
    catch (error) {
      if (error instanceof CheckoutMovedMidCut) return false;
      log(`the checkout refused a floor cut; the standing floor keeps: ${error instanceof Error ? error.message : String(error)}`);
      return true;
    }
    const withdrawn = known ? known.filter((path) => !cut.paths.includes(path)) : [];
    if (withdrawn.length > 0) log(`the checkout withdrew ${withdrawn.length} carrier(s) from the floor: ${withdrawn.join(", ")}`);
    known = cut.paths;
    if (cut.moved) await o.moved(cut);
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
