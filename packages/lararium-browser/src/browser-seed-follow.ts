/**
 * browser-seed-follow — A BROWSER VESSEL HEARS ITS SEEDING PEER'S CANON AS AN OFFER, AND TAKES IT BY A PERSON'S ACT.
 *
 * Once a browser, phone or tablet vessel boots it stands as an independent node on the mesh, never a client of a server
 * (operator, 2026-12-25). So the seed its seeding peer hands it at boot moves nothing by itself:
 *
 *   · SHOW. The vessel says which canon it stands on: the floor its recipes mount and the engine that floor rides, and the
 *     floor that waits where the seed names another (`canonStandingOf`; the page rests it as `CANON_STANDING_TITLE`).
 *   · OFFER. Where the seed names another floor AND its whole inventory rests verified in this vessel's own store (`stands`),
 *     the floor WAITS. The vessel mounts nothing new; the page raises one alert (`canonWaitingAlertTitle`).
 *   · ACT. The person's press records the taken floor (`canonTakenRecord`, landed through mesh's `landRecords`) in the place's daemon document, beside the floor
 *     accepts, and the NEXT boot mounts it: `over` reads it where no Nexus accept decides the recipe. Engine and canon ride one
 *     floor manifest, so they move together as one offer and one act, never the engine alone
 *     (lar:///ha.ka.ba/kina/canon-arrives-before-its-code). A vessel that says "not yet" keeps its engine and its canon,
 *     offline included.
 *
 * The older floor's files stay beside the newer: every manifest, offering, index, envelope and plugin blob rests under its own
 * CID, so two floors share one store and neither displaces the other.
 *
 * WHY A RECORD OF ITS OWN, NEVER A FLOOR PIN: a pin rests per Nexus and names a release its board counts (`floor-pin`); a seed's
 * floor names no release, and a vessel in no charter holds no Nexus to pin at. A Nexus accept still decides its own recipe: a
 * person's act at a Nexus outranks a floor taken from a seeding peer.
 *
 * A NODE vessel keeps its follow (`seed-follow`): its canon comes inside the image its own keeper built, and the raise stands as
 * the act.
 *
 * Meme: lar:///ha.ka.ba/kina/a-returning-page-stops-on-yesterdays-canon
 */
import { GENESIS_FLOOR_TIDDLER } from "@lararium/mesh/floor-manifest";
import { seedFloorCidOf, type ServingSeed } from "@lararium/mesh/engine-serving";
import { FLOOR_REGISTRY_ROOT } from "@lararium/mesh/device-daemon-docs";
import { ENGINE_CORE_ID, tiddlerText, type LarBlobEntry, type LarDoc } from "@lararium/mesh/base-doc";
import { GENESIS_CID_ENGINE_TIDDLER } from "@lararium/mesh/genesis-doc";
import { ownEntry } from "@lararium/mesh/stored-value";
import { landRecords, storedLarRecord } from "@lararium/mesh/stored-record";

/** The floor manifest a served seed's own witness names: the one reader the node's follow asks too (mesh `engine-serving`). */
export { seedFloorCidOf };

const HEX64 = /^[0-9a-f]{64}$/;
const short = (cid: string | null): string => cid ? `${cid.slice(0, 12)}…` : "(none named)";

// ── the record of the person's act ──────────────────────────────────────────────────────────────────

/** Where taken floors rest in the place's daemon document, beside the floor accepts: one record per vessel. */
export const CANON_TAKEN_PREFIX = `${FLOOR_REGISTRY_ROOT}taken/`;
export const CANON_TAKEN_KIND = "lararium-canon-taken" as const;
/**
 * A TAKE BELONGS TO ONE DEVICE. The record keys by the vessel's own verifying key, and a vessel reads only its own: a daemon
 * document that crosses between a person's vessels (a leaf that joined a hearth names the hearth's) carries each vessel's take
 * under its own title, and no vessel mounts a floor another one took.
 */
export const canonTakenTitle = (vessel: string): string => `${CANON_TAKEN_PREFIX}${vessel}`;

