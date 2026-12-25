/**
 * env — the ONE environment contract every CLI command and the test harness honor.
 *
 *   LAR_ROOT  — the CORPUS/resource root of ONE daemon's holdings (bags · wikis · genesis).
 *               Explicit siting, never a silent global-tree default: an operator points each
 *               daemon at ITS resources. LAR_ROOT also names the HOUSE ROOT every vessel-state
 *               resolver lays its classes beneath (hearth · library · projections · config · cache
 *               · run, see vessel-paths); an unnamed root refuses there by name.
 *   LAR_BAGS · LAR_WIKIS · LAR_GENESIS · LAR_CAS — per-resource overrides. Each resource sites
 *               INDEPENDENTLY (composable #has caps); unset → it derives off LAR_ROOT.
 *   LAR_DEV_REPO_ROOT — the named repo DEV-PRESET switch. Truthy → the repo checkout stands as the
 *               corpus root. A GITIGNORED `<repo>/lar-dev-root.json` marker opts a checkout in the
 *               same way, local to that one machine, so a developer's own workflow keeps its
 *               zero-config feel. A fresh clone carries neither, and sites no default: every unit
 *               that reaches `larRoot()` sites its own scratch `LAR_ROOT` rather than leaning on it.
 *   LAR_PORT  — daemon WS port. Default 8080.
 *               No env names a hearth's url, gate key or document: the dial rides the landed or taken admit's pin.
 *   LAR_TARGET — harness mode selector ("staged" | "live"); the CLI ignores it, the harness reads it.
 *
 * The vessel-path resolvers live ONCE in @lararium/node (so the CLI and the daemon agree on the
 * storage dir + the UDS socket); re-exported here so commands keep importing them from `env`.
 */

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { rendezvousDir, standingPath, standingPlace } from "@lararium/mesh/rendezvous-path";
import { repoRoot } from "@lararium/mesh/node";
import { HouseRootUnnamed, larDataDir, larHouseRoot, loadLaresConfig, readVesselDid, resolveGenesis, runtimeCasOverride, vesselCasCacheDir } from "@lararium/node/door";
import { relayedPlaceDid, rendezvousRelayed } from "./vessel-dial.js";
import { udsSocketPresent } from "./local-connector.js";

// The vessel runtime-state resolvers — defined once in @lararium/node, surfaced here.
export {
  larHouseRoot, larDataDir, larIdentityDir, larProjectionCheckpointDir, larSealHome, larBootstrapPath,
  larHarvestCheckpointDir, larHarvestStagingDir, larStructurePalaceDir, larFormPalaceDir,
  larSensoriumsHome,
} from "@lararium/node/door";

/** The committed marker that opts a checkout in as the repo dev-preset corpus root. */
const DEV_ROOT_MARKER = "lar-dev-root.json";

/**
 * Whether the repo DEV-PRESET stands — a NAMED opt-in, never a silent fallback. Truthy via the
 * `LAR_DEV_REPO_ROOT` env switch (CI / one-off), or a gitignored `<repo>/lar-dev-root.json` marker
 * (a checkout naming ITSELF the local corpus, local to that machine, never tracked). Absent both —
 * as a fresh clone always is — the repo never sites the corpus.
 */
export function repoPresetEnabled(): boolean {
  if (process.env["LAR_DEV_REPO_ROOT"]) return true;
  return existsSync(join(repoRoot, DEV_ROOT_MARKER));
}

/**
 * The pure corpus-root resolution — explicit siting first, the named preset second, a clean throw
 * last. Held separate from the process-env read so the resolution law tests deterministically.
 */
export function resolveLarRoot(opts: {
  larRootEnv?: string | undefined;
  presetEnabled: boolean;
  repoRoot: string;
}): string {
  if (opts.larRootEnv) return opts.larRootEnv;      // explicit per-daemon siting (also the ephemeral sandbox)
  if (opts.presetEnabled) return opts.repoRoot;     // the named repo dev-preset opts in
  throw new Error(
    "no corpus root sited — set LAR_ROOT to this daemon's resource tree, or enable the repo " +
    "dev-preset (LAR_DEV_REPO_ROOT=1, or a gitignored lar-dev-root.json marker). No silent repo default.",
  );
}

