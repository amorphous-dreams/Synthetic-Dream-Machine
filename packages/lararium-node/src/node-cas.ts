/**
 * node-cas — the Node.js filesystem content-addressed store (the breath path).
 *
 * The node face of the shared CAS contract (@lararium/mesh `cas`): heavy immutable
 * engine bytes (TW5 core + plugin tiddlers + every large blob) live on disk keyed by
 * sha256 (CID), written by the vessel on genesis-load and pulled by each island worker
 * via `resolveByCid`, off the sync port. The filesystem is process-shared, so a worker
 * reads what the main thread wrote — the nodefs face of the origin-shared OPFS CAS,
 * isomorphic by composition (vessels-as-#has-caps).
 *
 * Meme: lar:///ha.ka.ba/lararium/node/node-cas
 */

import { mkdirSync, readFileSync, existsSync, copyFileSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync, openSync, readSync, closeSync } from "node:fs";
import { join } from "node:path";
import { casReferences, type GenesisCasManifest, type CasReferenceEntry } from "@lararium/mesh/cas";
import { FLOOR_INDEX_FORMAT, FLOOR_INDEX_MIME, floorIndexEnvelopeCids, readFloorManifest, type FloorManifest } from "@lararium/mesh/floor-manifest";
import { readFloorOffering } from "@lararium/mesh/floor-offering";
import { graceForTier, tiersByGraceDescending, pinnedCids, type PinCap } from "@lararium/mesh/cas-caps";
import { realmPace } from "@lararium/mesh/ahi-ka";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { verifyCidBytes, makeCidResolver, type CasHolder, type CasTransitTransport } from "@lararium/mesh/cas-transit";
import { gatherCasPack } from "@lararium/mesh/cas-pack";
import { type CabalRealmMaintenanceProvenance } from "@lararium/mesh/cabal-realm-clock";
import { HERM_SHORE_TITLE } from "@lararium/mesh/config-defaults";
import { houseSetting } from "./house-config-read.js";
import { runtimeCasOverride } from "./lares-config.js";
import { atomicWriteFileSync } from "./fs-atomic.js";
import { larDataDir } from "./vessel-paths.js";
import { vesselCasCacheDir } from "./vessel-homes.js";

/** The CAS cache for a vessel rooted at `storageDir` (`<root>/hearth/vessel` → `<root>/hearth/vessel/replica/cas`, replica-fated:
 *  `vesselCasCacheDir`). The
 *  runtime-cas OVERRIDE (`LAR_CAS` → `config.vessel.cas`) wins when sited — the SAME lever the CLI stager
 *  (`larCasDir`) honors, so ONE dir holds the blob the CLI stages and the blob a worker resolveByCid-reads.
 *  Absent → the storage-rooted default. A lever moving only one side diverges the two silently. */
export function casDirForStorage(storageDir: string): string {
  return runtimeCasOverride() ?? vesselCasCacheDir(storageDir);
}

/**
 * The CORPUS CAS dir — where the operator gesture stages oversized carrier bodies: `LAR_CAS`, else the vessel's own
 * `<LAR_ROOT>/hearth/vessel/replica/cas` (the dir the CLI stager, `larCasDir`, names), else none. The ONE env read of it: a vessel calls it ONCE at construction and hands the dir on (the pool, the daemon island's
 * workerData, the record's `cas`); nothing reads the env again at ask time.
 */
export function corpusCasDirFromEnv(): string | null {
  return process.env["LAR_CAS"] ?? (process.env["LAR_ROOT"]?.trim() ? casDirForStorage(larDataDir()) : null);
}

/** What an island worker is handed at construction (`workerData`): the vessel's CAS dirs, so the worker reads no env. */
export interface IslandCasData {
  readonly cidDir: string | null;
  readonly corpusCasDir: string | null;
  /** The house canon slugs the vessel seated off its checkout (`seatHouseCanon`): the island seats the same set, since a
   *  worker thread holds its own module state and reads no disk for it. Absent: the island holds the system canon alone. */
  readonly houseCanon?: readonly string[];
  /** Whether that canon follows a household's checkout (`houseCanonIsHousehold`): the island reads the vessel's one reading. */
  readonly household?: boolean;
  /** Where the island writes its boot breath off the vessel's main thread (`island-breath`, `<LAR_ROOT>/run/breath`). Absent or
   *  null: the island writes none, and its breath reaches the vessel alone. */
  readonly breathDir?: string | null;
}

/** Who asked for a body and heard a miss, by its address. An address names one body, so vessels sharing a process share this safely. */
const awaited = new Map<string, Set<() => void>>();

/** Tell `tell` once this process lays the body `cid` names (an island asked and heard a miss). Answers the leave. */
export function awaitCasBody(cid: string, tell: () => void): () => void {
  const asked = awaited.get(cid) ?? new Set<() => void>();
  awaited.set(cid, asked.add(tell));
  return () => { asked.delete(tell); if (asked.size === 0 && awaited.get(cid) === asked) awaited.delete(cid); };
}

/** The store took these bodies: each one who waited hears once, however many of them came together. */
function tellAwaited(cids: readonly string[]): void {
  if (awaited.size === 0) return;
  const tells = new Set<() => void>();
  for (const cid of cids) { for (const tell of awaited.get(cid) ?? []) tells.add(tell); awaited.delete(cid); }
  for (const tell of tells) tell();
}

/**
 * Write each {cid, bytes} CAS entry as a content-addressed file under `casDir`.
 * Idempotent (content-addressed, immutable → a sound file stays as it stands). The build sink calls
 * this to lay down `genesis/cas/<cid>` from the artifact's casEntries. Returns count.
 *
 * EVERY WRITE LANDS WHOLE AND FLUSHED: a temp file beside the entry, a flush, one rename onto the address, and a
 * flush of the directory. No write opens an entry's own name.
 *
 * A FILE ALTERED AT REST GETS REPLACED, AND ONLY BY BYTES THAT PROVE THEMSELVES. Where a file already stands
 * under the address and fails to recompute to it, bytes that do recompute to it take its place by an atomic
 * write, so a holder that fetched a block again keeps it. Bytes that fail the address replace nothing.
 */
export function writeCasEntriesFs(
  entries: readonly { readonly cid: string; readonly bytes: Uint8Array }[],
  casDir:  string,
): number {
  mkdirSync(casDir, { recursive: true });
  let written = 0;
  for (const { cid, bytes } of entries) {
    const path = join(casDir, cid);
    if (existsSync(path)) {
      if (!verifyCidBytes(bytes, cid) || readVerifiedCasBlobFromFs(cid, casDir) !== null) continue;
      atomicWriteFileSync(path, bytes);
      written += 1;
      continue;
    }
    // A FIRST WRITE LANDS WHOLE AND FLUSHED, as a replacement does: a temp file, a flush, one rename, a flush of
    // the directory. A sealed value in the `cad/` tier then rests as durably as the lockbox beside it, and no
    // reader meets half an entry under its address.
    atomicWriteFileSync(path, bytes);
    written += 1;
  }
  tellAwaited(entries.map(({ cid }) => cid));
  return written;
}

