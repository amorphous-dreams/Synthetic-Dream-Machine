/**
 * `lares spirit <om | ah | hum | otakiage> <pet-name>` — A SPIRIT'S RECORD, BY ITS PET NAME; and
 * `lares msg to=<pet> shrine=<uri> bearing=<ha.ka.ba>` — a wake crosses as msg, and the house starts its own arms
 * (`cmdMsgWake`, `./spirit-summon.ts`). The carry's
 * record word and name stand in one table (`spirit-words.ts`: `hooili` to type, hoʻoili to read); hum lands it.
 *
 * The pet name does the work. ONE RECORD answers it: `lar:///ha.ka.ba/shrine/spirit/<pet>` (recipe default), a nameless entity the
 * house names by its pet name, holding a stack of what it holds (`@lararium/mesh/spirit-stack`; ruling 2026-11-25-one-spirit-record).
 * The stack reads and writes as the slot `#/has`, one cap per line: `ah slot='#/has' add='<a.b.c> <value>'` strings a cap (its
 * tag and its field in one write), a whole write under the stack's digest (`ah slot='#/has' file=- base=<digest>`) unstrings one, and om hands the whole stack as one `has` line. A cap names
 * what the spirit holds and grants nothing (tags gather, ocaps authorize), so any instance strings one. Beneath the pet name a stable `spirit-id` keys
 * the residue, so a rename keeps om, hum and otakiage finding it. Every read and write rides the tiddler door's own daemon
 * verbs (`tiddler-get`, `tiddler-put`, `tiddler-delete`, `wiki-filter`), so the doors' gates stand over each act; a shrine's slot
 * writes as the plain put of its own title (`<uri>#/x`), and a whole shrine as the root's text.
 *
 *   om        (wake, Chaos ✶)       the card: the skinny, #/kulana, the titles #/intent names, and the latest carry read as
 *                                   testimony (a record moved since it read, a deep chain, a fork), under the wake cap. By
 *                                   `source=`: a resume reads one line, a fork wakes framed as a fork, a compaction names
 *                                   the carry it inherits by hash and first words, a precompact reads the card's #/kulana
 *                                   to the outgoing instance. `instance=<id>` names the waking instance: its own carry
 *                                   chain answers, and om hands back each slot's digest.
 *   ah        (true, Discord ⏿)     replace one slot (`file=<path|->` · `text=<words>`) or add one line (`add=<line>`),
 *                                   base-checked; only the waking slots (#/intent, #/kulana) hold a cap; `span=` names the scale the write speaks at and rides back in the answer
 *   hum       (what remains after the fold, Confusion ◇)   measure each slot; `fold=<slot>` lists one slot's lines and its
 *                                   digest (the fold that moved a line to an ash ledger burned: a hand trims a slot by writing it
 *                                   whole under that digest, and the face's git keeps the ashes); a bare `hum <pet>` does the whole rest:
 *                                   it folds the pet's own talk by class (settled plain entries, one line per stream in `slot=`,
 *                                   default `#/kulana`; answered findings to the lane's `finding/<lane>#/findings`; protected entries to the
 *                                   day's ask) and, where hum's own lane-head gate reads the lane landed, the lane's other traces
 *                                   too (`@lararium/tw5/memory-close-fold`); each folded entry takes `ash-ready` for o-takiage, and
 *                                   none deletes. `aperture=` bounds an unlanded or open lane's read (beat or narrower: its own talk alone); a closed, landed lane folds fully at every reach. `span=` scales the lines it writes (pulse the count, beat a cut note, measure and wider the note whole; unnamed, it follows the aperture). `streams=` and `lane=` retired: a
 *                                   passed one answers a note naming the bare form, then runs bare
 *   hum end   (the stream's end: hum carrying words)  a stream ends and its return lands on its own record:
 *                                   `hum <pet> [bearing=<ha.ka.ba>] file=<path|-> | text=<words> | record=<uri>[@<hash>]`
 *                                   lands the report under the pet's own name, once per key (`key=`, else the stream's
 *                                   bearing, else the words alone); `record=` names one already landed, read through the door
 *                                   first. A line naming no pet returns as the Spirit its summons names (`LARES_SUMMONED`).
 *                                   The record stands first; then the pet's open wake edge (on the bearing) names it. `end=compaction` hums a compaction: the summary lands
 *                                   as `hooili/<spirit-id>-<hash12>` with its lineage (`parent`, `record-base`, `depth`,
 *                                   `instance`) and writes nothing to the card: the carry's own lineage holds the path across
 *                                   instances. `witness=true` reads every landed return (and
 *                                   `transcripts=<dir|file>`) for the frame and the Personas (`@lararium/mesh/spirit-witness`):
 *                                   one receipt line each, one tally, exit 0. A harness hook and a hand type the same line
 *   otakiage  (Aftermath ↺)         by a person's hand, sending a spirit home: burn the residue the last distill mark covers
 *                                   and no link still reaches, through the delete door under each base; the card stays, the
 *                                   lane-head's landed head names the receipt, and git holds the ashes
 *
 * BUNREI: THE KAMI DIVIDES UNDIMINISHED. Many instances may wear one pet at once, and none locks another out. No record orders
 * instances: the presence record (`memory/presence/<pet>`: who woke, a wake epoch, a crossing, each slot's last writer, a weave
 * cursor) burned whole (lar:///ha.ka.ba/memory/rulings/the-shrine-carries-the-lifecycle). The stream tiddlers carry each breath,
 * the shrine carries the distill mark (its own `distilled` field), and git with the store's CRDT keeps who wrote what. Concurrent
 * writes merge: `ah add=` appends and re-reads past a conflict, so a sibling's line survives; a whole-slot replace names the slot
 * digest it read (`base=`, required of an AI seat; om hands each slot's back) and, where the slot moved since, lands both versions
 * in a marked conflict stanza naming this writer and the words that stood, for hum to settle; hum's fold finds its line by content
 * and burns it only once the patch lands. Each instance's hoʻoili chain runs its own lineage.
 *
 * THE WAKING CAPS REFUSE GROWTH, THE INSTANCE CHOOSES WHAT FOLDS; THE REST ADVISES. Budgets and the true-up cadence read from the record's own fields
 * (`slot-budget`, `record-budget`, `true-up-every`), the constants below their defaults. Residue and carries pass the strict
 * secret-shape guard, read uncut, before they land.
 *
 * A FIELD-SHAPED RECORD ANSWERS AS A CARD. Where the one address holds fields and no carrier (metadata as fields, naming its own
 * pet), the spirit wakes, trues and folds through those fields: `#/<name>` names the field `<name>`, written under the record's
 * live hash; its distill mark rides its own `distilled` field. The lone cards
 * (`spirit-card/<pet>`, `mask-card/<pet>`) rest in their shrines (work/lone-cards-home), and no door reads those seats.
 *
 * Meme: lar:///ha.ka.ba/memory/rulings/the-breath-om-ah-hum
 * · the ʻĀlana Circle: lar:///ha.ka.ba/lares/docs/pono/spirit-circle (ruling lar:///ha.ka.ba/memory/rulings/2026-11-25-alana-circle-code)
 */


