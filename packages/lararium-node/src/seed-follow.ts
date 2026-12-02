/**
 * seed-follow — THE SEED FOLLOWS THE IMAGE (genesis-follows#1, operator 2026-11-28: "genesis lagging the live house has bitten us
 * before … this needs to read seamless automation (the operator may step in at any time pattern-integrity)").
 *
 * The floor door bakes genesis with every skin change (tools/floor-gate.mjs `genesis-bake`), so an image carries the seed of its own
 * skins. The founding record never moves; a standing house serves the floor its pin names. So the node vessel FOLLOWS the seed its
 * image offers, at the boot that image stands, before any mount reads the pin (`followSeedFloor`: a local floor adopted over the
 * pin's base, an earlier staged one committed first, the engine held). No hand step sits between a landing and the served skins.
 *
 * THE HAND STAYS FREE. The vessel follows each seed ONCE: the seed it followed rests in `seed-followed.json` beside the store, and a
 * boot over that same seed moves nothing, whatever the operator did since (`lares vessel floor adopt revert=true`, `commit=true`, an
 * accept, or an adopt by hand all stand). A newer image's seed follows again. A throw (no charter, an unread store) marks nothing
 * and the next boot reads afresh; a state document that reads locked asks again at the next mount, once the vessel opens.
 */
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { GENESIS_FLOOR_TIDDLER } from "@lararium/mesh/floor-manifest";
import { followSeedFloor, type FloorFollowOutcome, type FloorPinPorts } from "@lararium/mesh/floor-pin";
import { type GenesisSeed } from "@lararium/mesh/genesis-doc";
import { ownEntry } from "@lararium/mesh/stored-value";
import { genesisSeedCid } from "./genesis-artifact.js";

/** The followed seed's file name inside the vessel store dir. */
export const SEED_FOLLOW_FILE = "seed-followed.json";

/** The seed a genesis dir offers, as the adopt asks for it: its CID (the receipt) and its floor manifest (the genesis witness). */
export function seedFloorOf(genesisDir: string): { readonly seedCid: string; readonly seedFloor: string } | { readonly why: string } {
  let bytes: Buffer;
  try { bytes = readFileSync(join(genesisDir, "seed.json")); } catch { return { why: `no seed.json reads at ${genesisDir}` }; }
  let seed: Partial<GenesisSeed> | null;
  try { seed = JSON.parse(bytes.toString("utf8")) as Partial<GenesisSeed> | null; } catch { return { why: `the seed at ${genesisDir} reads as no JSON` }; }
  // The seed stands as plain data (genesis-doc builds it so): its floor row reads as an own entry, never through the prototype.
  const row = ownEntry(seed?.tiddlers, GENESIS_FLOOR_TIDDLER) as { readonly tiddler?: { readonly cid?: unknown } } | undefined;
  const floor = row?.tiddler?.cid;
  if (typeof floor !== "string" || !/^[0-9a-f]{64}$/.test(floor)) return { why: `the seed at ${genesisDir} names no floor (${GENESIS_FLOOR_TIDDLER})` };
  return { seedCid: genesisSeedCid(new Uint8Array(bytes)), seedFloor: floor };
}

/** The seed CID this vessel last followed, or null where none rests (or the file reads as none). Never throws. */
export function readSeedFollowed(storageDir: string): string | null {
  try {
    const seed = (JSON.parse(readFileSync(join(storageDir, SEED_FOLLOW_FILE), "utf8")) as { seed?: unknown }).seed;
    return typeof seed === "string" && /^[0-9a-f]{64}$/.test(seed) ? seed : null;
  } catch { return null; }
}

function writeSeedFollowed(storageDir: string, seedCid: string): void {
  const path = join(storageDir, SEED_FOLLOW_FILE);
  const tmp = `${path}.${process.pid}.tmp`;
  writeFileSync(tmp, `${JSON.stringify({ seed: seedCid }, null, 2)}\n`);
  renameSync(tmp, path);
}