/**
 * LAY BODIES INTO THE REPLICA CACHE, UNFLUSHED (lar:///iris.genesis.rests-in-git): each body whose bytes hash to its cid and whose
 * address holds no sound file lands through a temp beside it and one rename, with no fsync. The replica holds only bytes a git
 * ref or the genesis re-derives, and every verified read hashes a file back to its cid, so a torn file reads absent and the
 * next census lays it again; a flush per body cost a fresh replica ~30 s over the ~9,600 genesis bodies. Returns the count laid.
 */
export function layReplicaEntriesFs(
  entries: readonly { readonly cid: string; readonly bytes: Uint8Array }[],
  casDir:  string,
): number {
  mkdirSync(casDir, { recursive: true });
  let laid = 0;
  for (const { cid, bytes } of entries) {
    if (sha256HexBytesSync(bytes) !== cid) continue;
    const dst = join(casDir, cid);
    if (existsSync(dst) && readVerifiedCasBlobFromFs(cid, casDir) !== null) continue;
    const tmp = `${dst}.${process.pid}.tmp`;
    writeFileSync(tmp, bytes);
    renameSync(tmp, dst);
    laid += 1;
  }
  tellAwaited(entries.map(({ cid }) => cid));
  return laid;
}

/**
 * Mirror a genesis artifact's CAS files (genesis/cas/<cid>) into a runtime CAS dir,
 * driven by the seed-derived inventory — the node face of the byte SOURCE. The inventory names
 * genesis/cas/ files as the byte source; the CID a worker later requests stays the
 * same regardless of source. Idempotent (content-addressed). Returns
 * count copied; throws if a seed-named source file is absent (corrupt genesis).
 */
export function mirrorGenesisCasFs(
  manifest:      GenesisCasManifest,
  genesisCasDir: string,
  runtimeCasDir: string,
): number {
  mkdirSync(runtimeCasDir, { recursive: true });
  let copied = 0;
  for (const { cid } of manifest.blobs) {
    const src = join(genesisCasDir, cid);
    if (!existsSync(src)) {
      throw new Error(`[node-cas] genesis CAS file absent for cid ${cid} at ${src} — re-run build:genesis`);
    }
    const sourceBytes = new Uint8Array(readFileSync(src));
    if (sha256HexBytesSync(sourceBytes) !== cid) {
      throw new Error(`[node-cas] genesis CAS file failed content-address verification for cid ${cid} at ${src}`);
    }
    const dst = join(runtimeCasDir, cid);
    if (existsSync(dst)) {
      const localBytes = new Uint8Array(readFileSync(dst));
      if (sha256HexBytesSync(localBytes) !== cid) {
        throw new Error(`[node-cas] runtime CAS file failed content-address verification for cid ${cid} at ${dst}`);
      }
      continue;
    }
    copyFileSync(src, dst);
    copied += 1;
  }
  // THE FLOOR'S ENVELOPES REST WHERE ISLANDS READ THEM (floor-design §18 G3): genesis ships each bag's record index and every
  // envelope it names under its own CID, and the mirror copies each one the index names, so an island's mount opens every
  // record by the hash its index names.
  for (const { cid, mimeType } of manifest.blobs) {
    if (mimeType !== FLOOR_INDEX_MIME) continue;
    for (const envelope of floorIndexEnvelopeCids(new Uint8Array(readFileSync(join(runtimeCasDir, cid))), cid)) {
      const dst = join(runtimeCasDir, envelope);
      if (existsSync(dst) && sha256HexBytesSync(new Uint8Array(readFileSync(dst))) === envelope) continue;
      const src = join(genesisCasDir, envelope);
      let bytes: Uint8Array;
      // A seed may ship its indexes without their pages: a mount stands on what arrived and names the rest.
      try { bytes = new Uint8Array(readFileSync(src)); } catch { continue; }
      if (sha256HexBytesSync(bytes) !== envelope) throw new Error(`[node-cas] genesis CAS file failed content-address verification for the floor envelope ${envelope} at ${src}`);
      // A temp beside it, one rename (no fsync per envelope): every read re-verifies the bytes by CID, so a torn file reads absent and the next mirror rewrites it.
      const tmp = `${dst}.${process.pid}.tmp`;
      writeFileSync(tmp, bytes);
      renameSync(tmp, dst);
      copied += 1;
    }
  }
  return copied;
}

/** Read content-addressed bytes by CID from the fs CAS. Null if absent. This IS
 *  the worker's `resolveByCid` shore (filesystem process-shared, no IPC). */
export function readCasBlobFromFs(cid: string, casDir: string): Uint8Array | null {
  try {
    const path = join(casDir, cid);
    if (!existsSync(path)) return null;
    return new Uint8Array(readFileSync(path));
  } catch {
    return null;
  }
}

/**
 * Read content-addressed bytes and hand them on ONLY where they still recompute to their address: `blake3:` over
 * the bytes for a sealed value, SHA-256 for a clear blob (`verifyCidBytes`). Bytes altered at rest answer null,
 * exactly as an absent blob does, so a holder never serves or opens bytes its own disk changed. The check needs
 * no key. It proves the bytes match the address and nothing about where the address belongs: a reader of a
 * sealed value still opens it under an authorized address.
 */
export function readVerifiedCasBlobFromFs(cid: string, casDir: string): Uint8Array | null {
  const bytes = readCasBlobFromFs(cid, casDir);
  return bytes !== null && verifyCidBytes(bytes, cid) ? bytes : null;
}

// ── THE HERM SHORE AS A TRANSIT LEG (basket-one #/the-fetch-door) ────────────────────────────────────
//
// "A public blob travels to a Herm before any hearth serves it." The fetch door composes local → transit →
// verify → write-through (`makeCidResolver`); the Herm's public read-face `GET /cas/<cid>` (bulb-read-face) is
// ONE MORE HOLDER on the transit leg, asked after the fleet: a same-operator peer that went dark costs a miss,
// and the bytes it staged public still arrive by the crossroads. The resolver's own verify gates the answer —
// a shore answering wrong bytes under a cid is skipped, never cached — so the Herm holds no trust the bytes
// do not prove themselves. Carry ⊥ read holds: only a PUBLIC-tier cid ever answers there (the shore's gate).

/** The holder handle the Herm leg answers `discover` with — the read-face URL itself (no key stands behind
 *  a public GET; the bytes prove themselves). */
const HERM_HOLDER_PREFIX = "herm:";

/** The Herm's public read-face (`http://host:port`) as a transit leg: one holder, one GET `/cas/<cid>`. A
 *  404 (a cid the Herm withholds — private, contract, or unnamed) and any transport fault read as dont-have. */
export function hermCasTransit(readFaceUrl: string): CasTransitTransport {
  const base = readFaceUrl.replace(/\/+$/, "");
  const holder = `${HERM_HOLDER_PREFIX}${base}`;
  return {
    discover: async () => [holder],
    fetchBlock: async (cid, h, signal) => {
      if (h !== holder) return null;
      try {
        const res = await fetch(`${base}/cas/${cid}`, signal ? { signal } : {});
        if (!res.ok) return null;
        return new Uint8Array(await res.arrayBuffer());
      } catch { return null; }
    },
  };
}