import { readOwnHand, type HandReading } from "@lararium/node/hand-act-gate";

import { slots } from "./spirit/slots.js";
import { omOf } from "./spirit/om.js";
import { ahOf, type Hearing } from "./spirit/ah.js";
import { humOf } from "./spirit/hum.js";
import { otakiageOf } from "./spirit/otakiage.js";
import { door, homeArgs, homeReceipt, Printed, faceAnswered, forgetFace } from "./spirit/door.js";
import { summons, shrineCarrier } from "./spirit/summon.js";
export { shrineCarrier } from "./spirit/summon.js";


import { isCarrierType } from "@lararium/mesh/carrier-type";
import { SHRINE_SLOTS, intentAsk, intentUnseeded, shrineSlotBody, PET_NAME, SPIRIT_RECIPE, SpiritRefusal, fieldsAndHashOf, shq, spiritRecordOf, spiritUnknown, cardRecordOf, type SpiritRecord } from "@lararium/mesh/spirit-shrine";

import { INTENT_SLOT, spiritOf } from "@lararium/mesh/spirit-stack";
import { courseTitleOf } from "@lararium/tw5/course-item";






import { askLaunch, closeEdge, returnStreamOf, summonInstance, summonedStream, type Launch, type StreamLanding, type SummonCtx } from "./spirit-summon.js";
import { emit, exitFor, refuseUsage } from "../render.js";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { flockOn, type Release } from "../kernel-lock.js";
import { OutboxLineSilent, type OutboxEntry } from "../outbox.js";
import { composeProject, runningVessel } from "../house-door.js";
import { parseArgs } from "../parse-args.js";
import { doorStillDark, waitForDoor, wakesSummonedStream, type DoorWaitResult } from "../door-wait.js";
import { DaemonUnreachable } from "../verb-call.js";
import { BURNED_WORD_PARAMS, stdinWasRead, stdinWords, useStdin } from "./spirit/words.js";
import { secretCount } from "@lararium/mesh/spirit-shrine";
import { humEndOf, humReturns } from "../hum-end.js";
import { helpLines } from "../command-help.js";
import { DoorUsage, guardDoor, tryDoor, wordOf } from "./door-call.js";

