/**
 * floor-pin — THE PLACE'S ACCEPT on a Nexus's floor: one accept record per (place, Nexus), moved only by a person's act.
 *
 * The operator's ruling (2026-11-11, "the vessel pins the floor"; 2026-12-09, "the herm wakes"): a release gets CUT and
 * published (`floor-release`); the PLACE accepts it, and the accept moves its floor. The accept rests as a record in the
 * place's OWN daemon document, beside the floor's registry (`floor-registry`), under `<daemon bag>/floor/accept/<Nexus AID>`,
 * rewritten in place. The daemon document stands with the place, before any face, so a faceless place accepts and a face
 * switch moves no accept. The record rests clear in the replica; the floor's key GATES its writes (`floorKey`): a locked
 * hearth reads its own accept and writes none (`vessel-locked`), and a herm derives no key and accepts nothing
 * (`floor-unkeyed`). Each accept carries `took`, the board heads the person read as they accepted: a causal witness
 * ("as of my last sync"), never a time.
 *
 * THE ACCEPT STARTS AT GENESIS. A place that holds no accept record for a Nexus stands on the floor its genesis baked
 * (`GENESIS_FLOOR_TIDDLER`): the accept DERIVES (`release: null`, the genesis manifest) and nothing writes at boot.
 *
 * ORDER RIDES THE LINK, NEVER A COUNTER. A release descends from the accept where its `prior` chain, walked through the
 * releases that COUNT (`foldFloorReleases`), reaches the accepted release, or the chain's opening where the accept stands at
 * genesis. No clock, epoch integer or arrival order decides anything here.
 *
 * EACH RECIPE READS ITS OWN NEXUS. A mount picks by its recipe's slug: slug -> realm (`ledgerWorkingLayerRealms`) -> the
 * realm's Nexus (`ledgerRealmNexuses`), the home charter where its realm names none (`recipeFloorNexusOf`). Two Nexuses
 * across a slug's realms read `floor-realm-conflicted` and mount genesis: the pick never chooses between Nexuses.
 *
 * THE HERM SHOWS THE CARRIED HEAD. A herm accepts nothing, so its mounts show the sole counted head its leyline carries,
 * its canon record indexes over the genesis engine and plugins, stamped `carried-unaccepted` (`carriedFloorOf`): no unaccepted
 * plugin code runs. No head, or a fork, mounts genesis. A locked hearth mounts its own accept.
 *
 * ONE DECISION, BOTH HOSTS. `floorStatusOf`, `decideFloorAccept`, `floorRemountDecision` and `floorCidToMount` hold the
 * whole logic; `readFloorStatus` and `acceptFloorRelease` compose them over capability-named ports (the daemon document, the
 * board's entries, the CAS fetch, the CAS stage, the mount), which the node vessel and the browser vessel each bind.
 *
 * THE ACCEPT. It fast-forwards along `prior` from the accept to the named release, or to the sole head where the act names none.
 * It refuses a release that does not descend (`floor-not-descendant`), refuses while two heads stand (`floor-fork-unsettled`),
 * and stages the floor's manifest, indexes and envelopes whole in the local CAS BEFORE the record moves. A replayed accept lands
 * nothing. Nothing accepts by itself.
 *
 * THE REMOUNT, BY CAPABILITY. A vessel whose islands follow their floor entries (`floorSwap`) rewrites each recipe's entry in the
 * floor document (`publishFloorMounts`), and every island, node and browser alike, swaps itself on that document's change
 * (`followFloorMount`); one that holds no live island raises the reboot-pending alert, naming why.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/w26-floor-lane#/the-vessel-pin · lar:///ha.ka.ba/lararium/api/residency-tiers#/floor-accept
 */
import { tiddlerText, type LarDoc } from "./base-doc.js";
import { FLOOR_REGISTRY_ROOT } from "./device-daemon-docs.js";
import { FloorUnavailable, type FloorKeyRefusal } from "./floor-registry.js";
import { ledgerWorkingLayerRealms } from "./working-layer.js";
import { ledgerRealmNexuses } from "./edge-ledger.js";
import { storedLarRecord } from "./stored-record.js";
import { ownEntry, plainRecordOrNull } from "./stored-value.js";
import { GENESIS_FLOOR_TIDDLER, floorManifestBytes, readFloorIndex, readFloorManifest, type FloorManifest } from "./floor-manifest.js";
import { floorOfferingBlobsOf, resolveFloorOffering, resolveFloorWhole } from "./floor-offering.js";
import { sha256HexBytesSync } from "./crypto.js";
import { computeEngineCid } from "./genesis-doc.js";
import { foldFloorReleases, type FloorRelease, type FloorReleaseRefused, type FloorReleaseStanding } from "./floor-release.js";

/** The accept record's shape name: a reader tells an accept by `kind`, never by a counter. */
import { FLOOR_PIN_KIND, FLOOR_FOLLOWED_KIND, FLOOR_ATTEMPT_KIND, FLOOR_SETTLE_KIND } from "./wire-names.js";
export { FLOOR_PIN_KIND, FLOOR_FOLLOWED_KIND, FLOOR_ATTEMPT_KIND, FLOOR_SETTLE_KIND };
/** Where the accepts rest in the place's daemon document, beside the floor's registry: one record per Nexus, keyed by its AID. */
export const FLOOR_ACCEPT_PREFIX = `${FLOOR_REGISTRY_ROOT}accept/` as const;
/** Where the seed follow's record rests, beside each accept: the seed the place last followed at that Nexus. */
export const FLOOR_FOLLOWED_PREFIX = `${FLOOR_REGISTRY_ROOT}followed/` as const;

const HEX64 = /^[0-9a-f]{64}$/;
const PIN_KEYS = ["kind", "nexus", "release", "manifest", "took"] as const;

/** The pin before an adoption, kept one adoption back: its release, the manifest it mounted, and its own base and receipt where it
 *  stood local (null where it stood plain). Its own prior drops: the house keeps one floor back, never a chain. */
export interface PriorFloorPin {
  readonly release:  string | null;
  readonly manifest: string;
  readonly base:     string | null;
  readonly receipt:  string | null;
}

/**
 * THE LOCAL FLOOR (3d, follow-lei S2): a pin adopted past its base. `base` names the manifest of the release (or genesis floor) the
 * descent walks from, and the place-claim and the cut read; `receipt` the seed whose plugins it adopted (a CID, never a clock);
 * `prior` the pin before it, kept alive so a red revert lands it back; `state` reads `staged` until the boot it stood on reads par.
 */
export interface LocalFloor {
  readonly base:    string;
  readonly receipt: string;
  readonly prior:   PriorFloorPin | null;
  readonly state:   "staged" | "confirmed";
}

/** One vessel's pin at one Nexus: the release it accepted (null at genesis), the floor manifest it mounts, and its local form
 *  where it adopted past that release's floor (`manifest` then names the local manifest, `local.base` the release's). */
export interface FloorPin {
  readonly kind:     typeof FLOOR_PIN_KIND;
  readonly nexus:    string;
  readonly release:  string | null;
  readonly manifest: string;
  /** The board heads the person read as they accepted, sorted: a causal witness, never a time. Empty at genesis. */
  readonly took:     readonly string[];
  readonly local?:   LocalFloor;
}

/** The manifest a pin's descent, cut and place-claim stand on: the local floor's base, else the pin's own manifest. */
export function floorPinBase(pin: FloorPin): string {
  return pin.local?.base ?? pin.manifest;
}

/** Where a pin read came from: a record a person's accept wrote, or genesis (no record, or a torn one, which the status names). */
export type FloorPinSource = "accepted" | "genesis" | "torn";

/** The accept record's title for a Nexus. */
export function floorPinTitle(nexus: string): string {
  return `${FLOOR_ACCEPT_PREFIX}${nexus}`;
}

/** The sorted, deduplicated board heads an accept records as `took`. */
export function tookOf(heads: readonly string[]): readonly string[] {
  return Object.freeze([...new Set(heads.map(String))].sort());
}

/** The genesis pin: the floor this vessel's genesis baked, no release accepted yet. THROWS on a manifest outside sha-256 hex. */
export function genesisFloorPin(nexus: string, genesisManifest: string): FloorPin {
  if (!HEX64.test(genesisManifest)) throw new Error("floor-pin refused: genesis-floor-unreadable");
  return Object.freeze({ kind: FLOOR_PIN_KIND, nexus, release: null, manifest: genesisManifest, took: Object.freeze([]) as readonly string[] });
}

/** The genesis floor's manifest CID, as the island document's seed witness names it; null where the seed names none. */
export function genesisFloorCidOf(islandDoc: LarDoc | null | undefined): string | null {
  const cid = plainRecordOrNull(ownEntry(islandDoc?.tiddlers, GENESIS_FLOOR_TIDDLER))?.tiddler["cid"];
  return typeof cid === "string" && HEX64.test(cid) ? cid : null;
}

/** Coerce a value into a pin at its exact shape for `nexus`, or null. */
export function readFloorPin(value: unknown, nexus: string): FloorPin | null {
  if (!isPlain(value)) return null;
  const v = value;
  const keys = Object.hasOwn(v, "local") ? [...PIN_KEYS, "local"] : PIN_KEYS;
  if (!exactKeys(v, keys)) return null;
  if (v["kind"] !== FLOOR_PIN_KIND || v["nexus"] !== nexus) return null;
  if (!hexOrNull(v["release"]) || !hex64(v["manifest"])) return null;
  const took = v["took"];
  if (!Array.isArray(took) || !took.every((h) => typeof h === "string")) return null;
  const pin = { kind: FLOOR_PIN_KIND, nexus, release: v["release"] as string | null, manifest: v["manifest"] as string, took: Object.freeze([...took] as string[]) as readonly string[] };
  if (!Object.hasOwn(v, "local")) return Object.freeze(pin);
  const local = readLocalFloor(v["local"]);
  // A local floor keeps its prior on the same release: an adopt never moves the release, so a prior naming another reads torn.
  if (!local || (local.prior !== null && local.prior.release !== pin.release) || local.base === pin.manifest) return null;
  return Object.freeze({ ...pin, local });
}

