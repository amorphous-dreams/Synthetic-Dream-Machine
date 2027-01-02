/**
 * oracle-cast-verb — the `oracle-cast` verb every vessel answers (`lar:///library.oracle.speaks`): one consult of an oracle
 * whose corpus rests on a library shelf, written as one tiddler.
 *
 *   args { recipe | bag, at: string, jing?: string, caster?: string, asking?: string, uncertain?: string,
 *          ground?: string[] | string, nonce?: string, fresh?: true, seed?: string, coins?: number[] | string }
 *   → { band, intent, replayed, decision, created, title, bag, hash, by (the shelf reached), method, cast, text, readings, asOf, uncertain,
 *       ground, slots, next, note }
 *
 * THE KIND RIDES AS DATA. `jing` names family/shelf/layout (`oracle/e-jing/hexagram`, the default; `oracle/die/d6`), reaching a shelf
 * (`library/oracles/<kind>/`: the `die` shelf reaches the directory its layout names), and the shelf's index record
 * declares its `method`; the verb runs the methods it knows (`RUN_METHODS`: `three-coins`, `die`), and a kind no shelf declares,
 * or a method the verb runs not yet, refuses by name (`oracle-shelf-unknown`, `oracle-method-unrun`) with the shelves that
 * stand. A new oracle joins as a shelf, never a new address or a new verb.
 *
 * THE LIBRARY WIKI HOLDS THE SHELVES (`ORACLE_LIBRARY_RECIPE`). The library realm's carriers pour into the library wiki's canon
 * bag, which no face recipe stacks; the verb reads each shelf's index and every reading through `recipe: library`, and lands
 * the cast in the caller's own container. The record's slots point at the library's titles, so the readings render where the
 * library wiki composes them; the answer carries each reading's words inline.
 *
 * THE CAST LANDS AS A RECORD OF THE ASK AND THE THROW (`api/pono/oracle-record`). The verb reads the slots from the carrier that
 * answers `lar:///library.oracle.speaks` over the caller's stack: its `#/record` calls the procedure's own `#/record` (or carries
 * entries inline), whose entries name each slot, its order and what the house fills there. THE STACK FIRST,
 * THE PACK THE FLOOR: the target's own stack answers (a carrier a working layer seats above canon, at the seat or the bare
 * root, shapes the act in canon's place), then the affordance pack this binary baked from the canon tree (the carrier's
 * resolved `record` entries), so a house that holds no carrier still casts; the cast lands in the target as before, and its
 * answer names the carrier slot that shaped it (`carrier`, and the has line's `carrier/<title> bag/<bag> base/<hash>`).
 * The ask's `ground` pointers and `uncertain`
 * words fill the first slots, the throw and every reading (each source credited) fill the next; a slot the ask left empty
 * stays out. The carrier lands once through the tiddler door's put (`create`), which splits a family's text into its slots.
 * No slot name lives in this file; where the stack and the pack both answer no record entries, the cast refuses `oracle-record-unread`. A replay answers the uncertainty and
 * the pointers the record kept at the first throw, and never rewrites them.
 *
 * THE DOOR ANSWERS ON A BAND (`@lararium/mesh` door-band): `answered` carries the cast inline; `asks` names the hand
 * that gives a fresh throw or a seed; a refusal (`void`) crosses as a named `VerbRefusal`.
 *
 * ONE ASKING, ONE THROW (idempotent per asking, the default). The asking's id hashes who asks (`bookedAsker`: the hand
 * and presenter the vessel's door booked, never the caller's `caster`, which rides as annotation alone), the asking's
 * words normalized (`normalizeAsking`: case, spacing, Unicode form and trailing punctuation never re-roll), the nonce
 * the caller minted at the word, the seed and any typed coins (`askingId`), and its cast lands under a title that id
 * names. A second ask of the same asking (a retry after a lost answer, or the same words again) finds that cast
 * standing and answers it, `replayed`, with no new draw: a retried cast never commits twice.
 *
 * NAME THE QUERY BEFORE THE CAST. A seat's bare cast (no asking, nonce or seed) answers `asks`, its cure naming
 * `asking='<the fork>'`, so a seat never re-rolls by asking nothing. A person's bare cast mints its own nonce.
 *
 * THE PERSON'S HAND opens the second mode: `fresh` (a new nonce minted at the word, so the same words throw again) and
 * `seed` (the coins draw from a door seeded by the person's words). A seat asks either, or names a nonce of its own, and the door answers `asks`,
 * naming the line a person runs; nothing moves. A LOW-ENTROPY SEED READS BACK: the record names the seed by a 16-hex
 * digest and the asking by a 16-hex id, so a short or common seed can be guessed from them; choose a strong one.
 *
 * ONE DOOR FOR CHANCE. A draw takes the platform's entropy door (`crypto.getRandomValues`), or the seeded door; six
 * typed `coins` (bottom line first) stand as the operator's own throw, named `operator:three-coins`. THE CLOCK SEAM
 * stays with the caller: `at` names the time of the cast as testimony, a call naming none refuses
 * (`oracle-cast-untimed`), and the time never names the cast.
 *
 * The answer carries the readings the library shelves hold for the hexagrams cast (`oracles/doa`, `oracles/e-jing`), labelled
 * `asOf` the digest of the readings read, and names the ones the shelves hold none of. ONE ROAD FOR EVERY BODY, vessel standing or
 * sleeping: the library wiki answers the shelf's INDEX (`lar:///ha.ka.ba/lares/library/oracles/<kind>`, its line naming the body's cid),
 * and the island's `resolveByCid` answers the BYTES, which the vessel serves from the library realm's git head at the commit the
 * line pins (`readLibraryBlob` -> `readGitBlobAt`, the reader the sleeping CLI cast calls too). The verb re-hashes them against
 * the cid before a word reads; the wiki's own reading records stand as the render view, never the source of the answer.
 * The throw stands and the reading stays open.
 */