import { tableCovers } from "../verb-table.js";
import type { ParsedArgs } from "../parse-args.js";

// THE PURE CORE STANDS IN `@lararium/mesh/spirit-shrine`: the addresses and defaults, the slot parse and digest, the card's text,
// the caps, the guard, the conflict stanza. This door keeps the door calls, the file and
// stdin reads, the clock and the hand gate, and carries the core's names on for its suites.
export {
  ATTENTION_TITLES, DEEP_CARRY, MEMORY_PREFIX, OM_CAP_CHARS, PRECOMPACT_CARD_CHARS,
  RECORD_BUDGET_BYTES, RESIDUE_CAP_CHARS, SHRINE_SLOTS, TRUE_UP_EVERY,
  advisoryLine, compactionTitle, conflictStanza, measure, omText,
  residueOf, residueTitle, secretCount, shq, slotBody, slotDigest, stanzaVersions, starterText,
  testimonyLines,
} from "@lararium/mesh/spirit-shrine";

/** Every verb the spirit door answers. */
export const SPIRIT_VERBS = ["help", "om", "ah", "hum", "otakiage"] as const;
type Verb = (typeof SPIRIT_VERBS)[number];

const RECIPE = SPIRIT_RECIPE;
const PET = PET_NAME;
type Record_ = SpiritRecord;

/** How otakiage reads the hand behind this command: the house gate over the command's own branch. A suite names its reading. */
export type HandRead = () => HandReading;

function petOf(args: ParsedArgs, verb: string): string {
  const pet = args.positional[1];
  if (!pet) throw new DoorUsage(`a pet name is required (e.g. \`lares spirit ${verb} lares-alpha\`)`);
  if (!PET.test(pet)) throw new SpiritRefusal("spirit-pet-malformed", `spirit-pet-malformed: "${pet}" reads as no pet name (lower-case letters, digits and hyphens); name the pet and its stream: \`lares spirit ${verb} <pet> bearing=<heading.angle.dynamic>\``, 2);
  return pet;
}

/**
 * A switch the line names (`dry=true`): parseArgs files a typed `true`/`false` under flags, a seam may hand it as an option,
 * and the door reads both, so a preview the person typed never lands as the act.
 */
const switchOf = (args: ParsedArgs, name: string): boolean => args.flags[name] === true || wordOf(args.options[name]) === "true";

/** A record's fields and its live hash (the base a put names), read on the record lens. */
async function recordOf(args: ParsedArgs, label: string, title: string): Promise<{ fields: Record<string, string>; hash: string | null }> {
  return fieldsAndHashOf(await door(args, label, "tiddler-get", { recipe: RECIPE, title }));
}
const fieldsOf = async (args: ParsedArgs, label: string, title: string): Promise<Record<string, string>> => (await recordOf(args, label, title)).fields;

/**
 * Resolve a pet name to its record. THE ONE RECORD answers (`shrine/spirit/<pet>`: a carrier with slots, or a field-shaped
 * record naming its own pet). No other seat answers a pet. Null where none answers and `soft`.
 */
async function resolveRecord(args: ParsedArgs, label: string, pet: string, soft = false, shrineRead?: Record<string, unknown>): Promise<Record_ | null> {
  const one = spiritOf(pet);
  const stands = await door(args, label, "tiddler-get", { recipe: RECIPE, title: one });
  const oneFields = fieldsAndHashOf(stands).fields;
  if (isCarrierType(oneFields["type"])) {
    const out = shrineRead ?? await door(args, label, "tiddler-get", { recipe: RECIPE, title: one, meme: true, aperture: "measure" });
    if (out["meme"]) {
      const record = { ...spiritRecordOf({ pet, kind: "shrine", uri: one, out }, oneFields), rootSnapshot: fieldsAndHashOf(stands) };
      return record;
    }
  } else if (oneFields["pet"] === pet) return cardRecordOf(pet, one, stands);
  // THE ONE ROOT ALONE: no other root answers a pet.
  if (soft) return null;
  throw spiritUnknown(pet);
}