const isPlain = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v);
const exactKeys = (v: Record<string, unknown>, keys: readonly string[]): boolean => Object.keys(v).length === keys.length && keys.every((k) => Object.hasOwn(v, k));
const hex64 = (v: unknown): v is string => typeof v === "string" && HEX64.test(v);
const hexOrNull = (v: unknown): boolean => v === null || hex64(v);
const LOCAL_KEYS = ["base", "receipt", "prior", "state"] as const;
const PRIOR_KEYS = ["release", "manifest", "base", "receipt"] as const;

function readLocalFloor(value: unknown): LocalFloor | null {
  if (!isPlain(value) || !exactKeys(value, LOCAL_KEYS)) return null;
  if (!hex64(value["base"]) || !hex64(value["receipt"])) return null;
  if (value["state"] !== "staged" && value["state"] !== "confirmed") return null;
  let prior: PriorFloorPin | null = null;
  if (value["prior"] !== null) {
    const p = value["prior"];
    if (!isPlain(p) || !exactKeys(p, PRIOR_KEYS) || !hexOrNull(p["release"]) || !hex64(p["manifest"]) || !hexOrNull(p["base"]) || !hexOrNull(p["receipt"])) return null;
    if ((p["base"] === null) !== (p["receipt"] === null)) return null;
    prior = Object.freeze({ release: p["release"] as string | null, manifest: p["manifest"], base: p["base"] as string | null, receipt: p["receipt"] as string | null });
  }
  return Object.freeze({ base: value["base"], receipt: value["receipt"], prior, state: value["state"] });
}

/** The pin's canonical text: fixed key order, so the same pin always writes the same bytes. */
function pinText(pin: FloorPin): string {
  const plain = { kind: pin.kind, nexus: pin.nexus, release: pin.release, manifest: pin.manifest, took: [...pin.took] };
  if (!pin.local) return JSON.stringify(plain);
  const l = pin.local;
  const prior = l.prior === null ? null : { release: l.prior.release, manifest: l.prior.manifest, base: l.prior.base, receipt: l.prior.receipt };
  return JSON.stringify({ ...plain, local: { base: l.base, receipt: l.receipt, prior, state: l.state } });
}

/** The place's accept at `nexus` off its daemon document, or the genesis accept where it holds none (a torn record names itself). */
export function floorPinOf(stateDoc: LarDoc | null | undefined, nexus: string, genesisManifest: string):
  { readonly pin: FloorPin; readonly source: FloorPinSource } {
  const text = tiddlerText(ownEntry(stateDoc?.tiddlers, floorPinTitle(nexus)));
  if (text === null) return { pin: genesisFloorPin(nexus, genesisManifest), source: "genesis" };
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch { parsed = null; }
  const pin = readFloorPin(parsed, nexus);
  return pin ? { pin, source: "accepted" } : { pin: genesisFloorPin(nexus, genesisManifest), source: "torn" };
}

/** Every accept the daemon document holds, one per Nexus; a torn record drops. */
export function floorPinsOf(stateDoc: LarDoc | null | undefined): FloorPin[] {
  const out: FloorPin[] = [];
  for (const [title, entry] of Object.entries(stateDoc?.tiddlers ?? {})) {
    if (!title.startsWith(FLOOR_ACCEPT_PREFIX)) continue;
    const text = tiddlerText(entry);
    if (text === null) continue;
    try { const pin = readFloorPin(JSON.parse(text), title.slice(FLOOR_ACCEPT_PREFIX.length)); if (pin) out.push(pin); } catch { continue; }
  }
  return out;
}

/** Land an accept on a daemon-document draft. Call INSIDE a `handle.change()` callback; the same accept writes nothing. */
export function writeFloorPin(draft: LarDoc, pin: FloorPin): boolean {
  const title = floorPinTitle(pin.nexus);
  const text = pinText(pin);
  if (tiddlerText(ownEntry(draft.tiddlers, title)) === text) return false;
  draft.tiddlers[title] = storedLarRecord(title, { text }, FLOOR_PIN_KIND);
  return true;
}

// ── descent ─────────────────────────────────────────────────────────────────────────────────────────

/**
 * The releases from the pin (exclusive) to `target` (inclusive), oldest first, walked along `prior` through the counted
 * releases; null where the walk never meets the pin. A pin at genesis meets every counted chain at its opening.
 */
export function floorPathFromPin(pin: FloorPin, target: string, counted: ReadonlyMap<string, FloorRelease>): string[] | null {
  const path: string[] = [];
  const seen = new Set<string>();
  let at: string | null = target;
  while (at !== null) {
    if (at === pin.release) return path.reverse();
    if (seen.has(at)) return null;
    seen.add(at);
    const r = counted.get(at);
    if (r === undefined) return null;
    path.push(at);
    at = r.body.prior;
  }
  return pin.release === null ? path.reverse() : null;
}

const countedMap = (standing: FloorReleaseStanding): Map<string, FloorRelease> => new Map(standing.counted.map((r) => [r.cid, r]));
const headsOf = (standing: FloorReleaseStanding): readonly string[] =>
  standing.standing === "released" ? [standing.head.cid] : standing.standing === "unsettled" ? standing.heads : [];

// ── status ──────────────────────────────────────────────────────────────────────────────────────────

/** Where a vessel's pin stands against what its board shows. */
export interface FloorStatus {
  readonly nexus:       string;
  readonly pinned:      FloorPin;
  readonly pinSource:   FloorPinSource;
  /** The board's chain: no counted release, one head, or a fork. */
  readonly board:       FloorReleaseStanding["standing"];
  /** The sole head the board shows (the newest release seen), or null where none or two stand. */
  readonly newest:      string | null;
  /** Every head the board shows: one when released, two or more when forked. */
  readonly heads:       readonly string[];
  /** Whether the sole head descends from the pin; null where no sole head stands. */
  readonly descends:    boolean | null;
  /** Whether an accept would move the pin forward: the sole head descends and differs from the pin. */
  readonly fastForward: boolean;
  /** The releases an accept of the sole head walks, oldest first; empty where none. */
  readonly path:        readonly string[];
  /** The heads of a standing fork, or null. Named, never resolved. */
  readonly fork:        readonly string[] | null;
  readonly refused:     readonly FloorReleaseRefused[];
}

/** Read a pin against the board's standing. Pure. */
export function floorStatusOf(pinned: { readonly pin: FloorPin; readonly source: FloorPinSource }, standing: FloorReleaseStanding): FloorStatus {
  const heads = headsOf(standing);
  const newest = standing.standing === "released" ? standing.head.cid : null;
  const path = newest === null ? null : floorPathFromPin(pinned.pin, newest, countedMap(standing));
  return Object.freeze({
    nexus: pinned.pin.nexus, pinned: pinned.pin, pinSource: pinned.source,
    board: standing.standing, newest, heads,
    descends: newest === null ? null : path !== null,
    fastForward: path !== null && path.length > 0,
    path: path ?? [],
    fork: standing.standing === "unsettled" ? standing.heads : null,
    refused: standing.refused,
  });
}

// ── the accept decision ─────────────────────────────────────────────────────────────────────────────

export const FLOOR_ACCEPT_REFUSALS = [
  "floor-fork-unsettled",   // two heads stand on the board: the cabal settles the fork before any vessel accepts
  "floor-no-release",       // no release counts on the board, and none was named
  "floor-release-unknown",  // the named release counts nowhere on the board (absent, or refused by the fold)
  "floor-release-unsigned", // the board carries a release claim with no steward seal or cabal signatures
  "floor-not-descendant",   // the named release does not descend from the pin (another branch, or a rollback)
  "floor-bytes-absent",     // the release's floor does not stand whole in reach (manifest, indexes, envelopes, plugins offering and its blobs, each re-hashed)
  "floor-offering-refused", // the release's plugins offering reads but does not verify (shape, provenance, signature or fold)
  "floor-offering-incomplete", // the release's plugins offering drops a blob every mount needs (the parser, the base seed)
] as const;
export type FloorAcceptRefusal = (typeof FLOOR_ACCEPT_REFUSALS)[number];

export type FloorAcceptDecision =
  | { readonly ok: true; readonly moved: boolean; readonly prior: FloorPin; readonly pin: FloorPin; readonly path: readonly string[]; readonly release: FloorRelease | null }
  | { readonly ok: false; readonly refusal: FloorAcceptRefusal; readonly detail: string; readonly heads?: readonly string[] };

/**
 * Decide an accept: which pin the vessel moves to, and the releases it walks. Pure. `target` names the release; absent,
 * the sole head. A target the pin already names decides `moved: false`, and the caller lands nothing.
 */
export function decideFloorAccept(args: { readonly pin: FloorPin; readonly standing: FloorReleaseStanding; readonly target?: string; readonly took?: readonly string[] }): FloorAcceptDecision {
  const { pin, standing } = args;
  const took = tookOf(args.took ?? []);
  if (standing.standing === "unsettled") {
    return { ok: false, refusal: "floor-fork-unsettled", heads: standing.heads, detail: `two heads stand on the board (${standing.heads.join(", ")}); the cabal settles the fork before a vessel accepts either` };
  }
  const target = args.target ?? (standing.standing === "released" ? standing.head.cid : undefined);
  if (target === undefined) {
    const unsigned = standing.refused.find((r) => r.reason === "unsigned-release");
    if (unsigned) return { ok: false, refusal: "floor-release-unsigned", detail: `the board refused ${unsigned.keyCid}: unsigned-release` };
    return { ok: false, refusal: "floor-no-release", detail: `no release counts on this Nexus's board${standing.refused.length ? `: ${standing.refused.map((r) => `${r.keyCid}: ${r.reason}`).join(", ")}` : ""}` };
  }
  const counted = countedMap(standing);
  if (target === pin.release) {
    // THE LET-GO (3d): a local floor over the release it already stands on accepts back onto that release's own floor, a move.
    const held = counted.get(target) ?? null;
    // A bare accept (no release named) never lets a local floor go: the hand names the release to leave the adoption behind.
    if (!pin.local || held === null || args.target === undefined) return { ok: true, moved: false, prior: pin, pin, path: [], release: held };
    return { ok: true, moved: true, prior: pin, pin: Object.freeze({ kind: FLOOR_PIN_KIND, nexus: pin.nexus, release: target, manifest: held.body.manifest, took }), path: [], release: held };
  }
  const release = counted.get(target);
  if (release === undefined) {
    const refusedEntry = standing.refused.find((r) => r.keyCid === target);
    if (refusedEntry?.reason === "unsigned-release") return { ok: false, refusal: "floor-release-unsigned", detail: `the board refused ${target}: unsigned-release` };
    return { ok: false, refusal: "floor-release-unknown", detail: refusedEntry ? `the board refused ${target}: ${refusedEntry.reason}${refusedEntry.detail ? ` (${refusedEntry.detail})` : ""}` : `no counted release ${target} stands on the board` };
  }
  const path = floorPathFromPin(pin, target, counted);
  if (path === null) {
    return { ok: false, refusal: "floor-not-descendant", detail: `${target} does not descend from the pinned ${pin.release ?? "genesis floor"} along prior` };
  }
  const next: FloorPin = Object.freeze({ kind: FLOOR_PIN_KIND, nexus: pin.nexus, release: target, manifest: release.body.manifest, took });
  return { ok: true, moved: true, prior: pin, pin: next, path, release };
}