/** A taken floor and the engine it rides, as the seed that offered it named it (the core blob's entry and the engine witness). */
export interface CanonFloor {
  readonly floor:  string;
  readonly core:   LarBlobEntry | null;
  readonly engine: string | null;
}

/**
 * A taken floor as it rests. The engine rests with the floor so a later boot serves that floor's own engine with no seed in reach
 * (offline, or once the seeding peer offers a third floor): canon and code never part. `left` names the floor the vessel stood
 * on as the person took (the founding record's, a Nexus accept's, or an earlier take's), so the vessel can go back while both
 * rest side by side, and so a later boot tells an accept that stood before the take from one accepted after it. `prior` keeps
 * the earlier take where `left` names one, one take back and never a chain.
 */
export interface CanonTaken extends CanonFloor {
  readonly left:  string | null;
  readonly prior: CanonFloor | null;
}

const readCanonFloor = (v: unknown): CanonFloor | null => {
  const f = v as { floor?: unknown; core?: unknown; engine?: unknown } | null;
  if (f === null || typeof f !== "object" || typeof f.floor !== "string" || !HEX64.test(f.floor)) return null;
  const core = f.core as LarBlobEntry | null | undefined;
  const whole = core !== null && typeof core === "object" && typeof core.sha256 === "string" && HEX64.test(core.sha256) && typeof f.engine === "string" && HEX64.test(f.engine);
  return whole ? { floor: f.floor, core, engine: f.engine as string } : { floor: f.floor, core: null, engine: null };
};

/** The floor a person took at THIS vessel, or null where none rests; a torn record, or one that names another vessel, reads none. */
export function readCanonTaken(daemonDoc: LarDoc | null | undefined, vessel: string): CanonTaken | null {
  const text = tiddlerText(ownEntry(daemonDoc?.tiddlers, canonTakenTitle(vessel)));
  if (text === null) return null;
  try {
    const v = JSON.parse(text) as { kind?: unknown; vessel?: unknown; left?: unknown; prior?: unknown } | null;
    if (v?.kind !== CANON_TAKEN_KIND || v.vessel !== vessel) return null;
    const floor = readCanonFloor(v);
    if (floor === null) return null;
    return { ...floor, left: typeof v.left === "string" && HEX64.test(v.left) ? v.left : null, prior: v.prior == null ? null : readCanonFloor(v.prior) };
  } catch { return null; }
}

/**
 * This vessel's take as one record for the mesh door (`landRecords`), or the cleared record (`null`: it then names no floor).
 * `text` carries what rests, so a caller can tell a repeat that moves nothing.
 */
export function canonTakenRecord(vessel: string, taken: CanonTaken | null): { readonly title: string; readonly text: string; readonly record: unknown } {
  if (taken !== null && !HEX64.test(taken.floor)) throw new Error("canon-taken refused: floor-unreadable");
  const title = canonTakenTitle(vessel);
  const plain = (f: CanonFloor) => ({ floor: f.floor, core: f.core, engine: f.engine });
  const text = JSON.stringify(taken === null ? { kind: CANON_TAKEN_KIND, vessel, floor: null }
    : { kind: CANON_TAKEN_KIND, vessel, ...plain(taken), left: taken.left, prior: taken.prior === null ? null : plain(taken.prior) });
  return { title, text, record: storedLarRecord(title, { text }, CANON_TAKEN_KIND) };
}

/** Land this vessel's take through the mesh door; the same record lands nothing. Answers whether anything moved. */
async function landCanonTaken(home: CanonHome, vessel: string, taken: CanonTaken | null): Promise<boolean> {
  const { title, text, record } = canonTakenRecord(vessel, taken);
  if (tiddlerText(ownEntry(home.doc()?.tiddlers, title)) === text) return false;
  await landRecords(home, { [title]: record });
  return true;
}

