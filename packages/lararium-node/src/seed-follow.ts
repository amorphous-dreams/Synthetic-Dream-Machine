/**
 * seed-follow — THE SEED FOLLOWS THE IMAGE (genesis-follows, operator 2026-11-28: "genesis lagging the live house has bitten us
 * before … this needs to read seamless automation (the operator may step in at any time pattern-integrity)").
 *
 * The floor door bakes genesis with every skin change (tools/floor-gate.mjs `genesis-bake`), so an image carries the seed of its own
 * skins. The founding record never moves; a standing house serves the floor its pin names. So the node vessel FOLLOWS the seed its
 * image offers, at the boot that image stands, before any mount reads the pin (`followSeedFloor`: a local floor adopted over the
 * pin's base, an earlier staged one confirmed first). A household (its charter cites no cadence inception) takes the seed's engine
 * too, pinned by its core's hash against the seed's own engine CID; a cadence Nexus holds the engine at the base's own. No hand
 * step sits between a landing and the served skins.
 *
 * THE HAND STAYS FREE. The place follows each seed ONCE per Nexus: the seed it followed rests as a record beside that Nexus's accept in
 * the daemon document (`floor/followed/<Nexus>`), and a boot over that same seed moves nothing there, whatever the operator did
 * since. A refused follow marks nothing, so the next boot asks again. A newer image's seed follows again. The follow walks the home charter and every Nexus the place accepted; a refusal at one
 * blocks no other. A shut floor key (`vessel-locked`) and a boot that has not founded its charter yet ask again at the next mount.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { GENESIS_FLOOR_TIDDLER } from "@lararium/mesh/floor-manifest";
import { followSeedFloor, type FloorFollowOutcome, type FloorPinPorts, type FloorSeedOffer } from "@lararium/mesh/floor-pin";
import { floorRefusalOf } from "@lararium/mesh/floor-registry";
import { GENESIS_CID_ENGINE_TIDDLER, computeEngineCid, type GenesisSeed } from "@lararium/mesh/genesis-doc";
import { ENGINE_CORE_ID } from "@lararium/mesh/base-doc";
import { ownEntry } from "@lararium/mesh/stored-value";
import { genesisSeedCid } from "./genesis-artifact.js";
import { readVerifiedCasBlobFromFs } from "./node-cas.js";
import { readFloorManifest } from "@lararium/mesh/floor-manifest";
import { servedEngineCore, type ServedEngineSource } from "@lararium/mesh/floor-pin";
import type { LarBlobEntry } from "@lararium/mesh/base-doc";

/**
 * The seed a genesis dir offers, as the follow asks for it: its CID (the receipt), its floor manifest (the genesis witness), and its
 * core blob's sha256 where that core folds to the seed's own engine witness (`genesis-cid-engine`); a core that folds elsewhere, or
 * a seed naming no witness, offers none, so a household's engine follows nothing from it.
 */
export function seedFloorOf(genesisDir: string): Required<FloorSeedOffer> | { readonly why: string } {
  let bytes: Buffer;
  try { bytes = readFileSync(join(genesisDir, "seed.json")); } catch { return { why: `no seed.json reads at ${genesisDir}` }; }
  let seed: Partial<GenesisSeed> | null;
  try { seed = JSON.parse(bytes.toString("utf8")) as Partial<GenesisSeed> | null; } catch { return { why: `the seed at ${genesisDir} reads as no JSON` }; }
  // The seed stands as plain data (genesis-doc builds it so): its floor entry reads as an own entry, never through the prototype.
  const witness = (title: string): unknown => (ownEntry(seed?.tiddlers, title) as { readonly tiddler?: { readonly cid?: unknown } } | undefined)?.tiddler?.cid;
  const floor = witness(GENESIS_FLOOR_TIDDLER);
  if (typeof floor !== "string" || !/^[0-9a-f]{64}$/.test(floor)) return { why: `the seed at ${genesisDir} names no floor (${GENESIS_FLOOR_TIDDLER})` };
  const engine = witness(GENESIS_CID_ENGINE_TIDDLER);
  const core = (ownEntry(seed?.blobs, ENGINE_CORE_ID) as { readonly sha256?: unknown } | undefined)?.sha256;
  const seedCore = typeof core === "string" && /^[0-9a-f]{64}$/.test(core) && typeof engine === "string" && computeEngineCid(core) === engine ? core : null;
  return { seedCid: genesisSeedCid(new Uint8Array(bytes)), seedFloor: floor, seedCore };
}

