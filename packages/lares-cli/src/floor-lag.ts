/**
 * floor-lag — THE DISK LAG `lares vessel floor status` reads (its `disk lag` drift): each checkout workspace folder's titles new
 * or moved against its wiki's working layer, with whether the worn face mounts that working layer. It reads and never writes.
 *
 * The vessel's checkout watch pours each `wikis/<slug>` folder into its working layer at a worn face's stand, and on each live
 * edit; a lag that stands names a folder no watch poured (no face worn, or the worn face holds no writer's seat there). Canon
 * carries no lag: the floor cut reads the checkout itself (floor-design §1).
 */
import { existsSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { keyedShareEntry, parseShareFile, shareEntryOwnedBy, type ShareEntry, type ShareFace } from "@lararium/mesh/share-config";
import { daemonBagsDir, liveLay, mirrorFiles, TEMP_LAYER_DIR, type MirrorLaid, type MirrorWave } from "@lararium/node";
import { liveFaces, mountFaceOf, type VesselFace } from "./vessel-faces.js";
import { LIVE_SHARE_DOORS, formerFace, sharedWord } from "./share-doors.js";
import { runVerb } from "./verb-call.js";
import { submitIngest } from "./ingest-core.js";
import { summaryOutput } from "./verb-result.js";
import { vesselDid } from "./env.js";
import { canonIsDisk } from "./holdings.js";

/**
 * One workspace's lag: the titles the checkout's `wikis/<slug>` holds new or moved against that wiki's working layer, and whether the
 * worn face mounts the working layer (a writer's seat there); `why` names what keeps it from mounting, `mounts` null where the seat read nowhere.
 */
export interface BenchLag { readonly slug: string; readonly toBag: string; readonly planned: readonly string[]; readonly mounts: boolean | null; readonly why?: string }
/** The house's lag as the vessel reads it: the checkout's `wikis/` dir (null where none stands), each workspace's lag and its total. */
export interface HouseLag { readonly wikis: string | null; readonly benches: readonly BenchLag[]; readonly benchLag: number }

/** The doors the lag reads through, injectable so a test drives them with no vessel standing. */
export interface LagDoors {
  readonly faces: () => Promise<readonly VesselFace[]>;
  /** Whether a slug's canon stands under the canon source (the floor carries it). */
  readonly sourced: (slug: string) => boolean;
  /** The `wikis` dir beside the canon source, where a sourced wiki's one workspace folder rests; null: none stands. */
  readonly canonWikis: () => string | null;
  /** Scan one folder against the synced base, writing nothing: the carriers new or moved. */
  readonly scan: (wave: MirrorWave) => Promise<MirrorLaid>;
  /** The worn face's seat on a wiki's working layer (`working-layer-seat`). */
  readonly benchSeat: (slug: string) => Promise<{ readonly writeSlot: "working" | "personal" | null; readonly bound: boolean }>;
  /** The share entries the vessel-private file holds (`config/share.tid`). */
  readonly shareEntries: () => readonly ShareEntry[];
}

export const LIVE_LAG_DOORS: LagDoors = {
  faces: liveFaces,
  sourced: (slug) => { try { return canonIsDisk({ holding: slug, source: join(daemonBagsDir(), slug) }); } catch { return false; } },
  canonWikis: () => { try { return join(dirname(resolve(daemonBagsDir())), "wikis"); } catch { return null; } },
  scan: (wave) => liveLay(wave, false, { did: vesselDid, submit: submitIngest }),
  benchSeat: async (slug) => {
    const out = summaryOutput(await runVerb("working-layer-seat", { slug }, await vesselDid())) as { writeSlot?: unknown; bound?: unknown } | null;
    return { writeSlot: out?.writeSlot === "working" || out?.writeSlot === "personal" ? out.writeSlot : null, bound: out?.bound === true };
  },
  shareEntries: () => { try { const text = LIVE_SHARE_DOORS.file.read(); return text === null ? [] : parseShareFile(text); } catch { return []; } },
};

const SKIP = ["recovery", TEMP_LAYER_DIR];
const folders = (dir: string): string[] => { try { return readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith(".")).map((e) => e.name).sort(); } catch { return []; } };

/**
 * THE HOUSE'S LAG, read and never written: each checkout workspace folder scanned against its wiki's working layer, and whether the
 * worn face mounts it: a working layer the vessel's ledger binds mounts where the worn face writes it; one it binds none of mounts
 * (the worn face stands it first) unless a share entry names another face as its owner.
 */
export async function readHouseLag(doors: LagDoors = LIVE_LAG_DOORS): Promise<HouseLag> {
  const dir = doors.canonWikis();
  if (dir === null || !existsSync(dir)) return { wikis: null, benches: [], benchLag: 0 };
  const slugs = folders(dir).filter((n) => doors.sourced(n) && mirrorFiles(join(dir, n), SKIP).length > 0);
  const shareEntries = doors.shareEntries();
  let worn: { readonly lit: boolean; readonly key: string | null } | null = null, faces: ShareFace[] = [];
  try {
    const held = await doors.faces(), m = mountFaceOf(held);
    faces = held.map((f) => ({ handleIndex: f.handleIndex, petname: f.petname, key: f.relation }));
    worn = { lit: m !== null, key: m?.relation ?? null };
  } catch { worn = null; }
  const ownerOf = (slug: string): string | null => {
    const wikis = shareEntries.filter((r) => r.kind === "wiki" && r.slug === slug), entry = shareEntryOwnedBy(wikis, slug, worn?.key) ?? wikis[0];
    return entry === undefined ? null : keyedShareEntry(entry, faces, formerFace(LIVE_SHARE_DOORS)).owner ?? null;
  };
  const benches: BenchLag[] = [];
  for (const slug of slugs) {
    const toBag = wikiSlotUri(slug, "working");
    const read = await doors.scan({ source: join(dir, slug), uriDir: dir, toBag, wiki: slug, skipTop: SKIP });
    let seat: { writeSlot: "working" | "personal" | null; bound: boolean } | null;
    try { seat = await doors.benchSeat(slug); } catch { seat = null; }
    const owner = ownerOf(slug);
    const ownerName = owner === null ? null : faces.find((f) => f.key === owner)?.petname ?? sharedWord(LIVE_SHARE_DOORS, owner);
    const ownerWaits = seat !== null && !seat.bound && owner !== null && worn?.lit === true && worn.key !== owner;
    const ownerUnread = seat !== null && !seat.bound && owner !== null && worn === null;
    const mounts = seat === null || ownerUnread ? null : ownerWaits ? false : !seat.bound || seat.writeSlot === "working";
    const why = seat === null ? "its seat read nowhere"
      : ownerUnread ? `its share entry names ${ownerName} as owner, and the worn face read nowhere`
      : ownerWaits ? `its share entry names ${ownerName} as owner; the wiki re-stands at ${ownerName}'s wear`
      : mounts ? undefined
      : seat.writeSlot === "personal" ? "the worn face holds no writer's seat there; its own page of the wiki rides its personal layer"
      : "the worn face holds no writer's seat there (a working layer sealed under another face waits for that face's wear)";
    benches.push({ slug, toBag, planned: [...read.planned], mounts, ...(why !== undefined ? { why } : {}) });
  }
  return { wikis: dir, benches, benchLag: benches.reduce((n, b) => n + b.planned.length, 0) };
}