import { placeParams } from "./modules/call.js";
import { VerbRefusal, isVerbRefusal } from "@lararium/mesh/verb-refusal";
import { canonicalJsonBytes, hex, sha256HexBytesSync } from "@lararium/mesh/crypto";
import type { DoorBand } from "@lararium/mesh/door-band";
import {
  DEFAULT_JING, DIE_METHOD, ORACLE_SPREAD_PARAM, jingLayoutFault, parseJing, ORACLE_LIBRARY_RECIPE, ORACLE_SHELF_PREFIX, ORACLE_THROW_STANDS, RUN_METHODS, askingCastTitle, askingId, castDie, drawDie, castFromCoins, castFromDie, castFromLines,
  castReadingTitles, castRecord, castText, castThreeCoins, oracleShelfKind, oracleShelfTitle, parseCoins, type Cast, type LineValue,
} from "@lararium/mesh/oracle-cast";
import { PLATFORM_ENTROPY, seededEntropy } from "@lararium/mesh/entropy-door";
import {
  RECORD_SLOT, ORACLE_AFFORDANCE, ORACLE_CARRIER, castMemeBody, castMeta, fillRecord, kaheaTarget, recordOfRungs, type CarrierReceipt, type CastReading, type RecordRead, type RecordRung,
} from "@lararium/mesh/oracle-record";
import { frameCarrier } from "@lararium/memetic-frame";
import { libraryIndexTitle, readShelfIndex, type ShelfIndexLine } from "@lararium/mesh/library-tier";
import { deserializeCarrier } from "./deserializer.js";
import { wikiTitle } from "@lararium/mesh/wiki-title";
import { calledIn, canonFromTheHerm, makeTiddlerGetReactor, makeTiddlerPutReactor, type TiddlerVerbOptions } from "./tiddler-verbs.js";
import type { VerbContext, VerbReactor } from "./verb-dispatcher.js";
import { hasLine, param } from "./has-line.js";
import type { CallSeat } from "./modules/call.js";

/** The caster a call names none for: the seat that placed it. */
const DEFAULT_CASTER = "lares";