// ── the local floor: adopt, confirm, revert (3d, follow-lei S2) ─────────────────────────────────────

export const FLOOR_ADOPT_REFUSALS = [
  "adopt-unconfirmed",   // a staged adoption stands unconfirmed: no second adoption stacks on it (the boot's par confirms or reverts it)
  "adopt-none-local",    // confirm or revert asked of a pin that stands on no local floor
  "adopt-no-prior",      // a revert asked of a local floor that kept no prior pin
] as const;
export type FloorAdoptRefusal = (typeof FLOOR_ADOPT_REFUSALS)[number];

/** The ratchets a local manifest moves past its base: the floor's plugins offering carries grammar, lararium and plugins alike, and
 *  a household's seed carries its engine too. */
export type FloorAdoptMove = "plugins" | "engine";
/** The ratchets an adopt holds at the base where the seed moved them: a cadence Nexus's engine rides its cadence, never a follow. */
export type FloorAdoptHold = "engine";
/**
 * How a Nexus's engine meets a seed (kahu.mem #/contract): `follow` where its charter cites no cadence inception (a household
 * seed: its one holder bears its own reboots, so the raise that boots the image takes the seed's engine), `held` where a cadence
 * inception stands (its cadence threshold offers the engine, never a seed).
 */
export type FloorEngineStance = "follow" | "held";

/** The engine stance a Nexus reads off the cadence inception its charter cites: none (null) follows; one, or an unread charter, holds. */
export function floorEngineStanceOf(cadence: string | null | undefined): FloorEngineStance {
  return cadence === null ? "follow" : "held";
}

export type FloorAdoptDecision =
  | { readonly ok: true; readonly moved: false; readonly pin: FloorPin; readonly why: string }
  | { readonly ok: true; readonly moved: true; readonly prior: FloorPin; readonly pin: FloorPin; readonly manifest: FloorManifest; readonly manifestBytes: Uint8Array; readonly moves: readonly FloorAdoptMove[]; readonly held: readonly FloorAdoptHold[] }
  | { readonly ok: false; readonly refusal: FloorAdoptRefusal; readonly detail: string };

const priorOf = (pin: FloorPin): PriorFloorPin => Object.freeze({ release: pin.release, manifest: pin.manifest, base: pin.local?.base ?? null, receipt: pin.local?.receipt ?? null });

/**
 * Decide an adopt: the local manifest over the pin's base (the base's canon record indexes, the seed floor's plugins offering, and
 * the engine its stance names: the seed's under `follow`, the base's under `held`), the receipt, the prior pin kept. Pure. The
 * founding record never moves. A held engine still lets the seed's skins follow over the base's engine, and the decision names
 * the engine `held`; an adoption never stacks on an unconfirmed one; a seed offering nothing past the pin lands nothing.
 */
export function decideFloorAdopt(args: { readonly pin: FloorPin; readonly base: FloorManifest; readonly seed: { readonly cid: string; readonly manifest: FloorManifest }; readonly engine: FloorEngineStance }): FloorAdoptDecision {
  const { pin, base, seed } = args;
  if (pin.local?.state === "staged") {
    return { ok: false, refusal: "adopt-unconfirmed", detail: `the adoption of seed ${pin.local.receipt} stands staged; the boot that mounts it settles it first (confirmed at par, else reverted)` };
  }
  const engineMoved = seed.manifest.engine !== base.engine;
  const engine = args.engine === "follow" ? seed.manifest.engine : base.engine;
  const manifest: FloorManifest = {
    format: base.format, engine, plugins: seed.manifest.plugins, records: base.records,
  };
  const manifestBytes = floorManifestBytes(manifest);
  const cid = sha256HexBytesSync(manifestBytes);
  const baseCid = floorPinBase(pin);
  if (cid === pin.manifest) return { ok: true, moved: false, pin, why: "the pin already mounts this seed's plugins and engine over its base" };
  if (cid === baseCid || (seed.manifest.plugins === base.plugins && engine === base.engine)) return { ok: true, moved: false, pin, why: "the seed offers nothing past the base" };
  const next: FloorPin = Object.freeze({ kind: FLOOR_PIN_KIND, nexus: pin.nexus, release: pin.release, manifest: cid, took: pin.took,
    local: Object.freeze({ base: baseCid, receipt: seed.cid, prior: priorOf(pin), state: "staged" as const }) });
  const moves: readonly FloorAdoptMove[] = [
    ...(seed.manifest.plugins !== base.plugins ? ["plugins" as const] : []),
    ...(engineMoved && args.engine === "follow" ? ["engine" as const] : []),
  ];
  // A cadence Nexus holds the engine at the base's own; the skins follow past it all the same.
  const held: readonly FloorAdoptHold[] = engineMoved && args.engine === "held" ? ["engine"] : [];
  return { ok: true, moved: true, prior: pin, pin: next, manifest, manifestBytes, moves, held };
}

export type FloorLocalAct = { readonly ok: true; readonly moved: boolean; readonly pin: FloorPin } | { readonly ok: false; readonly refusal: FloorAdoptRefusal; readonly detail: string };

/** Confirm a staged local floor (the boot it stood on read par). A confirmed one answers unmoved. Pure. */
export function confirmLocalFloor(pin: FloorPin): FloorLocalAct {
  if (!pin.local) return { ok: false, refusal: "adopt-none-local", detail: "this pin stands on no local floor, so nothing confirms" };
  if (pin.local.state === "confirmed") return { ok: true, moved: false, pin };
  return { ok: true, moved: true, pin: Object.freeze({ ...pin, local: Object.freeze({ ...pin.local, state: "confirmed" as const }) }) };
}

/** Revert a local floor to the pin it kept (a boot that never reached par): a forward entry that writes the prior back, never a deletion. Pure. */
export function revertLocalFloor(pin: FloorPin): FloorLocalAct {
  if (!pin.local) return { ok: false, refusal: "adopt-none-local", detail: "this pin stands on no local floor, so nothing reverts" };
  const p = pin.local.prior;
  if (p === null) return { ok: false, refusal: "adopt-no-prior", detail: "this local floor kept no prior pin" };
  const back: FloorPin = p.base === null || p.receipt === null
    ? Object.freeze({ kind: FLOOR_PIN_KIND, nexus: pin.nexus, release: p.release, manifest: p.manifest, took: pin.took })
    : Object.freeze({ kind: FLOOR_PIN_KIND, nexus: pin.nexus, release: p.release, manifest: p.manifest, took: pin.took, local: Object.freeze({ base: p.base, receipt: p.receipt, prior: null, state: "confirmed" as const }) });
  return { ok: true, moved: true, pin: back };
}

// ── the remount decision ────────────────────────────────────────────────────────────────────────────

/** What an island can do with its floor read-face. `floorSwap`: it swaps `@floor` live, without a restart. */
export interface FloorMountCaps { readonly floorSwap: boolean }

/** The alert kind the remount raises where no live swap stands: the existing reboot-pending alert. */
export const FLOOR_REMOUNT_ALERT_KIND = "reboot-pending" as const;

export type FloorRemount =
  | { readonly act: "swap-live" }
  | { readonly act: "alert"; readonly kind: typeof FLOOR_REMOUNT_ALERT_KIND; readonly why: string };

/** Swap live where the island can; raise the reboot-pending alert where it cannot, naming why. By capability, never host. */
export function floorRemountDecision(caps: FloorMountCaps, manifest: string): FloorRemount {
  if (caps.floorSwap === true) return { act: "swap-live" };
  return {
    act: "alert", kind: FLOOR_REMOUNT_ALERT_KIND,
    why: `The floor moved to ${manifest.slice(0, 12)}…; this island takes no live swap of it, so the floor mounts at the next boot.`,
  };
}

// ── the mount pick ──────────────────────────────────────────────────────────────────────────────────

/** Which Nexus one recipe's floor reads: one Nexus (null where the place stands in no charter), or a conflict it never resolves. */
export type FloorNexusPick = { readonly nexus: string | null } | { readonly conflicted: readonly string[] };

/** The note a conflicted realm's mount carries: it names the Nexuses and mounts genesis. */
export const FLOOR_REALM_CONFLICTED = "floor-realm-conflicted" as const;

/**
 * The Nexus `slug`'s floor reads, off the vessel's ledger: slug -> realm (`ledgerWorkingLayerRealms`) -> the realm's Nexus
 * (`ledgerRealmNexuses`), the home charter (`home`) where no realm names one. Two Nexuses read `conflicted`. Pure.
 */
export function recipeFloorNexusOf(ledger: LarDoc | null | undefined, slug: string, home: string | null): FloorNexusPick {
  const pins = new Set<string>();
  for (const realm of ledgerWorkingLayerRealms(ledger, slug)) for (const aid of ledgerRealmNexuses(ledger, realm)) pins.add(aid);
  if (pins.size > 1) return { conflicted: [...pins].sort() };
  if (pins.size === 1) return { nexus: [...pins][0]! };
  return { nexus: home };
}

/**
 * The floor manifest one recipe's island mounts: its Nexus's accept; else genesis. A conflicted realm mounts genesis and
 * names the conflict (`floor-realm-conflicted`); a place in no charter mounts genesis. Pure.
 */
