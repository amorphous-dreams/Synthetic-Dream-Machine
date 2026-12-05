/**
 * affordance-pack — the reader every surface that answers before (or without) a vessel holds over the baked affordance pack.
 *
 * `scripts/build-affordance-pack.ts` renders every canon affordance carrier through the skin templates in a vessel-less
 * engine and writes ONE content-addressed file, `affordance-pack.json`, beside this package's `package.json`. The CLI's
 * `helpLines(door)` and its top-level index read it synchronously; the MCP seat reads the same file at seat build.
 *
 * THE PACK STANDS AS THE SLEEPING VESSEL'S FLOOR. It holds canon as baked; a standing vessel reads routes, loops and cures
 * from its live stack (`routesOf` and `carrierOf` in `affordance-read.ts`), where a carrier a working layer seats above canon
 * answers in canon's place. Where the stack answers nothing (a vessel asleep, a wiki that holds no carrier), the pack answers,
 * and its receipt names it (`floorReceipt`: `bag/pack base/<hash>`), so every answer names the carrier that answered.
 *
 * PURE DATA. The pack loads once, through `require` of the JSON (no `node:fs`, no environment read); a missing or unreadable
 * pack reads as an EMPTY pack, so every door reads its registry help rather than throwing at import, and witness W3 reads
 * the gap red with its cure.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/affordance
 */
import { createRequire } from "node:module";

export interface AffordancePackCarrier {
  /** The carrier's own title (its bearing, where canon rests it, `lar:///<address>`); the pack keys it by address. */
  readonly title: string;
  readonly bcc: string | null;
  readonly role: string;
  readonly renders: Readonly<Record<string, Readonly<Record<string, readonly string[]>>>>;
  /** The mcp skin's parameter descriptions, keyed by the mcp spelling. */
  readonly params: Readonly<Record<string, string>>;
  /** Per surface the carrier skins: the argument spellings its door takes. */
  readonly takes: Readonly<Record<string, readonly string[]>>;
  /** Per surface the carrier skins: each spelling in `takes` with its stated kind, `switch` or the value shape its `takes/` names. */
  readonly kinds?: Readonly<Record<string, Readonly<Record<string, string>>>>;
  /** Per surface the carrier skins: every example and every cure, runnable. */
  readonly calls: Readonly<Record<string, readonly string[]>>;
  /**
   * The act shape a carrier's `#/loop` calls, resolved at bake to the `has` rows of the law slot it names (absent where the
   * carrier declares none): the floor a vessel reads where its own stack answers no loop rows.
   */
  readonly loop?: readonly string[];
}

/** One library shelf the bake read: its index record's title and the method that record declares (`three-coins`). */
export interface AffordancePackShelf {
  readonly title: string;
  readonly method: string;
}

export interface AffordancePackDoor {
  readonly addresses: readonly string[];
  readonly brief: string;
  readonly help: readonly string[];
}

export interface AffordancePack {
  readonly title: string;
  readonly hash: string;
  readonly carriers: Readonly<Record<string, AffordancePackCarrier>>;
  readonly routes: Readonly<Record<string, Readonly<Record<string, string>>>>;
  readonly doors: Readonly<Record<string, AffordancePackDoor>>;
  readonly index: Readonly<Record<string, readonly string[]>>;
  /** Per oracle kind (`e-jing`, `doa`): the shelf `library/oracles/<kind>/` whose index declares a method. */
  readonly shelves?: Readonly<Record<string, AffordancePackShelf>>;
  /**
   * Per title: the text of every record a call reads off a baked carrier (its root, each slot, every shared slot those call by
   * `kahea`), the floor rung the daemon `call` reads where the live stack holds no carrier for a spelling or address.
   */
  readonly records?: Readonly<Record<string, string>>;
  /** Iris-Sprite's templates by slot (`answer`, `refusal`): the floor a sleeping vessel's answers render through. */
  readonly voice?: Readonly<Record<string, string>>;
}

const EMPTY: AffordancePack = Object.freeze({ title: "", hash: "", carriers: {}, routes: {}, doors: {}, index: {} });

let loaded: AffordancePack | null = null;

/** The pack this binary baked (`../affordance-pack.json` from `src/` and from `dist/` alike); empty where none stands. */
export function affordancePack(): AffordancePack {
  if (loaded !== null) return loaded;
  try {
    loaded = createRequire(import.meta.url)("../affordance-pack.json") as AffordancePack;
  } catch {
    loaded = EMPTY;
  }
  return loaded;
}

/** Seat a pack for a test (a fixture bake); `null` restores the baked one. */
export function seatAffordancePack(pack: AffordancePack | null): void {
  loaded = pack;
}