function coinsOf(raw: unknown): readonly LineValue[] | null {
  if (raw === undefined || raw === null) return null;
  let values: readonly unknown[];
  if (Array.isArray(raw)) values = raw;
  else if (typeof raw === "string") {
    const read = parseCoins(raw);
    if (read === null) throw new VerbRefusal("oracle-cast-coins", `oracle-cast-coins: \`coins\` names six line values of 6, 7, 8 or 9, bottom line first ("7,8,9,6,7,7"); got "${raw}"`);
    values = read;
  } else throw new VerbRefusal("oracle-cast-coins", "oracle-cast-coins: `coins` names six line values, a list or a line of text");
  try {
    return castFromCoins(values, { caster: "-", at: "-" }).lines;
  } catch (fault) {
    throw new VerbRefusal("oracle-cast-coins", `oracle-cast-coins: ${fault instanceof Error ? fault.message : String(fault)}`);
  }
}

const wordArg = (raw: unknown): string => (typeof raw === "string" ? raw.trim() : "");

/** The context pointers an ask carries: a list, or one line split on whitespace (a pointer holds no space). */
function pointersArg(raw: unknown): string[] {
  const items = Array.isArray(raw) ? raw : typeof raw === "string" ? raw.split(/\s+/u) : [];
  return items.filter((p): p is string => typeof p === "string").map((p) => p.trim()).filter((p) => p !== "");
}

/** A nonce minted through the platform's entropy door, for a bare cast that named none. */
function mintNonce(): string {
  return hex(PLATFORM_ENTROPY.fill(new Uint8Array(16)));
}

/**
 * The reader every shelf read rides: the library wiki's own island where one answers (`wikis.get`). A read by this door's own get
 * composed a second library engine on the daemon's one thread, and every other verb waited it out (about 18 s, 2026-12-24).
 */
const shelfReader = (opts: TiddlerVerbOptions, get: VerbReactor): VerbReactor => opts.wikis?.get ?? get;
/** The container every shelf read names: the library wiki, whatever wiki the cast lands in. */
const LIBRARY: Readonly<Record<string, unknown>> = Object.freeze({ recipe: ORACLE_LIBRARY_RECIPE });

/** The container the call names, carried to each door call unchanged. */
function containerOf(args: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of ["recipe", "bag", "realm"]) if (args[key] !== undefined) out[key] = args[key];
  return out;
}

/** A standing cast's record read back as its cast; null where the record reads otherwise. */
function standingCast(fields: Readonly<Record<string, string>>): Cast | null {
  if (fields["method"] === DIE_METHOD) {
    const caster = String(fields["caster"] ?? "").trim();
    const at = String(fields["cast-at"] ?? "").trim();
    const by = String(fields["by"] ?? "").trim();
    const face = Number(fields["face"]);
    const sides = Number(fields["sides"]);
    if (caster === "" || at === "" || by === "" || !Number.isInteger(face) || !Number.isInteger(sides)) return null;
    return castFromDie(face, sides, String(fields["entropy"] ?? ""), { caster, at }, by);
  }
  const lines = parseCoins(String(fields["lines"] ?? ""));
  const caster = String(fields["caster"] ?? "").trim();
  const at = String(fields["cast-at"] ?? "").trim();
  if (lines === null || caster === "" || at === "") return null;
  return castFromLines(lines, String(fields["entropy"] ?? ""), { caster, at });
}

/** Who asks, as the vessel's door booked it: the hand (`seat`, `cli`, `tab`) and the presenter, never a caller's word. */
export function bookedAsker(ctx: Pick<VerbContext, "asker" | "presenter" | "worn">): string {
  return `${ctx.asker ?? "unbooked"}:${ctx.worn?.presenter ?? ctx.presenter ?? ""}`;
}

/** The line a person runs to give what the seat asked: the asking's own words, with the hand's flag. */
function handLine(args: Readonly<Record<string, unknown>>, asking: string, mode: "fresh" | "seed" | "coins"): string {
  const named = wordArg(args[ORACLE_SPREAD_PARAM]);
  const by = named !== "" && named !== DEFAULT_JING ? ` ${ORACLE_SPREAD_PARAM}=${named}` : "";
  const words = `${by}${asking !== "" ? ` asking=${JSON.stringify(asking)}` : ""}`;
  const hand = mode === "fresh" ? "fresh=true" : mode === "seed" ? "seed=<your words>" : "coins=<the six values you threw>";
  return `lares oracle cast${containerFlag(args)}${words} ${hand}`;
}