/**
 * CORPUS/resource root — the base each daemon sites EXPLICITLY (bags · wikis · genesis derive off
 * it unless independently overridden). LAR_ROOT sites it; the named repo dev-preset opts the checkout
 * in; unconfigured throws a CLEAN error (mirroring vesselDid — no silent global-tree fallback).
 * The vessel STATE lays its classes beneath the same LAR_ROOT (see larHouseRoot).
 */
export function larRoot(): string {
  return resolveLarRoot({
    larRootEnv: process.env["LAR_ROOT"],
    presetEnabled: repoPresetEnabled(),
    repoRoot,
  });
}

// ── Composable resource caps ──────────────────────────────────────────────────────────────────────
// Each resource sites INDEPENDENTLY off its own env var (a #has cap the daemon carries), else derives
// off the corpus root. A nameless-entity's resource cap-stack composes from these, resource by resource.

/** The bags dir — `LAR_BAGS`, else `<corpus>/bags`. The daemon's holdings tree. */
export function larBagsDir(): string {
  return process.env["LAR_BAGS"] ?? join(larRoot(), "bags");
}

/** The wikis dir — `LAR_WIKIS`, else `<corpus>/wikis`. The projection tree. */
export function larWikisDir(): string {
  return process.env["LAR_WIKIS"] ?? join(larRoot(), "wikis");
}

/** The house's projections root (`<root>/projections`), or undefined while LAR_ROOT names no house root. */
export function larProjectionsDirOrNone(): string | undefined {
  try { return larHouseRoot(); } catch (err) { if (err instanceof HouseRootUnnamed) return undefined; throw err; }
}

/** The genesis dir — `LAR_GENESIS`, else `<corpus>/genesis`. TRACKED SEED ALONE (island + cas), identical
 *  for every vessel. The per-vessel bootstrap left it for the store — see larBootstrapPath. */
export function larGenesisDir(): string {
  return resolveGenesis({ explicit: process.env["LAR_GENESIS"], configured: loadLaresConfig().resources?.genesis, corpusRoot: larRoot(), shippedRoot: repoRoot }).dir;
}

/**
 * The CAS cache — `LAR_CAS`, else `<vessel-state>/replica/cas` (`vesselCasCacheDir`, replica-fated). It holds bytes some git
 * head re-derives, so a rebuild drops it whole; a body the stager receives rests first as an offering in its realm's git
 * (`stageBodyToCas`), and only then lands here for a fast read.
 */
export function larCasDir(): string {
  return runtimeCasOverride() ?? vesselCasCacheDir(larDataDir());   // LAR_CAS → config.vessel.cas → <state>/replica/cas
}

/** Daemon WS port — LAR_PORT or 8080. */
export function larPort(): number {
  return Number(process.env["LAR_PORT"] ?? 8080);
}

// ── The two DIDs a vessel speaks — the True Name Model, held apart ────────────────────────────────
// The PLACE and the HUMAN carry DISTINCT keys, bound by a signed delegation edge that never merges
// them (mesh/device-delegation v2; node-vessel-identity states the invariant in full):
//   · vesselDid()      — the PLACE's own key, minted per-install, NEVER copied to another vessel.
//                        Every wire call presents THIS one: the Place is what asks.
//   · personaRootDid() — the HUMAN's PersonaGroup root, a distinct slot the founder custodies. It
//                        SIGNS delegation edges; it never rides a verb request.
// A single key copied across a user's vessels would present one collector to every verifier — one bit
// linking every self. Naming the two apart is what keeps the veil implementable.

/** No vessel key stands under the house root: the house has no vessel to answer (a stood-down house answers a `get` from its projection). */
export class VesselKeyAbsent extends Error {
  constructor(message: string) { super(message); this.name = "VesselKeyAbsent"; }
}

/**
 * A house that stands down behind a door this root shares: the root holds no hearth, and the door's own directory stands (a vessel
 * stood there once), as the forge and a lanai room see it. The house comes back by itself; no hand founds anything from here.
 * Still a `VesselKeyAbsent` to every caller that reads that class (the outbox, the stood-down `get`).
 */