/** The pack's hash, cut to twelve hex: the `source: pack@<hash12>` a render names. */
export function packHash12(pack: AffordancePack = affordancePack()): string {
  return pack.hash.replace(/^sha256-/, "").slice(0, 12);
}

/** The receipt the pack's floor hands where it answers in the stack's place: the canon carrier's title, `bag/pack`, the pack's hash. */
export function floorReceipt(address: string, slot = "", pack: AffordancePack = affordancePack()): { carrier: string; bag: "pack"; base: string } | undefined {
  const carrier = pack.carriers[address];
  return carrier === undefined ? undefined : { carrier: `${carrier.title}${slot}`, bag: "pack", base: pack.hash };
}

/** A CLI door the pack flips (every affordance it skins holds a carrier), or undefined where the door reads the help registry. */
export function packDoor(door: string, pack: AffordancePack = affordancePack()): AffordancePackDoor | undefined {
  return Object.prototype.hasOwnProperty.call(pack.doors, door) ? pack.doors[door] : undefined;
}

/** Every CLI door the pack flips, sorted. */
export function packDoors(pack: AffordancePack = affordancePack()): string[] {
  return Object.keys(pack.doors).sort();
}

/** The address a surface's spelling routes to (`cli` `oracle cast`, `mcp` `oracle_cast`), or undefined. */
export function packRoute(surface: string, spelling: string, pack: AffordancePack = affordancePack()): string | undefined {
  return pack.routes[surface]?.[spelling];
}

/** One carrier's render on one surface at one depth (`line`, `whole`, or a slot `#/takes`); undefined where the pack holds none. */
export function packRender(address: string, surface: string, depth: string, pack: AffordancePack = affordancePack()): readonly string[] | undefined {
  return pack.carriers[address]?.renders[surface]?.[depth];
}

/** One carrier's role line, trimmed; empty where the pack holds no such carrier. */
export function packRole(address: string, pack: AffordancePack = affordancePack()): string {
  return pack.carriers[address]?.role.trim() ?? "";
}

/** Whether the pack holds a carrier at this address. */
export function packHolds(address: string, pack: AffordancePack = affordancePack()): boolean {
  return Object.prototype.hasOwnProperty.call(pack.carriers, address);
}

/** The MCP skin of one tool: its description and each parameter's, from the carrier the tool's name routes to. */
export function packTool(tool: string, pack: AffordancePack = affordancePack()): { description: string; params: Readonly<Record<string, string>> } | undefined {
  const address = packRoute("mcp", tool, pack);
  const carrier = address === undefined ? undefined : pack.carriers[address];
  if (carrier === undefined) return undefined;
  return { description: (carrier.renders["mcp"]?.["whole"] ?? []).join("\n"), params: carrier.params };
}

/**
 * THE COMPASS, READ FROM THE TITLE ALONE (the TW5 functions `lar.bearing`, `lar.ha`, `lar.ka` and `lar.ba` in
 * lar:///ha.ka.ba/lares/api/filters, which the API root runs; `tests/api-compass.test.ts` welds the two readings). A title's
 * bearing stands as its root's three dot-joined terms; a root of any other count bears nothing.
 */
export function larBearing(title: string): string | null {
  if (!title.startsWith("lar:///")) return null;
  const root = title.slice("lar:///".length).split("/")[0]!.split("#")[0]!;
  return root.split(".").length === 3 ? root : null;
}

/** The three terms of a title's bearing: heading (Ha), angle (Ka), dynamic (Ba); null where the title bears none. */
export function larCompass(title: string): { readonly ha: string; readonly ka: string; readonly ba: string } | null {
  const bearing = larBearing(title);
  if (bearing === null) return null;
  const [ha, ka, ba] = bearing.split(".") as [string, string, string];
  return { ha, ka, ba };
}

/** The axes the API root facets by. */
export type CompassAxis = "ha" | "ka" | "ba";

/**
 * Every act the pack holds (each carrier wearing the API tag at the bake), faceted by one compass axis: facet term to the
 * addresses under it, both sorted. The CLI's `lares help` and the MCP seat's menu draw their act lists from this one reading.
 */
export function packCompass(axis: CompassAxis = "ha", pack: AffordancePack = affordancePack()): Map<string, string[]> {
  const facets = new Map<string, string[]>();
  for (const address of Object.keys(pack.carriers).sort()) {
    const term = larCompass(address)?.[axis];
    if (term === undefined) continue;
    const held = facets.get(term);
    if (held === undefined) facets.set(term, [address]); else held.push(address);
  }
  return new Map([...facets.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}