export function floorCidToMount(args: { readonly daemonDoc: LarDoc | null | undefined; readonly pick: FloorNexusPick; readonly genesis: string | null }):
  { readonly cid: string | null; readonly source: "accept" | "genesis"; readonly note?: string } {
  if ("conflicted" in args.pick) {
    return { cid: args.genesis, source: "genesis", note: `${FLOOR_REALM_CONFLICTED}: the recipe's realms name ${args.pick.conflicted.length} Nexuses (${args.pick.conflicted.join(", ")}); the genesis floor mounts until a person settles the realm` };
  }
  if (args.pick.nexus === null) return { cid: args.genesis, source: "genesis" };
  const text = tiddlerText(ownEntry(args.daemonDoc?.tiddlers, floorPinTitle(args.pick.nexus)));
  let pin: FloorPin | null = null;
  try { pin = text === null ? null : readFloorPin(JSON.parse(text), args.pick.nexus); } catch { pin = null; }
  return pin ? { cid: pin.manifest, source: "accept" } : { cid: args.genesis, source: "genesis" };
}

// ── the composed doors (ports bound per host) ───────────────────────────────────────────────────────

/** The place's daemon document as the accept doors need it: a DocHandle satisfies it. */
export interface FloorPinHome {
  doc(): LarDoc | undefined;
  change(fn: (draft: LarDoc) => void): unknown;
}

/** The capability-named ports one host binds. */
export interface FloorPinPorts {
  /** The place's daemon document: the accepts rest there, clear, beside the floor's registry. */
  readonly home:            FloorPinHome;
  readonly nexus:           string;
  /** The floor key's answer for this composition: null where it stands; a refusal gates every write here. */
  readonly floorKey:        () => FloorKeyRefusal | null;
  /** The genesis floor's manifest CID (the island document's seed witness). */
  readonly genesisManifest: string;
  /**
   * The cadence inception digest this Nexus's charter cites: null for a household seed (its engine follows the image's seed);
   * absent where this host reads no charter, and the engine then holds (`floorEngineStanceOf`).
   */
  readonly cadence?: string | null | undefined;
  /** The blob ids every mount needs, off this vessel's island (`floorRequiredBlobIds`): an accepted floor's offering keeps each. */
  readonly requiredBlobIds: readonly string[];
  /** The release entries in reach: a board replica, or a porch answer. */
  readonly entries:            () => Promise<ReadonlyArray<{ readonly keyCid: string; readonly record: unknown }>>;
  /** The board heads the person reads as they accept (the replica's heads); absent, the accept records none. */
  readonly boardHeads?:     () => readonly string[];
  /** Bytes by CID from wherever this host reaches them; the readers re-hash every byte. */
  readonly fetchCas:        (cid: string) => Promise<Uint8Array | null>;
  /** Keep blobs in this vessel's own CAS, so the next mount resolves them locally. */
  readonly stage:           (blobs: ReadonlyArray<{ readonly cid: string; readonly bytes: Uint8Array }>) => Promise<void>;
  readonly mount:           FloorMountCaps & {
    readonly swap?:  (manifest: string) => Promise<void>;
    readonly alert:  (remount: Extract<FloorRemount, { act: "alert" }>) => Promise<void> | void;
  };
}

/** Land records on the daemon document through the floor key's gate: a refusal rejects by name (`FloorUnavailable`) and lands nothing. */
export async function landOnFloor(ports: Pick<FloorPinPorts, "home" | "floorKey">, fn: (draft: LarDoc) => void): Promise<void> {
  const refused = ports.floorKey();
  if (refused !== null) throw new FloorUnavailable(refused);
  await ports.home.change(fn);
}

async function standingOf(ports: Pick<FloorPinPorts, "entries" | "fetchCas" | "nexus">): Promise<FloorReleaseStanding> {
  const cache = new Map<string, Uint8Array | null>();
  const fetch = async (cid: string) => {
    if (!cache.has(cid)) cache.set(cid, await ports.fetchCas(cid).catch(() => null));
    return cache.get(cid) ?? null;
  };
  return foldFloorReleases({ entries: await ports.entries(), nexus: ports.nexus, manifestBytesOf: fetch });
}

/** `floor status`: the accept, the newest release seen, whether it descends (a fast-forward), and whether a fork stands. */
export async function readFloorStatus(ports: Pick<FloorPinPorts, "home" | "nexus" | "genesisManifest" | "entries" | "fetchCas">): Promise<FloorStatus> {
  const pinned = floorPinOf(ports.home.doc(), ports.nexus, ports.genesisManifest);
  return floorStatusOf(pinned, await standingOf(ports));
}

export type FloorAcceptOutcome =
  | (Extract<FloorAcceptDecision, { ok: true }> & { readonly staged: readonly string[]; readonly remount: FloorRemount | null })
  | Extract<FloorAcceptDecision, { ok: false }>;

/**
 * `floor accept [<release>]`: decide, stage the floor whole, move the accept (through the floor key's gate), then remount by
 * capability. A replay lands nothing; a refusal lands nothing.
 */
export async function acceptFloorRelease(ports: FloorPinPorts, target?: string): Promise<FloorAcceptOutcome> {
  const { pin } = floorPinOf(ports.home.doc(), ports.nexus, ports.genesisManifest);
  const decision = decideFloorAccept({ pin, standing: await standingOf(ports), ...(target !== undefined ? { target } : {}), took: ports.boardHeads?.() ?? [] });
  if (!decision.ok) return decision;
  if (!decision.moved) return { ...decision, staged: [], remount: null };
  const blobs = new Map<string, Uint8Array>();
  const floor = await resolveFloorWhole(decision.pin.manifest, async (cid) => {
    const bytes = await ports.fetchCas(cid).catch(() => null);
    if (bytes) blobs.set(cid, bytes);
    return bytes;
  }, { required: ports.requiredBlobIds });
  if ("refusal" in floor) {
    const refusal = floor.refusal === "floor-offering-refused" || floor.refusal === "floor-offering-incomplete" ? floor.refusal : "floor-bytes-absent";
    return { ok: false, refusal, detail: `${floor.refusal}: ${floor.reason}` };
  }
  const staged = floor.members;
  await ports.stage(staged.map((cid) => ({ cid, bytes: blobs.get(cid)! })));
  // The remount leans on the accept having stored: a refused store mounts nothing new.
  await landOnFloor(ports, (draft) => { writeFloorPin(draft, decision.pin); });
  const remount = floorRemountDecision({ floorSwap: ports.mount.floorSwap === true && ports.mount.swap !== undefined }, decision.pin.manifest);
  if (remount.act === "swap-live" && ports.mount.swap) await ports.mount.swap(decision.pin.manifest);
  else if (remount.act === "alert") await ports.mount.alert(remount);
  return { ...decision, staged, remount };
}

export type FloorAdoptOutcome =
  | (Extract<FloorAdoptDecision, { ok: true; moved: false }> & { readonly applied: false })
  | (Extract<FloorAdoptDecision, { ok: true; moved: true }> & { readonly applied: boolean; readonly staged: readonly string[]; readonly remount: FloorRemount | null })
  | Extract<FloorAdoptDecision, { ok: false }>
  | { readonly ok: false; readonly refusal: "floor-bytes-absent" | "floor-offering-refused" | "floor-offering-incomplete" | "floor-engine-unpinned"; readonly detail: string };

/** The seed a follow adopts: its CID (the receipt), its floor manifest (the genesis witness), and its core blob's sha256 where it names one. */
export interface FloorSeedOffer { readonly seedCid: string; readonly seedFloor: string; readonly seedCore?: string | null }

/**
 * The seed adopt the boot's follow runs (`followSeedFloor`): the seed's floor (`seedFloor`, the manifest CID its genesis witness
 * names; `seedCid`, the receipt) over the accept's base, read from this vessel's CAS. Each Nexus adopts alone. It stages the local
 * manifest, moves the accept, and remounts by capability (a local floor moves the plugin offering, so each node island refuses the
 * live swap and carries the reboot alert). No hand verb reaches it; the boot's par settlement confirms or reverts what it stages.
 *
 * THE CORE HASH PIN. A household's engine follows the seed (`ports.cadence` null), and only by its bytes: the seed's core blob
 * (`seedCore`) folds to the seed floor's `engine`, and this vessel's CAS holds bytes that hash to that core. Short of either, the
 * adopt refuses `floor-engine-unpinned`, moves nothing, and marks no follow, so the next boot asks again.
 */
export async function adoptFloorSeed(ports: FloorPinPorts, args: FloorSeedOffer): Promise<FloorAdoptOutcome> {
  const { pin } = floorPinOf(ports.home.doc(), ports.nexus, ports.genesisManifest);
  const readManifest = async (cid: string): Promise<FloorManifest | string> => {
    const bytes = await ports.fetchCas(cid).catch(() => null);
    if (!bytes) return `manifest bytes absent from this vessel's CAS: ${cid}`;
    if (sha256HexBytesSync(bytes) !== cid) return `manifest bytes differ from their CID: ${cid}`;
    const read = readFloorManifest(bytes);
    return "refusal" in read ? `${read.refusal}: ${read.reason}` : read.manifest;
  };
  const base = await readManifest(floorPinBase(pin));
  if (typeof base === "string") return { ok: false, refusal: "floor-bytes-absent", detail: `the accept's base: ${base}` };
  const seed = await readManifest(args.seedFloor);
  if (typeof seed === "string") return { ok: false, refusal: "floor-bytes-absent", detail: `the seed's floor: ${seed}` };
  const offered = await resolveFloorOffering(seed, async (cid) => ports.fetchCas(cid).catch(() => null), { required: ports.requiredBlobIds });
  if ("refusal" in offered) {
    return { ok: false, refusal: offered.refusal === "floor-absent" ? "floor-bytes-absent" : offered.refusal, detail: `${offered.refusal}: ${offered.reason}` };
  }
  const engine = floorEngineStanceOf(ports.cadence);
  if (engine === "follow" && seed.engine !== base.engine) {
    const core = args.seedCore ?? null;
    if (core === null || !HEX64.test(core) || computeEngineCid(core) !== seed.engine) {
      return { ok: false, refusal: "floor-engine-unpinned", detail: `the seed's floor names engine ${seed.engine}, and its core blob ${core ?? "(none named)"} folds elsewhere` };
    }
    const coreBytes = await ports.fetchCas(core).catch(() => null);
    if (!coreBytes || sha256HexBytesSync(coreBytes) !== core) {
      return { ok: false, refusal: "floor-engine-unpinned", detail: `the seed's core ${core} reads no bytes in this vessel's CAS that hash to it` };
    }
  }
  const decision = decideFloorAdopt({ pin, base, seed: { cid: args.seedCid, manifest: seed }, engine });
  if (!decision.ok) return decision;
  if (!decision.moved) return { ...decision, applied: false };
  const staged = [decision.pin.manifest, seed.plugins, ...floorOfferingBlobsOf(offered.offering).map((b) => b.sha256)];
  await ports.stage([{ cid: decision.pin.manifest, bytes: decision.manifestBytes }]);
  // The local manifest resolves whole (its base's indexes and envelopes, the offering and every blob) before the accept moves, as an accept's does.
  const whole = await resolveFloorWhole(decision.pin.manifest, async (cid) => ports.fetchCas(cid).catch(() => null), { required: ports.requiredBlobIds });
  if ("refusal" in whole) return { ok: false, refusal: whole.refusal === "floor-offering-refused" || whole.refusal === "floor-offering-incomplete" ? whole.refusal : "floor-bytes-absent", detail: `the local floor: ${whole.refusal}: ${whole.reason}` };
  // The remount leans on the accept having stored: a refused store mounts nothing new.
  await landOnFloor(ports, (draft) => { writeFloorPin(draft, decision.pin); });
  const remount = floorRemountDecision({ floorSwap: ports.mount.floorSwap === true && ports.mount.swap !== undefined }, decision.pin.manifest);
  if (remount.act === "swap-live" && ports.mount.swap) await ports.mount.swap(decision.pin.manifest);
  else if (remount.act === "alert") await ports.mount.alert(remount);
  return { ...decision, applied: true, staged, remount };
}