/** The fleet leg and the Herm leg discover side by side (null → the fleet leg alone, unchanged): each holder flows
 *  out as its leg names it, so a fleet discovery that never ends holds back no Herm holder. Each block ask routes to
 *  the leg whose holder it names. */
export function composeCasTransits(fleet: CasTransitTransport, herm: CasTransitTransport | null): CasTransitTransport {
  if (!herm) return fleet;
  return {
    discover: (cid, signal) => mergeDiscoveries([fleet.discover(cid, signal), herm.discover(cid, signal)]),
    fetchBlock: (cid, holder, signal) => (holder.startsWith(HERM_HOLDER_PREFIX) ? herm : fleet).fetchBlock(cid, holder, signal),
  };
}

/** Several discoveries as one stream: every holder flows out as soon as its own discovery names it. */
async function* mergeDiscoveries(answers: ReturnType<CasTransitTransport["discover"]>[]): AsyncGenerator<CasHolder> {
  const found: CasHolder[] = [];
  let open = answers.length;
  let wake: (() => void) | null = null;
  const nudge = (): void => { const w = wake; wake = null; w?.(); };
  for (const answer of answers) {
    void (async () => {
      try {
        if (Symbol.asyncIterator in answer) { for await (const h of answer) { found.push(h); nudge(); } }
        else found.push(...(await answer));
      } catch { /* a faulted discovery names no holder */ }
      open--;
      nudge();
    })();
  }
  for (;;) {
    while (found.length > 0) yield found.shift()!;
    if (open === 0) return;
    await new Promise<void>((resolve) => { wake = resolve; });
  }
}

/** The Herm shore a vessel dials for public bytes — `$:/config/lares/mesh/herm-shore` (`http://host:port`, the Herm's read-face);
 *  unset → no leg (the fleet alone, exactly as before). */
export function hermCasTransitOfHouse(): CasTransitTransport | null {
  const url = hermShoreOfHouse();
  return url !== null ? hermCasTransit(url) : null;
}

/** That shore's origin, with no slash at its end; null where none is named. */
export const hermShoreOfHouse = (): string | null => houseSetting(HERM_SHORE_TITLE)?.replace(/\/+$/, "") || null;

/**
 * The vessel's `cas` capability over its CAS dirs, fixed at construction: the replica cache first, the CORPUS store
 * (staged carrier bodies) as its second tier, the library's git and every realm's offerings after, then the Herm shore where one
 * stands (offered into git, then written through into the cache). Every
 * local hit re-verifies against its own address, so a two-dir lookup never widens trust. Reads no env.
 */
export function makeNodeCasResolver(opts: {
  readonly cidDir: string; readonly corpusCasDir: string | null; readonly shore: CasTransitTransport | null;
  /** The library shelves' git reader (`libraryBlobReader`): a third local tier, read in place and never copied into `cidDir`. */
  readonly library?: (cid: string) => Uint8Array | null;
  /** Every realm's offerings (`offeredBlobReader`): the fourth local tier, read in place, so a cache dropped whole refetches an
   *  offered body from git. */
  readonly offered?: (cid: string) => Uint8Array | null;
  /** The house's git (`houseGitReader`): the fifth local tier, so a body a live record pins (a founding member, a held floor's
   *  closure, promoted code) refetches from the holding realm's refs once the cache drops whole, and a canon page a floor names
   *  reads out of the checkout's own history. */
  readonly held?: (cid: string) => Uint8Array | null;
  /** The forge's shards (`shardBlobReader`): the sixth local tier, so a shard's text reads from the checkout's git and rests nowhere else. */
  readonly shards?: (cid: string) => Uint8Array | null;
  /** Where a body the shore carried in rests before the cache takes it (`offerBody` into the receiving realm): a peer's blob
   *  ahead of its bag rests in git, never in the replica cache alone. */
  readonly offer?: (bytes: Uint8Array) => void;
  /**
   * THE PAGES THE BOOT'S CENSUS FOUND IN NO HOME, and the peer that may hold them. The first ask for any of them brings them all in one
   * pack (`gatherCasPack`), and nobody waits on it: a house opens on what stands here, whatever a peer does. An ask meanwhile reads a
   * miss, and whoever missed hears the page land (`awaitCasBody`). A peer that sent a whole pack has answered for each page it left
   * out, so nobody asks it again before the next start; a peer that sent nothing gets asked again.
   */
  readonly travelling?: { readonly pages: ReadonlySet<string>; readonly origin: string };
}): (cid: string) => Promise<Uint8Array | null> {
  const { cidDir, corpusCasDir, shore, library, offered, held, shards, offer } = opts;
  const local = (cid: string): Uint8Array | null =>
    readVerifiedCasBlobFromFs(cid, cidDir) ?? (corpusCasDir ? readVerifiedCasBlobFromFs(cid, corpusCasDir) : null) ?? library?.(cid) ?? offered?.(cid) ?? held?.(cid) ?? shards?.(cid) ?? null;
  if (!shore) return async (cid) => local(cid);
  const single = makeCidResolver(local, shore, (cid, bytes) => { offer?.(bytes); writeCasEntriesFs([{ cid, bytes }], cidDir); });
  const { travelling } = opts;
  if (!travelling) return single;
  let gathering = false, answered: { readonly lacks: ReadonlySet<string> | null } | null = null;
  return async (cid) => {
    if (!travelling.pages.has(cid)) return single(cid);
    const here = local(cid);
    if (here !== null) return here;
    // A peer that answers no pack takes each page's own ask.
    if (answered !== null) return answered.lacks === null ? single(cid) : null;
    if (!gathering) {
      gathering = true;
      void gatherCasPack(travelling.pages, travelling.origin, (members) => { writeCasEntriesFs(members.map(([at, bytes]) => ({ cid: at, bytes })), cidDir); })
        .then((gathered) => { const lacks = gathered?.lacks ?? null; if (lacks?.size !== travelling.pages.size) answered = { lacks }; }, (e: unknown) => { console.warn(`[carriage] the peer's pack of canon pages came to no rest: ${e instanceof Error ? e.message : String(e)}`); })
        .finally(() => { gathering = false; });
    }
    return null;
  };
}

/**
 * A BODY OFF THE SHELF, ELSE OUT OF GIT, laid back as it reads; a shelved file that hashes to another name reads as gone. The shelf serves as a cache, and an island opens its files by cid with
 * no git at hand: so a start that finds a floor's manifest, offering or plugin gone lays it back before any island asks for it.
 */
export function shelfOrHeld(casDir: string, held: (cid: string) => Uint8Array | null, laid: (cid: string) => void): (cid: string) => Uint8Array | null {
  return (cid) => {
    const shelved = readVerifiedCasBlobFromFs(cid, casDir);
    if (shelved !== null) return shelved;
    const bytes = held(cid);
    if (bytes === null) return null;
    writeCasEntriesFs([{ cid, bytes }], casDir);
    laid(cid);
    return bytes;
  };
}

