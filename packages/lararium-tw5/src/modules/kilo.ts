/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/kilo
type: application/javascript
module-type: startup
\*/
/**
 * kilo: TW5 startup module, the watcher every wiki carries (lar:///ha.ka.ba/lares/docs/pono/spirit-circle/kilo). Every wiki loads
 * it; its sprite passes wake where the wiki's own pointer (`lar:///ha.ka.ba/lararium/kau/kilo`, a kau of the kilo kumu) names
 * them, its `wire` pass wherever the triad grant stands, and it hears the wiki's change event over the changed titles alone: no
 * background filter, no clock. A load raises no change, so the engine's host calls `readStanding` once the boot stands and each pass reads
 * the titles standing there; the grants lend later and read their own (`deliverAll` the wires, the floor judge its asks).
 *
 * Each sprite duty runs as a pure pass behind ports, only where the pointer's `passes` names it (placement and proposals where it
 * names none); the `wire` pass alone runs by the vessel's triad grant:
 *   placement (`../kilo-place.ts`): a shrine's stream `<shrine>/<bearing>` moving (an owed stream breathes `owed`, its fields
 *       its needs; rulings/an-owed-act-is-a-stream-tiddler), a place record or the pointer moving runs `placePass`, which writes
 *       `place=` (the herm lanai by default) and the msg fields onto the owed stream itself, or leaves it visibly unmatched in the
 *       Agathodaemon sprite's shrine; the porch and forge keepers hear the stream and launch.
 *   proposals (`../kilo.ts`): a seat mirror, lane-head fact, Spirit stream entry, dial entry or the held-out map moving (or a
 *       hand moving `$:/state/lares/kilo`) runs `proposePass`, each proposal opened on `$:/StoryList`.
 *   talos (`../talos-pass.ts`, lar:///ha.ka.ba/memory/rulings/talos-ears-folds-into-kilo): a bench slot (`<stream>#/bench/…`, ready or kapae), a heard
 *       record or the pointer moving runs `talosPass`; the forge wiki's pointer names it. Talos's judgment (`../talos-gates.ts`) seats at
 *       `$tw.lares.talos`; the host side feeds it (`../wave-shore.ts`).
 *   vulcan (`../vulcan-pass.ts`, lar:///ha.ka.ba/shrine/sprite/vulcan #/kulana): a bench fact, a proposal, a disk gauge, a wake
 *       stream, the trunk or house fact, the raise proposal or the pointer moving runs `vulcanPass`, which proposes reap or keep per
 *       bench in the temp/state plane and clears what its cause left, and writes ONE raise proposal for a landed head the house
 *       does not stand on; the forge wiki's pointer names it, the reap hand answers the bench proposals, and the raise hand
 *       (tools/vulcan-raise.mjs, standing beside the porch keeper on the host) answers the raise.
 *   aftermath (`../memory-aftermath-pass.ts`): a lane-head fact or a seat mirror moving runs `triggerPass` over the moved lanes
 *       alone (a hand moving `$:/state/lares/aftermath/trigger` asks the whole walk); it lays the landed lane's Aftermath
 *       invitation in the one msg shape where none stands for its head. The memory stage's wiki's pointer names it.
 *   floor (`../floor-ledger.ts`): a floor ledger record (`lar:///ha.ka.ba/herm/floor/…`) or the readmit counter moving runs
 *       `floorHear`, only where the pointer names `floor` AND the island holds the vessel's judge grant (`$tw.lares.floorJudge`,
 *       `../floor-judge-cap.ts`): every island mounting herm reads one pointer, so the grant picks the one judge.
 *   wire (`../wire-pass.ts`): THE TRIAD'S LEG, A GRANT AND NEVER A POINTER WORD (rulings/addressing-reads-as-one #triad). It runs
 *       wherever the island holds the vessel's triad grant (`$tw.lares.triad`, `../triad-grant-cap.ts`), every wiki the vessel
 *       boots, with no pointer naming it. A `lar:` record moving runs `wirePass` over the moved uris alone: each papalohe wire whose
 *       source end names one lands ONE msg under its target (`<toUri>/msg/<subscribable>/<slug>`), only where it lacks. The pass
 *       reads the reaction router's graph through the router's seat (`$tw.lares.reactionGraph`). A target naming an island CROSSES
 *       in the same pass: the msg lands here carrying `place`, the pass fires the one noi verb (`tm-verse-event`, `tiddler-put`
 *       into the space this wiki's island book records read for the word) and lays `fired`; the far space's own pass hears the
 *       arrival and answers home, laying `crossed`; `unreached` lays where the book binds no space. The seat `$tw.lares.kiloWire`
 *       delivers every standing wire at once (the grant's lending asks it). A hand's `lares msg` entry addressed to a pet rides
 *       the same pass as a one-shot wire (`../msg-wire.ts`), landing the one msg shape at its shrine.
 *   grade (`../grade-pass.ts`): a slot child (`<root>#/<slot>`) moving lays ONE grade msg under its composed root (`listenable`
 *       `composed-root-moved`, `subscribable` `grade`, `caused-by` the root's composed head), only where it lacks; the grading
 *       hand (`modules/meme-grade-hand`) awaits the grader and raises the one Alert rail. No pass awaits.
 *   forwarders (`../forwarder-pass.ts`, lar:///ha.ka.ba/course/forwarders-burn-when-unread): a forwarder (a record holding
 *       `forward-to`), a read mark under `$:/state/lares/forwarder/read/` or the pointer moving keeps the one record
 *       `$:/state/lares/kilo/forwarders` true: its `list` the forwarders no read went through since their move, its `filter`
 *       the words that list them. The pass burns nothing; a hand burns from the list.
 *   pulama (`../pulama-pass.ts`): a lei board (`$:/state/lares/pulama/board/h<face>`, the vessel's lei act landing it), a lei view
 *       or the pointer moving runs `pulamaPass`; the herm wiki's pointer names it. Each live lei's view stands; each whose lei left
 *       the board burns.
 *   offering (`../offering-pass.ts`, lar:///ha.ka.ba/memory/state/git-cas-owed step 5): an offered record, a kairos fact, a fold
 *       msg, a wave record or the pointer moving runs `offeringPass`; the herm wiki's pointer names it. At kairos (a bag's freeze,
 *       the realm's keep, a wave's crest) it asks the vessel's fold hand for ONE commit over every body offered since, firing the
 *       ask as a verse event through the `fold` grant (the wiki's `dispatchEvent`).
 *   compact (`../compact-pass.ts`, lar:///ha.ka.ba/shrine/sprite/agathodaemon #/kulana): a load-bill fact
 *       (`$:/state/lares/agathodaemon/load/…`, the vessel's boot meter landing it), a compaction proposal or the pointer moving runs
 *       `compactPass`; the herm wiki's pointer names it. Each bag past the compaction line stands ONE proposal aimed at the
 *       compaction hand (a sealed bag's stands refused by name), and the pass writes its own kulana from the bill it read.
 *
 * NO PASS FALLS SILENT (silent.pass.finds-its-voice): a pass the pointer names and nobody here runs (a plugin this wiki's engine
 * booted without) stands in `$:/state/lares/kilo/unrun` and in the log; a pass that throws is named in
 * `$:/state/lares/kilo/fault/<pass>` and in the log, and the passes after it still run. Each record leaves once its cause heals.
 */