// ── the seed follow's record ────────────────────────────────────────────────────────────────────────

/** The follow record's title for a Nexus: it rests beside that Nexus's accept. */
export function floorFollowedTitle(nexus: string): string {
  return `${FLOOR_FOLLOWED_PREFIX}${nexus}`;
}

/** What a follow did with its seed: `staged` a local floor over the base, or read it `unmoved` (the pin already carries its skins). */
export type FloorFollowedAct = "staged" | "unmoved";

/**
 * The seed CID the place last followed at `nexus`, or null where none rests. A torn record reads none, and so does one that names
 * no act: only a follow whose adopt answered (staged or unmoved) marks its seed, so a refused one never stands as followed.
 */
export function readFloorFollowed(daemonDoc: LarDoc | null | undefined, nexus: string): string | null {
  const text = tiddlerText(ownEntry(daemonDoc?.tiddlers, floorFollowedTitle(nexus)));
  if (text === null) return null;
  try {
    const v = JSON.parse(text) as { kind?: unknown; nexus?: unknown; seed?: unknown; act?: unknown } | null;
    return v?.kind === FLOOR_FOLLOWED_KIND && v.nexus === nexus && (v.act === "staged" || v.act === "unmoved")
      && typeof v.seed === "string" && HEX64.test(v.seed) ? v.seed : null;
  } catch { return null; }
}

/** Land the follow record on a daemon-document draft. Call INSIDE a `handle.change()` callback. */
export function writeFloorFollowed(draft: LarDoc, nexus: string, seedCid: string, act: FloorFollowedAct): void {
  const title = floorFollowedTitle(nexus);
  draft.tiddlers[title] = storedLarRecord(title, { text: JSON.stringify({ kind: FLOOR_FOLLOWED_KIND, nexus, seed: seedCid, act }) }, FLOOR_FOLLOWED_KIND);
}

/** What following a seed answers: whether a staged adoption of an earlier seed confirmed first, and the adopt's own outcome;
 *  `already` where the place followed this seed at this Nexus before (whatever moved since stands: a par revert, a named accept). */
export type FloorFollowOutcome = { readonly already: true } | { readonly already?: false; readonly confirmed: boolean; readonly adopt: FloorAdoptOutcome };

/**
 * THE SEED FOLLOWS THE IMAGE (genesis-follows, operator 2026-11-28: "seamless automation, the operator may step in at any time").
 * A boot whose image offers a newer seed adopts it with no hand at each Nexus, before any mount reads the accept, so the raise
 * that stood the image also serves its skins; a household (no cadence inception) takes the seed's engine with them, pinned by its
 * core's hash, and a cadence Nexus holds the engine at the base while the skins follow. A staged
 * adoption of an EARLIER seed confirms first. The place follows each seed ONCE per Nexus: the follow record rests beside the accept
 * (`floor/followed/<Nexus>`), and a settlement that reverted this seed's staged floor stands as followed too, so a revert never
 * re-adopts. A refused adopt marks nothing: it moved nothing, so the next boot asks again. Every write passes the floor key's gate:
 * a refusal throws by name and the next boot asks again.
 */
export async function followSeedFloor(ports: FloorPinPorts, seed: FloorSeedOffer): Promise<FloorFollowOutcome> {
  if (readFloorFollowed(ports.home.doc(), ports.nexus) === seed.seedCid) return { already: true };
  const settled = readFloorSettlement(ports.home.doc(), ports.nexus);
  if (settled !== null && settled.act === "reverted" && settled.seed === seed.seedCid) return { already: true };
  const refused = ports.floorKey();
  if (refused !== null) throw new FloorUnavailable(refused);
  const { pin } = floorPinOf(ports.home.doc(), ports.nexus, ports.genesisManifest);
  let confirmed = false;
  let adopt: FloorAdoptOutcome;
  if (pin.local?.state === "staged" && pin.local.receipt === seed.seedCid) {
    adopt = { ok: true, moved: false, pin, why: "the staged adoption of this seed already mounts", applied: false };
  } else {
    if (pin.local?.state === "staged") {
      const out = confirmLocalFloor(pin);
      if (out.ok && out.moved) { await landOnFloor(ports, (draft) => { writeFloorPin(draft, out.pin); }); confirmed = true; }
    }
    adopt = await adoptFloorSeed(ports, seed);
  }
  if (adopt.ok) await landOnFloor(ports, (draft) => { writeFloorFollowed(draft, ports.nexus, seed.seedCid, adopt.moved ? "staged" : "unmoved"); });
  return { confirmed, adopt };
}

// ── the engine a boot serves ──────────────────────────────────────────────────────────────────────

/** Where the core a boot serves came from: the founding record's own, or the image seed's (a household's followed engine). */
export type ServedEngineSource = "record" | "followed";

/**
 * THE ENGINE A BOOT SERVES under the floor its daemon mounts. The founding record's core serves where it folds to the floor's
 * `engine` (or no floor names one); else the image seed's core serves where IT folds there and `holds` answers true (this vessel's
 * CAS holds bytes that hash to it): the household's followed engine, pinned by its core's hash. Else the record's core serves,
 * and the mount reads `engine-moved` beside it (`floorMountSet`). Pure.
 */
export function servedEngineCore(args: {
  readonly floorEngine: string | null;
  readonly recordCore: string;
  readonly seedCore: string | null;
  holds(core: string): boolean;
}): { readonly core: string; readonly source: ServedEngineSource } {
  const record = { core: args.recordCore, source: "record" as const };
  if (args.floorEngine === null || computeEngineCid(args.recordCore) === args.floorEngine) return record;
  const seed = args.seedCore;
  if (seed !== null && HEX64.test(seed) && computeEngineCid(seed) === args.floorEngine && args.holds(seed)) return { core: seed, source: "followed" };
  return record;
}

// ── one attempt per boot, and the boot's par settlement (events only) ─────────────────────────────

/** Where a staged floor's attempt rests, beside its accept: the boot that tried it, by identity, never by time. */
export const FLOOR_ATTEMPT_PREFIX = `${FLOOR_REGISTRY_ROOT}attempt/` as const;
/** Where the last settlement rests, beside its accept: confirmed at par, or reverted with its cause. */
export const FLOOR_SETTLE_PREFIX = `${FLOOR_REGISTRY_ROOT}settle/` as const;
/** The cause a revert names where another boot spent a staged floor's one attempt and never reached par (it faulted). */
export const STAGED_FLOOR_FAULTED_AT_BOOT = "staged-floor-faulted-at-boot" as const;

/** One boot's attempt on one staged floor: the manifest it tried and the boot's identity. */
export interface FloorAttempt { readonly kind: typeof FLOOR_ATTEMPT_KIND; readonly nexus: string; readonly floor: string; readonly boot: string }
/** One settlement: what the boot did with a staged floor, and why (`par`, else the cause). */
export interface FloorSettlement {
  readonly kind:   typeof FLOOR_SETTLE_KIND;
  readonly nexus:  string;
  readonly act:    "confirmed" | "reverted";
  readonly floor:  string;
  readonly seed:   string;
  readonly boot:   string;
  readonly par:    string;
  /** The manifest the accept stands on after the settlement. */
  readonly stands: string;
}

const readJson = (doc: LarDoc | null | undefined, title: string): Record<string, unknown> | null => {
  const text = tiddlerText(ownEntry(doc?.tiddlers, title));
  if (text === null) return null;
  try { const v = JSON.parse(text) as unknown; return isPlain(v) ? v : null; } catch { return null; }
};

/** The attempt on `nexus`'s staged floor off the daemon document, or null (a torn record reads none). */
export function readFloorAttempt(doc: LarDoc | null | undefined, nexus: string): FloorAttempt | null {
  const v = readJson(doc, `${FLOOR_ATTEMPT_PREFIX}${nexus}`);
  if (!v || v["kind"] !== FLOOR_ATTEMPT_KIND || v["nexus"] !== nexus || !hex64(v["floor"]) || typeof v["boot"] !== "string" || v["boot"] === "") return null;
  return Object.freeze({ kind: FLOOR_ATTEMPT_KIND, nexus, floor: v["floor"], boot: v["boot"] as string });
}

/** The last settlement at `nexus` off the daemon document, or null. */
export function readFloorSettlement(doc: LarDoc | null | undefined, nexus: string): FloorSettlement | null {
  const v = readJson(doc, `${FLOOR_SETTLE_PREFIX}${nexus}`);
  if (!v || v["kind"] !== FLOOR_SETTLE_KIND || v["nexus"] !== nexus || (v["act"] !== "confirmed" && v["act"] !== "reverted")) return null;
  for (const k of ["floor", "seed", "boot", "par", "stands"] as const) if (typeof v[k] !== "string") return null;
  return Object.freeze(v as unknown as FloorSettlement);
}