/**
 * The reading `cas-fetch` answers: whether the cid resolved (`held`), whether the vessel FETCHED it (`fetched`) and its size. `fetched`
 * compares against a VERIFIED local read of either local tier: a file whose bytes fail their address is not held, so
 * the resolver's fetch from the shore (and its write-through repair) reads as the fetch it was.
 */
export async function casFetchReading(
  cid: string,
  dirs: { readonly cidDir: string; readonly corpusCasDir: string | null },
  resolve: (cid: string) => Promise<Uint8Array | null>,
): Promise<{ readonly held: boolean; readonly fetched: boolean; readonly bytes: number }> {
  const before = readVerifiedCasBlobFromFs(cid, dirs.cidDir) !== null
    || (dirs.corpusCasDir !== null && readVerifiedCasBlobFromFs(cid, dirs.corpusCasDir) !== null);
  const bytes = await resolve(cid);
  return { held: bytes !== null, fetched: bytes !== null && !before, bytes: bytes?.byteLength ?? 0 };
}

// ── PIN and RELEASE (tiddler-carriage #/pin-and-release) ─────────────────────
//
// A blob is RETAINED while any locally-held record references its cid (`casReferences`, derived —
// never stored) or the genesis CAS names it (the engine + plugins the bulb ships); an unreferenced,
// unprotected blob MAY sweep once older than the grace. `DROP <bag>` releases by taking the bag's
// records out of the derived count — the sweep reads the count, it never reads the verb.
//
// A PIN CARRIES NO CLOCK — EVER. A pin stands exactly as long as its sidecar entry stands: `pinCas` writes
// it, `releaseCas` removes it. `PinCap` (@lararium/mesh) carries NO clock field at all (M7: the record has
// no place for one, so none is ever read). Its OPTIONAL `life` names the holder's OWN vessel life at pin
// time (`vessel-life.ts`): PRESENCE in the sidecar still decides by default (a bare `pin=` carries no `life` —
// the operator's own explicit, standing-forever pin), but a pin that DOES carry a `life` (a `held=true` pin) ends
// on a CAUSAL event, never a span — `casSweep`'s REQUIRED `currentLife` option, this vessel's OWN current
// life, reads it through the mesh-level `pinnedCids` (the SAME law `cas-caps.ts` states): held while its life
// IS the current one, ended the moment another life holds the store; equality alone, never an order. A bare
// pin with no `life` still reads presence-only regardless of `currentLife`. Ending a pin is always one of: an
// EXPLICIT `releaseCas`, the next pin for the same cid superseding the one it replaces (`pinCas`'s
// replace-by-cid), or — for a `held=true` pin alone — the end of the vessel life that pinned it.

/** A cleartext CAS file name — hex sha256. Anything else in the dir (a sidecar) is never a blob. */
const CAS_CID_RE = /^[0-9a-f]{64}$/;

/** List the blobs a CAS dir holds — cid + byte size, sorted by cid. An absent dir lists nothing. */
export function listCasBlobs(casDir: string): { cid: string; size: number }[] {
  let names: string[];
  try { names = readdirSync(casDir); } catch { return []; }
  return names
    .filter((n) => CAS_CID_RE.test(n))
    .sort()
    .map((cid) => ({ cid, size: statSync(join(casDir, cid)).size }));
}

export interface CasSweepOptions {
  readonly casDir:     string;
  /** The derived reference count — `casReferences(composite.entries())`. */
  readonly references: ReadonlyMap<string, ReadonlySet<string>>;
  /** The cids the genesis CAS holds (the manifest's blobs) — never swept, referenced or not. */
  readonly protect:    ReadonlySet<string>;
  /** An unreferenced blob younger than this stays (a staged body its verb has not landed yet). The floor
   *  every blob gets; `graceFor` reads a longer one per tier. IN THE UNIT `ageOf` SPEAKS — rolls of the
   *  realm's own clock, never wall-ms. */
  readonly grace:      number;
  /** GRACE PER TIER (basket-one #/grace-and-pin): the grace for THIS cid, read off the tier of the bag whose
   *  pointer named it — `graceForTier(tier, unit)` (@lararium/mesh). Absent → `grace` for every blob. A reading
   *  below `grace` never shortens the floor. */
  readonly graceFor?:  (cid: string) => number;
  /** A blob's AGE in the grace's unit — CAUSAL, supplied by the caller (rolls-since-first-seen-unreferenced
   *  off the realm's own clock; see `installCasSweep`). Mandatory: a wall clock never decides a sweep
   *  verdict, so this file carries no mtime-vs-`Date.now()` fallback for it. */
  readonly ageOf:      (cid: string) => number;
  /** PIN at cid grain: the pins beside the bag's caps. A pin's PRESENCE here holds its blob past any grace —
   *  no clock comparison. `releaseCas` drops a pin from the sidecar before this array is ever read, so
   *  "released" and "absent from `pins`" are the same fact. */
  readonly pins?:      readonly PinCap[];
  /**
   * This vessel's CURRENT life (`owned-store.ts`'s `StoreClaim.life`) — the life a `held=true` pin's own stamped
   * `life` compares against (`pinnedCids` — the SAME law `cas-caps.ts` states: absent `life` on a pin holds
   * regardless, i.e. presence-only; a pin WITH a `life` holds only while it equals `currentLife`). REQUIRED:
   * every caller, production or test, threads its own life through — never guessed; a caller with no life to
   * give withholds the sweep instead. Only the ABSENCE of a pin's own `life` field reads as a standing-forever
   * pin; the absence of THIS option is not representable at all.
   */
  readonly currentLife: string;
  /** Name what would sweep; delete nothing. */
  readonly dryRun?:    boolean;
}

export interface CasSweepResult {
  /** Deleted (or, dry, would delete) — unreferenced · unprotected · older than the grace. */
  readonly swept:     string[];
  /** Held by a reference or the grace. */
  readonly kept:      string[];
  /** Held by the seed-derived genesis inventory. */
  readonly protected: string[];
  /** Held by a STANDING pin (unreferenced or not) — the Librarian's forty. */
  readonly pinned:    string[];
}

/** Mark-and-sweep the cleartext CAS from the derived references + the genesis protect set. */
export function casSweep(opts: CasSweepOptions): CasSweepResult {
  // A `held=true` pin (one stamped with a `life`) holds only while that life stands as this vessel's current one
  // (`pinnedCids`); a presence-only pin (no `life`) still holds regardless. `currentLife` stands REQUIRED.
  const standing = pinnedCids(opts.pins ?? [], opts.currentLife);
  const swept: string[] = [], kept: string[] = [], protectedCids: string[] = [], pinned: string[] = [];
  for (const { cid } of listCasBlobs(opts.casDir)) {
    if (opts.protect.has(cid)) { protectedCids.push(cid); continue; }
    if (standing.has(cid)) { pinned.push(cid); continue; }
    if ((opts.references.get(cid)?.size ?? 0) > 0) { kept.push(cid); continue; }
    const grace = Math.max(opts.grace, opts.graceFor?.(cid) ?? opts.grace);
    const age = opts.ageOf(cid);
    if (age < grace) { kept.push(cid); continue; }
    if (!opts.dryRun) unlinkSync(join(opts.casDir, cid));
    swept.push(cid);
  }
  return { swept, kept, protected: protectedCids, pinned };
}