import { DIALS_ROOT } from "../flowstate-dials.js";
import { proposePass, waveOutOfBand, HELD_OUT_MAP, LANE_HEAD, PROPOSAL, SEAT, STREAM, WAVE, type KiloWiki } from "../kilo.js";
import { DEFAULT_PASSES, passesOf, placePass, sourceOf, KILO_POINTER, PLACE } from "../kilo-place.js";
import { laneOfChange, triggerPass, AFTERMATH_PASS, TRIGGER_STATE } from "../memory-aftermath-pass.js";
import { floorHear, floorHears, FLOOR_PASS } from "../floor-ledger.js";
import { wirePass, type WireCross, type WireGraph } from "../wire-pass.js";
import { islandBookOfRecords, ISLAND_LABELS_FILTER } from "@lararium/mesh/spirit-summons";
import { KILO_WIRE_SEAT, SPACE_WORD, TRIAD_GRANT } from "../triad-grant-cap.js";
import { withMsgWires } from "../msg-wire.js";
import { forwardersPass, FORWARDERS_PASS, MARK_PREFIX, QUIET_FILTER, QUIET_LIST } from "../forwarder-pass.js";
import { gradePass, composedRootOf, GRADE_PASS } from "../grade-pass.js";
import { pulamaPass, PULAMA_BOARD, PULAMA_LEI, PULAMA_PASS } from "../pulama-pass.js";
import { compactPass, COMPACT_PASS, COMPACT_PROPOSAL, LOAD_BILL } from "../compact-pass.js";
import { offeringHears, offeringPass, OFFERING_PASS, type OfferingAsk } from "../offering-pass.js";
import { VERSE_EVENT } from "../papalohe-cross.js";
import { standReader } from "../standing-readers.js";
import type { LaresTw5Extension } from "../types/lares-globals.js";
import type { TW5Instance } from "../types/tiddlywiki.js";