/** What a boot mounts for one Nexus's accept, under the attempt rule. */
export type FloorAttemptClaim =
  /** No staged floor stands: the accept mounts as it reads. */
  | { readonly act: "none"; readonly mount: string }
  /** This boot recorded its attempt before the mount (`claimed`), or already holds it (`held`): the staged floor mounts. */
  | { readonly act: "claimed" | "held"; readonly mount: string }
  /** Another boot spent the attempt and never settled (it faulted before par): the prior floor mounts; the settle reverts. */
  | { readonly act: "spent"; readonly mount: string; readonly by: string }
  /** The attempt cannot rest (the floor key stands shut): the prior floor mounts, and the staged floor waits for a boot that can count. */
  | { readonly act: "unclaimed"; readonly mount: string; readonly why: string };

/**
 * ONE ATTEMPT PER BOOT, BY IDENTITY (restand-keeper's intent, rewritten): before a mount reads a STAGED local floor, the boot
 * records its identity beside the accept and only then mounts it. A later boot that finds another boot's attempt on the same
 * staged floor, with no settlement since, reads that boot as faulted before par and mounts the prior floor. Events and
 * identities decide; no clock, no counter of time. A shut floor key records nothing and mounts the prior floor.
 */
export async function claimStagedFloor(ports: Pick<FloorPinPorts, "home" | "floorKey">, pin: FloorPin, boot: string): Promise<FloorAttemptClaim> {
  if (pin.local?.state !== "staged") return { act: "none", mount: pin.manifest };
  const prior = pin.local.prior?.manifest ?? pin.local.base;
  const held = readFloorAttempt(ports.home.doc(), pin.nexus);
  if (held !== null && held.floor === pin.manifest) {
    if (held.boot === boot) return { act: "held", mount: pin.manifest };
    return { act: "spent", mount: prior, by: held.boot };
  }
  const refused = ports.floorKey();
  if (refused !== null) return { act: "unclaimed", mount: prior, why: `floor-unavailable: ${refused}` };
  const title = `${FLOOR_ATTEMPT_PREFIX}${pin.nexus}`;
  const attempt: FloorAttempt = { kind: FLOOR_ATTEMPT_KIND, nexus: pin.nexus, floor: pin.manifest, boot };
  await ports.home.change((draft) => { draft.tiddlers[title] = storedLarRecord(title, { text: JSON.stringify(attempt) }, FLOOR_ATTEMPT_KIND); });
  return { act: "claimed", mount: pin.manifest };
}

/** What a boot's settle did at one Nexus. */
export type FloorBootSettle =
  | { readonly act: "none" }
  | { readonly act: "confirmed" | "reverted"; readonly settlement: FloorSettlement }
  | { readonly act: "held"; readonly why: string };

/** Where a boot's mount read its plugin set (the surface recipe's reading): the floor itself, or the founding record's set and why. */
export type FloorBootMount = { readonly source: "floor"; readonly manifest: string } | { readonly source: "island"; readonly manifest: string | null; readonly why: string };

/**
 * PAR SETTLES A PERSON'S STAGED FLOOR (w26-floor-lane#/the-vessel-pin): the boot event that read where the daemon's plugin set
 * came from settles the staged local floor at this Nexus. The mount stood on the staged manifest with its own plugins: par,
 * and the stage confirms. Anything else (the founding record's set served, another manifest mounted, or another boot spent
 * the attempt and never settled) reverts to the prior floor, naming the cause. The settlement never accepts a release and
 * never stages anything: it only settles what an act already staged. Every write passes the floor key's gate; a shut key
 * holds and the next boot settles.
 */
export async function settleStagedFloor(ports: Pick<FloorPinPorts, "home" | "floorKey" | "nexus" | "genesisManifest">, mount: FloorBootMount | null, boot: string): Promise<FloorBootSettle> {
  const { pin } = floorPinOf(ports.home.doc(), ports.nexus, ports.genesisManifest);
  if (pin.local?.state !== "staged") return { act: "none" };
  const attempt = readFloorAttempt(ports.home.doc(), pin.nexus);
  const cause = attempt !== null && attempt.floor === pin.manifest && attempt.boot !== boot
    ? `${STAGED_FLOOR_FAULTED_AT_BOOT}: boot ${attempt.boot} tried the staged floor and never reached par`
    : attempt === null || attempt.floor !== pin.manifest
      ? "the staged floor never mounted under an attempt this boot recorded"
      : mount === null ? "the boot named no floor mount for its daemon island"
        : mount.source === "island" ? `the staged floor did not serve its plugin set (${mount.why})`
          : mount.manifest !== pin.manifest ? `the boot mounted ${mount.manifest.slice(0, 12)}…, never the staged ${pin.manifest.slice(0, 12)}…`
            : null;
  if (cause === "the staged floor never mounted under an attempt this boot recorded") return { act: "held", why: cause };
  const out = cause === null ? confirmLocalFloor(pin) : revertLocalFloor(pin);
  if (!out.ok) return { act: "held", why: `${out.refusal}: ${out.detail}` };
  const refused = ports.floorKey();
  if (refused !== null) return { act: "held", why: `floor-unavailable: ${refused}` };
  const settlement: FloorSettlement = Object.freeze({
    kind: FLOOR_SETTLE_KIND, nexus: pin.nexus, act: cause === null ? "confirmed" as const : "reverted" as const,
    floor: pin.manifest, seed: pin.local.receipt, boot, par: cause ?? "par", stands: out.pin.manifest,
  });
  await ports.home.change((draft) => {
    writeFloorPin(draft, out.pin);
    const attemptTitle = `${FLOOR_ATTEMPT_PREFIX}${pin.nexus}`;
    if (Object.hasOwn(draft.tiddlers, attemptTitle)) delete draft.tiddlers[attemptTitle];
    const title = `${FLOOR_SETTLE_PREFIX}${pin.nexus}`;
    draft.tiddlers[title] = storedLarRecord(title, { text: JSON.stringify(settlement) }, FLOOR_SETTLE_KIND);
  });
  return { act: settlement.act, settlement };
}

// ── the carried view (the herm alone) ───────────────────────────────────────────────────────────────

/** The stamp a carried mount carries: the head shows, and nobody accepted it. */
export const FLOOR_CARRIED_UNACCEPTED = "carried-unaccepted" as const;

/** A carried showing: the local manifest (the head's canon record indexes over the genesis engine and plugins) and the head it shows. */
export interface CarriedFloor { readonly cid: string; readonly head: string; readonly stamp: typeof FLOOR_CARRIED_UNACCEPTED }

/**
 * THE HERM SHOWS WHAT ITS LEYLINE CARRIES (herm-caps#/the-finding, Q3): the sole counted head of the recipe's Nexus, its
 * canon record indexes laid over the GENESIS engine and plugins, so no unaccepted plugin code runs. Staged in the local CAS whole;
 * nothing accepts, nothing writes to the daemon document. No head, a fork, an engine that differs, or bytes out of reach
 * answer null, and the mount stands on genesis. No clock reads.
 */
export async function carriedFloorOf(ports: Pick<FloorPinPorts, "entries" | "fetchCas" | "stage" | "nexus" | "genesisManifest" | "requiredBlobIds">): Promise<CarriedFloor | null> {
  const standing = await standingOf(ports);
  if (standing.standing !== "released") return null;
  const head = standing.head;
  const blobs = new Map<string, Uint8Array>();
  const fetch = async (cid: string): Promise<Uint8Array | null> => {
    const bytes = await ports.fetchCas(cid).catch(() => null);
    if (bytes) blobs.set(cid, bytes);
    return bytes;
  };
  const read = async (cid: string): Promise<FloorManifest | null> => {
    const bytes = await fetch(cid);
    if (!bytes || sha256HexBytesSync(bytes) !== cid) return null;
    const m = readFloorManifest(bytes);
    return "refusal" in m ? null : m.manifest;
  };
  const genesis = await read(ports.genesisManifest);
  const shown = await read(head.body.manifest);
  if (!genesis || !shown || shown.engine !== genesis.engine) return null;
  const manifest: FloorManifest = {
    format: genesis.format, engine: genesis.engine, plugins: genesis.plugins, records: shown.records,
  };
  const bytes = floorManifestBytes(manifest);
  const cid = sha256HexBytesSync(bytes);
  blobs.set(cid, bytes);
  const whole = await resolveFloorWhole(cid, async (c) => blobs.get(c) ?? fetch(c), { required: ports.requiredBlobIds });
  if ("refusal" in whole) return null;
  const staged = whole.members;
  await ports.stage(staged.filter((c) => blobs.has(c)).map((c) => ({ cid: c, bytes: blobs.get(c)! })));
  return Object.freeze({ cid, head: head.cid, stamp: FLOOR_CARRIED_UNACCEPTED });
}

// ── the vessel's read for each mount ────────────────────────────────────────────────────────────────

/** What one mount reads to pick its floor: the place's daemon document, the recipe's pick, the island, and (the herm alone) the carried showing. */
export interface VesselFloorArgs {
  readonly daemon:    () => Promise<{ doc(): LarDoc | undefined; change?(fn: (draft: LarDoc) => void): unknown } | null>;
  readonly islandDoc: () => LarDoc | null | undefined;
  readonly pick:      FloorNexusPick;
  /** The founding's house source. Release ignores checkout cache; a failed checkout source falls back to baked, never to an unrelated accept. */
  readonly source?:   "checkout" | "release";
  /** The herm's carried showing; absent everywhere but a herm. */
  readonly carried?:  () => Promise<CarriedFloor | null>;
  /**
   * THE HOUSE SOURCE'S OWN FLOOR (floor-design §14 Q6, Q9): a checkout house's per-boot cut of its checkout canon. Present and
   * naming a CID, it mounts under every recipe and every face, ahead of any accept and of genesis: a checkout house moves its
   * floor on its own pull, a release house on a person's accept.
   */
  readonly house?:    () => string | null;
  /** This boot's identity and the gate its attempt record passes: present, a staged floor mounts under one attempt per boot
   *  (`claimStagedFloor`); absent, the accept mounts as it reads. */
  readonly attempt?:  { readonly boot: string; readonly floorKey: () => FloorKeyRefusal | null; readonly flush?: () => Promise<void> };
  /**
   * THE HOUSE FLOOR CARRIES WHAT ITS NEXUS STAGES (floor.mounts.what-it-stages): a checkout house cuts its canon over the engine
   * and plugins of the floor this hook names, re-cutting where they moved. Present beside `attempt` on a checkout house, a local
   * floor at the pick's Nexus (staged by the boot's seed follow, or confirmed since) claims its one attempt exactly as an accept's
   * mount does, and the claimed mount (the staged floor, or the prior where another boot spent it) names the code the house
   * floor carries. Absent, the house floor stands on the genesis code it cut at boot.
   */
  readonly houseCode?: (manifest: string) => Promise<void>;
  /**
   * THE KEEPER'S ADMITTED FLOOR PINS (pulama-browser K5): present, a Nexus accept mounts only where its manifest stands admitted
   * at that Nexus; an accept the keeper never admitted mounts genesis and names why. Null from the reader: no admission read
   * yet, and the accept mounts as it reads. Absent where no keeper admits floors (the node, whose image carries its floor).
   */
  readonly admits?:   (nexus: string, manifest: string) => boolean | null;
}