// ── Superseded floors leave (lar:///floor.indexes.leave-when-superseded; kīnā cas-sweep-never-paced) ──────────────────
//
// Each checkout cut stages a manifest, one record index per house-canon bag and every record's envelope, beside the plugins
// offering its code names. The age sweep counts realm rolls, so a house outside every realm never runs it, and the protect set
// lives one vessel life: a house kept every member every cut wrote (605 MB on the live house of 2026-12-17). A floor member
// derives wholly from the checkout's bags and an image's genesis at a sha: a superseded one carries nothing a cut or a boot
// cannot stage again. So the floor's OWN causal event (a cut or an accept that moved the floor) collects them, and no clock
// and no realm feed gates it.
//
// THE REACH. Roots: every floor held (`floors`) and every manifest the protect set or a standing pin holds. A root reaches
// itself, its plugins offering and each blob that offering names, its record indexes and each envelope an index names.
// THE CANDIDATES. Only a blob some floor in this CAS names (a manifest, its offering and blobs, its indexes and their
// envelopes) or a verified orphan index may leave; a blob no floor names (a carrier body, a fetched blob) waits on the paced
// sweep, whose reach this collect cannot prove. A candidate leaves unless the reach, the protect set, a standing pin or a
// record reference holds it. FAILS TOWARD KEEPING: a held manifest that will not read withholds the collect whole; a held
// offering that will not read keeps every offering-kind candidate; a held index that will not read keeps every envelope.

export interface FloorCollectOptions {
  readonly casDir:      string;
  /** The manifest CIDs every held floor names (`floorsHeldOf`, the house pointer): their whole closure stays. */
  readonly floors:      Iterable<string>;
  /** Genesis and this life's staged floor members (the sweep's protect set): every cid here stays, and a manifest here roots. */
  readonly protect:     ReadonlySet<string>;
  readonly pins?:       readonly PinCap[];
  /** The derived record reference count (`casReferences`): a referenced cid stays. */
  readonly references?: ReadonlyMap<string, ReadonlySet<string>>;
  /** This vessel's current life: a `held=true` pin holds only while its stamped life equals it (`pinnedCids`). */
  readonly currentLife: string;
  readonly dryRun?:     boolean;
}

export interface FloorCollectResult {
  /** The members that left (or, dry, would leave). */
  readonly collected: string[];
  /** The candidates that stay: reached, protected, pinned or referenced. */
  readonly kept:      string[];
  /** Every member a held floor reaches, itself among them: the next start reads these, so the stand's shed keeps them. */
  readonly reach:     ReadonlySet<string>;
  /** Why the collect withheld itself (a held floor whose manifest will not read); absent where it ran. */
  readonly withheld?: string;
}

/** The floor-index bytes' canonical head: `canonText` sorts `format` before `records`, so every index opens with it. */
export const FLOOR_INDEX_HEAD = Buffer.from(`{"format":${JSON.stringify(FLOOR_INDEX_FORMAT)},"records":`, "utf8");
/** The manifest bytes' canonical head: `canonText` sorts `engine` first. */
export const FLOOR_MANIFEST_HEAD = Buffer.from(`{"engine":`, "utf8");

/** The first bytes of a file, as many as the longest canonical head takes: the walk meets every blob, so it opens each once and reads no body. */
const openingOf = (path: string, into: Buffer): Buffer => {
  let fd: number;
  try { fd = openSync(path, "r"); } catch { return into.subarray(0, 0); }
  try { return into.subarray(0, readSync(fd, into, 0, into.length, 0)); } catch { return into.subarray(0, 0); } finally { closeSync(fd); }
};
const opensWith = (opening: Buffer, head: Buffer): boolean => opening.length >= head.length && opening.subarray(0, head.length).equals(head);

/** One manifest's members, read off this CAS: `offering` and `envelopes` read null where their container will not read. */
interface FloorMembers { readonly offering: string; readonly blobs: string[] | null; readonly indexes: string[]; readonly envelopes: string[] | null }
const manifestOf = (cid: string, casDir: string): FloorManifest | null => {
  const bytes = readVerifiedCasBlobFromFs(cid, casDir);
  const opened = bytes ? readFloorManifest(bytes) : null;
  return opened && !("refusal" in opened) ? opened.manifest : null;
};
const membersOf = (manifest: FloorManifest, casDir: string, envelopesOf: (index: string) => readonly string[] | null): FloorMembers => {
  const offeringBytes = readVerifiedCasBlobFromFs(manifest.plugins, casDir);
  const offering = offeringBytes ? readFloorOffering(offeringBytes, manifest.plugins) : null;
  const indexes = Object.values(manifest.records);
  let envelopes: string[] | null = [];
  for (const index of indexes) {
    const named = envelopesOf(index);
    if (named === null) { envelopes = null; break; }
    for (const cid of named) envelopes.push(cid);
  }
  return { offering: manifest.plugins, blobs: offering && !("refusal" in offering) ? offering.offering.blobs.map((b) => b.sha256) : null, indexes, envelopes };
};