declare const $tw: (Partial<TW5Instance> & LaresTw5Extension) | undefined;

/** The slice of a TW5 wiki the adapter reaches. */
export interface KiloTw5Wiki {
  getTiddler(title: string): { fields: Record<string, unknown> } | undefined;
  addTiddler(fields: Record<string, unknown>): void;
  deleteTiddler(title: string): void;
  filterTiddlers(filter: string): string[];
  addEventListener(type: string, fn: (changes: Record<string, unknown>) => void): void;
}

/** The counter a hand moves to ask one pass. */
export const KILO_STATE = "$:/state/lares/kilo";
/** The passes the pointer names that nobody in this wiki runs (`passes`), and why that reads as a fault; absent while every one runs. */
export const KILO_UNRUN = `${KILO_STATE}/unrun`;
/** One record per pass whose last run threw (`<root><pass>`, its `why` the error); its next clean run removes it. */
export const KILO_FAULT = `${KILO_STATE}/fault/`;
/** The passes kilo itself runs; every other word the pointer names waits on a registration (`$tw.lares.kiloPasses`). */
const OWN_PASSES: ReadonlySet<string> = new Set([...DEFAULT_PASSES, PULAMA_PASS, COMPACT_PASS, OFFERING_PASS, AFTERMATH_PASS, FLOOR_PASS, GRADE_PASS, FORWARDERS_PASS]);
/** The root of every record kilo speaks of itself. */
const SPOKEN = `${KILO_STATE}/`;
const STORY = "$:/StoryList";

const asString = (v: unknown): string => (Array.isArray(v) ? v.map((x) => (/\s/.test(String(x)) ? `[[${x}]]` : String(x))).join(" ") : v instanceof Date ? v.toISOString() : String(v));

export function kiloWikiOf(wiki: KiloTw5Wiki): KiloWiki {
  return {
    get(title) {
      const t = wiki.getTiddler(title);
      if (!t) return undefined;
      return Object.fromEntries(Object.entries(t.fields).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => [k, asString(v)]));
    },
    put(fields) { wiki.addTiddler({ ...fields }); },
    remove(title) {
      wiki.deleteTiddler(title);
      const river = wiki.filterTiddlers(`[list[${STORY}]]`);
      if (river.includes(title)) wiki.addTiddler({ ...(wiki.getTiddler(STORY)?.fields ?? { title: STORY }), title: STORY, list: river.filter((t) => t !== title) });
    },
    titles(prefix, shadows = false) { return wiki.filterTiddlers(`[${shadows ? "all[shadows+tiddlers]" : ""}prefix[${prefix}]sort[title]]`); },
    open(title) {
      const river = wiki.filterTiddlers(`[list[${STORY}]]`);
      if (!river.includes(title)) wiki.addTiddler({ ...(wiki.getTiddler(STORY)?.fields ?? { title: STORY }), title: STORY, list: [title, ...river] });
    },
  };
}

/**
 * The grants and seats an island lends kilo, read at every change: `floorJudge` picks the one island that judges the floor;
 * `triad` the vessel's triad grant, under which the `wire` pass runs; `wires` answers the reaction router's graph (its seat
 * `$tw.lares.reactionGraph`), which the `wire` pass reads; `cross` the crossing port the `wire` pass fires noi through (the
 * island book its own records hold, its own space word and the wiki's `dispatchEvent`).
 */
export interface KiloPass { name: string; hears(titles: string[], view: KiloWiki): boolean; run(view: KiloWiki, titles: string[]): void }
export interface KiloGrants {
  readonly passes?: () => readonly KiloPass[];
  readonly floorJudge?: () => boolean; readonly triad?: () => boolean; readonly wires?: () => WireGraph | undefined; readonly cross?: WireCross;
  /** Where the `offering` pass fires a fold ask: the wiki's `dispatchEvent` as a verse event, which the vessel's fold hand hears. */
  readonly fold?: (ask: OfferingAsk) => void;
}

/** The island book this wiki's own label records hold, read at the moment of a crossing (a record added reads at once). */
export function islandBookOfWiki(wiki: Pick<KiloTw5Wiki, "getTiddler" | "filterTiddlers">) {
  return islandBookOfRecords(wiki.filterTiddlers(ISLAND_LABELS_FILTER).map((t) => wiki.getTiddler(t)?.fields ?? {}));
}

/**
 * The answer `standKilo` gives: the change hearer; `readStanding`, which gives the passes every title the wiki holds; and
 * `deliverAll`, which runs the `wire` pass over every standing record.
 */
export interface KiloStanding { (changes: Record<string, unknown>): void; readStanding(): void; deliverAll(): void }