/** The engine a seed names for its own floor, as a taken record keeps it: the core entry and the engine witness; nulls where the seed names none. */
export function seedEngineOf(seed: ServingSeed | null | undefined): Pick<CanonFloor, "core" | "engine"> {
  const core = ownEntry(seed?.blobs ?? undefined, ENGINE_CORE_ID) ?? null;
  const engine = (ownEntry(seed?.tiddlers ?? undefined, GENESIS_CID_ENGINE_TIDDLER) as { readonly tiddler?: { readonly cid?: unknown } } | undefined)?.tiddler?.cid;
  return core !== null && typeof engine === "string" && HEX64.test(engine) ? { core: { ...core }, engine } : { core: null, engine: null };
}

// ── what the page shows ─────────────────────────────────────────────────────────────────────────────

/** The tiddler the page rests the standing canon in: fields `floor`, `engine`, and `waiting` where a floor waits. */
export const CANON_STANDING_TITLE = "$:/temp/lares/canon/standing" as const;
/** The alert a waiting floor raises, keyed by the floor's whole CID so a sibling record of the same floor meets it. */
export const CANON_WAITING_ALERT_PREFIX = "$:/temp/lares/alert/canon-waiting/" as const;
export const canonWaitingAlertTitle = (floor: string): string => `${CANON_WAITING_ALERT_PREFIX}${floor}`;
/** The untagged record a waiting floor's plugin differences rest in (the plugin-change stream writes it); the alert transcludes it. */
export const CANON_PLUGINS_WAITING_PREFIX = "$:/temp/lares/canon/plugins-waiting/" as const;

/** The canon a vessel stands on, as public readings: whole CIDs, null where none reads. */
export interface CanonStanding {
  /** The floor manifest this boot's recipes mount. */
  readonly floor:   string | null;
  /** The engine core that floor rides (its sha256). */
  readonly engine:  string | null;
  /** The floor the seeding peer offers and this store holds whole, where it differs from `floor`; null where none waits. */
  readonly waiting: string | null;
  /** The floor the seeding peer's seed names, once its files rest whole here (the same as `floor`, or the one that waits); null
   *  where no seed read, it named no floor, or its fill never ran. A page reads `peer === floor` as "the peer stands where I stand". */
  readonly peer:    string | null;
  /** The floor a go-back returns this vessel to at its next boot; null where no take of this vessel's rests. */
  readonly left:    string | null;
  /** The floor this vessel's take names for the next boot where it differs from `floor` (a take pressed this boot); else null. */
  readonly taken:   string | null;
}

/** The standing canon: what mounts, its engine, the offered floor where it differs from the mounted one, and this vessel's take. Pure. */
export function canonStandingOf(args: { readonly mounted: string | null; readonly engine: string | null; readonly offered: string | null; readonly heard?: string | null; readonly take?: CanonTaken | null }): CanonStanding {
  const take = args.take ?? null;
  return { floor: args.mounted, engine: args.engine, waiting: args.offered !== null && args.offered !== args.mounted && args.offered !== take?.floor ? args.offered : null,
    peer: args.heard ?? args.offered ?? null, left: take?.left ?? null, taken: take !== null && take.floor !== args.mounted ? take.floor : null };
}

/** The place's daemon document as the take reads it; every write to it rides the mesh door (`landRecords`). */
type CanonHome = { doc(): LarDoc | undefined } & Parameters<typeof landRecords>[0];

/** What a person's take answers: the floor recorded for the next boot, or the refusal that names why nothing moved. */
export type CanonTakeOutcome =
  | { readonly ok: true; readonly floor: string; readonly left: string | null; readonly moved: boolean; readonly takes: "the next boot mounts it" }
  | { readonly ok: false; readonly refusal: "canon-none-waiting" | "canon-state-unread"; readonly detail: string };

/**
 * THE ACT: record the floor that waits as taken at this vessel, with the engine its seed names and the floor the vessel stands on
 * now (`left`). `home` names the place's daemon document (null where the boot found none). It mounts nothing now: this boot
 * keeps the engine and canon it stands on, and the next boot reads the record (`took`, then `over`).
 */