/**
 * The floor manifest one recipe's next island mounts, or null where it stands on genesis (the island then reads its seed's
 * own witness). Both hosts bind this read into the pool (`VesselIslandPoolCoreOptions.floorCid`), keyed per recipe. A
 * daemon document that does not read mounts genesis; a herm (`carried`) shows the carried head where its leyline carries one.
 */
export async function vesselFloorCid(args: VesselFloorArgs): Promise<string | null> {
  const house = args.source === "release" ? null : args.house?.() ?? null;
  if (house !== null || args.source === "checkout") {
    if (!args.houseCode || !args.attempt) return house;
    const code = await localFloorCodeOf(args);
    if (code === null) return house;
    await args.houseCode(code).catch((e: unknown) => console.warn(`[floor] the house floor kept its code: the re-cut over ${code.slice(0, 12)}… refused (${e instanceof Error ? e.message : String(e)})`));
    return args.house?.() ?? null;
  }
  if (args.carried) {
    const shown = await args.carried().catch(() => null);
    if (shown) { console.info(`[floor] ${FLOOR_CARRIED_UNACCEPTED}: the herm shows head ${shown.head.slice(0, 12)}… as local floor ${shown.cid.slice(0, 12)}… (its canon over the genesis engine and plugins)`); return shown.cid; }
    return null;
  }
  let daemonDoc: LarDoc | undefined;
  let daemonChange: ((fn: (draft: LarDoc) => void) => unknown) | undefined;
  try { const handle = await args.daemon(); daemonDoc = handle?.doc(); daemonChange = handle?.change?.bind(handle); } catch { return null; }
  const pick = floorCidToMount({ daemonDoc, pick: args.pick, genesis: genesisFloorCidOf(args.islandDoc()) });
  if (pick.note) console.info(`[floor] ${pick.note}`);
  if (pick.source !== "accept") return null;
  if (args.admits && "nexus" in args.pick && args.pick.nexus !== null && pick.cid !== null && args.admits(args.pick.nexus, pick.cid) === false) {
    console.info(`[floor] floor-unadmitted: the accept ${pick.cid.slice(0, 12)}… at Nexus ${args.pick.nexus.slice(0, 12)}… stands among no floor pin the keeper admits, so genesis mounts (pulama admit floor=… nexus=…)`);
    return null;
  }
  if (!args.attempt || !daemonChange || !("nexus" in args.pick) || args.pick.nexus === null) return pick.cid;
  const { pin } = floorPinOf(daemonDoc, args.pick.nexus, pick.cid ?? "0".repeat(64));
  return attemptMount(args.attempt, daemonDoc, daemonChange, pin);
}

/** ONE ATTEMPT PER BOOT: a staged floor mounts only once this boot's identity rests beside it (`claimStagedFloor`), flushed before the mount. */
async function attemptMount(at: NonNullable<VesselFloorArgs["attempt"]>, doc: LarDoc | undefined, change: (fn: (draft: LarDoc) => void) => unknown, pin: FloorPin): Promise<string> {
  const claim = await claimStagedFloor({ home: { doc: () => doc, change }, floorKey: at.floorKey }, pin, at.boot);
  if (claim.act === "claimed" && at.flush) await at.flush();
  if (claim.act === "spent") console.warn(`[floor] ${STAGED_FLOOR_FAULTED_AT_BOOT}: boot ${claim.by} tried the staged floor ${pin.manifest.slice(0, 12)}… and never settled; the prior floor ${claim.mount.slice(0, 12)}… mounts, and this boot's settle reverts it`);
  if (claim.act === "unclaimed") console.info(`[floor] the staged floor ${pin.manifest.slice(0, 12)}… waits (${claim.why}): no attempt can rest, so the prior floor mounts`);
  return claim.mount;
}

/**
 * The floor whose code a checkout house's floor carries at the pick's Nexus: its local floor's mount under the attempt rule (the
 * staged floor once this boot claims it, the prior where another boot spent it, a confirmed one as it stands), or null where no
 * local floor stands there (no accept, an accept with no local floor, a daemon document out of reach) and the genesis code stays.
 */
async function localFloorCodeOf(args: VesselFloorArgs): Promise<string | null> {
  if (!args.attempt || !("nexus" in args.pick) || args.pick.nexus === null) return null;
  let doc: LarDoc | undefined;
  let change: ((fn: (draft: LarDoc) => void) => unknown) | undefined;
  try { const handle = await args.daemon(); doc = handle?.doc(); change = handle?.change?.bind(handle); } catch { return null; }
  if (!change) return null;
  const { pin, source } = floorPinOf(doc, args.pick.nexus, "0".repeat(64));
  if (source !== "accepted" || !pin.local) return null;
  return attemptMount(args.attempt, doc, change, pin);
}

/**
 * The floor a mount loads its plugin set from (the flip, 3c): the recipe's accept (`vesselFloorCid`), else the genesis floor
 * the founding record names; null where neither stands, and the founding record's own boot set serves.
 */
export async function vesselMountFloorCid(args: VesselFloorArgs): Promise<string | null> {
  let island: LarDoc | null | undefined;
  try { island = args.islandDoc(); } catch { island = null; }
  // An island read that throws never fails the mount: the pick reads the one value read above, and no accept then mounts no floor.
  return (await vesselFloorCid({ ...args, islandDoc: () => island })) ?? genesisFloorCidOf(island);
}

/**
 * THE HERM PROPOSES THE RESTAND (F8, the proposing half; the-forge#/agathodaemon-sprite). An adoption or accept that waits
 * for the next boot leaves one durable record in the herm wiki, beside the volatile alert: "a new floor waits; restand when
 * near", naming why and its giver. The house only proposes; a person restands (`lares rite kukulu`), and no vessel restarts
 * itself. The record carries no face content: it speaks of the floor in house terms (the sprites' writing law).
 */
export const RESTAND_PROPOSAL_TITLE = "lar:///ha.ka.ba/herm/floor/restand-waits" as const;
export const RESTAND_PROPOSAL_LINE = "a new floor waits; restand when near" as const;
/** The giver every restand proposal names (offerings name their giver). */
export const RESTAND_PROPOSAL_GIVER = "floor" as const;

/** The `tiddler-put` a restand proposal rides into the herm wiki. */
export function restandProposalVerb(remount: Extract<FloorRemount, { act: "alert" }>): { readonly verb: "tiddler-put"; readonly args: Record<string, string>; readonly requestedBy: string } {
  return {
    verb: "tiddler-put",
    args: { title: RESTAND_PROPOSAL_TITLE, text: `${RESTAND_PROPOSAL_LINE}. ${remount.why}`, giver: RESTAND_PROPOSAL_GIVER, cause: remount.kind },
    requestedBy: RESTAND_PROPOSAL_GIVER,
  };
}

/** Write the proposal through `place` (the herm wiki's verb door); a herm wiki that cannot take it says so and moves nothing. */
export async function proposeRestand(place: (v: ReturnType<typeof restandProposalVerb>) => Promise<unknown>, remount: FloorRemount, log: (line: string) => void = () => {}): Promise<boolean> {
  if (remount.act !== "alert") return false;
  try { await place(restandProposalVerb(remount)); return true; }
  catch (e) { log(`[floor] the herm wiki took no restand proposal (${e instanceof Error ? e.message : String(e)}); the alert still rides every live wiki`); return false; }
}

/** The pool doors the floor alert rides: the live islands outside any session, and a wiki verb's placement. */
export interface FloorAlertPool {
  inspect(): ReadonlyArray<{ readonly wikiId: string; readonly temperature: string }>;
  placeWikiVerb(wikiId: string, opts: { verb: string; args: Record<string, unknown>; requestedBy: string }): Promise<unknown>;
}

/**
 * Raise the reboot-pending alert in every live wiki island, naming why the accepted floor waits for the next boot. The
 * existing `system-alert` verb carries it into each island's own temp (volatile: the boot that mounts the floor clears it).
 * Answers the wikis it reached.
 */
export async function raiseFloorAlert(pool: FloorAlertPool, remount: Extract<FloorRemount, { act: "alert" }>): Promise<string[]> {
  const reached: string[] = [];
  for (const { wikiId, temperature } of pool.inspect()) {
    if (temperature !== "wela") continue;
    try {
      await pool.placeWikiVerb(wikiId, { verb: "system-alert", args: { message: remount.why, cause: "floor-accept", kind: remount.kind }, requestedBy: "floor" });
      reached.push(wikiId);
    } catch { /* a wiki that cooled mid-way mounts the accepted floor at its next boot */ }
  }
  return reached;
}

/** The floor-document entries that name the floor each recipe mounts, one per recipe slug (`floorMountTitle`). */
export const FLOOR_MOUNT_PREFIX = "lar:///ha.ka.ba/bags/floor/mount/" as const;

/** The entry naming the floor `slug`'s recipe mounts: the daemon island reads `daemon`, a wiki island its own slug. */
export function floorMountTitle(slug: string): string { return `${FLOOR_MOUNT_PREFIX}${slug}`; }