/** Remove every floor member no held floor reaches, keeping the protect set, every standing pin and every reference. */
export function collectSupersededFloors(opts: FloorCollectOptions): FloorCollectResult {
  const keep = new Set<string>([...opts.protect, ...pinnedCids(opts.pins ?? [], opts.currentLife)]);
  for (const [cid, holders] of opts.references ?? []) if (holders.size > 0) keep.add(cid);
  const blobs = listCasBlobs(opts.casDir).map((b) => b.cid);
  const opening = Buffer.alloc(Math.max(FLOOR_MANIFEST_HEAD.length, FLOOR_INDEX_HEAD.length));
  const manifestHeads: string[] = [], indexHeads: string[] = [];
  for (const cid of blobs) {
    const read = openingOf(join(opts.casDir, cid), opening);
    if (opensWith(read, FLOOR_MANIFEST_HEAD)) manifestHeads.push(cid); else if (opensWith(read, FLOOR_INDEX_HEAD)) indexHeads.push(cid);
  }
  const manifests = manifestHeads.filter((cid) => manifestOf(cid, opts.casDir) !== null);
  // EACH INDEX READS ONCE: many floors name one index (megabytes, hashed and parsed whole), and this walk holds the thread every door
  // answers on, so its reading rests here for every floor that names it and for the orphan read below.
  const indexReads = new Map<string, readonly string[] | null>();
  const envelopesOf = (index: string): readonly string[] | null => {
    const known = indexReads.get(index);
    if (known !== undefined) return known;
    const bytes = readVerifiedCasBlobFromFs(index, opts.casDir);
    let named: readonly string[] | null = null;
    try { if (bytes) named = floorIndexEnvelopeCids(bytes, index); } catch { /* bytes that read as no index name no envelope */ }
    indexReads.set(index, named);
    return named;
  };
  // THE REACH: every held floor, and every manifest a guard already holds, with its whole closure.
  const roots = new Set<string>([...opts.floors, ...manifests.filter((cid) => keep.has(cid))]);
  const reach = new Set<string>();
  let offeringsKnown = true, envelopesKnown = true;
  for (const root of roots) {
    const manifest = manifestOf(root, opts.casDir);
    // A held floor whose records this CAS cannot name leaves the reach unknowable: the collect withholds itself whole.
    if (!manifest) return { collected: [], kept: [], reach: new Set(), withheld: `held floor ${root} reads no manifest in ${opts.casDir}` };
    const m = membersOf(manifest, opts.casDir, envelopesOf);
    reach.add(root); reach.add(m.offering);
    for (const cid of m.indexes) reach.add(cid);
    if (m.blobs) for (const cid of m.blobs) reach.add(cid); else offeringsKnown = false;
    if (m.envelopes) for (const cid of m.envelopes) reach.add(cid); else envelopesKnown = false;
  }
  // THE CANDIDATES: what a superseded floor in this CAS names, and every verified orphan index.
  const candidates = new Set<string>();
  for (const cid of manifests) {
    if (roots.has(cid)) continue;
    const m = membersOf(manifestOf(cid, opts.casDir)!, opts.casDir, envelopesOf);
    candidates.add(cid);
    for (const index of m.indexes) candidates.add(index);
    if (offeringsKnown && m.blobs) { candidates.add(m.offering); for (const blob of m.blobs) candidates.add(blob); }
    if (envelopesKnown && m.envelopes) for (const envelope of m.envelopes) candidates.add(envelope);
  }
  const present = new Set(blobs);
  for (const cid of indexHeads) {
    // Only bytes that verify as an index under their own CID count; anything else that merely opens alike stays.
    if (envelopesOf(cid) !== null) candidates.add(cid);
  }
  const collected: string[] = [], kept: string[] = [];
  for (const cid of [...candidates].sort()) {
    if (!present.has(cid)) continue;
    if (reach.has(cid) || keep.has(cid)) { kept.push(cid); continue; }
    if (!opts.dryRun) unlinkSync(join(opts.casDir, cid));
    collected.push(cid);
  }
  return { collected, kept, reach };
}

// ── The PIN sidecar — the pins a vessel holds beside its cleartext CAS ─────────────────────────────
//
// `.pins.json` in the CAS dir: a non-hex name, so `listCasBlobs` never reads it as a blob and the sweep
// never touches it. Read whole, written whole (a small file; a pin per re-standable working).

const PINS_FILE = ".pins.json";

/** `PinCap`'s own fields (`cas-caps.ts`) — the only keys a record may ever carry. Any other key reads the
 *  WHOLE sidecar as malformed (gp25): a record shape this reader does not recognize might carry a
 *  clock-driven verdict, and a pin carries no clock, so it refuses rather than read a shape it never named. */
const PIN_RECORD_FIELDS = new Set(["cid", "holder", "tier", "life", "fence"]);

/** The pins a CAS dir holds — an ABSENT sidecar reads as no pins (a vessel that never pinned anything is
 *  not corrupt); a sidecar that EXISTS but fails to parse (torn JSON, not an array) THROWS rather than
 *  reading as no pins (M7′: the sweep's own caller must REFUSE its run on this, never silently un-pin
 *  everything). A per-record `cid` string is the only load-bearing field: a record missing/mistyping its
 *  `holder`/`tier`/`life` still holds that cid (presence-only, if its `life` reads as absent) rather than
 *  being dropped whole — dropping a torn record is exactly the "fails open toward deletion" fault M7′
 *  closes. A record carrying ANY field outside `PIN_RECORD_FIELDS` is NOT silently ignored: it REFUSES the
 *  whole read by the field's name (gp25-SW2) — fail toward KEEPING every blob, never toward deleting over a
 *  shape this reader does not recognize. */
export function readCasPins(casDir: string): PinCap[] {
  const path = join(casDir, PINS_FILE);
  let raw: string;
  try { raw = readFileSync(path, "utf8"); }
  catch (err) {
    // No sidecar at all reads as no pins — a vessel that has never pinned anything is not "corrupt".
    if ((err as NodeJS.ErrnoException)?.code === "ENOENT") return [];
    throw new Error(`[node-cas] pin sidecar ${path} could not be read (${(err as Error)?.message ?? err}) — refusing to read it as "no pins" (M7′: fail toward KEEPING, never toward deleting)`);
  }
  let parsed: unknown;
  try { parsed = JSON.parse(raw); }
  catch (err) {
    throw new Error(`[node-cas] pin sidecar ${path} failed to parse (${(err as Error)?.message ?? err}) — refusing to read it as "no pins" (M7′: fail toward KEEPING, never toward deleting)`);
  }
  if (!Array.isArray(parsed)) {
    throw new Error(`[node-cas] pin sidecar ${path} is not a JSON array — refusing to read it as "no pins" (M7′: fail toward KEEPING, never toward deleting)`);
  }
  // ANY record carrying a field outside PIN_RECORD_FIELDS REFUSES the WHOLE read — an unknown shape might
  // carry a clock-driven verdict, and a pin carries no clock; the run stops here, logged by name, rather
  // than read the record (gp25-SW2).
  for (const p of parsed) {
    if (!p || typeof p !== "object") continue;
    for (const key of Object.keys(p as Record<string, unknown>)) {
      if (!PIN_RECORD_FIELDS.has(key)) {
        throw new Error(`[node-cas] pin sidecar ${path} carries a record with unknown field "${key}" — refusing to read it as "no pins" (a pin record holds PinCap's own fields alone: fail toward KEEPING, never toward deleting)`);
      }
    }
  }
  // A TORN RECORD THAT STILL NAMES A CID STRING STILL HOLDS THAT CID (M7′): only `cid` is load-bearing here.
  // A missing/mistyped `holder`/`tier` or `life` (a counter where a life name stands, say) never drops the
  // WHOLE record — that would un-pin a blob over a cosmetic field, exactly the "fails open toward deletion"
  // fault this closes. A mistyped `life` reads as ABSENT (presence-only — holds forever), never as dropped.
  // A RECORD STAMPED UNDER THE RETIRED BOOT COUNT (`fence`, no `life`) names a held pin of an earlier vessel life, and a held
  // pin ends with its life: it reads released, the same verdict that count gave at the next boot, and the next write rests
  // the sidecar without it. A record carrying a `life` beside a `fence` reads by its life alone.
  return parsed
    .filter((p): p is Record<string, unknown> => !!p && typeof p === "object" && typeof (p as Record<string, unknown>)["cid"] === "string")
    .filter((p) => !("fence" in p) || (typeof p["life"] === "string" && p["life"] !== ""))
    .map((p) => {
      const cid    = p["cid"] as string;
      const holder = typeof p["holder"] === "string" ? (p["holder"] as string) : "unknown";
      const tier   = typeof p["tier"]   === "string" ? (p["tier"]   as string) : "veil";
      const life   = typeof p["life"]   === "string" && p["life"] !== "" ? (p["life"] as string) : undefined;
      return { cid, holder, tier, ...(life !== undefined ? { life } : {}) } as PinCap;
    });
}

