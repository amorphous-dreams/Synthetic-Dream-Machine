/**
 * genesis-truths -- both truths in one read: the founding record (the stored genesis island, never written after
 * founding) beside the seed (offered) on disk and the floor pin, ratchet by ratchet.
 *
 * D1: a seed on disk that differs from the founding record stands as an OFFER. The boot names it and serves the
 * founding record unchanged; nothing moves at boot, and lay moves canon into the bags, never the founding record.
 * The comparison itself lives in the mesh (`genesis-compare`, pure); this file reads the seed off disk and words
 * the line the boot and `lares vessel floor status` print. It moves nothing.
 *
 * IT NEVER THROWS. The boot prints this read inline, and a read-only print must never stop a boot: a null record, a blob line
 * the fold cannot read, or a seed carrying one answers an unread reading (`unread: <reason>`), which the line prints as
 * `founding record: unread here (<reason>)`.
 */

import {
  compareSeedToFoundingRecord,
  ratchetWords,
  ratchetsDiffer,
  type FloorPinLike,
  type GenesisDigests,
  type GenesisRecordLike,
  type RatchetDifference,
} from "@lararium/mesh/genesis-compare";
import { genesisSeedCid, parseGenesisSeed, readGenesisSeedBytes } from "./genesis-artifact.js";

/**
 * The seed (offered) on disk: its CID, its reading per ratchet, whether the pin carries its skins (`onPin`) and its engine
 * (`engineOnPin`), and whether this Nexus's engine follows its seeds (`engineFollows`: a household, no cadence inception).
 */
export interface FoundingSeedTruth {
  readonly cid: string;
  readonly ratchets: readonly RatchetDifference[];
  readonly onPin?: boolean;
  readonly engineOnPin?: boolean;
  readonly engineFollows?: boolean;
}

export interface FoundingRecordTruths {
  /** The founding record's digests, recomputed from its own blobs. */
  readonly record: GenesisDigests;
  /** The seed (offered) on disk: its CID and its reading per ratchet, or null where no seed reads. */
  readonly seed: FoundingSeedTruth | null;
  /** The floor pin and its reading per ratchet, or null where the caller held no pin. */
  readonly floorPin: { readonly manifestCid: string; readonly ratchets: readonly RatchetDifference[] } | null;
  /** Why the read could not fold, where it could not; absent on a clean read. */
  readonly unread?: string;
}

const NO_DIGESTS: GenesisDigests = Object.freeze({ engine: null, grammar: null, lararium: null, plugins: null, floor: null });

/** Read the seed at `genesisDir` (the genesis artifact's own default where unnamed), or null where none reads. */
function seedAt(genesisDir: string | undefined): { cid: string; body: GenesisRecordLike } | null {
  try {
    const bytes = readGenesisSeedBytes(genesisDir);
    const body = bytes ? parseGenesisSeed(bytes) : null;
    return bytes && body ? { cid: genesisSeedCid(bytes), body } : null;
  } catch { return null; }
}

/** The founding record beside the seed (offered) at `genesisDir` and, when the caller holds one, the floor pin. */
export function readFoundingRecordTruths(input: {
  readonly record: GenesisRecordLike;
  readonly genesisDir: string | undefined;
  readonly floorPin?: FloorPinLike | null;
  /** True where this Nexus's charter cites no cadence inception (a household): its engine follows the image's seed. */
  readonly engineFollows?: boolean;
}): FoundingRecordTruths {
  try {
    if (input.record === null || typeof input.record !== "object") throw new Error("no founding record reads (the island doc stands empty)");
    const seed = seedAt(input.genesisDir);
    const read = compareSeedToFoundingRecord({ record: input.record, seed: seed?.body ?? null, floorPin: input.floorPin ?? null });
    return Object.freeze({
      record: read.record,
      seed: seed && read.seed ? Object.freeze({ cid: seed.cid, ratchets: read.seed, ...(read.seedOnPin === true ? { onPin: true } : {}),
        ...(read.engineOnPin === true ? { engineOnPin: true } : {}), ...(input.engineFollows === true ? { engineFollows: true } : {}) }) : null,
      floorPin: input.floorPin && read.floorPin ? Object.freeze({ manifestCid: input.floorPin.manifestCid, ratchets: read.floorPin }) : null,
    });
  } catch (e) {
    const reason = (e instanceof Error ? e.message : String(e)).replace(/[\r\n]+/g, " ").trim() || "the fold refused";
    return Object.freeze({ record: NO_DIGESTS, seed: null, floorPin: null, unread: reason });
  }
}

/**
 * Whether the pin carries the whole seed: its skins, and its engine where the seed moved one (a household's followed engine names
 * the seed's on the pin; a cadence Nexus's held engine never does).
 */
export function seedWhollyOnPin(seed: Pick<FoundingSeedTruth, "ratchets" | "onPin" | "engineOnPin">): boolean {
  return seed.onPin === true && (seed.engineOnPin === true || seed.ratchets.every((r) => r.ratchet !== "engine" || r.reading === "same"));
}

/** A digest shortened for a line: its tail, or `absent`. */
const short = (digest: string | null): string => (digest === null ? "absent" : digest.length > 14 ? `…${digest.slice(-12)}` : digest);

/**
 * The one line: `[genesis] founding record: engine … · grammar … · lararium … · plugins … · floor …; seed (offered) <cid>: same on
 * every ratchet` or `… a newer seed waits: <ratchet words> — the founding record keeps serving; lay moves canon, never
 * the founding record`, then the floor pin, per ratchet where held, else `pinNote` (the boot's own default: `unread here`).
 */
export function foundingRecordLine(truths: FoundingRecordTruths, opts: { readonly pinNote?: string } = {}): string {
  if (truths.unread !== undefined) return `[genesis] founding record: unread here (${truths.unread})`;
  const r = truths.record;
  const record = `founding record: engine ${short(r.engine)} · grammar ${short(r.grammar)} · lararium ${short(r.lararium)} · plugins ${short(r.plugins)} · floor ${short(r.floor)}`;
  const seed = truths.seed === null
    ? "seed (offered): none reads"
    : ratchetsDiffer(truths.seed.ratchets) && seedWhollyOnPin(truths.seed)
      ? `seed (offered) ${truths.seed.cid}: the pin already carries this seed; serving stands on the founding record because mounts read the floor beside it`
    : ratchetsDiffer(truths.seed.ratchets)
      ? `seed (offered) ${truths.seed.cid}: a newer seed waits: ${ratchetWords(truths.seed.ratchets)} — the founding record keeps serving; lay moves canon, never the founding record`
      : `seed (offered) ${truths.seed.cid}: same on every ratchet`;
  const pin = truths.floorPin === null
    ? `floor pin: ${opts.pinNote ?? "unread here (lares floor status reads it)"}`
    : `floor pin ${truths.floorPin.manifestCid}: ${ratchetWords(truths.floorPin.ratchets)}`;
  return `[genesis] ${record}; ${seed}; ${pin}`;
}