export async function takeOfferedCanon(follow: Pick<BrowserSeedFollow, "offer">, home: CanonHome | null, vessel: string, left: string | null): Promise<CanonTakeOutcome> {
  const offer = follow.offer();
  if (offer === null) return { ok: false, refusal: "canon-none-waiting", detail: "no floor waits: the seeding peer offers the floor this boot stands on, or its files do not rest whole here" };
  if (!home) return { ok: false, refusal: "canon-state-unread", detail: "the place's daemon document does not read, so the take has nowhere to rest" };
  const standing = readCanonTaken(home.doc(), vessel);
  // A take pressed twice in one boot keeps the floor it first left; a take over an earlier take keeps that one as its prior.
  const again = standing !== null && standing.floor === offer.floor;
  const next: CanonTaken = again ? standing : { ...offer, left, prior: standing !== null && standing.floor === left ? { floor: standing.floor, core: standing.core, engine: standing.engine } : null };
  const moved = await landCanonTaken(home, vessel, next);
  return { ok: true, floor: next.floor, left: next.left, moved, takes: "the next boot mounts it" };
}

/** What a go-back answers: the floor the next boot returns to, or the refusal that names why nothing moved. */
export type CanonBackOutcome =
  | { readonly ok: true; readonly floor: string | null; readonly leaves: string; readonly takes: "the next boot mounts it" }
  | { readonly ok: false; readonly refusal: "canon-none-taken" | "canon-state-unread" | "canon-left-floor-absent"; readonly detail: string };

/**
 * GO BACK: undo this vessel's take, so the next boot stands on the floor the take left. Where that floor came from an earlier take
 * the record returns to it with its engine; else the record clears and the founding record or the Nexus accept decides, as before
 * the take. `rests` answers whether the left floor's manifest still rests whole in this vessel's store: a floor that left the
 * store refuses by name, and the take stands.
 */
export async function leaveTakenCanon(home: CanonHome | null, vessel: string, rests: (floor: string) => Promise<boolean>): Promise<CanonBackOutcome> {
  if (!home) return { ok: false, refusal: "canon-state-unread", detail: "the place's daemon document does not read, so no take reads" };
  const standing = readCanonTaken(home.doc(), vessel);
  if (standing === null) return { ok: false, refusal: "canon-none-taken", detail: "this vessel took no floor, so nothing stands to go back from" };
  if (standing.left !== null && !(await rests(standing.left))) {
    return { ok: false, refusal: "canon-left-floor-absent", detail: `the floor this vessel left (${standing.left}) left its store, so the take stands` };
  }
  const back: CanonTaken | null = standing.prior !== null && standing.prior.floor === standing.left ? { ...standing.prior, left: null, prior: null } : null;
  await landCanonTaken(home, vessel, back);
  return { ok: true, floor: standing.left, leaves: standing.floor, takes: "the next boot mounts it" };
}

// ── one boot's hearing of the seed ──────────────────────────────────────────────────────────────────

/** One boot's hearing of the seed its seeding peer served. */
export interface BrowserSeedFollow {
  /** The floor the person took at an earlier boot, as the place's daemon document names it. Call before any mount reads `over`. */
  took(taken: CanonTaken | null): void;
  /**
   * The served seed's inventory rests whole and verified in this vessel's store. From here the seed's floor stands OFFERED where
   * it differs from the floor this boot stands on (the taken floor, else the founding record's `recordFloor`). It mounts nothing.
   */
  stands(recordFloor: string | null): void;
  /** The floor that waits for the person's act; null before the seed stands, and where it names the floor this boot stands on. */
  offered(): string | null;
  /** The floor the seed names, once its files rest whole here, whether it waits or equals the standing floor; null before that. */
  heard(): string | null;
  /** The waiting floor with the engine its seed names, as a take records it; null where none waits. */
  offer(): CanonFloor | null;
  /** The floor a person took, which this boot mounts where no accept decides; null where none rests. */
  taken(): string | null;
  /**
   * The floor one recipe mounts, and one line saying which of the two stands and why. A Nexus accept (`picked`) that differs from
   * the floor the take left came AFTER the take, and wins: a page that joined a Nexus follows its accept. An accept that already
   * stood as the person took (the take's `left`) yields to the take, the later act. No accept: the taken floor, else null (the
   * founding record's). No clock decides: the take's own `left` orders the two.
   */
  over(picked: string | null): string | null;
  /**
   * The seed the boot's engine serving reads (`engine-serving`): the taken floor's own engine where a taken floor rests, else the
   * boot's seed. A floor merely offered never chooses the engine: it mounts nowhere this boot.
   */
  servingSeed(): ServingSeed;
}