const short = (cid: string): string => `${cid.slice(0, 12)}…`;

/** The boot line a follow prints. */
export function seedFollowLine(seedCid: string, out: FloorFollowOutcome): string {
  const head = `[seed follow] the image's seed ${short(seedCid)}`;
  const a = out.adopt;
  const first = out.committed ? "the earlier staged local floor committed first; " : "";
  if (!a.ok) return `${head} holds: ${a.refusal}: ${a.detail}${out.committed ? " (the earlier staged local floor committed)" : ""}`;
  if (!a.moved) return `${head}: ${a.why}; nothing moves`;
  return `${head} adopted over the pin's base: local floor ${short(a.pin.manifest)} staged, and every mount from here serves it (${first}the founding record never moves; your hand: \`lares vessel floor adopt revert=true\` lands the prior back, \`--commit\` settles it)`;
}

export interface SeedFollowArgs {
  readonly storageDir: string;
  readonly genesisDir: string;
  /** The floor pin ports over the standing vessel (`nodeFloorPorts`); a throw reads as no follow this time. */
  readonly ports: () => Promise<FloorPinPorts>;
  readonly log?: (line: string) => void;
  readonly follow?: typeof followSeedFloor;
  /** The lines this follow has already said (a retry's reason rides once). */
  said?: Set<string>;
}

/** What one follow attempt read: `followed` (the seed marked), `skipped` (nothing to follow), `retry` (ask again at the next mount). */
export type SeedFollowState = "followed" | "skipped" | "retry";

/** A refusal whose cure is the boot itself standing further (a locked state document, a charter or genesis island the boot founds after its first mount): the next mount asks again. */
const OPENS_LATER = new Set(["floor-state-unread", "floor-no-charter", "floor-no-genesis"]);
const opensLater = (e: unknown): boolean => OPENS_LATER.has(String((e as { refusal?: unknown } | null)?.refusal));

/** One follow of the image's seed: marks the seed once the decision ran, whatever it answered. Never throws. */
export async function followImageSeed(args: SeedFollowArgs): Promise<SeedFollowState> {
  const say = args.log ?? ((line: string) => console.info(line));
  // A seed that waits and asks again at each mount says its reason once, never once per mount.
  const log = (line: string): void => { if (!(args.said ??= new Set()).has(line)) { args.said.add(line); say(line); } };
  const seed = seedFloorOf(args.genesisDir);
  if ("why" in seed) { log(`[seed follow] no seed to follow: ${seed.why}`); return "skipped"; }
  if (readSeedFollowed(args.storageDir) === seed.seedCid) return "skipped";
  let ports: FloorPinPorts;
  try { ports = await args.ports(); }
  catch (e) {
    log(`[seed follow] the image's seed ${short(seed.seedCid)} waits: ${e instanceof Error ? e.message : String(e)}`);
    return opensLater(e) ? "retry" : "skipped";
  }
  let out: FloorFollowOutcome;
  try { out = await (args.follow ?? followSeedFloor)(ports, seed); }
  catch (e) { log(`[seed follow] the image's seed ${short(seed.seedCid)} waits: the follow faulted (${e instanceof Error ? e.message : String(e)})`); return "skipped"; }
  try { writeSeedFollowed(args.storageDir, seed.seedCid); }
  catch (e) { log(`[seed follow] the followed mark did not rest (${e instanceof Error ? e.message : String(e)}); the next boot reads the pin afresh`); }
  log(seedFollowLine(seed.seedCid, out));
  return "followed";
}

/** The boot's one follow, shared by every mount that reads the pin: it runs once, and again only where it read `retry`. */
export function seedFollower(args: SeedFollowArgs): () => Promise<void> {
  let running: Promise<void> | null = null;
  return () => {
    running ??= followImageSeed(args).then((state) => { if (state === "retry") running = null; });
    return running;
  };
}