/** The container a cast line repeats, with its leading space: the one layer the caller named, or nothing: a cast lands in the caller's own wiki. */
function containerFlag(args: Readonly<Record<string, unknown>>): string {
  return typeof args["bag"] === "string" ? ` bag=${args["bag"]}` : "";
}
const recipeOf = (args: Readonly<Record<string, unknown>>): string => (typeof args["recipe"] === "string" ? args["recipe"] : "default");

/** A title and its container as a read line spells them: the address names the wiki, and a bag rides beside it. */
function titleIn(args: Readonly<Record<string, unknown>>, title: string): string {
  return `${calledIn(recipeOf(args), title)}${typeof args["bag"] === "string" ? ` bag=${args["bag"]}` : ""}`;
}

/** The container a refusal names in words: the one layer the caller named, or the wiki. */
function containerWords(args: Readonly<Record<string, unknown>>): string {
  return typeof args["bag"] === "string" ? `the bag ${args["bag"]}` : `the wiki ${recipeOf(args)}`;
}

/**
 * What the baked affordance pack carries for the consult: the carrier's resolved record entries, each shelf's method, and the
 * floor's names (the canon carrier's title and the pack's hash) its receipt hands back.
 */
export interface PackedConsult {
  readonly record: readonly string[];
  readonly shelves: Readonly<Record<string, { readonly title: string; readonly method: string }>>;
  readonly carrier?: string;
  readonly hash?: string;
}

/** Options past the tiddler door's own: where the baked pack's consult entries come from (a test seats its own). */
export interface OracleConsultOptions {
  readonly packed?: () => Promise<PackedConsult | null>;
  /** The record doors a cast reads and lands by, where the wiki of the face that asks runs in an island of its own; absent, this engine's own. */
  readonly doors?: { readonly get: VerbReactor; readonly put: VerbReactor };
}

/** A door read that a wiki out of reach answers as nothing: the next source of canon then answers. */
async function quietly<T>(read: () => Promise<T>, none: T): Promise<T> {
  try { return await read(); } catch (fault) {
    if (isVerbRefusal(fault)) return none;
    throw fault;
  }
}

/**
 * The act slots, read from the carrier the caller's stack seats for the consult: the get of the bare address reads the carrier
 * that answers over the target's view (`carrierOf`: the bare-root record, the topmost layer answering), its `#/record` through the `kahea` it carries to the slot of the law that owns the procedure (or its own
 * entries, where it carries them inline). The baked pack stands as the floor. The rung that answered hands its receipt. Where
 * neither answers, the cast refuses: no act record lands unshaped.
 */
async function readRecord(get: VerbReactor, container: Record<string, unknown>, ctx: VerbContext, packed: () => Promise<PackedConsult | null>): Promise<RecordRead> {
  const slotRead = (title: string, slot: string): Promise<{ text: string; receipt: CarrierReceipt } | null> => quietly(async () => {
    const out = await get({ ...container, title, slot }, ctx);
    const held = out["tiddler"] as { fields: Record<string, string>; bag?: string | null; hash?: string } | null;
    if (!held) return null;
    return { text: String(held.fields["text"] ?? ""), receipt: { carrier: String(out["title"] ?? `${title}${slot}`), ...(held.bag ? { bag: held.bag } : {}), base: String(held.hash ?? "") } };
  }, null);
  const rungs: RecordRung[] = [];
  const carried = await slotRead(ORACLE_AFFORDANCE, RECORD_SLOT);
  const called = carried ? kaheaTarget(carried.text) : null;
  if (carried) {
    const law = called ? await slotRead(called.uri, called.slot ?? RECORD_SLOT) : null;
    rungs.push({ text: called ? law?.text ?? "" : carried.text, receipt: carried.receipt });
  }
  const floor = await packed();
  if (floor) rungs.push({ text: floor.record.join("\n"), receipt: { carrier: `${floor.carrier ?? ORACLE_CARRIER}${RECORD_SLOT}`, base: floor.hash ?? "" } });
  const read = recordOfRungs(rungs);
  if (read) return read;
  throw new VerbRefusal("oracle-record-unread", `oracle-record-unread: neither ${containerWords(container)} nor the baked affordance pack answers loop entries for ${ORACLE_AFFORDANCE}${RECORD_SLOT}${called ? ` (its carrier calls ${called.uri}${called.slot ?? RECORD_SLOT})` : ""}, so no act record lands; read it with \`lares get ${titleIn(container, ORACLE_AFFORDANCE)} slot='${RECORD_SLOT}' aperture=arc\`, then seat a carrier whose #/record names act slots (or ingest the canon), or re-bake the pack (\`pnpm --filter @lararium/tw5 build\`)`);
}