const short = (cid: string): string => `${cid.slice(0, 12)}…`;

/** The boot line a follow prints. */
export function seedFollowLine(seedCid: string, out: Exclude<FloorFollowOutcome, { already: true }>, nexus?: string): string {
  const head = `[seed follow] the image's seed ${short(seedCid)}${nexus ? ` at ${nexus.slice(0, 12)}…` : ""}`;
  const a = out.adopt;
  const first = out.confirmed ? "the earlier staged local floor confirmed first; " : "";
  if (!a.ok) return `${head} holds: ${a.refusal}: ${a.detail}${out.confirmed ? " (the earlier staged local floor confirmed)" : ""}`;
  if (!a.moved) return `${head}: ${a.why}; nothing moves`;
  const held = a.held.includes("engine") ? "; the engine holds at the base's own, this Nexus's cadence offering it, never a seed"
    : a.moves.includes("engine") ? "; the engine follows with the skins, its core pinned to the seed's engine CID" : "";
  return `${head} adopted over the accept's base: local floor ${short(a.pin.manifest)} staged, and every mount from here serves it (${first}the founding record never moves${held}; the boot that mounts it settles it: par confirms it, else the prior lands back)`;
}

export interface SeedFollowArgs {
  readonly genesisDir: string;
  /** The floor accept ports over the standing vessel at a Nexus (`nodeFloorPorts`; absent `aid`, the home charter); a throw reads as no follow there this time. */
  readonly ports: (aid?: string) => Promise<FloorPinPorts>;
  /** Every Nexus the place holds an accept for (the daemon document's accept records); absent, the home charter alone. */
  readonly nexuses?: () => Promise<readonly string[]>;
  readonly log?: (line: string) => void;
  readonly follow?: typeof followSeedFloor;
  /** The lines this follow has already said (a retry's reason rides once). */
  said?: Set<string>;
}

/** What one follow attempt read: `followed` (the decision ran at every Nexus in reach), `skipped` (nothing to follow), `retry` (ask again at the next mount). */
export type SeedFollowState = "followed" | "skipped" | "retry";

/** A refusal whose cure is the boot itself standing further (a shut floor key, a charter or genesis island the boot founds after its first mount): the next mount asks again. */
const OPENS_LATER = new Set(["floor-no-charter", "floor-no-genesis", "floor-daemon-unread"]);
const opensLater = (e: unknown): boolean =>
  OPENS_LATER.has(String((e as { refusal?: unknown } | null)?.refusal)) || floorRefusalOf(e instanceof Error ? e.message : String(e)) === "vessel-locked";

/** One follow at one Nexus (`aid` absent: the home charter). Never throws. */
async function followAt(args: SeedFollowArgs, seed: FloorSeedOffer, aid: string | undefined, log: (line: string) => void): Promise<SeedFollowState> {
  let ports: FloorPinPorts;
  try { ports = await args.ports(aid); }
  catch (e) {
    log(`[seed follow] the image's seed ${short(seed.seedCid)} waits: ${e instanceof Error ? e.message : String(e)}`);
    return opensLater(e) ? "retry" : "skipped";
  }
  let out: FloorFollowOutcome;
  try { out = await (args.follow ?? followSeedFloor)(ports, seed); }
  catch (e) {
    log(`[seed follow] the image's seed ${short(seed.seedCid)} waits at ${ports.nexus.slice(0, 12)}…: ${e instanceof Error ? e.message : String(e)}`);
    return opensLater(e) ? "retry" : "skipped";
  }
  if (out.already === true) return "skipped";
  log(seedFollowLine(seed.seedCid, out, ports.nexus));
  return "followed";
}