/** Stand kilo on one wiki: it hears every change and wakes only while the wiki's own pointer stands. Answers the hearer. */
export function standKilo(wiki: KiloTw5Wiki, grants: KiloGrants = {}): KiloStanding {
  const view = kiloWikiOf(wiki);
  // The wire pass reads raw fields, so a source's head reads the same as every peer's (a tag list, a date, unflattened).
  const raw = { fields: (t: string) => wiki.getTiddler(t)?.fields, put: (f: Record<string, unknown>) => { wiki.addTiddler({ ...f }); } };
  let busy = false;
  /** Lay a spoken record where it differs, and say it in the log as it moves. */
  const speak = (title: string, fields: Record<string, string>, line: string): void => {
    const was = view.get(title);
    if (was !== undefined && Object.entries(fields).every(([k, v]) => was[k] === v)) return;
    view.put({ title, ...fields });
    console.warn(line);
  };
  const heal = (title: string): void => { if (view.get(title) !== undefined) wiki.deleteTiddler(title); };
  /** Name each pass the pointer asks for and nobody here runs. */
  const sayUnrun = (passes: ReadonlySet<string>, registered: ReadonlyMap<string, KiloPass>): void => {
    const unrun = [...passes].filter((p) => !OWN_PASSES.has(p) && !registered.has(p)).sort().join(" ");
    if (unrun === "") { heal(KILO_UNRUN); return; }
    speak(KILO_UNRUN, { passes: unrun, why: "this wiki's kilo pointer names them and no module here registered them; the plugin that carries them did not load" },
      `[kilo] the pointer names ${unrun}, and nobody here runs it: no module registered it, so its records stand unanswered (${KILO_UNRUN})`);
  };
  /** Run one pass; a throw names the pass and leaves the passes after it to run. */
  const run = (pass: string, act: () => void): void => {
    try { act(); } catch (cause) {
      const why = cause instanceof Error ? `${cause.name}: ${cause.message}` : String(cause);
      speak(`${KILO_FAULT}${pass}`, { pass, why }, `[kilo] the ${pass} pass threw: ${cause instanceof Error ? cause.stack ?? why : why}`);
      return;
    }
    heal(`${KILO_FAULT}${pass}`);
  };
  const hear = (changes: Record<string, unknown>): void => {
    // The passes' own writes raise changes of their own; the next tick hears them and answers standing.
    if (busy) return;
    // A WORD NEVER WAKES ITS SPEAKER: kilo's own spoken records move no pass, so two hearers over one wiki never answer each other.
    if (Object.keys(changes).every((t) => t.startsWith(SPOKEN))) return;
    const passes = passesOf(view.get(KILO_POINTER));
    const triad = grants.triad?.() === true;
    if (passes.size === 0 && !triad) return;
    const titles = Object.keys(changes);
    const pointer = titles.includes(KILO_POINTER);
    const placing = passes.has("placement") && titles.some((t) => t === KILO_POINTER || t.startsWith(PLACE));
    const owed = passes.has("placement") ? titles.filter((t) => sourceOf(t) !== null) : [];
    const proposing = passes.has("proposals") && titles.some((t) => t.startsWith(SEAT) || t.startsWith(LANE_HEAD) || t.startsWith(STREAM) || t.startsWith(DIALS_ROOT) || t === HELD_OUT_MAP || t === KILO_STATE
      // a wave inside its band, with no proposal standing over it, asks no pass
      || (t.startsWith(WAVE) && (waveOutOfBand(view.get(t)) || view.get(`${PROPOSAL}wave/${t.slice(WAVE.length)}`) !== undefined)));
    const registered = new Map<string, KiloPass>();
    for (const pass of grants.passes?.() ?? []) if (!registered.has(pass.name)) registered.set(pass.name, pass);
    sayUnrun(passes, registered);
    const external = [...registered.values()].filter((pass) => passes.has(pass.name) && pass.hears(titles, view));
    const lending = passes.has(PULAMA_PASS) && (pointer || titles.some((t) => t.startsWith(PULAMA_BOARD) || t.startsWith(PULAMA_LEI)));
    const compacting = passes.has(COMPACT_PASS) && (pointer || titles.some((t) => t.startsWith(LOAD_BILL) || t.startsWith(COMPACT_PROPOSAL)));
    const offering = passes.has(OFFERING_PASS) && (pointer || titles.some(offeringHears));
    // The aftermath pass reads the lanes the change moved; a hand's counter asks the whole walk.
    const walking = passes.has(AFTERMATH_PASS) && (pointer || titles.includes(TRIGGER_STATE));
    const lanes = passes.has(AFTERMATH_PASS) && !walking ? titles.map(laneOfChange).filter((l): l is string => l !== null) : [];
    const judging = passes.has(FLOOR_PASS) && floorHears(titles) && grants.floorJudge?.() === true;
    // The wire pass reads the moved `lar:` uris alone, off the router's source index and the one-shot wire a moved msg entry
    // carries (`msg-wire.ts`: a hand's `lares msg` rides the one road); the grade pass the moved slot children.
    // The forwarders pass hears a forwarder, a read mark or the pointer moving, and a title the standing list names (a burned forwarder).
    const listing = passes.has(FORWARDERS_PASS) && (pointer || titles.some((t) => t.startsWith(MARK_PREFIX) || wiki.getTiddler(t)?.fields["forward-to"] !== undefined
      || wiki.filterTiddlers(`[list[${QUIET_LIST}]]`).includes(t)));
    const graph = triad ? withMsgWires(grants.wires?.(), raw.fields) : undefined;
    const sources = graph ? titles.filter((t) => t.startsWith("lar:")) : [];
    const slots = passes.has(GRADE_PASS) ? titles.filter((t) => composedRootOf(t) !== null) : [];
    if (!placing && owed.length === 0 && !proposing && external.length === 0 && !lending && !compacting && !offering && !walking && lanes.length === 0 && !judging && !listing
      && sources.length === 0 && slots.length === 0) return;
    busy = true;
    try {
      // A place or the pointer moving re-reads every shrine source; a source moving reads itself alone.
      if (placing || owed.length > 0) run("placement", () => { placePass(view, placing ? undefined : owed); });
      if (proposing) run("proposals", () => { proposePass(view); });
      for (const pass of external) run(pass.name, () => { pass.run(view, titles); });
      if (lending) run(PULAMA_PASS, () => { pulamaPass(view); });
      if (compacting) run(COMPACT_PASS, () => { compactPass(view); });
      if (offering) run(OFFERING_PASS, () => { offeringPass(view, grants.fold); });
      if (walking || lanes.length > 0) run(AFTERMATH_PASS, () => { triggerPass(view, walking ? undefined : lanes); });
      if (listing) run(FORWARDERS_PASS, () => { forwardersPass({ get: (t) => view.get(t), put: (f) => { view.put(f); }, quiet: () => wiki.filterTiddlers(QUIET_FILTER) }); });
      if (judging) run(FLOOR_PASS, () => { floorHear(view, titles); });
      if (graph && sources.length > 0) run("wire", () => { wirePass(raw, graph, sources, grants.cross); });
      if (slots.length > 0) run(GRADE_PASS, () => { gradePass(view, slots); });
    } finally { busy = false; }
  };
  wiki.addEventListener("change", hear);
  const deliverAll = (): void => {
    if (grants.triad?.() !== true || busy) return;
    busy = true;
    try { wirePass(raw, withMsgWires(grants.wires?.(), raw.fields), wiki.filterTiddlers("[prefix[lar:]]"), grants.cross); } finally { busy = false; }
  };
  const readStanding = (): void => { hear(Object.fromEntries(wiki.filterTiddlers("[all[tiddlers]]").map((t) => [t, {}]))); };
  return Object.assign(hear, { readStanding, deliverAll });
}