/**
 * A pet's record, founded where none answers and an intent rides: the shrine lands at the one root, its `#/intent` the words the
 * founding om named (`intent=`), then the record reads back. NO PET FOUNDS WITHOUT ITS INTENT: where none rides (an ah or a hum onto
 * a pet no shrine answers, an om naming no `intent=`), the act refuses `spirit-intent-unseeded`, naming the om that seeds it.
 * OM FOUNDS WITH INTENT (rulings/om-founds-with-intent): where the words lead with a course item's title (`''Title.''`), the item
 * becomes this spirit's work by the same om. The engine's `course-leave` previews the cut first, so an ambiguous title refuses
 * before anything lands; the shrine founds; then the item leaves `state/course`, keyed on its title. The shrine lands first, so a
 * cut that fails leaves the item standing in the course beside the shrine, and no word goes missing.
 */
/** The heading mark a founded `#/intent` opens on: words already a heading take none, and words already leading with the pet take the mark alone, so no `<pet> ~ <pet> ~` doubles. Pure. */
export const intentLeadOf = (pet: string, words: string): string => (/^\s*!/.test(words) ? "" : new RegExp(`^\\s*${pet}\\s*~`).test(words) ? "! " : `! ${pet} ~ `);

async function foundedRecord(args: ParsedArgs, ctx: Ctx, label: string, pet: string, intent: string | null = null): Promise<Record_> {
  const standing = await resolveRecord(args, label, pet, true);
  if (standing !== null) return standing;
  const seeded = intentAsk(pet, null, intent, false);
  if (seeded.act !== "seed") throw intentUnseeded(pet, false);
  const at = ctx.now().toISOString().slice(0, 10);
  const words = SHRINE_SLOTS.map(([slot, prompt]) => {
    const body = slot === INTENT_SLOT ? `${intentLeadOf(pet, seeded.words)}${seeded.words}\n\n''Founded by'' \`lares spirit ${label}\` ''on'' ${at}.` : shrineSlotBody(pet, slot, prompt);
    return `<<~ ahu slot=\`${slot}\`>>\n\n${body}\n\n<<~/ahu>>`;
  }).join("\n\n");
  const item = courseTitleOf(seeded.words);
  if (item !== null) await door(args, label, "course-leave", { title: item, dry: true });
  const receipt = await door(args, label, "tiddler-put", { recipe: RECIPE, title: spiritOf(pet), text: shrineCarrier(pet, words), create: true });
  const decision = String(receipt["decision"] ?? "");
  if (decision !== "put" && decision !== "noop" && decision !== "exists") throw new SpiritRefusal("spirit-write-refused", `spirit-write-refused: the tiddler door answered ${decision || "nothing"} founding ${spiritOf(pet)}; nothing landed. Read it: \`lares get title=${shq(spiritOf(pet))}\``, 4);
  if (item !== null) await door(args, label, "course-leave", { title: item });
  return (await resolveRecord(args, label, pet))!;
}

const { writeFields, keyOf, readSlot, mergeSlot } = slots(door, recordOf);
const { handHolds, newShrine } = summons<Ctx>({ door, recordOf, resolveRecord });

/** The seams a suite names: the hand reading (the house gate over this command's own branch), the clock, the launch cap and the edge door. */
export interface SpiritSeams { /** The stream a summons started this session under (`LARES_SUMMONED`); a suite names its own. */ readonly summoned?: () => string | null; readonly hand?: HandRead; readonly now?: () => Date; /** The host launch cap; a suite names a stub, so no test starts a model. */ readonly launch?: Launch; /** The door that lands a return in its stream (see `EdgeClose`); the summons door's `closeEdge` where a suite names none. */ readonly edge?: EdgeClose; /** The line as typed (an outbox entry replays it whole); a suite names its own. */ readonly argv?: () => readonly string[]; /** stdin, read once; a suite names its own. */ readonly stdin?: () => Promise<string>; /** The wait a summoned body's om takes for a dark door; a suite names its own. */ readonly doorWait?: () => Promise<DoorWaitResult> }
interface Ctx { readonly now: () => Date; readonly hand: HandRead; readonly launch: Launch; readonly edge: EdgeClose; readonly summoned: () => string | null }
/** What the summons door borrows from this one: its door call (the answering face kept), the hand read, the clock, the launch cap. */
const summonCtx = (args: ParsedArgs, ctx: Ctx): SummonCtx => ({
  home: args.options["home"] ?? null,
  door: (label, verb, verbArgs) => door(args, label, verb, verbArgs), face: faceAnswered, hand: () => handHolds(ctx), now: ctx.now, launch: ctx.launch,
  soft: async (verb, verbArgs) => {
    const result = await tryDoor(args, { verb, args: homeArgs(args, verb, verbArgs) });
    return result.ok ? { ...result, output: homeReceipt(result.output) } : result;
  }, summoned: ctx.summoned,
});