/** The floor `slug`'s entry names in the floor document, or null where no entry stands (the island keeps the floor it booted). */
export function floorMountOf(islandDoc: LarDoc | null | undefined, slug: string): string | null {
  const cid = plainRecordOrNull(ownEntry(islandDoc?.tiddlers, floorMountTitle(slug)))?.tiddler["cid"];
  return typeof cid === "string" && HEX64.test(cid) ? cid : null;
}

/**
 * EVERY FLOOR THIS PLACE STILL HOLDS (lar:///floor.indexes.leave-when-superseded): each recipe's mount entry in the floor
 * document, and each accept's manifest, its local base and the prior it keeps for a red revert (prior manifest and base). The
 * collect of superseded record indexes keeps whatever these floors name; a floor no entry and no accept names reads superseded.
 */
export function floorsHeldOf(islandDoc: LarDoc | null | undefined, stateDoc: LarDoc | null | undefined): string[] {
  const held = new Set<string>();
  for (const [title, entry] of Object.entries(islandDoc?.tiddlers ?? {})) {
    if (!title.startsWith(FLOOR_MOUNT_PREFIX)) continue;
    const cid = plainRecordOrNull(entry)?.tiddler["cid"];
    if (typeof cid === "string" && HEX64.test(cid)) held.add(cid);
  }
  for (const pin of floorPinsOf(stateDoc)) {
    held.add(pin.manifest);
    if (pin.local) {
      held.add(pin.local.base);
      if (pin.local.prior) { held.add(pin.local.prior.manifest); if (pin.local.prior.base) held.add(pin.local.prior.base); }
    }
  }
  return [...held].sort();
}

/** The floor document as the vessel writes it: the handle every island's own Repo syncs under `islandUrl`. */
export interface FloorMountDoc {
  doc(): LarDoc | undefined;
  change(fn: (draft: LarDoc) => void): unknown;
}

/** One entry a publish moved: the slug, the floor its entry named before (null where none stood), and the floor it names now. */
export interface FloorMountMove { readonly slug: string; readonly from: string | null; readonly to: string }

/**
 * THE VESSEL WRITES, EVERY ISLAND PULLS (floor-design §4, §14 Q2, §18 G7). The floor each recipe mounts lands as one entry in the
 * floor document, the document every island already syncs for its engine and its genesis floor: the vessel writes the entry as
 * it boots a recipe and again when the house's floor moves (a checkout re-cut that moved, or an accept), and each island
 * follows its own entry on that document's change event (`followFloorMount`). An entry carries a public floor's manifest CID
 * alone, so no island reads more than its floor already showed it. `floorOf` reads one recipe's floor (null leaves its entry
 * as it stands); an entry already naming its floor writes nothing. Answers each entry it moved, in `slugs` order.
 */
export async function publishFloorMounts(
  handle: FloorMountDoc,
  slugs: readonly string[],
  floorOf: (slug: string) => Promise<string | null> | string | null,
): Promise<FloorMountMove[]> {
  const moves: FloorMountMove[] = [];
  for (const slug of new Set(slugs)) {
    const to = await Promise.resolve(floorOf(slug)).catch(() => null);
    if (to === null || !HEX64.test(to)) continue;
    const from = floorMountOf(handle.doc(), slug);
    if (from !== to) moves.push({ slug, from, to });
  }
  if (moves.length === 0) return moves;
  await handle.change((draft) => {
    for (const { slug, to } of moves) {
      const title = floorMountTitle(slug);
      draft.tiddlers[title] = storedLarRecord(title, { text: "", cid: to, note: `the floor manifest the ${slug} recipe mounts` }, "floor-mount");
    }
  });
  return moves;
}

/** A recipe's boot names its floor: the vessel writes that entry before the island reads it, so a later change never swaps it back. */
export async function recordFloorMount(handle: FloorMountDoc, slug: string, floor: string | null): Promise<string | null> {
  if (floor !== null) await publishFloorMounts(handle, [slug], () => floor);
  return floor;
}

/** The floor document as an island holds it: its own replica, and the change event its Repo raises on each merged write. */
export interface FloorMountFeed {
  doc(): LarDoc | undefined;
  on(event: "change", fn: () => void): unknown;
  off(event: "change", fn: () => void): unknown;
}

/** What an island's own swap answers: the new floor mounted, or a refusal that keeps the standing floor. */
export type FloorMountSwap = { readonly ok: true } | { readonly ok: false; readonly refusal?: string; readonly why?: string };

/**
 * AN ISLAND FOLLOWS ITS OWN ENTRY. On each change event of the floor document the island reads the entry its recipe slug names and,
 * where it names another floor than the one standing, swaps (`swap` resolves the floor by its CID and verifies every envelope
 * the floor opens by its hash before it publishes). Swaps run one at a time, each against the entry as it reads then. A refused
 * swap keeps the standing floor and names its refusal once for that floor (`refused`); the next moved entry swaps again. A floor
 * whose bytes still travel (`floor-envelope-pending`, or `arriving` while the standing one lacks some) refuses nothing: the next
 * event the handle raises tries it again. No clock: the change event and the CID decide. Answers the unsubscribe.
 */
export function followFloorMount(args: {
  readonly handle: FloorMountFeed;
  readonly slug: string;
  readonly standing: string;
  readonly swap: (floor: string) => Promise<FloorMountSwap>;
  readonly refused: (floor: string, why: string) => void;
  /** Whether the standing floor still waits for some of its bytes. */
  readonly arriving?: () => boolean;
}): () => void {
  let standing = args.standing;
  let named: string | null = null;
  let turn: Promise<void> = Promise.resolve();
  let owed = false;
  const step = async (): Promise<void> => {
    owed = false;
    const next = floorMountOf(args.handle.doc(), args.slug) ?? standing;
    if (next === named || (next === standing && args.arriving?.() !== true)) return;
    const answer = await args.swap(next).catch((e: unknown): FloorMountSwap => ({ ok: false, why: e instanceof Error ? e.message : String(e) }));
    if (answer.ok) { standing = next; named = null; return; }
    if (answer.refusal === "floor-envelope-pending") return;
    named = next;
    args.refused(next, answer.why ?? answer.refusal ?? "the island refused the floor");
  };
  const onChange = (): void => { if (owed) return; owed = true; turn = turn.then(step, step); };
  args.handle.on("change", onChange);
  return () => { args.handle.off("change", onChange); };
}

/**
 * The envelope CID `title` reads on the floor `manifestCid`, off the record index of whichever bag carries it (one title rides
 * one bag), or null where the floor carries no such title or this shore reaches no verified manifest or index. Opens no body.
 */
export async function floorRecordCid(manifestCid: string, title: string, resolveByCid: (cid: string) => Promise<Uint8Array | null>): Promise<string | null> {
  const bytes = await resolveByCid(manifestCid).catch(() => null);
  if (!bytes || !HEX64.test(manifestCid) || sha256HexBytesSync(bytes) !== manifestCid) return null;
  const opened = readFloorManifest(bytes);
  if (!("manifest" in opened)) return null;
  for (const indexCid of Object.values(opened.manifest.records ?? {})) {
    const indexBytes = await resolveByCid(indexCid).catch(() => null);
    if (!indexBytes) continue;
    const read = readFloorIndex(indexBytes, indexCid);
    const entry = "index" in read ? ownEntry(read.index, title) : undefined;
    if (entry) return entry.cid;
  }
  return null;
}

/** What the settle door answers: the floor CID whose index carries the record, or why the hold ended without one. */
export type FloorSettle = { readonly settled: true; readonly floor: string } | { readonly settled: false; readonly why: "withdrawn" };

/**
 * THE SETTLE DOOR (step-5b §N): has the house's canon source followed a checkout write? The vessel moves `slug`'s entry in the floor
 * document once its re-cut publishes (`publishFloorMounts`); this read holds on that document's change event until the entry names
 * a floor whose record index carries `title` at envelope CID `cid`, and answers that floor. A floor lacking the record, carrying
 * other bytes under it, or resting in no CAS this shore reaches holds on. Reads run one at a time, each against the entry as it
 * reads then. The caller's leaving (`signal`: a dropped line, a closed port) ends it; no clock does.
 */
export function holdFloorSettle(args: {
  readonly handle: FloorMountFeed;
  readonly slug: string;
  readonly title: string;
  readonly cid: string;
  readonly resolveByCid: (cid: string) => Promise<Uint8Array | null>;
  readonly signal?: AbortSignal;
}): Promise<FloorSettle> {
  return new Promise<FloorSettle>((resolve) => {
    let done = false;
    let read: string | null = null;
    let turn: Promise<void> = Promise.resolve();
    const step = async (): Promise<void> => {
      if (done) return;
      const floor = floorMountOf(args.handle.doc(), args.slug);
      if (floor === null || floor === read) return;
      read = floor;
      if (await floorRecordCid(floor, args.title, args.resolveByCid) === args.cid) end({ settled: true, floor });
    };
    const onChange = (): void => { turn = turn.then(step, step); };
    const onAbort = (): void => end({ settled: false, why: "withdrawn" });
    const end = (answer: FloorSettle): void => {
      if (done) return;
      done = true;
      args.handle.off("change", onChange);
      args.signal?.removeEventListener("abort", onAbort);
      resolve(answer);
    };
    if (args.signal?.aborted) { onAbort(); return; }
    args.signal?.addEventListener("abort", onAbort, { once: true });
    args.handle.on("change", onChange);
    onChange();
  });
}

/**
 * Whether the floor `to` moves the code an island booted under `from` (another engine digest or plugins offering): such a
 * floor mounts at the next boot, so the vessel keeps one restand proposal for it. Unread manifests, or no prior floor, read
 * as unmoved: the island's own swap still refuses moved code by name.
 */
export async function floorCodeMoved(from: string | null, to: string, resolveByCid: (cid: string) => Promise<Uint8Array | null>): Promise<boolean> {
  if (from === null || from === to) return false;
  const read = async (cid: string): Promise<FloorManifest | null> => {
    const bytes = await resolveByCid(cid).catch(() => null);
    if (!bytes || sha256HexBytesSync(bytes) !== cid) return null;
    const opened = readFloorManifest(bytes);
    return "manifest" in opened ? opened.manifest : null;
  };
  const [prior, next] = await Promise.all([read(from), read(to)]);
  if (!prior || !next) return false;
  return prior.engine !== next.engine || prior.plugins !== next.plugins;
}