/** One follow of the image's seed at the home charter and every accepted Nexus. Never throws. */
export async function followImageSeed(args: SeedFollowArgs): Promise<SeedFollowState> {
  const say = args.log ?? ((line: string) => console.info(line));
  // A seed that waits and asks again at each mount says its reason once, never once per mount.
  const log = (line: string): void => { if (!(args.said ??= new Set()).has(line)) { args.said.add(line); say(line); } };
  const seed = seedFloorOf(args.genesisDir);
  if ("why" in seed) { log(`[seed follow] no seed to follow: ${seed.why}`); return "skipped"; }
  let accepted: readonly string[] = [];
  try { accepted = (await args.nexuses?.()) ?? []; } catch { accepted = []; }
  const states = [await followAt(args, seed, undefined, log)];
  for (const aid of accepted) states.push(await followAt(args, seed, aid, log));
  return states.includes("retry") ? "retry" : states.includes("followed") ? "followed" : "skipped";
}

/** The boot's one follow, shared by every mount that reads an accept: it runs once, and again only where it read `retry`. */
export function seedFollower(args: SeedFollowArgs): () => Promise<void> {
  let running: Promise<void> | null = null;
  return () => {
    running ??= followImageSeed(args).then((state) => { if (state === "retry") running = null; });
    return running;
  };
}

/** The engine a boot serves: the core's sha256, where it came from, and the seed's own core entry where the engine followed. */
export interface ServedEngine { readonly core: string; readonly source: ServedEngineSource; readonly entry: LarBlobEntry | null }

/**
 * THE ENGINE THE BOOT SERVES (engine.follows.the-holder), over the node's disk: the floor the daemon mounts (`floorCid`, read and
 * re-hashed from `casDir`), the founding record's core (`recordCore`), and the image's seed at `genesisDir` (its core, pinned to its
 * own engine witness, `seedFloorOf`). The seed's core serves only where the floor names ITS engine and `casDir` holds bytes hashing
 * to it (`servedEngineCore`); else the record's core serves. Never throws.
 */
export function servedEngineAt(args: { readonly floorCid: string | null; readonly recordCore: string; readonly genesisDir: string; readonly casDir: string }): ServedEngine {
  const bytes = args.floorCid ? readVerifiedCasBlobFromFs(args.floorCid, args.casDir) : null;
  const read = bytes ? readFloorManifest(bytes) : null;
  const offered = seedFloorOf(args.genesisDir);
  const served = servedEngineCore({
    floorEngine: read && "manifest" in read ? read.manifest.engine : null, recordCore: args.recordCore,
    seedCore: "seedCore" in offered ? offered.seedCore : null,
    holds: (core) => readVerifiedCasBlobFromFs(core, args.casDir) !== null,
  });
  if (served.source !== "followed") return { ...served, entry: null };
  let entry: LarBlobEntry | null = null;
  try {
    const seed = JSON.parse(readFileSync(join(args.genesisDir, "seed.json"), "utf8")) as Partial<GenesisSeed> | null;
    entry = (ownEntry(seed?.blobs, ENGINE_CORE_ID) as LarBlobEntry | undefined) ?? null;
  } catch { entry = null; }
  return { ...served, entry };
}

/** The island blob map with the served core laid over the founding record's: unchanged unless the engine followed. Pure. */
export function servedIslandBlobs(blobs: Record<string, LarBlobEntry> | undefined, served: ServedEngine | null): Record<string, LarBlobEntry> | undefined {
  if (!blobs || served?.source !== "followed") return blobs;
  return { ...blobs, [ENGINE_CORE_ID]: { ...(ownEntry(blobs, ENGINE_CORE_ID) ?? {}), ...(served.entry ?? {}), id: ENGINE_CORE_ID, sha256: served.core } as LarBlobEntry };
}