/** Which stream a hum's return lands in (who returns, and its words): the address the line names, the summoned one, or the pet's on the bearing. */
export interface EdgeAsk { readonly pet: string; readonly bearing: string | null; readonly stream: string | null; readonly words: string; /** The head that reached develop, where the return names one: the stream reads `landed <head>` on its own tiddler. */ readonly landed?: string | null }
/** What a return answers: the stream's address, who sent its summons, and whether this call landed the words. */
export interface EdgeClosed { readonly edge: string; readonly offerer: string; readonly decision: "put" | "standing"; /** The return's msg on the summoner's stream (landing 17); absent where the edge door names none. */ readonly join?: StreamLanding; /** The head the stream now reads landed at, where the return named one. */ readonly landed?: string | null; /** The shrine the edge's summons named (`<uri>`; an older wake's `<uri>@<hash>`), whose streams hold the act. */ readonly shrine?: string }
/**
 * THE RETURN LANDS IN THE STREAM (lar:///ha.ka.ba/memory/rulings/the-shrine-carries-the-lifecycle): the door answers the stream the
 * words landed in, or null where no stream answers the pet. It refuses by its own codes. The summons door's `closeEdge`
 * (`./spirit-summon.ts`) stands behind it, borrowing this door's call through `summonCtx`.
 */
export type EdgeClose = (ask: EdgeAsk) => Promise<EdgeClosed | null>;

// ── om ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

const { latestCarry, om } = omOf<Ctx>({ fieldsOf, petOf, resolveRecord, foundedRecord, summonCtx, openCluesLine: (args: ParsedArgs, stream: string): Promise<string | null> => openCluesLine(args, stream), weaveHears: (args: ParsedArgs, pet: string, own: string | null): Promise<Hearing | null> => weaveHears(args, pet, own), readSlot, keyOf, mergeSlot });

// ── ah ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

const { ah, weaveHears, openCluesLine, streamEntries, foldPut, streamFamilyStands, STREAM_FOLD_SLOT } = ahOf<Ctx>({ petOf, switchOf, foundedRecord, mergeSlot, writeFields, newShrine,
  streamOf: (args, ctx, pet) => returnStreamOf(summonCtx(args, ctx), { pet, bearing: wordOf(args.options["bearing"]), stream: wordOf(args.options["stream"]), words: "" }),
});

const { humDoor } = humOf<Ctx>({ petOf, switchOf, fieldsOf, resolveRecord, foundedRecord, readSlot, mergeSlot, latestCarry, streamEntries, foldPut, streamFamilyStands, STREAM_FOLD_SLOT });

// ── otakiage ───────────────────────────────────────────────────────────────────────────────────────────────────────

const { otakiage } = otakiageOf<Ctx>({ petOf, resolveRecord, keyOf });

// ── the door ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** The door's context, its seams filled with the live host's where a suite names none. */
function ctxOf(args: ParsedArgs, seams: SpiritSeams): Ctx {
  const ctx: Ctx = {
    hand: seams.hand ?? (() => readOwnHand({ proveRoute: false })),
    now: seams.now ?? (() => new Date()),
    // THE SHORE IS THE DOOR: a launch lands as the breath asked on its stream in the forge wiki, through this call's own door.
    launch: seams.launch ?? ((ask) => askLaunch((label, verb, verbArgs) => door(args, label, verb, verbArgs))(ask)),
    edge: seams.edge ?? ((ask) => closeEdge(summonCtx(args, ctx), ask)),
    summoned: seams.summoned ?? (() => summonedStream(process.env)),
  };
  return ctx;
}