/**
 * A boot's hearing of the seed the page booted from. `say` hears the one line each outcome prints, once both the taken record
 * (`took`) and the fill (`stands`) have read: a floor stands offered, the seed names no floor, or the seed names the floor this
 * boot already stands on. A boot never leaves the verdict unsaid.
 */
export function browserSeedFollow(seed: ServingSeed | null | undefined, say: (line: string) => void = (line) => console.log(line)): BrowserSeedFollow {
  let taken: CanonTaken | null | undefined;          // undefined until the place's daemon document reads
  let record: { readonly floor: string | null } | null = null;   // null until the seed's files rest whole
  let said: string | null = null;
  const once = (line: string): void => { if (said !== line) { said = line; say(line); } };
  /** A Nexus accept outranked the take this boot: the serving then reads the boot's seed, never the taken floor's engine. */
  let acceptStands = false;
  const ruled = new Set<string>();
  const rule = (line: string): void => { if (!ruled.has(line)) { ruled.add(line); say(line); } };
  const standing = (): string | null => taken?.floor ?? record?.floor ?? null;
  const offered = (): string | null => {
    if (record === null) return null;
    const floor = seedFloorCidOf(seed);
    return floor !== null && floor !== standing() ? floor : null;
  };
  const verdict = (): void => {
    if (record === null || taken === undefined) return;
    const floor = seedFloorCidOf(seed);
    if (floor === null) once(`[seed follow] the seeding peer's seed names no floor (${GENESIS_FLOOR_TIDDLER}): this boot stands on ${short(standing())} and nothing waits`);
    else if (floor === standing()) once(`[seed follow] the seeding peer offers floor ${short(floor)}, the floor this boot stands on: nothing waits`);
    else once(`[seed follow] the seeding peer offers floor ${short(floor)} and its files rest whole here: offered, never mounted. This boot stands on ${short(standing())}; the person's act takes the offered floor, and the next boot mounts it`);
  };
  const takenSeed = (): ServingSeed | null => !acceptStands && taken?.core && taken.engine
    ? { blobs: { [ENGINE_CORE_ID]: taken.core }, tiddlers: { [GENESIS_CID_ENGINE_TIDDLER]: { tiddler: { title: GENESIS_CID_ENGINE_TIDDLER, cid: taken.engine } } } } as unknown as ServingSeed
    : null;
  return {
    took(next) { taken = next !== null && HEX64.test(next.floor) ? next : null; verdict(); },
    stands(recordFloor) { record = { floor: recordFloor }; verdict(); },
    offered,
    heard: () => record === null ? null : seedFloorCidOf(seed),
    offer() { const floor = offered(); return floor === null ? null : { floor, ...seedEngineOf(seed) }; },
    taken: () => taken?.floor ?? null,
    over(picked) {
      const take = taken ?? null;
      if (take === null) return picked;
      if (picked === null || picked === take.floor) return take.floor;
      if (picked === take.left) {
        rule(`[seed follow] the taken floor ${short(take.floor)} stands over the Nexus accept ${short(picked)}: the person took it while that accept already stood, so the take reads as the later act`);
        return take.floor;
      }
      acceptStands = true;
      rule(`[seed follow] the Nexus accept ${short(picked)} stands over the taken floor ${short(take.floor)}: the take left ${short(take.left)}, so this accept came after it, and an accept at a Nexus outranks a take from a seeding peer`);
      return picked;
    },
    servingSeed: () => ({
      get blobs() { return (takenSeed() ?? seed ?? undefined)?.blobs; },
      get tiddlers() { return (takenSeed() ?? seed ?? undefined)?.tiddlers; },
    }) as unknown as ServingSeed,
  };
}