export class HouseStandsDown extends VesselKeyAbsent {
  constructor(message: string) { super(message); }
}

/** True where this root shares a door and holds no hearth of its own: the door's directory stands, and nothing here carries a vessel key. */
export function doorSharedWithoutHearth(uid: number = process.getuid?.() ?? 0, exists: (path: string) => boolean = existsSync): boolean {
  try { return exists(rendezvousDir(uid)); }
  catch { return false; }
}

/** The refusal a root with no vessel key raises: the dark house's own words where the door stands shared, the founding advice where no door does. */
export function noVesselKeyError(dir: string, shared: boolean): VesselKeyAbsent {
  return shared
    ? new HouseStandsDown("the house stands down: its door answers nothing now, and this root holds no vessel key of its own. It comes back by itself; run the same line again once it stands.")
    : new VesselKeyAbsent(`no vessel key under ${dir} — run \`lares found\` (or point LAR_ROOT at an initialized instance)`);
}

/** The place the vessel's standing names beside its rendezvous, or null where it names none (or none reads). */
function doorPlace(): string | null {
  try { return standingPlace(readFileSync(standingPath({ root: larDataDir(), uid: process.getuid?.() ?? 0 }), "utf8")); }
  catch { return null; }
}

/**
 * The VESSEL's DID (0x + verifying key) from this install's key file — the PLACE's own name, the
 * `requested-by` every cap-gated verb carries.
 *
 * Throws a CLEAN error when absent — a placeholder string would only fail later as
 * "bad hex length" inside capability verification. No fallbacks.
 */
export async function vesselDid(): Promise<string> {
  // A CALL THROUGH THE HOUSE'S DOOR presents the place the door named in its hello; the host reads nothing of the house's bytes.
  if (rendezvousRelayed()) {
    const place = relayedPlaceDid();
    if (place === null) throw new VesselKeyAbsent("the house's door named no place: the vessel holds no key — run `lares found`");
    return place;
  }
  try {
    // A CALL TO A STANDING VESSEL reads the name as written: the vessel behind the socket checks every capability against its own
    // proven key, and the package index (the proving read's home) never loads. With no socket, this process proves the key itself.
    if (udsSocketPresent()) {
      // A ROOT WITH NO HEARTH (the forge shares the door, never the custody): the place the vessel's standing names beside its socket.
      try { return readVesselDid(); }
      catch (err) { const place = doorPlace(); if (place !== null) return place; throw err; }
    }
    const { loadVesselVerifyingKey } = await import("@lararium/node");
    return "0x" + (await loadVesselVerifyingKey());
  } catch {
    throw noVesselKeyError(larDataDir(), doorSharedWithoutHearth());
  }
}

/**
 * The PERSONA ROOT's DID (0x + verifying key) at `handleIndex` — the HUMAN this vessel delegates
 * through, the identifier peers PIN to verify the vessel's delegation edge offline. Reads the
 * PersonaGroup root; it NEVER falls back to the vessel key (that fallback would be the conflation
 * itself) and it never mints — a read stands no sovereign key up.
 *
 * Throws a CLEAN error when this vessel custodies no root there: a joinee holds the founder's public
 * DID plus a signed edge instead of a root, and an unfounded vessel holds neither.
 */
export async function personaRootDid(handleIndex = 0): Promise<string> {
  // A custody refusal (a locked vessel key, a roster that stands and does not open) keeps its own name: only a
  // roster that holds no line here reads as no root.
  // The roster rests sealed, so the read rides the custody door (`sealed-records`). It loads here, at the call:
  // this module stands under the store door, and the store door stands under that one.
  const { personaRootKey } = await import("./sealed-records.js");
  const treeKey = await personaRootKey(handleIndex);
  if (!treeKey) {
    throw new Error(
      `no persona root stands at face=${handleIndex} under ${larDataDir()} — this vessel custodies no operator root ` +
      `(found with \`lares found\`, or read the pinned signer DID an admit payload carried)`,
    );
  }
  return "0x" + treeKey;
}
