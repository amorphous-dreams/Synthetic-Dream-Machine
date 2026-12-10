/**
 * checkout-floor — THE HOUSE'S OWN FLOOR, CUT FROM ITS CHECKOUT (floor-design §3, §14 Q4, §15 C0). A house whose canon source
 * stands in a checkout cuts the checkout's public house-canon `bags/` into a floor beneath every recipe: one snapshot per bag,
 * each named in the manifest beside its census (title -> envelope CID, `floor-envelope`), and every record's envelope resting in
 * the floor's own CAS under that CID, so a reader verifies one record by the one hash the census names. The manifest carries the
 * genesis floor's code fields (engine, plugins): canon changes and code changes never ride one step.
 *
 * The cut rests under `<root>/cache/floor/`, never tracked: `cas/<cid>` holds every member, and `manifest` names the manifest
 * CID the house reads. The pointer moves whole (one rename), so a reader sees the old floor or the new one, never a mix. A cut
 * over unmoved canon writes no member and leaves the pointer's bytes as they stand.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { cutFloorSnapshot, floorManifestBytes, readFloorManifest, FLOOR_MANIFEST_FORMAT, type FloorManifest } from "@lararium/mesh/floor-manifest";
import { floorEnvelopeBytes } from "@lararium/mesh/floor-envelope";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import type { LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { larCacheHome } from "./vessel-paths.js";
import { atomicWriteFileSync } from "./fs-atomic.js";
import { readCheckoutCanon } from "./genesis-floor.js";

/** The floor cut's home under the house cache: `<root>/cache/floor`. */
export function checkoutFloorDir(cacheHome: string = larCacheHome()): string { return join(cacheHome, "floor"); }
/** The members' home inside a floor dir: every blob by its CID. */
export function checkoutFloorCasDir(floorDir: string): string { return join(floorDir, "cas"); }
/** The pointer file naming the manifest CID the house reads. */
const POINTER = "manifest";
const HEX64 = /^[0-9a-f]{64}$/;

/** One member of a cut: bytes and the CID that names them. */
export interface FloorMember { readonly cid: string; readonly bytes: Uint8Array }

export interface CheckoutFloorCut {
  readonly manifest: FloorManifest;
  readonly manifestCid: string;
  /** The members a mount reads whole: the manifest, each snapshot, each census blob. */
  readonly mountMembers: readonly FloorMember[];
  /** Every record's envelope CID by title, across the bags the cut keys. */
  readonly bodies: Readonly<Record<string, string>>;
  /** Members this cut wrote into the floor's CAS (zero over unmoved canon). */
  readonly written: number;
  /** Whether the pointer moved to a new manifest. */
  readonly moved: boolean;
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
 * CUT THE CHECKOUT INTO THE HOUSE FLOOR: read the checkout's canon (`readCheckoutCanon`), cut one snapshot and census per bag,
 * rest every record's envelope, each snapshot, each census and the manifest in `<floorDir>/cas/`, then move the pointer whole.
 * `engine` and `plugins` carry the genesis floor's code fields. Throws where the checkout refuses a cut (a torn frame, a title
 * two bags carry); the pointer then keeps the floor it named.
 */
export function cutCheckoutFloor(opts: {
  readonly repoRoot: string; readonly floorDir: string; readonly engine: string; readonly plugins: string;
  /** Stage every member (envelopes, snapshots, census, manifest) where islands read them, BEFORE the pointer moves (§18 G8); a throw keeps the pointer. */
  readonly stage?: (members: readonly FloorMember[]) => void;
}): CheckoutFloorCut {
  const { slugs, bags } = readCheckoutCanon(opts.repoRoot);
  const casDir = checkoutFloorCasDir(opts.floorDir);
  mkdirSync(casDir, { recursive: true });
  const mountMembers: FloorMember[] = [];
  const bodies: Record<string, string> = {};
  const envelopes: FloorMember[] = [];
  let written = 0;
  const snapshots: Record<string, string> = {};
  const census: Record<string, { bodies: string; rows: number }> = {};
  for (const slug of slugs) {
    const rows = bags[slug]! as unknown as Record<string, LarTiddlerRecord>;
    for (const title of Object.keys(rows).sort()) {
      const bytes = floorEnvelopeBytes(rows[title]!);
      const cid = sha256HexBytesSync(bytes);
      bodies[title] = cid;
      if (restMember(casDir, { cid, bytes })) written += 1;
      envelopes.push({ cid, bytes });
    }
    const snap = cutFloorSnapshot(rows);
    snapshots[slug] = snap.cid;
    census[slug] = { bodies: snap.census!.cid, rows: snap.census!.rows };
    mountMembers.push({ cid: snap.cid, bytes: snap.bytes }, { cid: snap.census!.cid, bytes: snap.census!.bytes });
  }
  const manifest: FloorManifest = { format: FLOOR_MANIFEST_FORMAT, engine: opts.engine, plugins: opts.plugins, snapshots, census };
  const manifestBytes = floorManifestBytes(manifest);
  const manifestCid = sha256HexBytesSync(manifestBytes);
  mountMembers.unshift({ cid: manifestCid, bytes: manifestBytes });
  for (const member of mountMembers) if (restMember(casDir, member)) written += 1;
  opts.stage?.([...envelopes, ...mountMembers]);
  const moved = readCheckoutFloorPointer(opts.floorDir) !== manifestCid;
  if (moved) atomicWriteFileSync(join(opts.floorDir, POINTER), `${manifestCid}\n`);
  return { manifest, manifestCid, mountMembers, bodies, written, moved };
}

/** The code fields (engine, plugins) a manifest's bytes name, or null where the bytes read as no floor manifest. */
export function floorCodeFieldsOf(manifestBytes: Uint8Array | null): { readonly engine: string; readonly plugins: string } | null {
  if (!manifestBytes) return null;
  const read = readFloorManifest(manifestBytes);
  return "refusal" in read ? null : { engine: read.manifest.engine, plugins: read.manifest.plugins };
}

/**
 * THE CHECKOUT'S HINTS RE-CUT ITS FLOOR (floor-design §4, §17 C0b): a disk event under `bags/` only hints; each settled wave and
 * the arm's catch-up re-cut the whole checkout, and the hash decides whether the floor moved (unmoved canon writes nothing and
 * leaves the pointer). A moved floor reaches `moved` once; a cut the checkout refuses names why and keeps the floor that stands.
 * No clock decides: no timer re-reads the disk, and the seat's settle window only coalesces hints. The seam commits nothing.
 */
export function checkoutFloorPorts(o: {
  readonly cut: () => CheckoutFloorCut;
  readonly moved: (cut: CheckoutFloorCut) => void | Promise<void>;
  readonly log?: (line: string) => void;
}): { catchUp: () => Promise<void>; wave: (files: readonly string[]) => Promise<void>; commit: () => Promise<{ committed: false; why: "checkout-history" }> } {
  const log = o.log ?? ((line: string) => console.log(`[floor] ${line}`));
  const recut = async (): Promise<void> => {
    let cut: CheckoutFloorCut;
    try { cut = o.cut(); }
    catch (error) { log(`the checkout refused a floor cut; the standing floor keeps: ${error instanceof Error ? error.message : String(error)}`); return; }
    if (cut.moved) await o.moved(cut);
  };
  return { catchUp: recut, wave: async () => { await recut(); }, commit: async () => ({ committed: false, why: "checkout-history" }) };
}