export const name = "lararium-kilo";
export const after = ["startup"];
export const synchronous = true;

export function startup(): void {
  const tw = $tw;
  const wiki = tw?.wiki as unknown as (KiloTw5Wiki & { dispatchEvent?(type: string, event: unknown): void }) | undefined;
  if (!wiki) return;
  const standing = standKilo(wiki, {
    passes: () => (tw!.lares?.["kiloPasses"] as KiloPass[] | undefined) ?? [],
    floorJudge: () => tw!.lares?.floorJudge === true,
    triad: () => tw!.lares?.[TRIAD_GRANT] === true,
    wires: () => tw!.lares?.["reactionGraph"] as WireGraph | undefined,
    ...(typeof wiki.dispatchEvent === "function" ? { cross: {
      spaceOf: (island: string) => islandBookOfWiki(wiki).spaceOf(island),
      here: () => { const w = tw!.lares?.[SPACE_WORD]; return typeof w === "string" ? w : null; },
      fire: (type, event) => wiki.dispatchEvent!(type, event),
    } satisfies WireCross, fold: (ask: OfferingAsk) => wiki.dispatchEvent!(VERSE_EVENT, ask) } : {}),
  });
  const lares = ($tw!.lares ??= {}) as Record<string, unknown>;
  lares[KILO_WIRE_SEAT] = standing.deliverAll;
  standReader(lares, standing.readStanding);
}