/**
 * `lares msg to=<pet> shrine=<uri> bearing=<ha.ka.ba> [launch keys]` — A WAKE CROSSES AS MSG. One stream wakes another by a
 * msg to that pet carrying the pin of its shrine's head: the summons machinery (`./spirit-summon.ts`) holds the pin, lands the
 * edge and the `summoned` entry on the pet's stream, and asks the forge for a body there. om reads its own pet's record alone and
 * never launches. The call door hands a msg naming `shrine=` here; every other msg rides the engine.
 */
export async function cmdMsgWake(args: ParsedArgs, seams: SpiritSeams = {}): Promise<number> {
  const ctx = ctxOf(args, seams);
  forgetFace();
  return guardDoor(args, "msg", async () => {
    try {
      return await summonInstance(args, summonCtx(args, ctx));
    } catch (e) {
      if (e instanceof Printed) return e.exit;
      if (e instanceof SpiritRefusal) {
        emit(args, { ok: false, error: { code: e.code, message: e.message }, human: () => console.error(`lares msg: ${e.message}`) });
        return e.exit;
      }
      throw e;
    }
  });
}

export async function cmdSpirit(args: ParsedArgs, seams: SpiritSeams = {}): Promise<number> {
  const verb = args.positional[0];
  if (!verb || verb === "help" || !(SPIRIT_VERBS as readonly string[]).includes(verb)) {
    return refuseUsage(args, "spirit", helpLines("spirit"), verb === undefined || verb === "help" ? undefined : `unknown verb "${verb}"`);
  }
  if ((verb === "ah" || verb === "hum") && args.options["home"]) {
    const faces = await (await import("../vessel-faces.js")).liveFaces().catch(() => []);
    const mounted = faces.filter((face) => face.mounted === true);
    if (mounted.length === 1 && mounted[0]!.petname === args.options["home"]) {
      const { home: _home, ...options } = args.options;
      args = { ...args, options };
    }
  }
  const ctx = ctxOf(args, seams);
  forgetFace();
  // A BREATH'S WORDS RIDE STDIN: the suite's reader where it names one, else the process's own, read once per command.
  useStdin(seams.stdin ?? null);
  // A BREATH WITHDRAWS ITS OWN HELD LINE (iris#/outbox): `act=<id> mu=arcana` burns the queued `ah`/`hum`, no door dialed.
  if (verb === "ah" || verb === "hum") {
    const withdrawn = (await import("./call.js")).withdrawHeld(args, args.options["act"], args.options["mu"], `spirit ${verb}`);
    if (withdrawn !== null) return withdrawn;
  }
  return guardDoor(args, `spirit ${verb}`, async () => {
    // A SUMMONED BODY'S WAKE WAITS FOR A DARK DOOR (a raise swaps the vessel's container): it hears the door return, then reads its card;
    // a caller that ends the wait hears its line back, never a founding.
    if (seams.doorWait !== undefined || wakesSummonedStream(args.positional, args.options)) {
      const waited = await (seams.doorWait ?? waitForDoor)();
      if (!waited.returned) {
        const message = doorStillDark(`lares ${(seams.argv?.() ?? process.argv.slice(2)).join(" ")}`);
        emit(args, { ok: false, error: { code: "house-down", message }, human: () => console.error(message) });
        return exitFor("daemon-unreachable");
      }
    }
    // A CLOSING HUM RESTS BEFORE IT IS SENT (outbox.ts): a body ended while the house restarts leaves its words behind.
    const argv = seams.argv?.() ?? process.argv.slice(2);
    const rested = verb === "hum" && closesStream(args, ctx.summoned()) ? await restHum(args, argv, seams.stdin) : null;
    let answer: number | undefined;
    const execute = async (): Promise<void> => {
      /** Why the rested hum keeps, or null where this caller heard its word and the entry burns. */
      let keep: string | null = "the hum ended with no answer";
      try {
        const v = verb as Exclude<Verb, "help">;
        const run = async (): Promise<number> => {
          switch (v) {
            case "om":            return await om(args, ctx);
            case "ah":            return await ah(args, ctx);
            case "hum":           return await humDoor(args, ctx);
            case "otakiage":      return await otakiage(args, ctx);
            default:              return refuseUsage(args, "spirit", helpLines("spirit"), `unknown verb "${tableCovers(v)}"`);
          }
        };
        const code = await run();
        // Exit 6 reads owed (or a kin whose outcome stays open): the hum keeps and pours again, landing nothing twice.
        keep = code === exitFor("owed") ? "the house answered owed" : null;
        answer = code;
      } catch (e) {
        if (e instanceof Printed || e instanceof SpiritRefusal) keep = e instanceof Printed && e.exit === exitFor("owed") ? "the house answered owed" : null;
        else keep = e instanceof Error ? e.message : String(e);
        if (e instanceof Printed) { answer = e.exit; return; }
        if (e instanceof SpiritRefusal) {
          emit(args, { ok: false, error: { code: e.code, message: e.message }, human: () => console.error(`lares spirit ${verb}: ${e.message}`) });
          answer = e.exit; return;
        }
        // A BREATH THE DOOR COULD NOT TAKE RESTS IN THE OUTBOX: a body's `ah` or closing `hum` never vanishes with the socket.
        if ((verb === "ah" || verb === "hum") && e instanceof DaemonUnreachable) {
          const queued = await queueSpiritLine(args, argv, seams.stdin ?? stdinWords, e.message, rested?.fresh);
          if (queued !== null) { answer = queued; return; }
        }
        throw e;
      } finally {
        if (rested !== null) {
          const { settle } = await import("../outbox.js");
          settle(rested.id, keep === null ? "burn" : { keep }, undefined, rested.entry.requestId);
          await releaseHumClaim(rested.id);
        }
      }
    };
    try {
      await (await import("./call.js")).pourOutbox({ entry: rested?.entry ?? { intent: lineIntent(argv, undefined) }, run: execute });
      return answer!;
    } catch (e) {
      if ((verb === "ah" || verb === "hum") && e instanceof OutboxLineSilent) {
        const queued = await queueSpiritLine(args, argv, seams.stdin ?? stdinWords, e.message, rested?.fresh);
        if (queued !== null) return queued;
      }
      throw e;
    } finally {
      if (rested !== null) await releaseHumClaim(rested.id);
    }
  });
}