/**
 * The shelf a consult names, and the method its index record declares: the library wiki (its stack, the realm's canon bag
 * among it, the topmost answering), then the baked pack, the floor, the first that declares a method answering. A kind no source declares refuses `oracle-shelf-unknown`, a method the
 * verb runs not yet `oracle-method-unrun`, each naming the shelves that stand.
 */
async function readShelf(jing: string, library: VerbReactor, ctx: VerbContext, packed: () => Promise<PackedConsult | null>): Promise<{ kind: string; title: string; method: string; sides: number }> {
  const shelves = (await packed())?.shelves ?? {};
  const kinds = Object.keys(shelves).sort();
  const standing = kinds.length > 0
    ? `the shelves that stand: ${kinds.map((k) => `${k} (${shelves[k]!.method})`).join(" · ")}`
    : `list the shelves with \`lares get title=${wikiTitle(ORACLE_LIBRARY_RECIPE)} filter='[prefix[lar:///ha.ka.ba/lares/library/oracles/]suffix[/index]]'\``;
  const cure = `consult a shelf that stands (\`lares oracle cast ${ORACLE_SPREAD_PARAM}=${DEFAULT_JING}\`); ${standing}`;
  const read = parseJing(jing);
  if (read === null) throw new VerbRefusal("oracle-jing-malformed", `oracle-jing-malformed: \`${ORACLE_SPREAD_PARAM}\` names family/shelf/layout, three lower-case words joined by hyphens under the family oracle (${DEFAULT_JING}); got "${jing}"; ${cure}`);
  const kind = read.kind;
  const title = oracleShelfTitle(kind);
  // THE LIBRARY, THEN THE FLOOR: the library wiki's stack composes the realm's canon bag beneath its working layers, and the
  // pack answers where the library holds no shelf (or this face reaches no library wiki).
  let sides = 0;
  let method = await quietly(async () => {
    const held = (await library({ ...LIBRARY, title, fields: ["method", "sides"] }, ctx))["tiddler"] as { fields: Record<string, string> } | null;
    sides = Number(held?.fields["sides"] ?? 0);
    return String(held?.fields["method"] ?? "").trim();
  }, "");
  if (method === "") method = String(shelves[kind]?.method ?? "").trim();
  if (method === "") throw new VerbRefusal("oracle-shelf-unknown", `oracle-shelf-unknown: no shelf ${title} declares its method, in the library wiki or the baked pack; ${cure}`);
  if (!RUN_METHODS.includes(method)) {
    throw new VerbRefusal("oracle-method-unrun", `oracle-method-unrun: the ${kind} shelf declares method \`${method}\`, which this verb runs not yet (it runs ${RUN_METHODS.join(", ")}); ${cure}`);
  }
  if (method === DIE_METHOD && (!Number.isInteger(sides) || sides < 1)) {
    throw new VerbRefusal("oracle-shelf-sides", `oracle-shelf-sides: the ${kind} shelf declares method \`die\` and names no sides; its index ${title} carries \`sides\`, a whole number of 1 or more`);
  }
  const fault = jingLayoutFault(method, sides, read.layout);
  if (fault !== null) throw new VerbRefusal("oracle-jing-layout", `oracle-jing-layout: the ${kind} shelf's ${fault}; ${cure}`);
  return { kind, title, method, sides };
}

/** The consult's seat in the call registry (comms-ux-enacts landing 4): its address answers through `oracle-cast`. */
export const ORACLE_CALL_SEATS: Readonly<Record<string, CallSeat>> = Object.freeze({ [ORACLE_AFFORDANCE]: { verb: "oracle-cast" } });

