/**
 * seed-offered — the host's seed read: the seed a genesis dir offers (its CID and digests) beside the founding record's
 * digests, ratchet by ratchet (D1).
 *
 * An image carries its genesis at `/app/genesis` (LAR_GENESIS), copied from the clean checkout it built from, so a genesis
 * dir names what an image offers. `lares vessel floor seed` prints this read (`json=true` carries the line the shim hands the
 * pūlama as `image '{"digest":…,"seed":…}'`), and the kūkulu's `seedOffer` port reads through the same one
 * (`hostSeedOfferPort`). It reads and moves nothing: the founding record keeps serving, and the floor cut moves canon, never
 * the founding record.
 *
 * The seed reads as the boot reads it (`genesis-artifact`): JSON in the genesis seed's shape, its CID the sha256 over the
 * seed.json bytes (`genesisSeedCid`), its digests recomputed from its own blobs (`foundingRecordDigests`).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  compareGenesisDigests,
  foundingRecordDigests,
  ratchetWords,
  ratchetsDiffer,
  type GenesisDigests,
  type GenesisRecordLike,
} from "@lararium/mesh/genesis-compare";
import { genesisSeedCarriesAVersion, GENESIS_SEED_FORMAT } from "@lararium/mesh/genesis-doc";
import { genesisSeedCid } from "@lararium/node";
import type { SeedOffer } from "./rite-kukulu.js";

/** The seed a genesis dir offers: its CID and its digests per ratchet. */
export interface SeedRead {
  readonly cid: string;
  readonly digests: GenesisDigests;
}

/**
 * The founding record as a house answers it; why a house that answers reads none (`unread`); or no house here at all
 * (`noHouse`: the one-shot image run at `up` mounts no hearth, so the record reads at the next boot, never as a fault).
 */
export type FoundingRecordReading =
  | { readonly record: GenesisDigests; readonly follow?: SeedFollowed; readonly shadow?: SeedShadow; readonly engineFollows?: true }
  | { readonly unread: string }
  | { readonly noHouse: true };

/** The pin's local floor as `floor status` names it: the seed it followed (`receipt`), the floor it staged, and its state. */
export interface SeedFollowed { readonly receipt: string; readonly manifest: string; readonly state: string }
/** The shadow tally's current floor: the fields its first mismatch moved (none where it reads clean) and its clean boots. */
export interface SeedShadow { readonly floor: string; readonly mismatched: readonly string[]; readonly cleanBoots: number }

/** What `floor seed` answers. `seed` holds the one line (the pūlama frame's `seed`); `offer` pairs only where both read. */
export interface FloorSeedRead {
  readonly genesis: string;
  readonly offered: SeedRead | null;
  readonly offer: SeedOffer | null;
  readonly ratchets: string | null;
  readonly recordUnread?: string;
  /** True where no house answered here: the founding record reads at boot. */
  readonly noHouse?: true;
  readonly seed: string;
}

const str = (v: unknown): v is string => typeof v === "string" && v.length > 0;

/** The pin's local floor off `floor status`'s `pinned`, where it names its receipt, manifest and state. */
function followedOf(pinned: unknown): SeedFollowed | null {
  const p = pinned as { manifest?: unknown; local?: { receipt?: unknown; state?: unknown } | null } | null | undefined;
  const local = p?.local;
  if (!local || !str(local.receipt) || !str(local.state) || !str(p?.manifest)) return null;
  return { receipt: local.receipt, manifest: p.manifest, state: local.state };
}

/** The shadow tally's current floor off `floor status`'s `floorShadow`. */
function shadowOf(tally: unknown): SeedShadow | null {
  const c = (tally as { current?: { floor?: unknown; cleanBoots?: unknown; firstMismatch?: { moved?: unknown } | null } | null } | null | undefined)?.current;
  if (!c || !str(c.floor) || typeof c.cleanBoots !== "number") return null;
  const moved = Array.isArray(c.firstMismatch?.moved) ? (c.firstMismatch.moved as Array<{ field?: unknown }>) : [];
  return { floor: c.floor, mismatched: [...new Set(moved.map((m) => m.field).filter(str))], cleanBoots: c.cleanBoots };
}