/**
 * THE HOST'S `ah`/`hum` AGAINST A DARK HOUSE (no vessel container runs): the line and its stdin rest in the outbox (exit 6), or a
 * named withdrawal burns its held line. Null where the vessel runs, or where nothing may touch disk (a burned param, a
 * secret-shaped or missing word, no outbox named): the line then goes on to the shim, which answers it.
 */
export async function restDarkBreath(argv: readonly string[], composeFile: string): Promise<number | null> {
  let project: string | null = null;
  try { project = composeProject(readFileSync(composeFile, "utf8")); } catch { return null; }
  if (project === null || runningVessel(project) !== null) return null;
  const args = parseArgs(argv);
  const verb = args.positional[0];
  const withdrawn = (await import("./call.js")).withdrawHeld(args, args.options["act"], args.options["mu"], `spirit ${verb}`);
  if (withdrawn !== null) return withdrawn;
  if (BURNED_WORD_PARAMS.some((name) => args.options[name] !== undefined || args.flags[name] === true)) return null;
  const words = process.stdin.isTTY ? "" : await stdinWords();
  // A bare hum reads no words and rests whole; an ah and a closing hum carry words or nothing.
  if (secretCount(words) > 0 || (words.trim() === "" && (verb === "ah" || closesStream(args, summonedStream(process.env))))) return null;
  return await queueSpiritLine(args, argv, stdinWords, "no vessel runs");
}

/** The line a spirit breath rests as: its argv, the words it read, and the summons it ran under. */
function lineIntent(argv: readonly string[], stdin: string | undefined): { kind: "line"; argv: string[]; stdin?: string; summoned?: string } {
  const summoned = process.env["LARES_SUMMONED"]?.trim();
  return { kind: "line", argv: [...argv], ...(stdin !== undefined ? { stdin } : {}), ...(summoned ? { summoned } : {}) };
}

/** True where a hum closes a stream and so reads words: a return (the line or its summons names the stream) or a compaction's
 *  carry. A bare hum, a fold and a witness read no words and rest nothing. */
function closesStream(args: ParsedArgs, summoned: string | null): boolean {
  if (args.options["witness"] !== undefined || args.flags["witness"] === true) return false;
  if (humEndOf(args) === "compaction") return true;
  return humEndOf(args) === "exit" && (humReturns(args) || (summoned !== null && summoned === args.positional[1]));
}

/**
 * REST A CLOSING HUM AHEAD OF ITS LINE'S BIND (`bin/lares.ts`): the bind asks the vessel before the spirit door runs, so a
 * body ended while that ask waits would otherwise leave nothing. Null where the line closes no stream.
 */
