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
 *   · ACT. The person's press records the taken floor (`writeCanonTaken`) in the place's daemon document, beside the floor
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
import { storedLarRecord } from "@lararium/mesh/stored-record";

/** The floor manifest a served seed's own witness names: the one reader the node's follow asks too (mesh `engine-serving`). */
export { seedFloorCidOf };

const HEX64 = /^[0-9a-f]{64}$/;
const short = (cid: string | null): string => cid ? `${cid.slice(0, 12)}…` : "(none named)";

// ── the record of the person's act ──────────────────────────────────────────────────────────────────

/** Where the taken floor rests in the place's daemon document, beside the floor accepts. */
export const CANON_TAKEN_TITLE = `${FLOOR_REGISTRY_ROOT}taken`;
export const CANON_TAKEN_KIND = "lararium-canon-taken" as const;

/**
 * A taken floor as it rests: the floor manifest, and the engine it rides as the seed that offered it named it (the core blob's
 * entry and the seed's engine witness). The engine rests with the floor so a later boot serves that floor's own engine with no
 * seed in reach (offline, or once the seeding peer offers a third floor): canon and code never part.
 */
export interface CanonTaken {
  readonly floor:  string;
  readonly core:   LarBlobEntry | null;
  readonly engine: string | null;
}

/** The floor a person took from a seeding peer's offer, or null where none rests; a torn record reads none. */
export function readCanonTaken(daemonDoc: LarDoc | null | undefined): CanonTaken | null {
  const text = tiddlerText(ownEntry(daemonDoc?.tiddlers, CANON_TAKEN_TITLE));
  if (text === null) return null;
  try {
    const v = JSON.parse(text) as { kind?: unknown; floor?: unknown; core?: unknown; engine?: unknown } | null;
    if (v?.kind !== CANON_TAKEN_KIND || typeof v.floor !== "string" || !HEX64.test(v.floor)) return null;
    const core = v.core as LarBlobEntry | null | undefined;
    const whole = core !== null && typeof core === "object" && typeof core.sha256 === "string" && HEX64.test(core.sha256) && typeof v.engine === "string" && HEX64.test(v.engine);
    return whole ? { floor: v.floor, core, engine: v.engine as string } : { floor: v.floor, core: null, engine: null };
  } catch { return null; }
}

/** Land the taken floor on a daemon-document draft. Call INSIDE a `handle.change()` callback; the same floor writes nothing. */
export function writeCanonTaken(draft: LarDoc, taken: CanonTaken): boolean {
  if (!HEX64.test(taken.floor)) throw new Error("canon-taken refused: floor-unreadable");
  const text = JSON.stringify({ kind: CANON_TAKEN_KIND, floor: taken.floor, core: taken.core, engine: taken.engine });
  if (tiddlerText(ownEntry(draft.tiddlers, CANON_TAKEN_TITLE)) === text) return false;
  draft.tiddlers[CANON_TAKEN_TITLE] = storedLarRecord(CANON_TAKEN_TITLE, { text }, CANON_TAKEN_KIND);
  return true;
}

/** The engine a seed names for its own floor, as a taken record keeps it: the core entry and the engine witness; nulls where the seed names none. */
export function seedEngineOf(seed: ServingSeed | null | undefined): Pick<CanonTaken, "core" | "engine"> {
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
}

/** The standing canon: what mounts, its engine, and the offered floor where it differs from the mounted one. Pure. */
export function canonStandingOf(args: { readonly mounted: string | null; readonly engine: string | null; readonly offered: string | null; readonly heard?: string | null }): CanonStanding {
  return { floor: args.mounted, engine: args.engine, waiting: args.offered !== null && args.offered !== args.mounted ? args.offered : null, peer: args.heard ?? args.offered ?? null };
}

/** What a person's take answers: the floor recorded for the next boot, or the refusal that names why nothing moved. */
export type CanonTakeOutcome =
  | { readonly ok: true; readonly floor: string; readonly moved: boolean; readonly takes: "the next boot mounts it" }
  | { readonly ok: false; readonly refusal: "canon-none-waiting" | "canon-state-unread"; readonly detail: string };

/**
 * THE ACT: record the floor that waits as taken, with the engine its seed names. `home` names the place's daemon document (null
 * where the boot found none). It mounts nothing now: this boot keeps the engine and canon it stands on, and the next boot reads
 * the record (`took`, then `over`).
 */
export function takeOfferedCanon(follow: Pick<BrowserSeedFollow, "offer">, home: { change(fn: (draft: LarDoc) => void): void } | null): CanonTakeOutcome {
  const offer = follow.offer();
  if (offer === null) return { ok: false, refusal: "canon-none-waiting", detail: "no floor waits: the seeding peer offers the floor this boot stands on, or its files do not rest whole here" };
  if (!home) return { ok: false, refusal: "canon-state-unread", detail: "the place's daemon document does not read, so the take has nowhere to rest" };
  let moved = false;
  home.change((draft) => { moved = writeCanonTaken(draft, offer); });
  return { ok: true, floor: offer.floor, moved, takes: "the next boot mounts it" };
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
  offer(): CanonTaken | null;
  /** The floor a person took, which this boot mounts where no accept decides; null where none rests. */
  taken(): string | null;
  /** The floor one recipe mounts: its accept where one decides (`picked`), else the taken floor, else null (the record's). */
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
  const takenSeed = (): ServingSeed | null => taken?.core && taken.engine
    ? { blobs: { [ENGINE_CORE_ID]: taken.core }, tiddlers: { [GENESIS_CID_ENGINE_TIDDLER]: { tiddler: { title: GENESIS_CID_ENGINE_TIDDLER, cid: taken.engine } } } } as unknown as ServingSeed
    : null;
  return {
    took(next) { taken = next !== null && HEX64.test(next.floor) ? next : null; verdict(); },
    stands(recordFloor) { record = { floor: recordFloor }; verdict(); },
    offered,
    heard: () => record === null ? null : seedFloorCidOf(seed),
    offer() { const floor = offered(); return floor === null ? null : { floor, ...seedEngineOf(seed) }; },
    taken: () => taken?.floor ?? null,
    over: (picked) => picked ?? taken?.floor ?? null,
    servingSeed: () => ({
      get blobs() { return (takenSeed() ?? seed ?? undefined)?.blobs; },
      get tiddlers() { return (takenSeed() ?? seed ?? undefined)?.tiddlers; },
    }) as unknown as ServingSeed,
  };
}