/**
 * THE PURE DRAW: a die shelf's face and its door's source, writing nothing and keeping no asking (a hearing at the start of a
 * turn calls this alone). It reads the shelf the same way a recorded cast does (`readShelf`: the library wiki, then the pack),
 * so the shelf's `sides` rule both; a shelf that declares another method refuses `oracle-method-unrun`.
 */
export function makeDieDraw(opts: TiddlerVerbOptions, consult: OracleConsultOptions = {}): (jing: string, ctx: VerbContext) => Promise<{ by: string; face: number; sides: number; entropy: string }> {
  const library = shelfReader(opts, makeTiddlerGetReactor(opts));
  const packed = consult.packed ?? ((): Promise<PackedConsult | null> => Promise.resolve(null));
  return async (jing, ctx) => {
    const shelf = await readShelf(jing, library, ctx, packed);
    if (shelf.method !== DIE_METHOD) throw new VerbRefusal("oracle-method-unrun", `oracle-method-unrun: the ${shelf.kind} shelf declares method \`${shelf.method}\`, not \`${DIE_METHOD}\`; a pure draw throws a die shelf`);
    return { by: shelf.kind, ...drawDie(PLATFORM_ENTROPY, shelf.sides) };
  };
}

export function makeOracleCastReactor(opts: TiddlerVerbOptions, consult: OracleConsultOptions = {}): VerbReactor {
  const put = consult.doors?.put ?? makeTiddlerPutReactor(opts);
  const get = consult.doors?.get ?? makeTiddlerGetReactor(opts);
  const library = shelfReader(opts, get);
  // The record's shape rests in canon: the caster's own wiki answers first, then the herm.
  const canon = canonFromTheHerm(library);
  const packed = consult.packed ?? ((): Promise<PackedConsult | null> => Promise.resolve(null));
  return async (args, ctx) => {
    const at = wordArg(args["at"]);
    if (at === "") throw new VerbRefusal("oracle-cast-untimed", "oracle-cast-untimed: name `at`, the time of the cast; the verb reads no clock");
    if (args["by"] !== undefined) throw new VerbRefusal("oracle-by-retired", `oracle-by-retired: \`by\` has gone; name the throw as \`${ORACLE_SPREAD_PARAM}=family/shelf/layout\` (${DEFAULT_JING}, oracle/die/d6)`);
    const jing = wordArg(args[ORACLE_SPREAD_PARAM]) || DEFAULT_JING;
    const caster = wordArg(args["caster"]) || DEFAULT_CASTER;
    const coins = coinsOf(args["coins"]);
    const asking = wordArg(args["asking"]);
    const uncertainAsked = wordArg(args["uncertain"]);
    const groundAsked = pointersArg(args["ground"]);
    const seed = wordArg(args["seed"]);
    const fresh = args["fresh"] === true;
    let nonce = wordArg(args["nonce"]);
    if (fresh && nonce === "") throw new VerbRefusal("oracle-cast-fresh-unminted", "oracle-cast-fresh-unminted: a fresh throw carries the nonce its caller minted at the word; run `lares oracle cast fresh=true`, which mints one");
    // THE PERSON'S HAND: a seat never re-throws an asking or seeds the coins; it asks, and nothing moves.
    // A seat's own nonce re-throws as surely as `fresh`, so it meets the same hand.
    // A SEAT NEVER PICKS THE FIGURE: typed coins name `operator:three-coins`, a person's own throw, so a seat's coins meet the
    // same hand as its fresh, seed and nonce (oracle-joints finding 1; the carrier's #/gate testimony rests on this check).
    if ((fresh || seed !== "" || nonce !== "" || coins !== null) && ctx.asker === "seat") {
      const mode = coins !== null ? "coins" : seed !== "" && !fresh ? "seed" : "fresh";
      const band: DoorBand = "asks";
      const why = mode === "coins" ? "typed coins name a person's own throw; a seat never picks the figure" : `a ${mode === "fresh" ? "fresh throw" : "seeded throw"} rides a person's hand; a seat's asking stands on its one throw`;
      return {
        band, decision: "asks",
        asks: { who: "a person's hand", answer: handLine(args, asking, mode), why },
        note: ORACLE_THROW_STANDS,
      };
    }
    if (asking === "" && nonce === "" && seed === "") {
      if (ctx.asker === "seat") {
        const band: DoorBand = "asks";
        return {
          band, decision: "asks",
          asks: { who: "the seat itself", answer: `lares oracle cast${containerFlag(args)} uncertain='<what you hold>' asking='<the fork>'`, why: "name your query before the cast; a seat's throw stands on its asking" },
          note: ORACLE_THROW_STANDS,
        };
      }
      nonce = mintNonce();
    }
    const container = containerOf(args);
    // THE SHELF ANSWERS FIRST: a kind no shelf declares, or a method the verb runs not yet, refuses before any coin draws.
    const shelf = await readShelf(jing, library, ctx, packed);
    if (shelf.method === DIE_METHOD && coins !== null) throw new VerbRefusal("oracle-cast-coins", `oracle-cast-coins: the ${shelf.kind} shelf throws a die, which takes no typed coins; name \`seed=\` for a person's own words`);
    const intent = askingId({ asker: bookedAsker(ctx), asking, nonce, seed, ...(coins ? { coins } : {}), by: shelf.kind });
    const title = askingCastTitle(intent);

    // WHAT THE RECORD KEPT: a replay answers the uncertainty and the pointers of the first throw, never the replay's own words.
    let kept: { uncertain: string; ground: string[] } = { uncertain: "", ground: [] };
    const readStanding = async (): Promise<Cast | null> => {
      const held = (await get({ ...container, title }, ctx))["tiddler"] as { fields: Record<string, string> } | null;
      if (held) kept = { uncertain: String(held.fields["uncertain"] ?? "").trim(), ground: pointersArg(held.fields["ground"]) };
      return held ? standingCast(held.fields) : null;
    };

    // THE SHELF INDEX, read once per kind per call through the library wiki: a wiki out of reach reads as a shelf with no lines.
    const indexes = new Map<string, Promise<readonly ShelfIndexLine[]>>();
    const shelfLines = (source: string): Promise<readonly ShelfIndexLine[]> => {
      if (!indexes.has(source)) indexes.set(source, quietly(async () => {
        const held = (await library({ ...LIBRARY, title: libraryIndexTitle(oracleShelfKind(source)), fields: ["text"] }, ctx))["tiddler"] as { fields: Record<string, string> } | null;
        return (await readShelfIndex(String(held?.fields["text"] ?? ""), async (cid) => (await opts.resolveByCid?.(cid)) ?? null)).lines;
      }, [] as readonly ShelfIndexLine[]));
      return indexes.get(source)!;
    };
    const readingsOf = async (of: Cast): Promise<Array<Record<string, unknown>>> => {
      const out: Array<Record<string, unknown>> = [];
      for (const reading of castReadingTitles(of)) {
        // THE BODY SERVES BY CID: the index line names it, the island's cas door answers the bytes git holds, and bytes that
        // miss their cid, a line the index lacks, or an island with no cas door each read as a reading the shelf holds none of.
        const rest = reading.slice(ORACLE_SHELF_PREFIX.length);
        const source = rest.slice(0, rest.indexOf("/"));
        const line = (await shelfLines(source)).find((l) => l.name === `${rest.slice(source.length + 1)}.mem`);
        const bytes = line && opts.resolveByCid ? await opts.resolveByCid(line.cid).catch(() => null) : null;
        if (!line || !bytes || sha256HexBytesSync(bytes) !== line.cid) { out.push({ title: reading, absent: true }); continue; }
        const records = deserializeCarrier(new TextDecoder().decode(bytes), { title: reading }).records;
        const root = records.find((r) => r["title"] === reading);
        const slot = records.find((r) => r["title"] === `${reading}#/reading`);
        if (!root) { out.push({ title: reading, absent: true }); continue; }
        const named: Record<string, unknown> = {};
        for (const key of ["caption", "source", "license", "attribution"]) if (root[key] !== undefined) named[key] = String(root[key]);
        out.push({ title: reading, ...named, ...(slot?.["text"] !== undefined ? { text: String(slot["text"]) } : {}) });
      }
      return out;
    };

    let cast = await readStanding();
    let readings: Array<Record<string, unknown>> | null = null;
    let landed: Array<{ slot: string }> = [];
    let receipt: Record<string, unknown> = { decision: "exists", created: false };
    /** The carrier slot that shaped this cast's act record (fork 4); a replay reads no record shape and names none. */
    let shaped: CarrierReceipt | null = null;
    if (cast === null) {
      // The record's shape reads from the stack (the pack the floor) BEFORE any coin draws: where neither answers entries, it refuses, and nothing moves.
      const { slots, receipt: loopReceipt } = await readRecord(canon, container, ctx, packed);
      shaped = loopReceipt;
      const door = seed !== "" ? seededEntropy(seed) : PLATFORM_ENTROPY;
      const drawn = shelf.method === DIE_METHOD ? castDie(door, shelf.sides, { caster, at }, shelf.kind)
        : coins ? castFromCoins(coins, { caster, at }) : castThreeCoins(door, { caster, at });
      readings = await readingsOf(drawn);
      const filled = fillRecord(slots, { ground: groundAsked, uncertain: uncertainAsked, asking, cast: drawn, readings: readings as unknown as CastReading[] });
      const meta = { ...castMeta(drawn, { title, intent, ...(asking !== "" ? { asking } : {}), ...(uncertainAsked !== "" ? { uncertain: uncertainAsked } : {}), ground: groundAsked }), by: shelf.kind };
      const text = frameCarrier({ head: { uri: title }, body: castMemeBody({ title, meta, cast: drawn, slots: filled }) });
      // ALL TIDDLERS: the carrier lands through the one tiddler door, whose put splits a family's text into its slots.
      const placed = await put({ ...container, title, text, create: true }, ctx) as Record<string, unknown>;
      const decision = String(placed["decision"] ?? "");
      if (decision === "conflict") {
        throw new VerbRefusal("oracle-cast-unlanded", `oracle-cast-unlanded: the tiddler door answered conflict for ${title}; nothing moved, and the same asking casts again`);
      }
      const created = decision === "put" && placed["created"] === true;
      receipt = { decision, created, ...(placed["bag"] !== undefined ? { bag: placed["bag"] } : {}), ...(placed["hash"] !== undefined ? { hash: placed["hash"] } : {}) };
      if (created) {
        kept = { uncertain: uncertainAsked, ground: groundAsked };
        landed = filled.map(({ slot }) => ({ slot }));
        cast = drawn;
      } else {
        cast = await readStanding();
        readings = null;
      }
      if (cast === null) throw new VerbRefusal("oracle-cast-record-torn", `oracle-cast-record-torn: ${title} stands but reads as no cast; read it with \`lares get title=${title}\``);
    }
    const replayed = receipt["created"] !== true;
    if (readings === null) readings = await readingsOf(cast);

    const band: DoorBand = "answered";
    // EVERY ANSWER NAMES THE CARRIER THAT ANSWERED (fork 4): the has line carries `carrier/<title> bag/<bag> base/<hash>`.
    const carrierParams = shaped ? [param("carrier", shaped.carrier), ...placeParams(shaped), param("base", shaped.base)] : [];
    return {
      has: hasLine(title, [param("decision", String(receipt["decision"] ?? "")), param("replayed", replayed), ...carrierParams]),
      band, intent, replayed,
      decision: receipt["decision"], created: receipt["created"] === true, title,
      ...(shaped ? { carrier: shaped } : {}),
      ...(receipt["bag"] !== undefined ? { bag: receipt["bag"] } : {}),
      ...(receipt["hash"] !== undefined ? { hash: receipt["hash"] } : {}),
      by: shelf.kind, method: shelf.method,
      cast: { ...castRecord(cast), title }, text: castText(cast), readings,
      asOf: sha256HexBytesSync(canonicalJsonBytes(readings)).slice(0, 16),
      uncertain: kept.uncertain, ground: kept.ground,
      ...(landed.length > 0 ? { slots: landed } : {}),
      next: { read: `lares get ${titleIn(args, title)} aperture=arc` },
      note: ORACLE_THROW_STANDS,
    };
  };
}