export async function restClosingHum(args: ParsedArgs): Promise<{ id: string; fresh: boolean } | null> {
  if (args.command !== "spirit" || args.positional[0] !== "hum" || !closesStream(args, summonedStream(process.env))) return null;
  return await restHum(args, process.argv.slice(2), undefined);
}

/**
 * REST A HUM BEFORE IT IS SENT: the line and its words, marked in flight. Null where nothing rests: a replayed line, a line
 * whose words the breath itself refuses (a terminal with none piped, a burned param, an empty or secret-shaped body, which
 * never touches disk), or a process that names no outbox.
 */
type RestedHum = { readonly id: string; readonly fresh: boolean; readonly entry: OutboxEntry; readonly release: Release };
const humClaims = new Map<string, RestedHum>();

export async function releaseHumClaim(id: string): Promise<void> {
  const claim = humClaims.get(id);
  if (claim === undefined) return;
  humClaims.delete(id);
  await claim.release();
}

async function restHum(args: ParsedArgs, argv: readonly string[], seamStdin: (() => Promise<string>) | undefined): Promise<RestedHum | null> {
  const { POURING_ENV, RESTING, rest, outboxDir, intentId } = await import("../outbox.js");
  if (process.env[POURING_ENV] === "1" || (seamStdin === undefined && process.stdin.isTTY)) return null;
  if (BURNED_WORD_PARAMS.some((name) => args.options[name] !== undefined || args.flags[name] === true)) return null;
  const words = await stdinWords();
  if (words.trim() === "" || secretCount(words) > 0) return null;
  const intent = lineIntent(argv, words);
  const id = intentId(intent);
  const prior = humClaims.get(id);
  if (prior !== undefined) return prior;
  const dir = outboxDir();
  if (dir === null) return null;
  let release: Release | null = null;
  try {
    mkdirSync(dir, { recursive: true });
    release = await flockOn(join(dir, `.claim-${id}.lock`), true, "outbox-hum", true);
    if (release === null) throw new Error("the hum's outbox claim did not open");
    const rested = rest(intent, { hand: "cli" });
    // An entry this process rested ahead of the line's bind still reads new to the hand.
    if (rested === null) { await release(); return null; }
    const claim = { id: rested.entry.id, fresh: rested.fresh || rested.entry.why === RESTING, entry: rested.entry, release };
    humClaims.set(id, claim);
    return claim;
  } catch (error) {
    if (release !== null) await release();
    console.error(`outbox: the hum could not rest (${error instanceof Error ? error.message : String(error)}); sending it unrested`);
    return null;
  }
}

/**
 * QUEUE A SPIRIT LINE WHOLE (iris.keeps.an-outbox): `ah` and `hum` run several calls in order, so the outbox keeps the line itself
 * and the stdin it carried (`file=-`, `text=-`, `append=-`), and a pour replays it in a child `lares`. The command answers
 * `queued` (exit 6) naming where it rests; null where this process names no outbox (the door's own refusal then stands).
 */
export async function queueSpiritLine(args: ParsedArgs, argv: readonly string[], stdinOf: () => Promise<string>, why: string, restedFresh?: boolean): Promise<number | null> {
  const { enqueue, owedBand, owedParams, queuedWords, OutboxUnseated } = await import("../outbox.js");
  // A breath's words ride stdin with no `-` in the argv (ah.lands.everywhere): a line that already read them keeps them too.
  const readsStdin = argv.some((word) => /^(file|text|append)=-$/.test(word)) || stdinWasRead();
  const stdin = readsStdin ? await stdinOf() : undefined;
  let queued: ReturnType<typeof enqueue>;
  try { queued = enqueue(lineIntent(argv, stdin), { hand: "cli", why }); }
  catch (err) { if (err instanceof OutboxUnseated) return null; throw err; }
  const line = `spirit ${args.positional[0] ?? ""}`;
  const words = queuedWords(queued.path, restedFresh ?? queued.fresh);
  emit(args, {
    ok: false, data: { ...owedBand(queued.entry), queued: queued.entry.id, path: queued.path, why },
    error: { code: "queued", message: `${owedParams(queued.entry)} · queued: the door answered nothing (${why}); the line ${words}` },
    human: () => console.error(`lares ${line}: queued: the door answered nothing (${why}); the line ${words}`),
  });
  return exitFor("queued");
}