/** Write the pins whole — temp + rename (M7), never a bare `writeFileSync`: a reader mid-write (another
 *  CLI invocation, the sweep's own read) must never observe a torn `.pins.json`. */
export function writeCasPins(casDir: string, pins: readonly PinCap[]): void {
  mkdirSync(casDir, { recursive: true });
  atomicWriteFileSync(join(casDir, PINS_FILE), JSON.stringify(pins, null, 2) + "\n");
}

/** Add (or replace, by cid) one pin. Returns the standing set. */
export function pinCas(casDir: string, pin: PinCap): PinCap[] {
  const next = [...readCasPins(casDir).filter((p) => p.cid !== pin.cid), pin];
  writeCasPins(casDir, next);
  return next;
}

/** Release a pin by cid. Returns the standing set. */
export function releaseCas(casDir: string, cid: string): PinCap[] {
  const next = readCasPins(casDir).filter((p) => p.cid !== cid);
  writeCasPins(casDir, next);
  return next;
}

// ── THE SWEEP'S WAKE — the production caller (basket-one #/grace-and-pin) ─────────────────────────────
//
// "A clock sweeps by the calendar; a grace sweeps by the realm's own pace." The tick reads THE REALM'S OWN
// CLOCK — `realmPace` (@lararium/mesh) over the reading the `realm-clock` verb answers — and counts everything
// in ROLLS of that clock: the cadence is the SHORTEST tier's grace over four (never under one roll), each
// tier's grace is `graceForTier(tier, 1)` rolls, and a blob's age is the rolls since this daemon first saw it
// unreferenced. Why the realm's clock and never an observed rate: `realmPace`'s own comment carries it — an
// elapsed-over-rolls sample is co-driven by the observer's sync, and a healed partition collapses every grace.
// A realm that has not said two rolls (or a hearth outside every realm) fires no sweep at all — a quiet hearth
// keeps every blob, exactly as a centuries-old realm goes cold only by true abandonment. The floor grace for a
// blob whose tier no pointer names any more reads the LONGEST tier (an unreferenced blob's tier is unknowable;
// the fail-safe reads private).
//
// THE LEDGER. "First seen unreferenced" lives in memory, per daemon: a reboot forgets it and every orphan's
// grace starts over — the fail-safe direction (a blob is only ever kept LONGER), and the price of never writing
// a sidecar the sweep itself would have to read. A blob that regains a reference leaves the ledger; unreferenced
// again, its grace starts over.

/** The tick cadence in ROLLS of the realm's clock — the shortest tier's grace / 4, never under one roll. */
export function sweepCadenceRolls(): number {
  const tiers = tiersByGraceDescending();
  const shortest = tiers[tiers.length - 1]!;
  return Math.max(1, Math.ceil(graceForTier(shortest, 1) / 4));
}

/** What `cas-sweep` answers: the cids swept (or, dry, that would sweep), the cids a standing pin held, and
 *  every cid retained by a reference, the grace or the genesis protect set. */
export interface CasSweepVerbResult {
  readonly verb:     "cas-sweep";
  readonly dryRun:   boolean;
  readonly swept:    string[];
  readonly pinned:   string[];
  readonly retained: string[];
  /** The realm's own now the sweep read, in rolls (null → no pace: nothing aged, nothing swept). */
  readonly pace:     number | null;
}

export interface InstallCasSweepOptions {
  readonly registry:   { register(name: string, handler: (args: Record<string, unknown>) => Promise<Record<string, unknown>>): void };
  readonly casDir:     string;
  /** The live records the composite holds — `composite.entries()`; the reference count derives from them. */
  readonly references: () => Promise<Iterable<CasReferenceEntry>> | Iterable<CasReferenceEntry>;
  /** The seed-derived genesis cids — never swept. */
  readonly protect:    ReadonlySet<string>;
  /** The standing pins beside the CAS (`readCasPins`) — read at each sweep, never cached. */
  readonly pins:       () => readonly PinCap[];
  /** The realm's own clock — the reading `realm-clock` answers (`realmMaintenanceFromBoard`), or null on a
   *  hearth outside every realm. Read at each wake; `realmPace` turns it into rolls. */
  readonly realmClock: () => CabalRealmMaintenanceProvenance | null | Promise<CabalRealmMaintenanceProvenance | null>;
  /** This vessel's life — the callback supplies it at each sweep, so a `held=true` pin reads against the life
   *  that stands now. */
  readonly currentLife: () => string;
  readonly log:        (line: string) => void;
  /**
   * Subscribe to the document that carries the realm's clock: `wake` runs on each change of it. Returns the unsubscribe.
   * The wake only asks for a fresh read; the roll it reads decides whether a sweep runs.
   */
  readonly onRealmChange: (wake: () => void) => () => void;
  /** Observes each tick's result (a witness hook; the verb's caller reads the result directly). */
  readonly onSweep?:   (r: CasSweepVerbResult) => void;
  /** A cell the tick fills with the realm's pace, so a SYNC reader (the stowage's idle clock) rides the same
   *  reading the sweep does — one clock for every cooling on the vessel. */
  readonly paceCell?:  RealmPaceCell;
  /**
   * THE STAND'S SHED (kīnā cas-sweep-never-paced), loss-free by construction: the stand paces one shed of its own, gated on no
   * realm feed. `rested` names the blobs the cache held before this life began (read before the boot stages anything), so a
   * body this life staged waits for its record; `rederives` answers whether git re-derives a cid (a `refs/held/*` tree,
   * `refs/offered/*`, a head the cid index names). Once, at install, a rested blob leaves only where git re-derives it AND no
   * record, protect cid or standing pin names it; a blob git cannot re-derive never leaves, whatever names it.
   */
  readonly stand?:     { readonly rested: ReadonlySet<string>; readonly rederives: (cid: string) => boolean;
    /** The house answers before it cleans: the shed starts once this settles, and never where it rejects. */
    readonly after?: Promise<unknown>;
    /** What every held floor reaches, read as the shed starts: git re-derives it, and the next start reads it off the shelf. */
    readonly keeps?: () => ReadonlySet<string> };
}

export interface CasSweepInstalled {
  /** Run one sweep now (the verb's own body). */
  readonly sweep: (dryRun: boolean) => Promise<CasSweepVerbResult>;
  /** The drain's rest: resolves once no realm change waits and no sweep runs (a witness awaits it). */
  readonly settled: () => Promise<void>;
  readonly stop: () => void;
}

/**
 * Install the sweep: register the `cas-sweep` verb (`{ dryRun?: boolean }`) and subscribe to the realm's clock. Each change
 * of the document that carries the realm's clock (`onRealmChange`) wakes one read of the pace (a cheap board read), and a
 * sweep runs once the clock has advanced a cadence of rolls past the last sweep, so the daemon never walks the dir more
 * often than the realm's own pace warrants and a still realm never triggers a walk. Reads and sweeps run one at a time: a
 * change that lands while one runs owes exactly one more read. The subscription reads the current roll once as it stands.
 */