/** The line for a seed the vessel already followed: its pin state, then what the shadow read on the floor it staged. */
function followedLine(cid: string, follow: SeedFollowed, shadow: SeedShadow | undefined): string {
  const head = `seed ${cid}: followed, ${follow.state} on local floor ${follow.manifest}`;
  if (!shadow || shadow.floor !== follow.manifest) return `${head}, shadow unread on that floor yet`;
  if (shadow.mismatched.length > 0) return `${head}, shadow mismatch on ${shadow.mismatched.join(", ")}`;
  return `${head}, shadow clean across ${shadow.cleanBoots} boot${shadow.cleanBoots === 1 ? "" : "s"}`;
}

/** The seed at `genesisDir`, or null where no seed.json reads in the genesis seed's shape. */
export function readSeedOffered(genesisDir: string): SeedRead | null {
  let bytes: Buffer;
  try { bytes = readFileSync(join(genesisDir, "seed.json")); } catch { return null; }
  let body: unknown;
  try { body = JSON.parse(bytes.toString("utf8")); } catch { return null; }
  const seed = body as { format?: unknown } | null;
  if (seed === null || typeof seed !== "object" || seed.format !== GENESIS_SEED_FORMAT || genesisSeedCarriesAVersion(seed)) return null;
  return { cid: genesisSeedCid(new Uint8Array(bytes)), digests: foundingRecordDigests(seed as GenesisRecordLike) };
}

/** The founding record as `floor status` answers it (`output.genesis`), or the reason none reads. */
export function foundingRecordFromStatus(output: Record<string, unknown> | null, why: string): FoundingRecordReading {
  const g = output?.["genesis"] as { record?: GenesisDigests; unread?: string; seed?: { engineFollows?: unknown } | null } | undefined;
  if (typeof g?.unread === "string") return { unread: g.unread };
  if (g?.record) {
    const follow = followedOf(output?.["pinned"]);
    const shadow = shadowOf(output?.["floorShadow"]);
    // A household's engine follows its seeds (its charter cites no cadence inception): the kūkulu's seed line names it so.
    return { record: g.record, ...(follow ? { follow } : {}), ...(shadow ? { shadow } : {}), ...(g.seed?.engineFollows === true ? { engineFollows: true as const } : {}) };
  }
  return { unread: typeof output?.["refused"] === "string" ? output["refused"] as string : why };
}

/** The seed the genesis dir offers beside the founding record the house answers; never throws on a record that fails. */
export async function floorSeedRead(opts: { readonly genesisDir: string; readonly record: () => Promise<FoundingRecordReading> }): Promise<FloorSeedRead> {
  const offered = readSeedOffered(opts.genesisDir);
  if (offered === null) return { genesis: opts.genesisDir, offered: null, offer: null, ratchets: null, seed: `no seed reads at ${opts.genesisDir}` };
  let reading: FoundingRecordReading;
  try { reading = await opts.record(); }
  catch (e) { reading = { unread: (e instanceof Error ? e.message : String(e)).replace(/[\r\n]+/g, " ").trim() || "the house answered nothing" }; }
  if ("noHouse" in reading) {
    return { genesis: opts.genesisDir, offered, offer: null, ratchets: null, noHouse: true, seed: `seed ${offered.cid} offered; the founding record reads at boot` };
  }
  if ("unread" in reading) {
    return { genesis: opts.genesisDir, offered, offer: null, ratchets: null, recordUnread: reading.unread, seed: `seed ${offered.cid}: the founding record unread here (${reading.unread})` };
  }
  const differences = compareGenesisDigests(reading.record, offered.digests);
  const ratchets = ratchetWords(differences);
  return {
    genesis: opts.genesisDir, offered, offer: { record: reading.record, seed: offered, ...(reading.follow ? { follow: reading.follow } : {}), ...(reading.engineFollows ? { engineFollows: true } : {}) }, ratchets,
    seed: reading.follow && reading.follow.receipt === offered.cid
      ? followedLine(offered.cid, reading.follow, reading.shadow)
      : ratchetsDiffer(differences)
      ? `seed ${offered.cid}: a newer seed waits: ${ratchets}; the founding record keeps serving`
      : `seed ${offered.cid}: same on every ratchet as the founding record`,
  };
}

/** The kūkulu's `seedOffer` port over this read: the offer where both the seed and the founding record read, else null. */
export function hostSeedOfferPort(opts: { readonly genesisDir: string; readonly record: () => Promise<FoundingRecordReading> }): (head: string) => Promise<SeedOffer | null> {
  return async () => (await floorSeedRead(opts)).offer;
}