/**
 * THE PACE CELL — the last realm pace the sweep's wake read, held for sync readers. `read()` answers 0 before
 * the first reading and while the vessel stands outside every realm: a stowage clocked on it ages nothing
 * until the realm rolls, which reads as the lamplighters' law (a realm nobody feeds never cools a bag), while
 * the hot-cap still bounds residency by LRU order. Never a wall clock.
 */
export interface RealmPaceCell {
  readonly read: () => number;
  readonly note: (pace: number | null) => void;
  /** Hear each roll: the listener runs when a noted pace moves the cell. Returns the unsubscribe. */
  readonly onRoll: (listener: (pace: number) => void) => () => void;
}
export function makeRealmPaceCell(): RealmPaceCell {
  let last = 0;
  const listeners = new Set<(pace: number) => void>();
  return {
    read: () => last,
    note: (pace) => {
      if (pace === null || pace === last) return;
      last = pace;
      for (const l of listeners) l(pace);
    },
    onRoll: (listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
  };
}

export function installCasSweep(opts: InstallCasSweepOptions): CasSweepInstalled {
  const tiers = tiersByGraceDescending();
  const longest = tiers[0]!;
  /** cid → the roll this daemon first saw it unreferenced (the ledger; see the section comment). */
  const firstSeen = new Map<string, number>();

  const sweepNow = async (dryRun: boolean): Promise<CasSweepVerbResult> => {
    const pace = realmPace(await opts.realmClock());
    opts.paceCell?.note(pace);
    const references = casReferences([...(await opts.references())]);
    // Fold the ledger: a referenced blob leaves it; an unreferenced one enters at this roll (age 0) if unseen.
    for (const { cid } of listCasBlobs(opts.casDir)) {
      if ((references.get(cid)?.size ?? 0) > 0) { firstSeen.delete(cid); continue; }
      if (pace !== null && !firstSeen.has(cid)) firstSeen.set(cid, pace);
    }
    const r = casSweep({
      casDir: opts.casDir,
      references,
      protect: opts.protect,
      pins: opts.pins(),
      // Sample the caller's life for this sweep when judging a `held=true` pin's stamped `life`.
      currentLife: opts.currentLife(),
      // The floor: the longest tier's grace in rolls. No pace → no age (every blob reads 0) → nothing sweeps.
      grace: graceForTier(longest, 1),
      ageOf: (cid) => (pace === null ? 0 : pace - (firstSeen.get(cid) ?? pace)),
      dryRun,
    });
    if (!dryRun) for (const cid of r.swept) firstSeen.delete(cid);
    const out: CasSweepVerbResult = {
      verb: "cas-sweep", dryRun, swept: r.swept, pinned: r.pinned,
      retained: [...r.kept, ...r.protected], pace,
    };
    opts.onSweep?.(out);
    return out;
  };
  // NO TWO SWEEPS AT ONCE: the verb's sweep and a woken one queue on one chain, each reading references, pins and the
  // current life afresh as its turn comes.
  let chain: Promise<unknown> = Promise.resolve();
  const sweep = (dryRun: boolean): Promise<CasSweepVerbResult> => {
    const run = chain.then(() => sweepNow(dryRun));
    chain = run.catch(() => {});
    return run;
  };
  // cas-protect — the daemon names the set its sweep guards (the seed's blobs and the stored island's), so a
  // reader reports the union the daemon holds instead of re-deriving a narrower one.
  opts.registry.register("cas-protect", async () => ({ verb: "cas-protect", protect: [...opts.protect].sort() }));
  opts.registry.register("cas-sweep", async (args) => {
    const r = await sweep(args["dryRun"] === true);
    return r as unknown as Record<string, unknown>;
  });

  const cadence = sweepCadenceRolls();
  let lastSweepRoll: number | null = null;
  let stopped = false;
  let owed = false;
  let draining: Promise<void> | null = null;
  const read = async (): Promise<void> => {
    try {
      const pace = realmPace(await opts.realmClock());
      opts.paceCell?.note(pace);
      if (pace === null) return;                                   // no pace yet — the clock does not run
      if (lastSweepRoll !== null && pace - lastSweepRoll < cadence) return;
      lastSweepRoll = pace;
      const r = await sweep(false);
      if (r.swept.length > 0) opts.log(`[cas-sweep] roll ${pace}: swept ${r.swept.length} blob(s) past the grace · pinned ${r.pinned.length} · retained ${r.retained.length}`);
    } catch (err) {
      opts.log(`[cas-sweep] tick faulted: ${(err as Error)?.message ?? err}`);
    }
  };
  // ONE AT A TIME: a change wakes the drain; a change that lands while a read or sweep runs owes one more read after it.
  const wake = (): void => {
    if (stopped) return;
    owed = true;
    if (draining) return;
    draining = (async () => {
      while (owed && !stopped) { owed = false; await read(); }
      draining = null;
    })();
  };
  // The stand's shed rides the one chain, ahead of the first realm wake, so no verb's sweep runs beside it.
  let standing: Promise<unknown> = Promise.resolve();
  const stand = opts.stand;
  if (stand) {
    standing = chain = chain.then(async () => {
      try {
        await stand.after;
        if (stopped) return;
        const references = casReferences([...(await opts.references())]);
        const sizes = new Map(listCasBlobs(opts.casDir).map((b) => [b.cid, b.size] as const));
        const r = casSweep({
          casDir: opts.casDir, references, protect: opts.protect, pins: opts.pins(),
          currentLife: opts.currentLife(), grace: 1, ageOf: (cid) => (stand.rested.has(cid) ? 1 : 0), dryRun: true,
        });
        const swept: string[] = [], keeps = stand.keeps?.();
        let unrederived = 0;
        for (const cid of r.swept) {
          if (keeps?.has(cid)) continue;
          // Each look reads git on this thread, so a turn passes between two: whoever knocks gets answered. A floor staged in one of
          // those turns stands in the protect set by the next, and stays: its readers read the shelf.
          await new Promise<void>((resolve) => { setImmediate(resolve); });
          if (stopped) return;
          if (opts.protect.has(cid)) continue;
          if (!stand.rederives(cid)) { unrederived++; continue; }
          unlinkSync(join(opts.casDir, cid));
          swept.push(cid);
        }
        const bytes = swept.reduce((n, cid) => n + (sizes.get(cid) ?? 0), 0);
        opts.log(`[cas-sweep] the stand shed ${swept.length} blob(s) git re-derives and no live record names (${bytes} bytes freed) · ${unrederived} unnamed blob(s) git cannot re-derive stay · pinned ${r.pinned.length}`);
      } catch (err) {
        opts.log(`[cas-sweep] the stand shed nothing (${(err as Error)?.message ?? err})`);
      }
    });
  }
  const unsubscribe = opts.onRealmChange(wake);
  wake();
  return { sweep, settled: async () => { await standing; while (draining) await draining; }, stop: () => { stopped = true; unsubscribe(); } };
}
