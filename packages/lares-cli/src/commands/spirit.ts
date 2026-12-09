/**
 * `lares spirit <om | ah | hum | otakiage> <pet-name>` — A SPIRIT'S RECORD, BY ITS PET NAME; and
 * `lares msg to=<pet> shrine=<uri>@<hash> bearing=<ha.ka.ba>` — a wake crosses as msg, and the house starts its own arms
 * (`cmdMsgWake`, `./spirit-summon.ts`). The carry's
 * record word and name stand in one table (`spirit-words.ts`: `hooili` to type, hoʻoili to read); hum lands it.
 *
 * The pet name does the work. ONE RECORD answers it: `lar:///ha.ka.ba/shrine/spirit/<pet>` (recipe default), a nameless entity the
 * house names by its pet name, holding a stack of what it holds (`@lararium/mesh/spirit-stack`; ruling 2026-11-25-one-spirit-record).
 * The stack reads and writes as the slot `#/has`, one cap per line: `ah slot='#/has' add='<a.b.c> <value>'` strings a cap (its
 * tag and its field in one write), `hum fold='#/has'` unstrings one, and om hands the whole stack as one `has` line. A cap names
 * what the spirit holds and grants nothing (tags gather, ocaps authorize), so any instance strings one. The records
 * that stood before the one address read through the same stack, none moved: `familiar/<pet>` or `spirit/<pet>` on the memory
 * stage (where both stand, the door names both and guesses neither). Beneath the pet name a stable `spirit-id` keys
 * the residue, so a rename keeps om, hum and otakiage finding it. Every read and write rides the tiddler door's own daemon
 * verbs (`tiddler-get`, `tiddler-put`, `tiddler-delete`, `wiki-filter`), so the doors' gates stand over each act; a shrine's slot
 * writes as the plain put of its own title (`<uri>#/x`), and a whole shrine as the root's text.
 *
 *   om        (wake, Chaos ✶)       the card: the skinny, #/open, the titles #/attention names, and the latest carry read as
 *                                   testimony (a record moved since it read, a deep chain, a fork), under the wake cap. By
 *                                   `source=`: a resume reads one line, a fork wakes framed as a fork, a compaction names
 *                                   the carry it inherits by hash and first words, a precompact marks the crossing and
 *                                   hands back the record's #/carry-shape. `instance=<id>` names the waking instance: it joins the
 *                                   presence on the card's sibling record, stamps a wake epoch (an ordering stamp, never a
 *                                   fence), and hands back each slot's digest.
 *   ah        (true, Discord ⏿)     replace one slot (`file=<path|->` · `text=<words>`) or add one line (`add=<line>`),
 *                                   base-checked; only the waking slots (#/open, #/attention) hold a cap; `span=` names the scale the write speaks at and lands as `span-<slot>` beside the last writer
 *   hum       (what remains after the fold, Confusion ◇)   measure each slot; `fold=<slot> line=<n>` moves one line to
 *                                   the ash ledger, and what stays reads as the card; a bare `hum <pet>` does the whole rest:
 *                                   it folds the pet's own talk by class (settled plain entries, one line per stream in `slot=`,
 *                                   default `#/open`; answered findings to the lane's `finding/<lane>#/findings`; protected rows to the
 *                                   day's ask) and, where hum's own lane-head gate reads the lane landed, the lane's other traces
 *                                   too (`@lararium/tw5/memory-close-fold`); each folded row takes `ash-ready` for o-takiage, and
 *                                   none deletes. `aperture=` bounds an unlanded or open lane's read (beat or narrower: its own talk alone); a closed, landed lane folds fully at every reach. `span=` scales the lines it writes (pulse the count, beat a cut note, measure and wider the note whole; unnamed, it follows the aperture). `streams=` and `lane=` retired: a
 *                                   passed one answers a note naming the bare form, then runs bare
 *   hum end   (the stream's end: hum carrying words)  a stream ends and its return lands on its own record:
 *                                   `hum <pet> [bearing=<ha.ka.ba>] file=<path|-> | text=<words> | record=<uri>[@<hash>]`
 *                                   lands the report under the pet's own name, once per key (`key=`, else the stream's
 *                                   bearing, else the words alone); `record=` names one already landed, read through the door
 *                                   first. The record stands first; then the pet's open wake edge (on the bearing) names it, and
 *                                   a seat standing in the bench closes. `end=compaction` hums a compaction: the summary lands
 *                                   as `hooili/<spirit-id>-<hash12>` with its lineage (`parent`, `record-base`, `depth`,
 *                                   `instance`), writes nothing to the card, and hands back the #/instances line the next
 *                                   stream files through `ah`. `witness=true` reads every landed return (and
 *                                   `transcripts=<dir|file>`) for the frame and the Personas (`@lararium/mesh/spirit-witness`):
 *                                   one receipt line each, one tally, exit 0. A harness hook and a hand type the same line
 *   ah offer=true (ʻālana, the offering)  a summon sets the mandate (`file=<path|->` · `text=<words>`, else the card's own
 *                                   `lane`), its lane's memory pointer (`lane=`), the grant's slice (`grant=`) and its
 *                                   offerer (`hand`, or `seat:<instance>`: a seat names `instance=`) on the spirit's shelf,
 *                                   `alana/<pet>`, BEFORE any instance wakes; each offering mints the next seq. A nudge, no
 *                                   authority: a re-offer over a standing mandate lands only from its offerer or a hand
 *   ah echo= (hoʻāla, the waking)  an instance echoes the mandate's hash om handed it (`echo=<hash> instance=<id>`): the echo lands
 *                                   as `<session> <hash> <seq> h<N>` on the sibling record, as lineage, `h<N>` the face
 *                                   that answered; under an offering, a slot write from an instance that has not echoed lands
 *                                   and carries an `unechoed:` notice, and one whose echo names another face than the one
 *                                   answering refuses `spirit-face-turned`, naming its cure (`face=N`)
 *   otakiage  (Aftermath ↺)         by a person's hand: write the ash lines ahead, then burn the residue the last distill mark
 *                                   covers and no link still reaches; the card stays
 *
 * BUNREI: THE KAMI DIVIDES UNDIMINISHED. Many instances may wear one pet at once, and none locks another out. What orders instances
 * rides the card's sibling record (`sideOf`, outside the carrier's render, so no wake moves the card's base): each waking instance
 * names itself in `instances-awake` (`<session> <iso> <seq>`, refreshed at every write the instance names, ordered by a door-minted seq and capped by count,
 * at most `PRESENCE_CAP`), and om names the siblings awake and each live instance's last carry. Concurrent writes merge: `ah add=`
 * appends and re-reads past a conflict, so a sibling's line survives; a whole-slot replace names the slot digest it read
 * (`base=`, required of an AI seat; om hands each slot's back) and, where the slot moved since, lands both versions in a
 * marked conflict stanza naming this writer and the slot's last writer, for hum to settle; hum's fold finds its line by content
 * and burns it only once the patch lands. Each instance's hoʻoili chain runs its own lineage. The crossing runs per instance and stays
 * advisory: between an instance's PreCompact mark and its own next wake, that instance's ah and hum (`instance=`) refuse `spirit-crossing`.
 *
 * THE WAKING CAPS REFUSE GROWTH, THE INSTANCE CHOOSES WHAT FOLDS; THE REST ADVISES. Budgets and the true-up cadence read from the record's own fields
 * (`slot-budget`, `record-budget`, `true-up-every`), the constants below their defaults. Residue and carries pass the strict
 * secret-shape guard, read uncut, before they land.
 *
 * A FIELD-SHAPED RECORD ANSWERS AS A CARD. Where the one address holds fields and no carrier (metadata as fields, naming its own
 * pet), the spirit wakes, trues and folds through those fields: `#/<name>` names the field `<name>`, written under the record's
 * live hash. Its presence, echoes and writers ride the same sibling record a shrine's do. The lone cards
 * (`spirit-card/<pet>`, `mask-card/<pet>`) rest in their shrines (work/lone-cards-home), and no door reads those seats.
 *
 * Meme: lar:///ha.ka.ba/kahua/memory/wave/spirit-om-ah-hum · research: lar:///ha.ka.ba/kahua/memory/research/spirit-lifecycle-code
 * · the ʻĀlana Circle: lar:///ha.ka.ba/lares/docs/pono/spirit-circle (ruling lar:///ha.ka.ba/kahua/memory/ruling/2026-11-25-alana-circle-code)
 */
import { FORGE_BRANCH, STAGE_ROOT } from "@lararium/mesh/stage-roots";
import { SPIRIT_BEARING, pinLine, recordRefOf } from "@lararium/mesh/spirit-summons";
import { gestureNamed, holderOf, mirrorOf, revokeStreamCard, seatHere, seatNamed, seatStamp } from "../seat-card.js";
import { ahTallyOf } from "@lararium/tw5/residue-math";
import { liveResidueHouse, tallyWrite } from "../residue-gauge.js";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { stdin } from "node:process";
import { faceRoot, readOwnHand, type HandReading } from "@lararium/node";
import { liveSurfaceDoors } from "./surface.js";
import { CARRIER_TYPE, isCarrierType } from "@lararium/mesh/carrier-type";
import {
  SHRINE_SLOTS, ASH_ROUNDS, INSTANCE_ID, CAS_ROUNDS, DISTILL_SLOT, LINEAGE_FIELDS, MEMORY_PREFIX, PET_NAME, PET_NAME_LAW, PRECOMPACT_CARD_CHARS,
  RESIDUE_CAP_CHARS, SLOT_DIGEST, SLUG_CHARS, SPIRIT_RECIPE, SPIRIT_SOURCES, SpiritRefusal, TRUE_UP_EVERY, OM_CAP_CHARS,
  advisoryLine, ashLedgerOf, attentionLines, attentionTitles, instancesLine, bytesOf, carryFields, carryFilter,
  carryDepth, carryInstanceOf, carryParent, carryParents, carryRows, compactionTitle, crossingRefusal, crossingWrite, digestOf, distillHold, landedOf,
  fieldsAndHashOf, foldAshLine, foldOut, settledSlotLines, guardWords, handRefusal, isCarry, leaseClaim, ledgerDescription, measure, namesTitleIn,
  omText, pickLine, presenceJoin, presenceLine, presenceRead, presenceSeenLine, rawSlug, redactedText, residueCut,
  residueFields, residueFilter, residueHash, residueOf, residueTitle, rowsOf, secretCount, shq, shrineSource, sideOf, slotBody,
  slotDigest, slotMissing, slotWriteBody, spiritHash, spiritIdOf, spiritRecordOf, spiritUnknown, starterText,
  testimonyLines, titleSlug, titlesOf, wakingCap, writerField,
  ALANA_DISPLAY, MANDATE_HASH, cardField, cardRecordOf, cardSlotHeld, echoJoin, echoReceipt, echoStands, echoTurned, mandateLines, offerHeld, offererOf, offeringDamaged, offeringOf, offeringRead, offeringWrite,
  type SpiritOffering, type SideWrite, type SlotWrite, type SpiritAwake, type SpiritCarry, type SpiritRecord, type SpiritRow, type SpiritSource,
} from "@lararium/mesh/spirit-shrine";
import { transcriptHandbacks, unreadWitness, witnessLine, witnessOf, witnessTally, type Witnessed } from "@lararium/mesh/spirit-witness";
import { STACK_SLOT, type SpiritHold, capHolder, capLine, profilesOf, sealedOf, spiritOf, stackBody, stackLine, stackOf, stackWrite } from "@lararium/mesh/spirit-stack";
import { FOLD_OPERATOR, UNFOLD_RANKS, WAKING_CARD_URI, WEAVE_URI, faceBound, narrowerRank, unfoldCall, unfoldRank, wakingCardCall, weaveCall, type UnfoldRank, type WakingRead } from "@lararium/mesh/spirit-unfold";
import { normalizeMemeSource } from "@lararium/tw5/meme-normalize";
import { ASH_READY, STREAM_STAGE, entryOf, noteFault, settledOf, streamRootOf, type StreamEntry } from "@lararium/tw5/stream-entries";
import { WEAVE_HEARD_FIELD, freshOf, heardCursorOf, heardEntryOf, heardLedgerMove, movesForward, sessionWriterOf, streamOrderOf, type HeardEntry } from "@lararium/tw5/stream-hearing";
import { ASK, entryClassOf, laneFold, type FoldWorld, type FoldWrite } from "@lararium/tw5/memory-close-fold";
import { stampCarrier } from "@lararium/memetic-frame";
import { COMPACTION_DISPLAY } from "../spirit-words.js";
import { HUM_ENDS, humEndOf, humReturns } from "../hum-end.js";
import { askLaunch, closeEdge, shrineWake, summonInstance, summonedStream, type Launch, type StreamLanding, type SummonCtx } from "./spirit-summon.js";
import { closeHuman, closedLine, openStreamsOf, type CloseAnswer, closeOnHost, humReturnOnHost, hostSideOf, revokeSeat, seatLane, seatOnHost, seatReturnOf, steerOnHost, steerSeat, type SeatReturn, type SeatSeams } from "./spirit-seat.js";
import { emit, refuseUsage } from "../render.js";
import { helpLines } from "../command-help.js";
import { LANE_FIELDS, defaultHeads, defaultLandedRead, finalHum, otakiageScoped, shedLanded, type LandedRead } from "./spirit-otakiage.js";
import { DoorUsage, guardDoor, runDoor, tryDoor, wordOf } from "./door-call.js";
import { actsOf, heardFilter, heardLine, identityLine, openActLines, openActsLine, seatOf, workOf, type WorkAct } from "../wake-reads.js";
import { owedLine } from "../verb-result.js";
import { tableCovers } from "../verb-table.js";
import type { ParsedArgs } from "../parse-args.js";

// THE PURE CORE STANDS IN `@lararium/mesh/spirit-shrine`: the addresses and defaults, the slot parse and digest, the card's text,
// the caps, the guard, the conflict stanza, the presence, epoch and crossing merges. This door keeps the door calls, the file and
// stdin reads, the clock and the hand gate, and carries the core's names on for its suites.
export {
  ATTENTION_TITLES, DEEP_CARRY, MEMORY_PREFIX, OM_CAP_CHARS, PRECOMPACT_CARD_CHARS, PRESENCE_CAP,
  RECORD_BUDGET_BYTES, RESIDUE_CAP_CHARS, SHRINE_SLOTS, TRUE_UP_EVERY, WAKING_SLOT_BUDGETS,
  advisoryLine, ashLedgerOf, instancesLine, budgetRefusal, compactionTitle, conflictStanza, crossingsOf, leaseOf, measure, omText,
  presenceLine, presenceOf, residueOf, residueTitle, secretCount, shq, sideOf, slotBody, slotDigest, stanzaVersions, starterText,
  testimonyLines, wakingCap,
} from "@lararium/mesh/spirit-shrine";

/** Every verb the spirit door answers. */
export const SPIRIT_VERBS = ["help", "om", "ah", "hum", "otakiage", "seat", "steer", "found"] as const;
type Verb = (typeof SPIRIT_VERBS)[number];

const RECIPE = SPIRIT_RECIPE;
const PET = PET_NAME;
const INSTANCE = INSTANCE_ID;
const SOURCES = SPIRIT_SOURCES;
type Source = SpiritSource;
type Record_ = SpiritRecord;
type Carry = SpiritCarry;
type Row = SpiritRow;
type Awake = SpiritAwake;

/** How otakiage reads the hand behind this command: the house gate over the command's own branch. A suite names its reading. */
export type HandRead = () => HandReading;

/**
 * Release by the hand: the gate's reading (`ctx.hand`, the house gate over this command's own branch) stands, or refuses by its
 * own code, an AI seat on the branch `hand-act-only` and a branch nothing attests `hand-unattested`.
 */
function releaseByHand(hand: HandRead, line: string): void {
  const read = hand();
  if ("refusal" in read) throw handRefusal(read.refusal, line);
}

function petOf(args: ParsedArgs, verb: string): string {
  const pet = args.positional[1];
  if (!pet) throw new DoorUsage(`a pet name is required (e.g. \`lares spirit ${verb} lares-alpha\`)`);
  if (!PET.test(pet)) throw new SpiritRefusal("spirit-pet-malformed", `spirit-pet-malformed: "${pet}" reads as no pet name (lower-case letters, digits and hyphens); name it as the record does: \`lares get filter='[prefix[${MEMORY_PREFIX}familiar/]!regexp[#]]'\``, 2);
  return pet;
}

/**
 * A switch the line names (`dry=true`): parseArgs files a typed `true`/`false` under flags, a seam may hand it as an option,
 * and the door reads both, so a preview the person typed never lands as the act.
 */
const switchOf = (args: ParsedArgs, name: string): boolean => args.flags[name] === true || wordOf(args.options[name]) === "true";

/** One door call; a refusal the door already printed rides out as its exit. */
async function door(args: ParsedArgs, label: string, verb: string, verbArgs: Record<string, unknown>): Promise<Record<string, unknown>> {
  const ran = await runDoor(args, `spirit ${label}`, { verb, args: verbArgs }, { carryOwed: owedCarry !== null });
  if (!ran.ok) throw new Printed(ran.exit);
  if (typeof ran.output["face"] === "number") answeredFace = ran.output["face"];
  // THE RESIDUE TALLY (work/residue-gauge act 1): an `ah` write by a seated stream lands its bytes on its lane's tally; the
  // operator's own hand holds no seat and tallies none. A failed tally never refuses the write.
  if (label === "ah") {
    try {
      const seat = (() => { try { return seatStamp(seatHere(process.cwd()), process.cwd()); } catch { return null; } })();
      const tally = ahTallyOf(label, verb, verbArgs, seat);
      if (tally !== null) await tallyWrite(liveResidueHouse(), tally);
    } catch { /* the gauge never refuses a write */ }
  }
  const owed = owedCarry !== null ? owedLine(ran.output) : null;
  if (owed !== null) owedCarry!.push(owed);
  return ran.output;
}
/**
 * THE WAKE NEVER LOSES THE SHRINE TO ITS OWN BOOKKEEPING: while `om` stamps its key, lease and presence, an owed answer
 * rides here instead of refusing before the card, and the wake names each in its testimony (sealed-store#/owed). Null
 * outside that span: every other write refuses `owed` as any door does.
 */
let owedCarry: string[] | null = null;
/**
 * THE FACE THAT ANSWERED: the island names the face each door call answered from (the mount's, or the face `face=N` named), and
 * the door keeps the latest word for this command. An echo records it; a slot write from an instance whose echo names another
 * face refuses `spirit-face-turned` (plan/companion-context #/4). Null where no answer named a face.
 */
let answeredFace: number | null = null;
class Printed extends Error { constructor(readonly exit: number) { super("printed"); } }

/** A record's fields and its live hash (the base a put names), read on the record lens. */
async function recordOf(args: ParsedArgs, label: string, title: string): Promise<{ fields: Record<string, string>; hash: string | null }> {
  return fieldsAndHashOf(await door(args, label, "tiddler-get", { recipe: RECIPE, title }));
}
const fieldsOf = async (args: ParsedArgs, label: string, title: string): Promise<Record<string, string>> => (await recordOf(args, label, title)).fields;

/**
 * Resolve a pet name to its record. THE ONE RECORD answers (`shrine/spirit/<pet>`: a carrier with slots, or a field-shaped
 * record naming its own pet). No other seat answers a pet. Null where none answers and `soft`.
 */
async function resolveRecord(args: ParsedArgs, label: string, pet: string, soft = false): Promise<Record_ | null> {
  const one = spiritOf(pet);
  const stands = await door(args, label, "tiddler-get", { recipe: RECIPE, title: one });
  const oneFields = fieldsAndHashOf(stands).fields;
  if (isCarrierType(oneFields["type"])) {
    const out = await door(args, label, "tiddler-get", { recipe: RECIPE, title: one, meme: true, aperture: "measure" });
    if (out["meme"]) return spiritRecordOf({ pet, kind: "shrine", uri: one, out }, oneFields, await fieldsOf(args, label, sideOf(pet)));
  } else if (oneFields["pet"] === pet) return cardRecordOf(pet, one, stands, await fieldsOf(args, label, sideOf(pet)));
  // THE ONE ROOT ALONE: no other root answers a pet.
  if (soft) return null;
  throw spiritUnknown(pet);
}

/**
 * A pet's record, founded where none answers: the starter shrine lands at the one root (the skeleton `om` prints, its entry naming
 * the verb that founded it), then the record reads back. A writing verb never refuses `spirit-unknown`.
 */
async function foundedRecord(args: ParsedArgs, ctx: Ctx, label: string, pet: string): Promise<Record_> {
  const standing = await resolveRecord(args, label, pet, true);
  if (standing !== null) return standing;
  const at = ctx.now().toISOString().slice(0, 10);
  const words = SHRINE_SLOTS.map(([slot, prompt]) => {
    const body = slot === "#/entry" ? `! ${pet} ~ a spirit's record\n\nFounded by \`lares spirit ${label}\` on ${at}; each instance reads it at om, speaks at ah, folds at hum.` : prompt;
    return `<<~ ahu slot=\`${slot}\`>>\n\n${body}\n\n<<~/ahu>>`;
  }).join("\n\n");
  const receipt = await door(args, label, "tiddler-put", { recipe: RECIPE, title: spiritOf(pet), text: shrineCarrier(pet, words), create: true });
  const decision = String(receipt["decision"] ?? "");
  if (decision !== "put" && decision !== "noop" && decision !== "exists") throw new SpiritRefusal("spirit-write-refused", `spirit-write-refused: the tiddler door answered ${decision || "nothing"} founding ${spiritOf(pet)}; nothing landed. Read it: \`lares get title=${shq(spiritOf(pet))}\``, 4);
  return (await resolveRecord(args, label, pet))!;
}

// ── THE FOLD ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** The module the lares-lararium skin packs the fold operators under. */
const FOLD_MODULE = "lar:///ha.ka.ba/lararium/tw5/filters/meme-fold";
/** The most a fold's render answers in one call (the tiddler door's own ceiling). */
const FOLD_RENDER_BYTES = 262_144;

/** What a fold asks: the rank `aperture=` names (a rank, a level 0..20, or the gauge's pair), else the verb's own, and the face its commands carry. */
interface FoldAsk { readonly rank: UnfoldRank; readonly named: boolean; readonly face: string | null }
function foldAsk(args: ParsedArgs, fallback: UnfoldRank): FoldAsk {
  const word = wordOf(args.options["aperture"]);
  const rank = word === null ? fallback : unfoldRank(word);
  if (rank === null) throw new DoorUsage(`aperture= names one of ${UNFOLD_RANKS.join(" · ")}, a level 0..20, or the pair (10/measure); got "${word}"`);
  const face = wordOf(args.options["face"]);
  if (unfoldCall("pet", rank, face) === null) throw new DoorUsage(`face= names a face number or handle; got "${face}"`);
  return { rank, named: word !== null, face };
}

/**
 * The scale a call speaks at (`span=`), apart from the scale it takes in (`aperture=`): a rank, a level 0..20, or the gauge's pair.
 * Unnamed, it follows the aperture a hand names, else the verb's own `fallback`. Null where neither names one.
 */
function spanOf(args: ParsedArgs, fallback: UnfoldRank | null): UnfoldRank | null {
  const word = wordOf(args.options["span"]);
  if (word === null) {
    const taken = wordOf(args.options["aperture"]);
    return taken === null ? fallback : unfoldRank(taken);
  }
  const rank = unfoldRank(word);
  if (rank === null) throw new DoorUsage(`span= names one of ${UNFOLD_RANKS.join(" · ")}, a level 0..20, or the pair (10/measure); got "${word}"`);
  return rank;
}

/**
 * A spirit as the wiki folded it; `rank` names the grain that answered. `carrier` null names why no fold stands: the skin
 * answered nothing (`absent`), the render's door refused (`refused`, its words kept), or the fold ran past the render's ceiling
 * even at pulse (`truncated`).
 */
interface Fold { readonly asked: UnfoldRank; readonly rank: UnfoldRank; readonly carrier: string | null; readonly unfolded?: "absent" | "truncated" | { readonly refused: string } }

/**
 * THE SPIRIT FOLDS IN THE WIKI. This door sends the wiki's render verb ONE macro call and prints what the engine answers: the
 * shrine (or, with no shrine, the card) as a folded carrier, recomposed, cut and stamped inside the wiki that holds the records
 * (the lares-lararium skin's `spirit-fold`). A fold past `room` (a wake's cap) asks one grain narrower, so the carrier always
 * rides whole; a hand naming its aperture names no room. The fold never fails a wake: a wiki whose skin holds no fold, a render
 * door that refuses (a cap, a vessel whose render verb reads other args) and a fold past the ceiling each answer no carrier and say
 * which, and the caller reads as it read before the fold stood.
 */
async function foldSpirit(args: ParsedArgs, pet: string, ask: FoldAsk, room: number | null): Promise<Fold> {
  let rank = ask.rank;
  for (;;) {
    const answer = await tryDoor(args, { verb: "wiki-render", args: { recipe: RECIPE, text: unfoldCall(pet, rank, ask.face)!, form: "text", maxBytes: FOLD_RENDER_BYTES } });
    if (!answer.ok) return { asked: ask.rank, rank, carrier: null, unfolded: { refused: answer.message } };
    const out = answer.output;
    const carrier = typeof out["text"] === "string" ? out["text"].replace(/\s+$/, "") : "";
    if (carrier === "") return { asked: ask.rank, rank, carrier: null, unfolded: "absent" };
    const cut = out["truncated"] === true;
    const narrower = cut || (room !== null && carrier.length > room) ? narrowerRank(rank) : null;
    if (narrower === null) return cut ? { asked: ask.rank, rank, carrier: null, unfolded: "truncated" } : { asked: ask.rank, rank, carrier };
    rank = narrower;
  }
}
/** What an answer carries of a fold. */
const foldData = (f: Fold): Record<string, unknown> => ({
  aperture: f.rank, ...(f.rank === f.asked ? {} : { asked: f.asked }), folded: f.carrier !== null,
  ...(f.carrier === null ? { unfolded: typeof f.unfolded === "object" ? "refused" : f.unfolded ?? "absent" } : { carrier: f.carrier }),
});
/** No fold stands: the line names which of the three reasons, and the read that shows or cures it. */
function unfoldedLine(f: Fold, uri: string): string {
  if (typeof f.unfolded === "object") {
    return `The wiki's render door refused the fold (${redactedText(f.unfolded.refused).replace(/\s+/g, " ").slice(0, 240)}), so this read stands unfolded. Read the carrier itself: lares get title=${shq(uri)} recipe=${RECIPE} aperture=arc`;
  }
  if (f.unfolded === "truncated") {
    return `The fold ran past the render's ${FOLD_RENDER_BYTES}-byte ceiling even with every slot folded (truncated at the cap), so this read stands unfolded. Read the carrier by page: lares get title=${shq(uri)} recipe=${RECIPE} aperture=arc`;
  }
  return `This wiki's lares-lararium skin answered no ${FOLD_OPERATOR} (a house skin adopted before the fold holds none), so this read stands unfolded. Read whether the skin holds it: lares get filter='[[${FOLD_MODULE}]is[shadow]]' recipe=${RECIPE}`;
}

/** The weave as a wake read it: the rank it folded at, and the folded carrier, or the one line that names its read. */
interface Weave { readonly rank: UnfoldRank; readonly text: string; readonly folded: boolean }
/**
 * OM TELLS EVERY STREAM THE WEAVE (lar:///ha.ka.ba/lares/api/pono/weave): one render folds the canon meme at the wake's own rank,
 * through the skin's general `meme-fold`. Like the spirit's fold, it never fails a wake: a wiki holding no weave, or a render
 * door that refuses, answers one line naming the read that shows it.
 */
async function weaveOf(args: ParsedArgs, rank: UnfoldRank, face: string | null): Promise<Weave> {
  const answer = await tryDoor(args, { verb: "wiki-render", args: { recipe: RECIPE, text: weaveCall(rank, face), form: "text", maxBytes: FOLD_RENDER_BYTES } });
  const text = answer.ok && typeof answer.output["text"] === "string" && answer.output["truncated"] !== true ? answer.output["text"].replace(/\s+$/, "") : "";
  if (text !== "") return { rank, text, folded: true };
  const why = answer.ok ? "the weave answered nothing in this wiki" : `the render door refused the weave (${redactedText(answer.message).replace(/\s+/g, " ").slice(0, 160)})`;
  return { rank, text: `${why}; read it: lares get title=${WEAVE_URI} recipe=${RECIPE} aperture=arc`, folded: false };
}
const weaveData = (w: Weave): Record<string, unknown> => ({ weave: { uri: WEAVE_URI, aperture: w.rank, folded: w.folded } });

/**
 * OM RENDERS THE WAKING CARD (lar:///ha.ka.ba/lares/templates/waking-card): one render composes the weave, the seat's identity,
 * the work's open acts, the comms, the landing, the floor, the grant and the close from the house's own records, each folded at
 * the wake's rank. A wiki whose canon holds no template, or a render door that refuses, answers null, and the wake reads those
 * integrities line by line instead; the card never fails a wake.
 */
async function cardOfWake(args: ParsedArgs, pet: string, stream: string, rank: UnfoldRank, face: string | null, budget: number | null, holders: string | null = null): Promise<{ readonly text: string; readonly weave: UnfoldRank } | null> {
  // The work record's acts ride in whole: om reads them (one shape reader) and hands the template their lines.
  const acts = openActLines((await workActsOf(args, pet)), rank);
  const read: WakingRead = { acts: acts?.lines ?? null, scan: acts?.scan ?? null, holders };
  // The card keeps its holders and acts at every size: past the budget, only the weave's slots fold, a rank at a time.
  for (let weave: UnfoldRank | null = rank; weave !== null; weave = narrowerRank(weave)) {
    const call = wakingCardCall(pet, rank, stream === pet ? null : stream, face, { ...read, weave });
    if (call === null) return null;
    try {
      const answer = await tryDoor(args, { verb: "wiki-render", args: { recipe: RECIPE, text: call, form: "text", maxBytes: FOLD_RENDER_BYTES } });
      if (!answer.ok || typeof answer.output["text"] !== "string" || answer.output["truncated"] === true) return null;
      const text = answer.output["text"].replace(/[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n").trim();
      if (text === "") return null;
      if (budget === null || text.length <= budget || narrowerRank(weave) === null) return { text, weave };
    } catch {
      return null;
    }
  }
  return null;
}

/** The work record's acts as a wake reads them; null where no record answers. */
async function workActsOf(args: ParsedArgs, pet: string): Promise<WorkAct[] | null> {
  try {
    const answer = await tryDoor(args, { verb: "tiddler-get", args: { recipe: RECIPE, title: workOf(pet) } });
    const text = answer.ok ? (answer.output["tiddler"] as { fields?: Record<string, unknown> } | null | undefined)?.fields?.["text"] : undefined;
    return typeof text === "string" ? actsOf(text) : null;
  } catch {
    return null;
  }
}

/** The stack's holders as card rows: each cap's name, who strings it and that it stands set; a value never rides. */
const holderRows = (stack: readonly SpiritHold[]): string | null =>
  stack.length === 0 ? null : stack.map((h) => `* ${h.cap.replace(/^lar:\/\/\/(?:spirit\.)?/, "")} (${h.held}) set`).join("\n");
/** The room the wake's testimony, doors and narrowed shrine fold keep past the card; the card folds its weave slots to fit the rest. */
const CARD_RESERVE_CHARS = 2400;
/** The room a first wake's starter shrine skeleton takes past the card. */
const STARTER_RESERVE_CHARS = 2000;
/** The narrowest rank a wake actually rendered at: the asked rank, narrowed by the shrine's fold and the weave's fold where they ran narrower. */
const spanRendered = (asked: UnfoldRank, ...ran: ReadonlyArray<UnfoldRank | null>): UnfoldRank =>
  ran.reduce<UnfoldRank>((low, r) => (r !== null && UNFOLD_RANKS.indexOf(r) < UNFOLD_RANKS.indexOf(low) ? r : low), asked);

/** The stream's seat as a wake read it: the seat, its holder, and the line; null where no seat answers. */
interface SeatRead { readonly uri: string; readonly holder: string; readonly line: string }
/** OM NAMES WHO THIS STREAM STANDS AS (widened act 4), from the seat card; a seat standing nowhere, or a refusal, leaves it out. */
async function seatOfWake(args: ParsedArgs, uri: string | null, rank: UnfoldRank): Promise<SeatRead | null> {
  if (uri === null) return null;
  try {
    const answer = await tryDoor(args, { verb: "tiddler-get", args: { recipe: RECIPE, title: uri } });
    const fields = answer.ok ? (answer.output["tiddler"] as { fields?: Record<string, unknown> } | null | undefined)?.fields ?? null : null;
    const line = identityLine(uri, fields, rank);
    return line === null ? null : { uri, holder: String(fields?.["holder"] ?? ""), line };
  } catch {
    return null;
  }
}

/** The stream's unread partner beats as a wake heard them: the stream, how many stand unread, and the line; null where none answers. */
interface HeardRead { readonly stream: string; readonly unread: number; readonly line: string }
/**
 * OM HEARS THE STREAM'S COMMS VIA TIDDLYWIKI (lar:///ha.ka.ba/lares/api/pono/weave#/hearing): one filter read of `[lares.heard[<stream>]]`, the
 * partner beats past the seat's heard cursor at the reader's pace, compact at the wake's rank (`wake-reads`). A wiki whose skin
 * holds no heard operator, or a refusal, leaves the line out: the wake never stops for its hearing.
 */
async function heardOfWake(args: ParsedArgs, stream: string, seat: string | null, rank: UnfoldRank): Promise<HeardRead | null> {
  try {
    const listed = await tryDoor(args, { verb: "wiki-filter", args: { recipe: RECIPE, filter: heardFilter(stream, seat), fields: ["title", "note", "writer", "stream", "seat"] } });
    if (!listed.ok) return null;
    const rows = rowsOf(listed.output);
    const line = heardLine(stream, rows, rank, seat);
    return line === null ? null : { stream, unread: rows.length, line };
  } catch {
    return null;
  }
}

/** The work record's open acts as a wake read them: the record, how many acts stand open, and the line; null where none answers. */
interface WorkRead { readonly uri: string; readonly open: number; readonly line: string }
/**
 * OM NAMES THE WORK'S OPEN ACTS (lar:///ha.ka.ba/lares/api/pono/weave#/work-drives): the work drives, so a waking body reads the acts
 * its Spirit's work record holds open, compact at the wake's rank (`wake-reads`). Like the weave, it never fails a wake: a record
 * that stands nowhere, or a door that refuses, leaves the line out.
 */
async function workOfWake(args: ParsedArgs, pet: string, rank: UnfoldRank): Promise<WorkRead | null> {
  const uri = workOf(pet);
  try {
    const answer = await tryDoor(args, { verb: "tiddler-get", args: { recipe: RECIPE, title: uri } });
    const text = answer.ok ? (answer.output["tiddler"] as { fields?: Record<string, unknown> } | null | undefined)?.fields?.["text"] : undefined;
    if (typeof text !== "string") return null;
    const acts = actsOf(text);
    const line = openActsLine(uri, acts, rank);
    return line === null ? null : { uri, open: acts.filter((a) => a.open).length, line };
  } catch {
    return null;
  }
}

/** A wake around a folded carrier: the lead above the declaration, the carrier whole, the testimony, the weave and the doors past its release. */
function foldedWake(pet: string, fold: Fold & { carrier: string }, parts: { lead: string | null; testimony: readonly string[]; attention: string | null; weave: string }, cap: number | null): string {
  const doors = `True a slot: lares spirit ah ${pet} slot='#/<name>' file=<path> (or add=<line>) · fold a line to ash: lares spirit hum ${pet} · widen or narrow this read: lares spirit om ${pet} aperture=<${UNFOLD_RANKS.join("|")}>`;
  const narrowed = fold.rank === fold.asked ? [] : [`This wake folds to ${fold.rank} to ride whole under the wake cap; the wider read: lares spirit om ${pet} aperture=${fold.asked}`];
  const head = `${parts.lead === null ? "" : `${parts.lead}\n\n`}${fold.carrier}\n\n${[...narrowed, ...parts.testimony].join("\n")}`;
  const tail = `\n\n${parts.weave}\n\n${doors}`;
  const left = cap === null ? Infinity : cap - head.length - tail.length - 1;
  const attention = parts.attention === null || left <= 0 ? "" : `\n${parts.attention.length <= left ? parts.attention : `${parts.attention.slice(0, Math.max(0, left - 40))}\n… the attention unfold cut at the wake cap`}`;
  return `${head}${attention}${tail}`;
}

/**
 * A COMPARE-AND-SWAP ON THE RECORD'S FIELDS. Each round reads the fields and their live hash, asks `change` what to write over
 * them (null writes nothing), and puts under that hash as its base; a record that moved meanwhile answers `conflict`, and the
 * round reads again, bounded. Answers the fields the write landed over.
 */
async function casFields(args: ParsedArgs, label: string, uri: string, change: (fields: Record<string, string>) => SideWrite): Promise<Record<string, string>> {
  for (let round = 0; round < CAS_ROUNDS; round++) {
    const { fields, hash } = await recordOf(args, label, uri);
    const wants = change(fields);
    if (wants === null) return fields;
    const receipt = await door(args, label, "tiddler-put", {
      recipe: RECIPE, title: uri, ...(hash !== null ? { base: hash } : {}),
      ...(wants.patch && Object.keys(wants.patch).length > 0 ? { fields: wants.patch } : {}), ...(wants.unset && wants.unset.length > 0 ? { unset: [...wants.unset] } : {}),
    });
    const decision = String(receipt["decision"] ?? "");
    if (decision === "put" || decision === "noop") return fields;
    if (decision !== "conflict") throw new SpiritRefusal("spirit-write-refused", `spirit-write-refused: the tiddler door answered ${decision || "nothing"} for ${uri}'s fields; read it: \`lares get title=${shq(uri)} aperture=measure\``, 4);
  }
  throw new SpiritRefusal("spirit-write-refused", `spirit-write-refused: ${uri} kept moving under ${CAS_ROUNDS} reads, so its fields took nothing; run the act again once the record settles`, 4);
}

/** Patch the record's own fields (and unset some), under its live hash. */
async function writeFields(args: ParsedArgs, label: string, rec: Record_, patch: Record<string, string>, unset: readonly string[] = []): Promise<void> {
  await casFields(args, label, rec.uri, () => ({ patch, unset }));
}

/** Patch the card's sibling record (presence, epoch, crossing, distill mark, last writers), under its live hash; never the card. */
async function writeSide(args: ParsedArgs, label: string, rec: Record_, patch: Record<string, string>, unset: readonly string[] = []): Promise<void> {
  await casFields(args, label, rec.side, () => ({ patch, unset }));
}

/** The record's stable key: its `spirit-id`, minted once from its address and the base it first answered. */
async function keyOf(args: ParsedArgs, label: string, rec: Record_): Promise<string> {
  if (rec.id !== null) return rec.id;
  const id = spiritIdOf(rec.uri, rec.base);
  if (rec.uri === spiritOf(rec.pet) || rec.kind === "card") await writeFields(args, label, rec, { "spirit-id": id });
  return id;
}

/** One slot read: its framed text, its body, and the partial base that patches it. */
async function readSlot(args: ParsedArgs, label: string, rec: Record_, slot: string): Promise<{ text: string; body: string; base: string } | null> {
  if (slot === STACK_SLOT) {
    // THE STACK READS AS A SLOT: one cap per line off the record's live tags and fields, under the record hash a stack write names.
    const { fields, hash } = await recordOf(args, label, rec.uri);
    const body = stackBody(stackOf(fields));
    return { text: body, body, base: hash ?? "" };
  }
  if (rec.kind === "card") {
    // A card's slot reads its field, live, with the record hash a field write names; a field not yet standing reads empty.
    const field = cardField(slot);
    if (field === null) return null;
    const { fields, hash } = await recordOf(args, label, rec.uri);
    const body = fields[field] ?? "";
    return { text: body, body, base: hash ?? "" };
  }
  if (!rec.slots.some((s) => s.slot === slot)) return null;
  const out = await door(args, label, "tiddler-get", { recipe: RECIPE, title: rec.uri, meme: true, slot });
  const meme = out["meme"] as { slotText?: string; canonicalHash?: string } | undefined;
  if (typeof meme?.slotText !== "string") return null;
  return { text: meme.slotText, body: slotBody(meme.slotText), base: String(meme.canonicalHash ?? "") };
}

/**
 * One slot write under the base its read named, every kind through the tiddler door's `tiddler-put`: a shrine's as the text of the
 * slot's own title (`<uri>#/x`) under the partial base its slot read handed back, a card's as its field under the card's hash, the
 * stack as its tags and fields. Each answers in the put's own words: `put`, `noop` or `conflict`, and `canonicalHash` names the
 * base the next write hands back (the carrier's, where the put recomposed a family; else the record's).
 */
async function patchSlot(args: ParsedArgs, label: string, rec: Record_, slot: string, body: string, base: string): Promise<Record<string, unknown>> {
  if (slot === STACK_SLOT) {
    // THE STACK WRITES AS ITS TAGS AND FIELDS, one put under the hash the read named: a cap gained takes its tag and its field,
    // a cap dropped loses both, so a filter over the tag and a read of the field never disagree.
    const { fields, hash } = await recordOf(args, label, rec.uri);
    const write = stackWrite(fields, body);
    if (write === null) return { decision: "noop", canonicalHash: hash ?? "" };
    if ("code" in write) throw new SpiritRefusal(write.code, `${write.code}: ${write.why}; nothing landed. The stack as it stands: \`lares spirit hum ${rec.pet} fold='${STACK_SLOT}'\``, 4);
    const receipt = await door(args, label, "tiddler-put", {
      recipe: RECIPE, title: rec.uri, ...(base !== "" ? { base } : {}),
      ...(Object.keys(write.patch).length > 0 ? { fields: write.patch } : {}), ...(write.unset.length > 0 ? { unset: write.unset } : {}),
    });
    return baseNamed(receipt);
  }
  // A SHRINE'S SLOT READS AS A TIDDLER: its text put lands on `<uri>#/x` and recomposes the family in the root's turn (absence keeps).
  if (rec.kind !== "card") return baseNamed(await door(args, label, "tiddler-put", { recipe: RECIPE, title: `${rec.uri}${slot}`, text: body, ...(base !== "" ? { base } : {}) }));
  return baseNamed(await door(args, label, "tiddler-put", { recipe: RECIPE, title: rec.uri, ...(base !== "" ? { base } : {}), fields: { [cardField(slot)!]: body } }));
}

/** A put's answer with the base its next write names: the carrier's where the put recomposed a family, else the record's. */
const baseNamed = (receipt: Record<string, unknown>): Record<string, unknown> =>
  ({ ...receipt, canonicalHash: String(receipt["canonicalHash"] ?? receipt["hash"] ?? "") });

// ── the ʻĀlana Circle: the offering and the echo ─────────────────────────────────────────────────────────────────────

/** The offering the spirit's shelf holds, or null where no summon offered one. */
async function offeringFor(args: ParsedArgs, label: string, pet: string): Promise<SpiritOffering | null> {
  return offeringRead(pet, (await recordOf(args, label, offeringOf(pet))).fields);
}

/** Does the hand gate read a person's hand behind this command (its /proc peer walk, never the harness mark alone)? */
function handHolds(ctx: Ctx): boolean {
  const read = ctx.hand();
  return "admit" in read && read.admit === "hand";
}

/**
 * WHO STRINGS A CAP. Any instance: a cap names what the spirit holds and grants nothing, so a seat strings a profile's cap, the
 * familiar's included (it asks for the operator's attention; operator, 2026-11-25). The mandate's cap alone lands by the door's
 * own act, so the hash on the stack always names an offering the shelf holds.
 */
function capHolds(pet: string, cap: string): void {
  if (capHolder(cap) === "door") throw new SpiritRefusal("spirit-cap-held", `spirit-cap-held: ${cap} lands by the door's own act and never by a slot verb; nothing landed. A summon offers the mandate: \`lares spirit ah ${pet} offer=true file=<mandate>\``, 4);
}

/** The echo receipt a slot write carries (see `echoReceipt`): a damaged shelf throws its refusal; an unechoed write answers its notice. */
async function echoHolds(args: ParsedArgs, label: string, rec: Record_, instance: string | null, ctx: Ctx): Promise<string | null> {
  const turned = echoTurned(rec.pet, rec.sideFields, instance, answeredFace, label);
  if (turned !== null) throw turned;
  const receipt = echoReceipt(rec.pet, await offeringFor(args, label, rec.pet), rec.sideFields, instance, handHolds(ctx));
  if (receipt === null) return null;
  if ("refusal" in receipt) throw receipt.refusal;
  return receipt.notice;
}

/**
 * ʻĀLANA: A SUMMON OFFERS FIRST. The mandate (the words given, else the card's own `lane`), its sha256, the lane's memory pointer
 * (`lane=`, else the record itself) and the grant's slice (`grant=`) land on the shelf under its live hash, each offering
 * minting the next seq; no instance wakes here, and no presence moves. The words pass the strict secret-shape guard first.
 */
async function summon(args: ParsedArgs, ctx: Ctx, pet: string): Promise<number> {
  const strayOffer = ([["slot", args.options["slot"]], ["add", args.options["add"]], ["base", args.options["base"]], ["echo", args.options["echo"]]] as const).find(([, v]) => v !== undefined);
  if (strayOffer !== undefined) throw new DoorUsage(`offer=true lands an ${ALANA_DISPLAY} alone: the mandate (file=<path|-> or text=<words>; neither offers the card's own lane), lane=<memory uri>, grant=<slice>; no --${strayOffer[0]}`);
  const file = wordOf(args.options["file"]);
  const text = typeof args.options["text"] === "string" ? args.options["text"] : null;
  if (file !== null && text !== null) throw new DoorUsage("offer=true names one mandate: file=<path|-> or text=<words>");
  // WHO OFFERS: a hand, or a seat by the instance it names; an offering carries no authority beyond a nudge, so its offerer rides it.
  const instance = wordOf(args.options["instance"]);
  if (instance !== null && !INSTANCE.test(instance)) throw new DoorUsage("instance= names a session id (letters, digits, '-' and '_')");
  const offeredBy = offererOf(handHolds(ctx), instance);
  if (offeredBy === null) throw new DoorUsage(`a seat's offer=true names its own instance, so the shelf records who offered: \`lares spirit ah ${pet} offer=true file=<mandate> instance=<id>\``);
  const rec = await foundedRecord(args, ctx, "ah", pet);
  // A SEALED LANE STAYS HOME: the bare offer's fallback copies the card's lane onto the shelf, and om hands the shelf's words
  // to every instance it wakes, so a lane the card seals never rides that fallback; the summoner names the words.
  if (file === null && text === null && sealedOf(rec.fields).has("lane")) {
    throw new SpiritRefusal("spirit-lane-sealed", `spirit-lane-sealed: ${rec.uri} seals its lane, so a bare offer=true never copies it onto the shelf; nothing landed. Name the mandate: \`lares spirit ah ${pet} offer=true file=<mandate>\` (or text=<words>)`, 4);
  }
  const words = file !== null ? await sourceText("file", file) : text ?? rec.fields["lane"] ?? "";
  if (words.trim() === "") throw new DoorUsage(`offer=true names the mandate: file=<path|-> or text=<words> (${rec.uri} holds no lane field to offer)`);
  const lane = wordOf(args.options["lane"]) ?? rec.uri;
  const grant = typeof args.options["grant"] === "string" ? args.options["grant"].trim() : "";
  const shapes = secretCount(`${words}\n${lane}\n${grant}`);
  if (shapes > 0) throw new SpiritRefusal("spirit-secret-shaped", `spirit-secret-shaped: the ${ALANA_DISPLAY} holds ${shapes} secret-shaped string(s), so nothing landed; clear them, then offer again: \`lares spirit ah ${pet} offer=true file=<scrubbed path>\``, 4);
  const uri = offeringOf(pet);
  for (let round = 0; round < CAS_ROUNDS; round++) {
    const { fields, hash } = await recordOf(args, "ah", uri);
    const held = offerHeld(pet, offeringRead(pet, fields), offeredBy);
    if (held !== null) throw held;
    const w = offeringWrite(fields, pet, words, lane, grant, offeredBy);
    const receipt = await door(args, "ah", "tiddler-put", { recipe: RECIPE, title: uri, text: w.text, fields: w.fields, ...(hash !== null ? { base: hash } : {}) });
    const decision = String(receipt["decision"] ?? "");
    if (decision === "conflict") continue;
    if (decision !== "put" && decision !== "noop") throw new SpiritRefusal("spirit-write-refused", `spirit-write-refused: the tiddler door answered ${decision || "nothing"} for ${uri}; read the shelf: \`lares get title=${shq(uri)}\``, 4);
    const wake = `lares spirit om ${pet} instance=<id>`;
    emit(args, {
      ok: true, data: { pet, uri, record: rec.uri, mandate: w.hash, seq: w.seq, lane, grant, offeredBy, decision, wake },
      human: () => console.log(`${ALANA_DISPLAY} offered: ${uri} (seq ${w.seq})\n  mandate: ${w.hash}\n  an instance wakes by: ${wake}, then echoes the hash: lares spirit ah ${pet} echo=${w.hash} instance=<id>`),
    });
    return 0;
  }
  throw new SpiritRefusal("spirit-write-refused", `spirit-write-refused: ${uri} kept moving under ${CAS_ROUNDS} reads, so no ${ALANA_DISPLAY} landed; offer again once the shelf settles`, 4);
}

/**
 * HOʻĀLA: THE INSTANCE ECHOES. An instance names the mandate's hash its om handed it; where it names the standing mandate, the echo lands
 * on the sibling record (`<session> <hash> <seq>`, the seq door-minted) and the instance joins the presence.
 */
async function echo(args: ParsedArgs, ctx: Ctx, pet: string, hash: string): Promise<number> {
  const instance = wordOf(args.options["instance"]);
  if (instance === null || !INSTANCE.test(instance)) throw new DoorUsage(`echo= rides beside instance=<id>: the instance that echoes names itself (\`lares spirit ah ${pet} echo=<hash> instance=<id>\`)`);
  if (!MANDATE_HASH.test(hash)) throw new DoorUsage(`echo= names the mandate's hash as om handed it (64 hex): \`lares spirit om ${pet} instance=${instance}\``);
  const strayEcho = ([["slot", args.options["slot"]], ["add", args.options["add"]], ["text", args.options["text"]], ["file", args.options["file"]], ["base", args.options["base"]]] as const).find(([, v]) => v !== undefined);
  if (strayEcho !== undefined) throw new DoorUsage(`echo= lands alone; no --${strayEcho[0]}`);
  const rec = await foundedRecord(args, ctx, "ah", pet);
  // An instance re-echoes under the face it woke under alone: an echo under a turned mount would re-home it.
  const turned = echoTurned(pet, rec.sideFields, instance, answeredFace, "ah");
  if (turned !== null) throw turned;
  const offering = await offeringFor(args, "ah", pet);
  if (offering === null) throw new SpiritRefusal("spirit-unoffered", `spirit-unoffered: no ${ALANA_DISPLAY} stands on ${offeringOf(pet)}, so the echo answers no mandate; nothing landed. A summon offers first: \`lares spirit ah ${pet} offer=true file=<mandate>\``, 4);
  if (offering.damaged) throw offeringDamaged(pet, offering);
  if (hash !== offering.hash) {
    throw new SpiritRefusal("spirit-echo-mismatch", `spirit-echo-mismatch: the echo ${hash.slice(0, 12)} names no mandate standing on ${offering.uri} (seq ${offering.seq} reads ${offering.hash.slice(0, 12)}); nothing landed. Read the mandate again: \`lares spirit om ${pet} instance=${instance}\``, 4);
  }
  let seq = 0;
  await casFields(args, "ah", rec.side, (fields) => { const joined = echoJoin(fields, pet, instance, hash, answeredFace); seq = joined.seq; return joined.write; });
  await joinPresence(args, rec, instance, ctx);
  emit(args, {
    ok: true, data: { pet, uri: rec.uri, instance: `${pet}:${instance}`, echo: hash, seq, offering: offering.uri, offerSeq: offering.seq, face: answeredFace },
    human: () => console.log(`echoed: ${pet}:${instance} answers the ${ALANA_DISPLAY} (seq ${offering.seq}, mandate ${hash.slice(0, 12)}); its slot writes land`),
  });
  return 0;
}

// ── the crossing ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** The seams a suite names: the hand reading (the house gate over this command's own branch), the clock, the launch cap and the edge door. */
export interface SpiritSeams { /** The stream a summons started this session under (`LARES_SUMMONED`); a suite names its own. */ readonly summoned?: () => string | null; readonly hand?: HandRead; readonly now?: () => Date; /** The host launch cap; a suite names a stub, so no test starts a model. */ readonly launch?: Launch; /** The door that closes a summons edge (see `EdgeClose`); the summons door's `closeEdge` where a suite names none. */ readonly edge?: EdgeClose; /** The host reads a seat cast takes (git, benches, provisioning, the seed); a suite names its own. */ readonly seat?: SeatSeams; /** The face's projection root (its pool), for a face index or the worn face; a suite names its own. */ readonly facePool?: FacePool; /** Which lanes git shows inside develop (`scope=landed`); a suite names its own. */ readonly landed?: LandedRead; /** The shas a lane\'s branches stand at now (a hum\'s final reads the latest head); a suite names its own. */ readonly heads?: (lane: string) => Promise<string[]> }
interface Ctx { readonly now: () => Date; readonly hand: HandRead; readonly launch: Launch; readonly edge: EdgeClose; readonly summoned: () => string | null; readonly seat: SeatSeams; readonly facePool: FacePool; readonly landed: LandedRead; readonly heads: (lane: string) => Promise<string[]> }
/** The face's projection root for a face index (null: the face the operator wears), where its projection git stands. */
export type FacePool = (face: number | null) => Promise<string>;
/** THE POOL THE FACE HOLDS: the surface door's own face root (`projections/faces/<pet name>`), as `lares surface commit` reads it. */
const hostFacePool: FacePool = async (face) => {
  const doors = liveSurfaceDoors();
  const asked = { command: "surface", positional: [], options: face === null ? {} : { face: String(face) }, flags: {} } as unknown as ParsedArgs;
  return faceRoot(doors.projections(), (await doors.face(asked)).petname);
};
/** What the summons door borrows from this one: its door call (the answering face kept), the hand read, the clock, the launch cap. */
const summonCtx = (args: ParsedArgs, ctx: Ctx): SummonCtx => ({
  door: (label, verb, verbArgs) => door(args, label, verb, verbArgs), face: () => answeredFace, hand: () => handHolds(ctx), now: ctx.now, launch: ctx.launch,
  soft: (verb, verbArgs) => tryDoor(args, { verb, args: verbArgs }), summoned: ctx.summoned,
});

/** One hand-back as the edge door reads it: who hands back, and the record that stands. */
/** Which summons edge a hand-back closes: the pet's, on the bearing where the line names one. */
export interface EdgeAsk { readonly pet: string; readonly bearing: string | null; readonly record: string }
/** What a closed edge answers: its address, who offered it, and whether this call named the record on it. */
export interface EdgeClosed { readonly edge: string; readonly offerer: string; readonly decision: "put" | "standing"; /** The hand-back's msg on the summoner's stream (landing 17); absent where the edge door names none. */ readonly join?: StreamLanding }
/**
 * THE SUMMONS EDGE RIDES OPTIONAL. A hand-back's record stands on its own; an edge adds one more record that names it. The door
 * that keeps summons edges answers here: the edge it closed, or null where none names the instance. It refuses by its own codes.
 * The summons door's `closeEdge` (`./spirit-summon.ts`) stands behind it, borrowing this door's call through `summonCtx`.
 */
export type EdgeClose = (ask: EdgeAsk) => Promise<EdgeClosed | null>;

/**
 * THE CROSSING RUNS PER INSTANCE, AND STAYS ADVISORY. Only the PreCompact hook marks it (`om source=precompact instance=<id>`), and
 * between that mark and the same instance's next wake (the one event that lifts it) a write naming that instance (`instance=`) refuses; a sibling,
 * or a write naming no instance, writes freely. It guards an instance from writing over its own folding, never a card from its siblings.
 */
function crossingHolds(rec: Record_, instance: string | null): void {
  if (instance === null) return;
  if (!INSTANCE.test(instance)) throw new DoorUsage("instance= names a session id (letters, digits, '-' and '_')");
  const refused = crossingRefusal(rec, instance);
  if (refused !== null) throw refused;
}

/** Mark (or clear) the crossing one instance holds on the sibling record, keeping each mark a sibling holds; CAS, re-read past a conflict. */
async function markCrossing(args: ParsedArgs, rec: Record_, instance: string, ctx: Ctx, mark: boolean): Promise<void> {
  const now = ctx.now();
  await casFields(args, "om", rec.side, (fields) => crossingWrite(fields, instance, now, mark));
}

// ── the starter shrine ─────────────────────────────────────────────────────────────────────────────────────────────

/** A shrine's carrier at the one address (`shrine/spirit/<pet>`): a whole carrier given, or the slot blocks wrapped in the house frame; resealed. */
export function shrineCarrier(pet: string, words: string): string {
  // The house normalize, then the block check minted over the body it follows (as `lares meme normalize` writes it).
  return stampCarrier(normalizeMemeSource(shrineSource(pet, words, CARRIER_TYPE)).text);
}

async function newShrine(args: ParsedArgs, pet: string): Promise<number> {
  const file = wordOf(args.options["file"]);
  const text = typeof args.options["text"] === "string" ? args.options["text"] : null;
  if (Number(file !== null) + Number(text !== null) !== 1 || args.options["slot"] !== undefined || args.options["add"] !== undefined) {
    throw new DoorUsage(`new=true lands a whole shrine from one source: file=<path|-> or text=<words> (no slot=, no add=); \`lares spirit om ${pet}\` prints the skeleton`);
  }
  const standing = await resolveRecord(args, "ah", pet, true);
  if (standing !== null) {
    throw new SpiritRefusal("spirit-exists", `spirit-exists: a record already answers "${pet}" at ${standing.uri}, so new=true lands nothing; true its slots instead: \`lares spirit ah ${pet} slot='#/<name>' file=<path>\``, 4);
  }
  // NO SHRINE LANDS OVER ANOTHER RECORD: a plain record at the one address that names another pet (or none) answers no spirit,
  // and a meme put there would bury it.
  const one = spiritOf(pet);
  const at = (await recordOf(args, "ah", one)).fields;
  if (Object.keys(at).length > 0) {
    throw new SpiritRefusal("spirit-exists", `spirit-exists: a record already stands at ${one}${at["pet"] ? `, naming the pet "${at["pet"]}"` : ", naming no pet"}, so new=true lands nothing over it. Read it: \`lares get title=${shq(one)}\`, then rename it away (\`lares rename title=${shq(one)} to=<new title>\`) or choose another pet name`, 4);
  }
  const words = file !== null ? await sourceText("file", file) : text!;
  const shapes = secretCount(words);
  if (shapes > 0) throw new SpiritRefusal("spirit-secret-shaped", `spirit-secret-shaped: the shrine holds ${shapes} secret-shaped string(s), so nothing landed; clear them, then land it again: \`lares spirit ah ${pet} new=true file=<scrubbed path>\``, 4);
  const carrier = shrineCarrier(pet, words);
  const uri = spiritOf(pet);
  // A WHOLE SHRINE RIDES AS THE ROOT'S TEXT: the put lands the family through the three-way gate, only where none stands.
  const receipt = await door(args, "ah", "tiddler-put", { recipe: RECIPE, title: uri, text: carrier, create: true });
  const decision = String(receipt["decision"] ?? "");
  if (decision !== "put" && decision !== "noop") {
    const warnings = Array.isArray(receipt["warnings"]) ? (receipt["warnings"] as string[]) : [];
    throw new SpiritRefusal("spirit-write-refused", `spirit-write-refused: the tiddler door answered ${decision || "nothing"} for ${uri}${warnings[0] ? ` (${warnings[0]})` : ""}; read the shrine you sent against the skeleton (\`lares spirit om ${pet}\`) and land it again`, 4);
  }
  emit(args, { ok: true, data: { pet, uri, created: true, ...receipt }, human: () => console.log(`landed the shrine: ${uri}\n  wake it: lares spirit om ${pet}`) });
  return 0;
}

/**
 * THE SEAT'S STARTER SHRINE: where no record answers the pet, the slot skeleton lands at the one address (create-only), so the
 * seat's first `spirit ah` finds a shrine. A record already answering stays as it stands.
 */
async function landStarter(args: ParsedArgs, pet: string, words: string): Promise<"put" | "standing"> {
  if ((await resolveRecord(args, "seat", pet, true)) !== null) return "standing";
  const uri = spiritOf(pet);
  const receipt = await door(args, "seat", "tiddler-put", { recipe: RECIPE, title: uri, text: shrineCarrier(pet, words), create: true });
  const decision = String(receipt["decision"] ?? "");
  if (decision === "exists" || decision === "noop") return "standing";
  if (decision !== "put") throw new SpiritRefusal("spirit-write-refused", `spirit-write-refused: the tiddler door answered ${decision || "nothing"} for ${uri}; the seat minted no card. Read it: \`lares get title=${shq(uri)}\``, 4);
  return "put";
}

// ── om ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Every carry under a spirit's keys with its lineage, newest first (one filter read); the carry named reads the instance's own last one where an instance asks, and its words where asked. */
async function latestCarry(args: ParsedArgs, label: string, keys: readonly string[], words = false, instance: string | null = null): Promise<{ carry: Carry | null; rows: Row[] }> {
  const listed = await door(args, label, "wiki-filter", { recipe: RECIPE, filter: carryFilter(keys), fields: [...LINEAGE_FIELDS] });
  const { top, rows } = carryRows(keys, listed, instance);
  if (top === undefined) return { carry: null, rows };
  const text = words ? (await fieldsOf(args, label, top.title))["text"] ?? "" : "";
  return { carry: { title: top.title, fields: top.fields, text }, rows };
}

/** The titles a record's #/attention names, unfolded with their descriptions in one filter read. */
async function attentionUnfold(args: ParsedArgs, rec: Record_): Promise<string | null> {
  const slot = await readSlot(args, "om", rec, "#/attention");
  if (slot === null) return null;
  const titles = attentionTitles(slot.body);
  if (titles.length === 0) return null;
  const out = await door(args, "om", "wiki-filter", { recipe: RECIPE, filter: titles.map((t) => `[[${t}]]`).join(" "), fields: ["title", "description"] });
  return attentionLines(titles, out);
}

/**
 * A waking instance joins the card's presence on its sibling record (CAS, re-read past a conflict): it refreshes its own entry, drops
 * and keeps at most `PRESENCE_CAP`. Presence refreshes at every write the instance names (a wake, ah, hum): the stamp annotates; the minted seq orders siblings
 * and no age drops one. Answers who stands awake, this instance first.
 */
async function joinPresence(args: ParsedArgs, rec: Record_, instance: string, ctx: Ctx): Promise<Awake[]> {
  const now = ctx.now();
  let awake: Awake[] = [];
  await casFields(args, "om", rec.side, (fields) => {
    const joined = presenceJoin(fields, rec.pet, instance, now);
    awake = joined.awake;
    return joined.write;
  });
  return awake;
}

/**
 * Stamp the card's wake epoch for an instance (an ordering stamp, never a fence): the instance that holds it keeps its epoch; another instance raises it. The claim reads and writes
 * under the record's live hash, so two instances claiming at once never both take one epoch: the later one reads again and raises.
 */
async function claimLease(args: ParsedArgs, rec: Record_, instance: string, ctx: Ctx): Promise<number> {
  let epoch = 0;
  await casFields(args, "om", rec.side, (fields) => {
    const claim = leaseClaim(fields, instance, ctx.now());
    epoch = claim.epoch;
    return claim.write;
  });
  return epoch;
}

/** Does a record name this title as its own: its `aliases` field, or a recognition line in its #/entry (`named by`, `renames`, `alias`)? */
async function namesTitle(args: ParsedArgs, rec: Record_, title: string): Promise<boolean> {
  if (namesTitleIn(rec.fields, "", title)) return true;
  const entry = await readSlot(args, "om", rec, "#/entry");
  return namesTitleIn({}, entry?.body ?? "", title);
}

/**
 * A TITLE ONLY PROPOSES, AND EACH FAMILIAR WAKES ITS OWN. A HELD session (`held=true`: its own counter names this pet, from an
 * earlier wake of this session) never switches: a title naming another familiar reads as an offer (that familiar's own act
 * records the alias), and a title no record answers reads as this familiar's rename. A FRESH instance (`instance=`, not held) reads
 * the title's slug as its own familiar: a record standing there wakes, another instance joining any already awake; where none
 * stands, a startup or clear prints that familiar's starter as an offer, never the seated card, and a fork's (or any other
 * source's) inherited title names nothing new. A wake naming no instance reads the title as a proposal: it turns only where the
 * title's record names it as its own, else reads as an offer or as this familiar's rename. A title extending the pet's own
 * name (`<pet>-…`) reads as that pet, and a slug past a pet name's length names no familiar.
 */
async function readTitle(args: ParsedArgs, rec: Record_ | null, pet: string, title: string | null, instance: "held" | "fresh" | null, source: Source): Promise<{ to: Record_ | null; starter: string | null; line: string | null }> {
  const none = { to: null, starter: null, line: null };
  if (title === null || title.trim() === "") return none;
  const named = title.trim().slice(0, 80);
  const raw = rawSlug(title);
  if (raw.length > SLUG_CHARS) return { ...none, line: `This session's title "${named}" names no familiar: its slug runs ${raw.length} chars, past the ${SLUG_CHARS} a pet name holds, and a cut slug could collide with another's. Rename the session shorter to name one.` };
  const slug = titleSlug(title);
  if (slug === null || slug === pet || slug.startsWith(`${pet}-`)) return none;
  let other: Record_ | null = null;
  try { other = await resolveRecord(args, "om", slug, true); } catch (e) { if (!(e instanceof SpiritRefusal)) throw e; }
  const fresh = instance === "fresh";
  if (fresh && other === null) {
    if (source !== "startup" && source !== "clear") return none;
    return { to: null, starter: slug, line: `An offer, never a seat: this session's title "${named}" names ${slug}, and no record stands under it yet. If the operator named this session so, the shrine below makes it ${slug}'s own; if the title came by itself, wake the seated familiar instead: lares spirit om ${pet}` };
  }
  if (other !== null && instance !== "held" && (fresh || (await namesTitle(args, other, title)))) {
    return { to: other, starter: null, line: `This session's title "${named}" names ${other.uri} as its own; this wake turns to ${slug}.` };
  }
  if (other !== null) {
    return { to: null, starter: null, line: `This session's title "${named}" names ${other.uri}, whose record stands; a title only proposes, so this wake stays ${pet}. To wear ${slug} under this title, ${slug}'s own act records the alias: lares spirit ah ${slug} slot='#/entry' add=${shq(`''renames:'' -> ${named}`)}` };
  }
  return { to: null, starter: null, line: rec === null ? null : `This session's title reads "${named}"; the seated familiar reads "${pet}". A rename renames, never retargets: this instance stays ${pet}. To keep the title as an alias, record it: lares spirit ah ${pet} slot='#/entry' add=${shq(`''renames:'' ${pet} -> ${named}`)}` };
}

async function om(args: ParsedArgs, ctx: Ctx): Promise<number> {
  const given = petOf(args, "om");
  const ask = foldAsk(args, "measure");
  const sourceWord = wordOf(args.options["source"]) ?? "startup";
  if (!(SOURCES as readonly string[]).includes(sourceWord)) throw new DoorUsage(`source= names one of ${SOURCES.join(", ")}; got "${sourceWord}"`);
  const source = sourceWord as Source;
  const named = wordOf(args.options["instance"]);
  if (named !== null && !INSTANCE.test(named)) throw new DoorUsage("instance= names a session id (letters, digits, '-' and '_')");
  // A SUMMONED STREAM WAKES UNDER A PINNED SHRINE (`shrine=<uri>@<hash> bearing=<ha.ka.ba>`): the pin holds first (`shrine-moved`
  // stops the wake), then the stream's own `summoned` entry names the launch, and their unfold leads the wake. Its session key
  // derives from the pet and the bearing, where the line names no `instance=`.
  const summoned = await shrineWake(args, summonCtx(args, ctx), given);
  const instance = named ?? summoned?.tag.instance ?? null;
  const title = typeof args.options["title"] === "string" ? args.options["title"] : null;
  const seated = await resolveRecord(args, "om", given, true);
  // THE WAKE BINDS TO THE FACE THAT ANSWERED IT: the fold and every command om hands back name it (`face=N`), so after the
  // operator turns the mount this instance's next call still lands under the face it woke under (plan/companion-context #/4).
  const bind = (text: string): string => faceBound(text, answeredFace);
  const bound: FoldAsk = { ...ask, face: ask.face ?? (answeredFace === null ? null : String(answeredFace)) };
  const faced = answeredFace === null ? {} : { face: answeredFace };
  // The session's own counter decides held (`held=true`); the card's lease orders instances and decides nothing here.
  const held = args.flags["held"] === true ? "held" : instance === null ? null : "fresh";
  const turn = source === "precompact" ? { to: null, starter: null, line: null } : await readTitle(args, seated, given, title, held, source);
  const found = turn.starter !== null ? null : turn.to ?? seated;
  const pet = turn.starter ?? turn.to?.pet ?? given;
  if (found === null) {
    // A first wake: no record yet. The instance reads the skeleton and lands its own shrine; a precompact hands back no shape.
    // THE FIRST BREATH WRITES THE RECORD: a wake naming a pet outright (never a title's offer) founds the starter shrine, so the next ah and
    // hum answer from this wake. A title's offer stays an offer until an ah lands: a title that came by itself founds nothing.
    const foundedNow = source !== "precompact" && turn.starter === null;
    if (foundedNow) await foundedRecord(args, ctx, "om", pet);
    // THE SAME CARD A SEATED PET READS: the template renders for a pet with no record too, its empty states naming each next move;
    // only a wiki holding no template reads the weave alone.
    const startCard = source === "precompact" ? null : await cardOfWake(args, pet, pet, bound.rank, bound.face, ask.named ? null : OM_CAP_CHARS - CARD_RESERVE_CHARS - STARTER_RESERVE_CHARS);
    const weave: Weave | null = startCard !== null ? { rank: startCard.weave, text: startCard.text, folded: true } : source === "precompact" ? null : await weaveOf(args, bound.rank, bound.face);
    const foundedLine = foundedNow ? `Lares spirit om · ${pet}: this wake founded the starter shrine at ${spiritOf(pet)}; its slots hold their prompts, and \`lares spirit ah ${pet} slot=<slot> text=<words>\` answers each.` : null;
    const text = source === "precompact" ? "" : bind([summoned?.lead ?? null, turn.line, weave!.text, foundedLine, starterText(pet)].flatMap((l) => (l === null ? [] : [l])).join("\n\n"));
    emit(args, { ok: true, data: { pet, starter: true, ...(foundedNow ? { founded: true } : {}), ...(weave === null ? {} : weaveData(weave)), ...(startCard === null ? {} : { card: { uri: WAKING_CARD_URI, aperture: bound.rank } }), ...(turn.starter !== null ? { offer: true } : {}), source, every: TRUE_UP_EVERY, carryShape: null, chars: text.length, text }, human: () => console.log(text) });
    return 0;
  }
  const rec = found;
  owedCarry = [];
  let key: string, epoch: number | null, awake: ReturnType<typeof presenceRead>, owedStamps: string[];
  try {
    key = await keyOf(args, "om", rec);
    epoch = instance !== null ? await claimLease(args, rec, instance, ctx) : rec.lease?.epoch ?? null;
    awake = instance !== null ? await joinPresence(args, rec, instance, ctx) : presenceRead(rec.sideFields);
  } finally { owedStamps = owedCarry; owedCarry = null; }
  const owedTestimony = owedStamps.map((line) => `This wake's own stamp waits unsealed (the card below reads whole): ${line}`);
  const leaseLine = epoch === null ? null : `Lares spirit wake epoch ${epoch}: an ordering stamp; no write needs it, and no instance locks another out.`;
  const presence = instance !== null ? presenceLine(pet, awake) : presenceSeenLine(pet, awake);
  // THE STACK: what this spirit holds, cap by cap, and the profiles those caps sign (a seat address signs its own).
  const stack = stackOf(rec.fields);
  const data = { pet, uri: rec.uri, kind: rec.kind, profiles: profilesOf(stack), stack: stack.map((h) => ({ cap: h.cap, value: h.value, tagged: h.tagged })), base: rec.base, spiritId: key, epoch, every: rec.every, budgets: rec.budgets, source, ...faced, ...(turn.to !== null ? { turnedFrom: given } : {}), ...(owedStamps.length > 0 ? { owed: owedStamps } : {}) };
  // A resumed instance ends its own crossing too: it never reaches the wake's clear below, and no timer lifts a mark.
  if (source === "resume" && rec.crossing !== null && instance !== null) await markCrossing(args, rec, instance, ctx, false);
  if (source === "resume") {
    const text = bind(`Lares spirit om · ${pet}: this instance resumes; the card reads ${digestOf(rec.base).slice(7, 19)} now${epoch !== null ? ` (wake epoch ${epoch})` : ""}, and an earlier wake may read stale: lares spirit om ${pet}`);
    emit(args, { ok: true, data: { ...data, chars: text.length, text }, human: () => console.log(text) });
    return 0;
  }
  if (source === "precompact") {
    // The crossing: the card's #/open and #/kulana, read to the outgoing instance, and the mark that holds slot writes until an instance wakes.
    if (instance !== null) await markCrossing(args, rec, instance, ctx, true);
    const shape = await readSlot(args, "om", rec, "#/carry-shape");
    const open = await readSlot(args, "om", rec, "#/open");
    const kulana = await readSlot(args, "om", rec, "#/kulana");
    const { carry } = await latestCarry(args, "om", [key, pet], false, instance);
    const text = [open?.body, kulana?.body].filter(Boolean).join("\n\n").slice(0, PRECOMPACT_CARD_CHARS);
    emit(args, { ok: true, data: { ...data, carryShape: shape?.body ?? null, inherits: carry === null ? null : carry.title.slice(-12), chars: text.length, text }, human: () => console.log(text) });
    return 0;
  }
  // A waking instance ends its own crossing: the compaction it marked has turned; a sibling's mark stands.
  if (rec.crossing !== null && instance !== null) await markCrossing(args, rec, instance, ctx, false);
  const { carry, rows } = await latestCarry(args, "om", [key, pet], source === "compact", instance);
  const parent = carry?.fields["parent"];
  const siblings = parent ? rows.filter((r) => r.fields["parent"] === parent).length : 0;
  // Each live sibling's chain: its own last carry.
  const chains = awake.filter((a) => a.instance !== instance).flatMap((a) => {
    const tip = rows.find((r) => carryInstanceOf(r.fields) === a.instance);
    return tip === undefined ? [] : [`${pet}:${a.instance.slice(0, 8)}'s chain: ${tip.title} (depth ${tip.fields["depth"] ?? "?"})`];
  });
  const testimony = [...(presence === null ? [] : [presence]), ...testimonyLines(rec, carry, siblings), ...chains, ...(leaseLine === null ? [] : [leaseLine]), ...owedTestimony];
  if (source === "compact" && carry !== null) {
    testimony.push(`This instance inherits ${carry.title} (hash ${carry.title.slice(-12)}): "${carry.text.replace(/\s+/g, " ").trim().slice(0, 120)}"`);
  }
  const lead = [
    turn.line,
    source === "fork"
      ? `You wake as a fork: another instance may still wear ${pet}, and both write the one card${epoch !== null ? ` (wake epoch ${epoch})` : ""}: additions merge, and a whole-slot clash lands both versions for hum to settle.`
      : null,
  ].flatMap((l) => (l === null ? [] : [l])).join("\n") || null;
  // HOʻĀLA: where a hand offered, the wake hands the mandate and its hash ahead of the carrier, and the echo it asks. A wake under
  // a pinned shrine skips it: the pin already names the intent and its hash, so an offering line would only repeat it.
  const offering = summoned !== null ? null : await offeringFor(args, "om", pet);
  const echoed = offering !== null && !offering.damaged && instance !== null && echoStands(rec.sideFields, instance, offering.hash);
  const unechoedLine = offering === null || offering.damaged || echoed || instance === null ? null : `unechoed: ${pet}:${instance} has not read mandate ${offering.hash}`;
  const mandate = offering === null ? null : [mandateLines(pet, offering, instance, echoed), unechoedLine].filter((l): l is string => l !== null).join("\n");
  const worn = answeredFace === null ? null : `worn: h${answeredFace} · every command below names face=${answeredFace}, so a turn of the mount leaves this instance under the face it woke under`;
  const leadText = [worn, summoned?.lead ?? null, mandate, lead].filter((l): l is string => l !== null).join("\n\n") || null;
  const open = await readSlot(args, "om", rec, "#/open");
  const attention = await attentionUnfold(args, rec);
  // Each slot's digest, the view this instance woke on: a whole-slot write names its slot's as base=, so a sibling's write since reads.
  const digests: Record<string, string> = {};
  for (const s of rec.slots) {
    const field = rec.kind === "card" ? cardField(s.slot) : null;
    const read = field !== null ? { body: rec.fields[field] ?? "" } : s.slot === "#/open" ? open : await readSlot(args, "om", rec, s.slot);
    if (read !== null) digests[s.slot] = slotDigest(read.body);
  }
  digests[STACK_SLOT] = slotDigest(stackBody(stack));
  // The whole stack rides one has line in the seed's own shape, past the carrier's release (the wake still parses as one carrier).
  const stackAt = testimony.length;
  testimony.push(`Slot digests (a whole-slot ah names its slot's as base=; add= needs none): ${Object.entries(digests).map(([k, v]) => `${k}=${v}`).join(" ")}`);
  const advisory = advisoryLine(rec);
  if (advisory !== null) testimony.push(advisory);
  // Every wake reads the Spirit's one stream, its pet: a summoned stream writes it as the Spirit; its bearing tells it apart.
  const stream = pet;
  const clues = await openCluesLine(args, pet);
  if (clues !== null) testimony.push(clues);
  // THE WAKE READS THE SHRINE AS A FOLDED CARRIER, whole under the cap: the testimony and the doors ride past its release, so the
  // whole text parses as one canonical carrier. A hand naming its aperture reads past the cap.
  // The face each handed command carries rides inside the room the cap leaves.
  // The weave folds at the rank the wake asked, and its bytes come out of the room the card's fold may take.
  // THE CARD FIRST: where the canon template stands, one render carries the weave, identity, acts, comms, landing, floor, grant
  // and close, so the line-by-line reads below stay unread.
  const card = await cardOfWake(args, pet, stream, bound.rank, bound.face, ask.named ? null : OM_CAP_CHARS - CARD_RESERVE_CHARS, holderRows(stack));
  // The card speaks the cap and stack holders itself (its holders procedure); a wake with no card carries the stack as the has line.
  if (card === null) testimony.splice(stackAt, 0, `The stack (${STACK_SLOT}: \`lares spirit hum ${pet} fold='${STACK_SLOT}'\` lists it cap by cap): ${stackLine(pet, rec.fields)}`);
  const woven: Weave = card !== null ? { rank: card.weave, text: card.text, folded: true } : await weaveOf(args, bound.rank, bound.face);
  // The work's open acts ride beneath the weave: the weave tells how streams move, the work names what they carry.
  const work = card !== null ? null : await workOfWake(args, pet, bound.rank);
  // And the stream's unread partner beats, its comms via TiddlyWiki: what the cloth said since this seat last heard.
  // The stream's seat keys on its pet and the bearing it woke on (the summons', else the line's), never a counter.
  const seatUri = seatOf(stream, summoned?.tag.bearing ?? wordOf(args.options["bearing"]));
  const heard = card !== null ? null : await heardOfWake(args, pet, seatUri, bound.rank);
  const seat = card !== null ? null : await seatOfWake(args, seatUri, bound.rank);
  const below = [seat?.line, work?.line, heard?.line].filter((l): l is string => typeof l === "string");
  const weave = below.length === 0 ? woven : { ...woven, text: [woven.text, ...below].join("\n\n") };
  const fixed = (leadText?.length ?? 0) + testimony.join("\n").length + weave.text.length + 600 + (answeredFace === null ? 0 : 240);
  const fold = await foldSpirit(args, pet, bound, ask.named ? null : Math.max(0, OM_CAP_CHARS - fixed));
  // The wake closes on the span it speaks at: the named span, else the aperture a hand names, else the rank the wake bound.
  // Unnamed, it echoes the grain the wake rendered: the narrowest of the shrine's fold and the weave's fold, never the rank only asked.
  const span = spanOf(args, spanRendered(bound.rank, fold.carrier !== null ? fold.rank : null, woven.rank))!;
  const wakeText = `${bind(fold.carrier !== null
    ? foldedWake(pet, { ...fold, carrier: fold.carrier }, { lead: leadText, testimony, attention, weave: weave.text }, ask.named ? null : OM_CAP_CHARS)
    : omText(rec, { open: open?.text ?? null, testimony: [...testimony, unfoldedLine(fold, rec.uri), weave.text], attention, lead: leadText }))}`;
  // THE WEAVE SHOWS WHAT IS NEW: the msgs pending and the sibling beats since this instance's cursor ride beside the wake, and the
  // cursor moves to the stream's head, since a wake that showed them has heard them.
  const hears = await weaveHears(args, rec, pet, instance);
  if (hears !== null && instance !== null && hears.reached !== null) await weaveMove(args, "om", rec, instance, hears.reached, hears.order);
  // The span line closes the wake, after the weave's hearing.
  const text = `${hears === null ? wakeText : `${wakeText}\n\n${hears.lines.join("\n")}`}\nspan: ${span}`;
  const offered = offering === null ? {} : { mandate: { uri: offering.uri, hash: offering.hash, seq: offering.seq, lane: offering.lane, grant: offering.grant, offeredBy: offering.offeredBy, damaged: offering.damaged, echoed } };
  emit(args, {
    ok: true, data: { ...data, ...offered, ...(summoned === null ? {} : { summons: { shrine: pinLine(summoned.shrine), bearing: summoned.tag.bearing, address: summoned.launch?.address ?? null, offerer: summoned.launch?.offerer ?? null, launch: summoned.launch?.params ?? null } }), ...foldData(fold), ...weaveData(weave), span, ...(card === null ? {} : { card: { uri: WAKING_CARD_URI, aperture: bound.rank } }), ...(work === null ? {} : { work: { uri: work.uri, open: work.open } }), ...(heard === null ? {} : { heard: { stream: heard.stream, unread: heard.unread } }), ...(seat === null ? {} : { seat: { uri: seat.uri, holder: seat.holder } }), ...(hears === null ? {} : { hears: { stream: hears.stream, fresh: hears.fresh.length, inbox: hears.inbox.length } }), latest: carry?.title ?? null, digests, chars: text.length, cap: OM_CAP_CHARS, text },
    human: () => console.log(text),
  });
  return 0;
}

// ── ah ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

async function sourceText(flag: "file", source: string): Promise<string> {
  if (source !== "-") {
    try { return readFileSync(source, "utf8"); } catch { throw new DoorUsage(`cannot read --${flag} ${source}`); }
  }
  const chunks: Buffer[] = [];
  for await (const chunk of stdin) chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  return Buffer.concat(chunks).toString("utf8");
}
/**
 * A SIBLING'S WORDS SURVIVE. `add=` appends one line over the slot as it stands, re-reading past a conflict, so additions from
 * many instances commute. A whole-slot replace compares at SLOT grain: it names the digest of the slot it read (`base=`, as om or
 * the last ah handed it back); where the slot still reads that digest it writes, re-reading past a conflict elsewhere on the
 * card; where the slot moved since, both versions land in a conflict stanza naming this writer and the slot's last writer. A
 * stanza holds at most twice the slot's budget and the record's own. Only a record that keeps moving past the rounds refuses.
 */
async function mergeSlot(args: ParsedArgs, rec: Record_, slot: string, write: SlotWrite): Promise<Record<string, unknown>> {
  const first = await readSlot(args, "ah", rec, slot);
  if (first === null) throw slotMissing(rec, slot);
  let read = first;
  const seen = "words" in write ? (write.base ?? slotDigest(first.body)) : null;
  for (let round = 0; round < CAS_ROUNDS; round++) {
    const clash = seen !== null && slotDigest(read.body) !== seen;
    const last = clash ? (await fieldsOf(args, "ah", rec.side))[writerField(slot)] || `the words standing at ${slotDigest(read.body)}` : "";
    const body = slotWriteBody(slot, read.body, write, clash, last);
    guardWords(rec, slot, read.body, body, true, clash ? 2 : 1);
    const receipt = await patchSlot(args, "ah", rec, slot, body, read.base);
    const decision = String(receipt["decision"] ?? "");
    if (decision === "put" || decision === "noop") return { ...receipt, bytes: bytesOf(body), was: bytesOf(first.body), digest: slotDigest(body), ...(clash ? { conflict: true } : {}) };
    if (decision !== "conflict") {
      const warnings = Array.isArray(receipt["warnings"]) ? (receipt["warnings"] as string[]) : [];
      throw new SpiritRefusal("spirit-write-refused", `spirit-write-refused: the tiddler door answered ${decision || "nothing"} for ${rec.uri}${slot}${warnings[0] ? ` (${warnings[0]})` : ""}; read the record (\`lares get title=${rec.uri} aperture=arc\`) before you true it again`, 4);
    }
    const again = await readSlot(args, "ah", rec, slot);
    if (again === null) throw slotMissing(rec, slot);
    read = again;
  }
  throw new SpiritRefusal("spirit-write-refused", `spirit-write-refused: ${rec.uri}${slot} kept moving under ${CAS_ROUNDS} reads, so nothing landed; run the act again once the record settles`, 4);
}

/** Fold one line out of a slot at slot grain: re-read past a conflict and find the line by its content; a line a sibling already folded refuses by name. */
async function foldLine(args: ParsedArgs, rec: Record_, slot: string, line: string): Promise<Record<string, unknown>> {
  for (let round = 0; round < CAS_ROUNDS; round++) {
    const read = await readSlot(args, "hum", rec, slot);
    if (read === null) throw slotMissing(rec, slot);
    const body = foldOut(read.body, line);
    if (body === null) throw new SpiritRefusal("spirit-fold-gone", `spirit-fold-gone: the line "${redactedText(line.trim()).slice(0, 120)}" no longer stands in ${rec.uri}${slot} (a sibling instance folded or rewrote it); nothing landed. Number the lines again: \`lares spirit hum ${rec.pet} fold='${slot}'\``, 4);
    const receipt = await patchSlot(args, "hum", rec, slot, body, read.base);
    const decision = String(receipt["decision"] ?? "");
    if (decision === "put" || decision === "noop") return { ...receipt, bytes: bytesOf(body), was: bytesOf(read.body), digest: slotDigest(body) };
    if (decision !== "conflict") throw new SpiritRefusal("spirit-write-refused", `spirit-write-refused: the tiddler door answered ${decision || "nothing"} for ${rec.uri}${slot}; read the record (\`lares get title=${rec.uri} aperture=arc\`) before you fold again`, 4);
  }
  throw new SpiritRefusal("spirit-write-refused", `spirit-write-refused: ${rec.uri}${slot} kept moving under ${CAS_ROUNDS} reads, so nothing folded; run the fold again once the record settles`, 4);
}

/** The closing beat a close speaks, checked before anything lands or leaves: the seat named is this bench's, one source, a beat said. */
async function closeBeatOf(args: ParsedArgs, back: SeatReturn): Promise<string> {
  const named = args.positional[1];
  if (named !== undefined && !seatNamed(back.card, named)) throw new DoorUsage(`close=true ends the seat this bench carries (${back.card.session}), never ${named}'s`);
  const file = wordOf(args.options["file"]);
  const text = typeof args.options["text"] === "string" ? args.options["text"] : null;
  if (Number(file !== null) + Number(text !== null) !== 1) throw new DoorUsage("a close speaks one closing beat: file=<path|-> or text=<words>; the card stays until it lands");
  const beat = (file !== null ? await sourceText("file", file) : text!).trim();
  if (beat === "") throw new DoorUsage("the closing beat names what the reach learned; the card stays until it lands");
  return beat;
}

/**
 * A CLOSE ANSWERS ITS PARTNERS FIRST (lar:///ha.ka.ba/lares/api/pono/weave#/close): the wiki's own `[lares.unanswered[]]` reads
 * the partner findings on the stream that no entry of the closing stream (`holder`) names in `re` or quotes; while one stands the
 * close refuses before anything lands or leaves, naming each finding and the msg that answers it.
 */
async function refuseUnansweredFindings(args: ParsedArgs, back: SeatReturn, holder: string): Promise<void> {
  const page = await door(args, "ah", "wiki-filter", { recipe: RECIPE, filter: `[lares.unanswered[${back.card.pet}],[${mirrorOf(back.card)}],[${holder}]]` });
  const titles = Array.isArray(page["titles"]) ? (page["titles"] as unknown[]).map(String) : [];
  if (titles.length === 0) return;
  const rows: string[] = [];
  for (const title of titles) {
    const note = String(fieldsAndHashOf(await door(args, "ah", "tiddler-get", { recipe: RECIPE, title })).fields["note"] ?? "").trim();
    rows.push(`${title} (${redactedText(note).slice(0, 120)})`);
  }
  const cures = titles.map((title) => `lares msg stream=${back.card.pet} re='${title}' note='answer: <what you did with it>'`).join(" · ");
  throw new SpiritRefusal("close-unanswered", `close-unanswered: ${titles.length} partner finding(s) on ${back.card.session} stand unanswered by ${holder}, so the close lands nothing and the card stays: ${rows.join("; ")}. cure: answer each, then close again: ${cures}`, 4);
}

/**
 * `lares spirit ah [<pet>] close=true text=<beat>` ~ THE LAST AH CLOSES THE REACH. The weave carries the story, so nothing hands
 * back: the closing beat lands on the shrine's `#/instances` (strand-marked, as the hand-back's seat line does) and the seat's
 * card leaves, its mirror revoked. A line naming no one closes the seat its bench carries; a bench holding none refuses before
 * anything lands, and a close with no beat refuses before the card leaves.
 */
async function closeReach(args: ParsedArgs, ctx: Ctx): Promise<number> {
  const back = seatReturnOf(args, ctx.seat);
  if ("nobody" in back) throw new DoorUsage(`a close names the seat it ends: run \`lares spirit ah close=true text=<beat>\` inside a seated bench (${back.nobody})`);
  const beat = await closeBeatOf(args, back);
  // THE CALLER'S STREAM: the gesture its name carries, else the host half's word, else the grant slot of the card it woke under.
  const named = args.positional[1];
  const gesture = (named === undefined ? null : gestureNamed(back.card, named)) ?? (back.holder === undefined ? back.card.gesture : null);
  const holder = gesture !== null ? holderOf(back.card.pet, gesture) : back.holder!;
  // THE HOST HALF: the card and the beat's file stay on this side of the wall, which holds no house root, so it asks no door itself;
  // the vessel reads the partners' findings, lands the beat and the mirror, and the card leaves only on the last close.
  if (hostSideOf(args, ctx.seat)) return await closeOnHost(args, back, beat, holder, ctx.seat);
  await refuseUnansweredFindings(args, back, holder);
  const seatDoor = { door: (label: string, verb: string, verbArgs: Record<string, unknown>) => door(args, label, verb, verbArgs), now: ctx.now };
  const mirror = fieldsAndHashOf(await door(args, "ah", "tiddler-get", { recipe: RECIPE, title: mirrorOf(back.card) })).fields;
  const open = openStreamsOf(back.card, mirror, holder);
  if (open === null) throw new SpiritRefusal("close-closed", `close-closed: ${holder}'s stream of ${back.card.session} already closed, so nothing lands and the card stays; another stream closes by its own name: lares spirit ah <pet>:<gesture> close=true text=<beat>`, 4);
  const first = redactedText(beat.split("\n").map((l) => l.trim()).find((l) => l !== "") ?? "").slice(0, 160);
  const relay = back.strand === "pipe" ? ` relayed-by/${ctx.summoned() ?? "the-summoner"}` : "";
  const line = `* ${back.card.session} · ${holder} · body/${back.card.body} · strand/${back.strand}${relay} · closed · ${ctx.now().toISOString().slice(0, 10)}: ${first}`;
  const rec = await foundedRecord(args, ctx, "ah", back.card.pet);
  const merged = await mergeSlot(args, rec, "#/instances", { add: line });
  await door(args, "ah", "tiddler-put", { recipe: RECIPE, title: mirrorOf(back.card), fields: { closed: closedLine(mirror["closed"], ctx.now().toISOString(), holder) } });
  // THE LAST CLOSE ENDS THE SEAT: while another stream of the Spirit stands open on the card, the card and its mirror stand.
  const seat: CloseAnswer["seat"] = open.length > 0 ? { revoked: false, open } : await revokeSeat(seatDoor, back, `${rec.uri}#/instances`, ctx.seat);
  // A STREAM'S OWN CARD leaves with its stream; the seat card waits for the last close.
  if (!seat.revoked && back.bridged !== true && back.at !== undefined) revokeStreamCard(back.at);
  const answer: CloseAnswer = { pet: back.card.pet, session: back.card.session, holder, uri: rec.uri, closed: true, ah: String(merged["decision"] ?? "put"), seat };
  emit(args, { ok: true, data: answer as unknown as Record<string, unknown>, human: () => console.log(closeHuman(answer, back.bench)) });
  return 0;
}

/**
 * `lares spirit ah <pet> distill=true` ~ THE DISTILL MARK BY ITSELF: the hand names that the residue's lesson already stands in the
 * record (any slot the card holds), and the mark lands on the sibling record whatever shape the card takes, so otakiage burns what
 * landed before it. A card with no #/kulana takes this where the slot write refuses `spirit-slot-missing`.
 */
async function distillMark(args: ParsedArgs, ctx: Ctx, pet: string): Promise<number> {
  const rec = await foundedRecord(args, ctx, "ah", pet);
  const stamp = ctx.now().toISOString();
  await writeSide(args, "ah", rec, { distilled: stamp });
  emit(args, {
    ok: true, data: { pet, uri: rec.uri, distilled: stamp },
    human: () => console.log(`distill mark set: ${rec.uri} (otakiage burns the residue that landed before ${stamp})`),
  });
  return 0;
}

async function ah(args: ParsedArgs, ctx: Ctx): Promise<number> {
  if (args.flags["close"] === true || args.options["close"] === "true") return await closeReach(args, ctx);
  const pet = petOf(args, "ah");
  if (args.flags["new"] === true) return await newShrine(args, pet);
  if (args.flags["offer"] === true) return await summon(args, ctx, pet);
  const echoWord = wordOf(args.options["echo"]);
  if (echoWord !== null) return await echo(args, ctx, pet, echoWord);
  // SPAN: the scale this utterance speaks at, validated before any door opens; the aperture a hand names never stands in for it.
  const spoke = wordOf(args.options["span"]) === null ? null : spanOf(args, null);
  if (switchOf(args, "distill")) return await distillMark(args, ctx, pet);
  const slot = wordOf(args.options["slot"]);
  // NO SLOT, WORDS GIVEN: a beat on the Spirit's stream, answered with what its siblings wrote since this instance's cursor.
  if (slot === null && args.options["add"] === undefined && (wordOf(args.options["file"]) !== null || typeof args.options["text"] === "string")) return await weaveBeat(args, ctx, pet);
  if (!slot || !/^#\/[^\s$]+$/.test(slot)) throw new DoorUsage(`slot='#/<name>' names the slot to true (\`lares spirit hum ${pet}\` lists them), or text=<one line> lands a beat on the stream`);
  const file = wordOf(args.options["file"]);
  const text = typeof args.options["text"] === "string" ? args.options["text"] : null;
  const add = typeof args.options["add"] === "string" ? args.options["add"] : null;
  if (Number(file !== null) + Number(text !== null) + Number(add !== null) !== 1) {
    throw new DoorUsage("name exactly one source: file=<path|-> or text=<words> (the slot's whole body), or add=<line> (one line at its end)");
  }
  if (slot === STACK_SLOT) {
    // THE STACK TAKES ONE CAP PER add= (hum's fold unstrings one), so no whole-slot write ever drops a cap it never read.
    if (add === null) throw new DoorUsage(`the stack takes one cap per line: \`lares spirit ah ${pet} slot='${STACK_SLOT}' add='<a.b.c> <value>'\` strings one, and \`lares spirit hum ${pet} fold='${STACK_SLOT}'\` lists them to unstring one`);
    const named = capLine(add);
    if (named === null) throw new SpiritRefusal("spirit-cap-malformed", `spirit-cap-malformed: "${redactedText(add.replace(/\s+/g, " ").trim()).slice(0, 80)}" names no cap; nothing landed. A line reads a three-term address then its value: \`lares spirit ah ${pet} slot='${STACK_SLOT}' add='spirit.lane.holds <the lane>'\``, 2);
    capHolds(pet, named.cap);
  }
  const rec = await foundedRecord(args, ctx, "ah", pet);
  if (slot !== STACK_SLOT && rec.kind === "card" && cardField(slot) === null) throw cardSlotHeld(rec, slot);
  crossingHolds(rec, wordOf(args.options["instance"]));
  const unechoed = await echoHolds(args, "ah", rec, wordOf(args.options["instance"]), ctx);
  const words = file !== null ? await sourceText("file", file) : text;
  const line = add?.replace(/\s+/g, " ").trim() ?? null;
  if (line === "") throw new DoorUsage("add= names one non-empty line");
  const self = wordOf(args.options["instance"]);
  const base = line !== null ? null : wordOf(args.options["base"]);
  if (base !== null && !SLOT_DIGEST.test(base)) throw new DoorUsage(`base= names the slot digest this instance read (16 hex; \`lares spirit om ${pet}\` or the last ah hands it back)`);
  // THE GATE READS THE CHAIN: an AI seat and a branch nothing attests alike name the digest they read; a mark alone decides nothing.
  if (line === null && base === null && "refusal" in ctx.hand()) {
    throw new SpiritRefusal("spirit-base-needed", `spirit-base-needed: a whole-slot write from an AI seat names the slot digest it read, so a sibling's write since never drops: base=<slot digest> (om's wake lists each slot's; the last ah hands back its own). Nothing landed. To add one line, add= needs none`, 2);
  }
  const who = self !== null ? `${pet}:${self}` : "a hand at the terminal";
  const receipt = await mergeSlot(args, rec, slot, line !== null ? { add: line } : { words: words!, base, who });
  if (receipt["decision"] === "put") {
    // The slot's last writer names a later clash's other side; a tell distilled into #/kulana sets the distill mark (otakiage burns
    // only residue that landed before it). Both ride the sibling record, so the card's base holds.
    await writeSide(args, "ah", rec, { [writerField(slot)]: who, ...(spoke === null ? {} : { [`span-${slot.slice(2)}`]: spoke }), ...(slot === DISTILL_SLOT ? { distilled: ctx.now().toISOString() } : {}) });
  }
  if (self !== null) await joinPresence(args, rec, self, ctx);
  emit(args, {
    ok: true, data: { pet, uri: rec.uri, slot, ...(spoke === null ? {} : { span: spoke }), ...receipt, ...(unechoed === null ? {} : { unechoed }) },
    human: () => console.log(`${unechoed === null ? "" : `${unechoed}\n`}${String(receipt["decision"])}: ${rec.uri}${slot} (${String(receipt["bytes"])} bytes${wakingCap(rec.budgets, slot) === null ? "" : ` of ${wakingCap(rec.budgets, slot)}`})\n  base: ${String(receipt["canonicalHash"] ?? "")}`),
  });
  return 0;
}

// ── the weave shows what is new ──────────────────────────────────────────────────────────────────────────────────

/** The Spirit's stream every instance beats on: its pet alone, the one stream every stream of the Spirit writes. */
const weaveStreamOf = (pet: string): string => pet;
/** The most beats a wake or an ah lists; the count names the rest. */
const WEAVE_SHOWN = 5;

/** What the weave shows one instance: the sibling beats new since its cursor, the msgs still pending, the head its cursor moves to. */
interface Hearing {
  readonly stream: string;
  readonly fresh: readonly HeardEntry[];
  readonly inbox: ReadonlyArray<{ readonly title: string; readonly from: string; readonly note: string }>;
  /** The stream's last entry in chain order, read before any landing; null where the stream holds none. */
  readonly head: string | null;
  /** The stream in chain order as the read saw it; a cursor never moves backward along it. */
  readonly order: readonly string[];
  /** The cursor this read earns: the last beat shown (the head where all showed); null where nothing earns a move. */
  readonly reached: string | null;
  readonly lines: readonly string[];
}

const tailOf = (title: string): string => title.slice(title.lastIndexOf("/") + 1);

/**
 * THE WEAVE SHOWS WHAT IS NEW (weave-shows-new): one read of the Spirit's stream and one of its inbox. An instance reads the
 * entries past its own cursor (one line per instance in the sibling record's `weave-heard` field) that another writer wrote; a
 * hand naming no instance reads the tail and holds no cursor. Soft: a door that answers nothing leaves the weave unread and never
 * stops the act that asked.
 */
async function weaveHears(args: ParsedArgs, rec: Record_, pet: string, instance: string | null): Promise<Hearing | null> {
  try {
    const stream = weaveStreamOf(pet);
    const all: HeardEntry[] = [];
    let after: string | null = null;
    for (let page = 0; page < STREAM_PAGES; page++) {
      const listed = await tryDoor(args, { verb: "wiki-filter", args: { recipe: RECIPE, filter: `[prefix[${streamRootOf(stream)}-]has[note]]`, fields: [...STREAM_FIELDS, "writer"], ...(after === null ? {} : { after }) } });
      if (!listed.ok) return null;
      for (const row of rowsOf(listed.output)) { const entry = heardEntryOf(row.title, row.fields); if (entry !== null) all.push(entry); }
      after = typeof listed.output["next"] === "string" && listed.output["next"] !== "" ? listed.output["next"] : null;
      if (after === null) break;
    }
    const order = streamOrderOf(all, stream);
    const cursor = instance === null ? null : heardCursorOf(rec.sideFields[WEAVE_HEARD_FIELD], instance);
    const all5 = freshOf(all, stream, cursor, instance === null ? null : sessionWriterOf(pet, instance));
    // An instance sees its fresh beats oldest first, WEAVE_SHOWN at a time, and its cursor moves only past what showed.
    const fresh = instance === null ? all5.slice(-WEAVE_SHOWN) : all5.slice(0, WEAVE_SHOWN);
    const waiting = instance === null ? 0 : all5.length - fresh.length;
    const asked = await tryDoor(args, { verb: "msg", args: { recipe: RECIPE, stream, read: "inbox" } });
    const inbox = asked.ok && Array.isArray(asked.output["inbox"]) ? (asked.output["inbox"] as Array<Record<string, unknown>>).map((e) => ({ title: String(e["title"] ?? ""), from: String(e["from"] ?? ""), note: String(e["note"] ?? "") })) : [];
    const shown = fresh;
    const lines = [
      fresh.length === 0 ? `Weave ${stream}: no sibling beat new since ${instance === null ? "the tail" : "this instance's cursor"}.` : `Weave ${stream}: ${fresh.length + waiting} sibling beat${fresh.length + waiting === 1 ? "" : "s"} new since ${instance === null ? "the tail" : "this instance's cursor"}${waiting > 0 ? ` (the oldest ${fresh.length} below; ${waiting} more wait for your next ah)` : ""}:`,
      ...shown.map((e) => `  ${tailOf(e.title)} · ${e.writer} · ${redactedText(e.note).slice(0, 200)}`),
      inbox.length === 0 ? "No msg pending." : `${inbox.length} msg pending (answer one with \`lares msg stream=${stream} re=<title> note=<line>\`):`,
      ...inbox.map((e) => `  ${tailOf(e.title)} · from ${e.from} · ${redactedText(e.note).slice(0, 200)}`),
    ];
    const head = order.length === 0 ? null : order[order.length - 1]!.title;
    const reached = waiting > 0 ? fresh[fresh.length - 1]!.title : head;
    return { stream, fresh, inbox, head, order: order.map((e) => e.title), reached, lines };
  } catch {
    return null;
  }
}

/** This instance's line in the sibling record's ledger moves to `title`: one small field, one write, no record per read. */
async function weaveMove(args: ParsedArgs, label: string, rec: Record_, instance: string, title: string, order: readonly string[]): Promise<void> {
  // A move goes forward only (an older om finishing after a newer ah never pulls the cursor back), and the ledger's cap evicts no awake instance.
  await casFields(args, label, rec.side, (fields) => {
    const current = heardCursorOf(fields[WEAVE_HEARD_FIELD], instance);
    if (current === title || !movesForward(order, current, title)) return null;
    const live = new Set(presenceRead(fields).map((a) => a.instance));
    return { patch: { [WEAVE_HEARD_FIELD]: heardLedgerMove(fields[WEAVE_HEARD_FIELD], instance, title, live) } };
  });
}

/**
 * `lares spirit ah <pet> text=<one line> [instance=<session>]` ~ A BEAT: the line lands on the Spirit's stream (the msg door's
 * landing, the instance's address as its writer), and the answer carries the sibling beats new since this instance's cursor and
 * the msgs pending. The cursor then moves to the stream's head as the read left it; a sibling beat that landed between the read
 * and the landing stays new for the next ah.
 */
async function weaveBeat(args: ParsedArgs, ctx: Ctx, pet: string): Promise<number> {
  const file = wordOf(args.options["file"]);
  const text = typeof args.options["text"] === "string" ? args.options["text"] : null;
  if (Number(file !== null) + Number(text !== null) !== 1) throw new DoorUsage("a beat names one source: text=<one line> or file=<path|->");
  const note = (file !== null ? await sourceText("file", file) : text!).trim();
  const fault = noteFault(note);
  if (fault !== null) throw new DoorUsage(`a beat holds one line of ${fault === "note-too-long" ? "300 characters or fewer; a longer thought rides a record the line points at" : "words"}: ${fault}`);
  const instance = wordOf(args.options["instance"]);
  if (instance !== null && !INSTANCE.test(instance)) throw new DoorUsage("instance= names a session id (letters, digits, '-' and '_')");
  const rec = await foundedRecord(args, ctx, "ah", pet);
  const heard = await weaveHears(args, rec, pet, instance);
  const stream = weaveStreamOf(pet);
  const landed = await door(args, "ah", "msg", { recipe: RECIPE, stream, note: redactedText(note), ...(instance === null ? {} : { writer: sessionWriterOf(pet, instance) }) });
  const title = String(landed["title"] ?? "");
  const prev = typeof landed["prev"] === "string" && landed["prev"] !== "" ? landed["prev"] : null;
  if (instance !== null) {
    // The cursor takes the beat only where it follows the head the read saw; a sibling between the two keeps its beat new.
    // Where beats wait unshown, the cursor stops at the last one shown.
    const cursor = heard === null ? null : heard.reached !== heard.head ? heard.reached : prev === heard.head ? title : heard.head;
    if (String(landed["decision"] ?? "") === "put" && cursor !== null) await weaveMove(args, "ah", rec, instance, cursor, heard!.order);
    await joinPresence(args, rec, instance, ctx);
  }
  const lines = [`beat: ${tailOf(title)} on ${stream}`, ...(heard === null ? [`Weave ${stream}: unread this time; read it: lares get filter='[lares.fresh[${stream}],[${instance ?? "<instance>"}]]'`] : heard.lines)];
  emit(args, { ok: true, data: { pet, stream, title, decision: landed["decision"] ?? null, fresh: (heard?.fresh ?? []).map((e) => ({ title: e.title, writer: e.writer, note: e.note })), inbox: heard?.inbox ?? [], text: lines.join("\n") }, human: () => console.log(lines.join("\n")) });
  return 0;
}

// ── hum ────────────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Append lines to the month's ash ledger, each redacted under the strict reading. The append rides alone (the tiddler door
 * refuses `append-alone` where a field patch rides with it); `create` opens the month's ledger where none stands, and a ledger
 * the append just opened takes its description in a put of its own.
 */
async function burnToAshes(args: ParsedArgs, label: string, lines: readonly string[], now: Date): Promise<string> {
  const ledger = ashLedgerOf(now);
  const refused = (decision: string): SpiritRefusal => new SpiritRefusal("spirit-ashes-refused", `spirit-ashes-refused: the ash ledger ${ledger} answered ${decision || "nothing"}; read it: \`lares get title=${ledger}\`, then run \`lares spirit ${label} …\` again`, 4);
  const receipt = await door(args, label, "tiddler-put", { recipe: RECIPE, title: ledger, append: lines.map(redactedText).join("\n"), create: true });
  const decision = String(receipt["decision"] ?? "");
  if (decision !== "put" && decision !== "noop") throw refused(decision);
  if (receipt["created"] === true) {
    const named = await door(args, label, "tiddler-put", {
      recipe: RECIPE, title: ledger,
      fields: { description: ledgerDescription(now) },
    });
    if (!["put", "noop"].includes(String(named["decision"] ?? ""))) throw refused(String(named["decision"] ?? ""));
  }
  return ledger;
}

/** The most open clues the wake names by title; the rest ride the count. */
const WAKE_CLUES = 3;

/**
 * THE WAKE'S ONE CLUE LINE: the open clues on the waking stream (a summoned instance's own; else every instance's of the pet),
 * read through the clue view (`[lares.clues[open],[<stream>]]`, the msg carrier's #/head), never a ledger. A vessel that reads
 * no such operator, or a refusal, leaves the line out: the wake never stops for its bookkeeping.
 */
async function openCluesLine(args: ParsedArgs, stream: string): Promise<string | null> {
  try {
    const listed = await tryDoor(args, { verb: "wiki-filter", args: { recipe: RECIPE, filter: `[lares.clues[open],[${stream}]]`, fields: ["title", "about", "drift-ward"] } });
    if (!listed.ok) return null;
    const rows = rowsOf(listed.output).filter((row) => typeof row.fields["drift-ward"] === "string" && typeof row.fields["about"] === "string");
    if (rows.length === 0) return null;
    const named = rows.slice(0, WAKE_CLUES).map((row) => `[[${row.title}]] · ${String(row.fields["drift-ward"]).slice(0, 120)}`).join("; ");
    const more = rows.length > WAKE_CLUES ? `; ${rows.length - WAKE_CLUES} more: lares msg stream=${shq(stream)} mu='?0'` : "";
    return `Open clues on ${stream} (${rows.length}; each names the joint that breaks first on outside contact, and a msg naming it in re carries the contact's result): ${named}${more}`;
  } catch {
    return null;
  }
}

/** The fields a stream entry's listing reads in one filter call per page: the log graph's edges, its note, its tags. */
const STREAM_FIELDS = ["title", "stream", "prev", "re", "to", "note", "tags"] as const;
/** The most pages a stream listing walks; a graph past it reads partial, and a partial graph folds nothing. */
const STREAM_PAGES = 256;
/** The slot settled entries fold into where `slot=` names none: the shrine's open loops, which they close. */
const STREAM_FOLD_SLOT = "#/open";

/** Every stream entry the view holds, page by page; a listing that never ends refuses, since a partial graph misreads heads and seen. */
async function streamRows(args: ParsedArgs): Promise<Row[]> {
  const out: Row[] = [];
  let after: string | null = null;
  for (let page = 0; page < STREAM_PAGES; page++) {
    const listed = await door(args, "hum", "wiki-filter", { recipe: RECIPE, filter: `[prefix[${STREAM_STAGE}]has[note]]`, fields: [...STREAM_FIELDS], ...(after === null ? {} : { after }) });
    out.push(...rowsOf(listed));
    after = typeof listed["next"] === "string" && listed["next"] !== "" ? listed["next"] : null;
    if (after === null) return out;
  }
  throw new SpiritRefusal("spirit-streams-unread", `spirit-streams-unread: the stream stage ran past ${STREAM_PAGES} pages, and a graph read in part misreads its heads and what stands seen, so nothing folded; read it: \`lares get filter='[prefix[${STREAM_STAGE}]has[note]count[]]'\``, 4);
}


/** One whole-record put the fold asks for: its text rides as text, the rest as fields. */
async function foldPut(args: ParsedArgs, w: FoldWrite): Promise<string> {
  const { text, title: _title, ...fields } = w.fields;
  const answer = await door(args, "hum", "tiddler-put", { recipe: RECIPE, title: w.title, fields, ...(typeof text === "string" ? { text } : {}) });
  return String(answer["decision"] ?? "");
}

/** True where stream entries stand under the pet's own family (`stream/<pet>-…`): the lane spoke through the house, whatever record stands behind it. */
async function streamFamilyStands(args: ParsedArgs, pet: string): Promise<boolean> {
  const listed = await door(args, "hum", "wiki-filter", { recipe: RECIPE, filter: `[prefix[${STREAM_STAGE}${pet}-]has[note]limit[1]]`, fields: ["title"] });
  return rowsOf(listed).length > 0;
}

/** What a fold of the lane answers: its data for the answer, and its human lines for the terminal. */
interface HumFold { readonly data: Record<string, unknown>; readonly lines: string[]; /** The lane as the fold read it, for the final hum's lifts. */ readonly world: FoldWorld; /** True on the lane's final hum: its crest landed, its seats all revoked, the whole lane read. */ readonly final: boolean; readonly span: string }

/**
 * THE WHOLE REST OF A BARE `hum <pet>` (lar:///ha.ka.ba/kahua/memory/work/hum-bare; close-folds before it: the close only closes).
 * The pet's own talk (stream entries the island's leaf classes plain or answered-finding, once `settledOf` reads them settled)
 * folds always; the lane's other traces (seat mirrors, touch, invitation, aftermath request) fold only where hum's own lane-head
 * gate reads the lane landed and no seat stands open. Plain talk folds to one line per stream in `slot=` (default `#/open`), each
 * answered finding lands its own line, with its answer, in the lane's `finding/<lane>#/findings`, a row carrying a protection mark joins
 * the day's one ask record, and rulings, hand-backs, operator words and open findings stay. Only once the lines land does each
 * folded row take `ash-ready` and a `folded` field: o-takiage stays the burn, and nothing here deletes.
 */
async function humFold(args: ParsedArgs, pet: string, ctx: Ctx, rec: SpiritRecord): Promise<HumFold> {
  const slot = wordOf(args.options["slot"]) ?? STREAM_FOLD_SLOT;
  const day = ctx.now().toISOString().slice(0, 10);
  const rows = await streamRows(args);
  const entries = rows.map((row) => entryOf(row.title, row.fields)).filter((entry): entry is StreamEntry => entry !== null);
  const settled = new Set(settledOf(entries, entries, pet));
  const M = STAGE_ROOT;
  const listed = await door(args, "hum", "wiki-filter", { recipe: RECIPE, filter: `[prefix[${STREAM_STAGE}${pet}-]] [prefix[${M}seat/${pet}/]] [prefix[${M}touch/${pet}]] [prefix[${FORGE_BRANCH}${pet}]] [prefix[${M}aftermath/${pet}]] [[${M}aftermath-invitation/${pet}]] [[${M}lane-head/${pet}]] [[${ASK}${day}]]`, fields: [...LANE_FIELDS] });
  const held = new Map<string, Record<string, string>>(rowsOf(listed).map((row) => [row.title, Object.fromEntries(Object.entries(row.fields).map(([k, v]) => [k, String(v)]))]));
  const world = { get: (t: string) => held.get(t), titles: (prefix: string) => [...held.keys()].filter((t) => t.startsWith(prefix)).sort() };
  // APERTURE bounds non-final reads; SPAN scales the lines the fold writes.
  const taken = wordOf(args.options["aperture"]);
  const reach = taken === null ? null : unfoldRank(taken);
  const heads = await ctx.heads(pet);
  let fold = laneFold(world, pet, { day, settled, heads, span: spanOf(args, "measure")!, talkOnly: reach === "pulse" || reach === "beat" });
  // Landing and closed seats, not presentation reach, decide the final fold.
  if (fold.landed && !fold.open && (reach === "pulse" || reach === "beat")) fold = laneFold(world, pet, { day, settled, heads, span: spanOf(args, "measure")! });
  const nothing = fold.lines.length === 0 && fold.ashReady.length === 0 && fold.findings === null && fold.ask === null;
  if (!nothing) crossingHolds(rec, wordOf(args.options["instance"]));
  // THE LINES FIRST: a mark never names a line the slot does not hold.
  const receipt = fold.lines.length > 0 ? await mergeSlot(args, rec, slot, { add: fold.lines.join("\n") }) : {};
  const findings = fold.findings === null ? null : await foldPut(args, fold.findings);
  const ask = fold.ask === null ? null : await foldPut(args, fold.ask);
  const folded: string[] = [];
  const unmarked: string[] = [];
  for (const title of fold.ashReady) {
    const marked = await door(args, "hum", "tiddler-put", { recipe: RECIPE, title, fields: { folded: `${rec.uri}${slot}` }, tagsAdd: [ASH_READY] });
    (["put", "noop"].includes(String(marked["decision"] ?? "")) ? folded : unmarked).push(title);
  }
  const data = { slot, span: fold.span, classes: fold.classes, landed: fold.landed, lines: fold.lines, folded, unmarked, asked: fold.asked, ask: fold.ask?.title ?? null, findings: fold.findings?.title ?? null, open: fold.open, bytes: fold.bytes, ...(findings === null ? {} : { findingsPut: findings }), ...(ask === null ? {} : { askPut: ask }), ...(Object.keys(receipt).length === 0 ? {} : { receipt }) };
  const out: string[] = [`  fold: ${folded.length} trace${folded.length === 1 ? "" : "s"} marked ${ASH_READY} for o-takiage into ${rec.uri}${slot}; bytes ${fold.bytes.before} -> ${fold.bytes.after} once o-takiage burns them`];
  out.push(`  classes: ${Object.entries(fold.classes).map(([k, n]) => `${k}/${n}`).join(" ")}`);
  for (const line of fold.lines) out.push(`  ${line}`);
  if (fold.findings !== null) out.push(`  answered findings folded into ${fold.findings.title}`);
  if (fold.asked.length > 0) out.push(`  ${fold.asked.length} entr(ies) wait on the face's named human yes in ${fold.ask?.title ?? `${ASK}${day}`}`);
  if (!fold.landed) out.push(`  the lane has not landed (${STAGE_ROOT}lane-head/${pet} reads no head inside develop): its own talk folded, its other traces wait; hum again once it lands`);
  else if (fold.open) out.push("  a seat of this lane stands open: only settled stream entries folded; hum again after the last close");
  if (unmarked.length > 0) out.push(`  ${unmarked.length} refused the mark (a re-run marks them): ${unmarked.slice(0, 3).join(", ")}`);
  return { data, lines: out, world, final: fold.landed && !fold.open, span: fold.span };
}

/**
 * THE FINAL HUM (`./spirit-otakiage.ts` `finalHum`): once the lane's crest landed and its seats stand revoked, the hum lifts the
 * lane's gems into their homes, and hands the residue to o-takiage in the same scope. The pool reads as
 * the scoped rite reads it (`pool=`, LARES_ASH_POOL, else the face's own root).
 */
async function humFinal(args: ParsedArgs, ctx: Ctx, pet: string, fold: HumFold): Promise<{ data: Record<string, unknown>; lines: string[] }> {
  const named = wordOf(args.options["face"]);
  const out = await finalHum((verb, verbArgs) => door(args, "hum", verb, verbArgs), {
    lane: pet, world: fold.world, recipe: RECIPE, pool: wordOf(args.options["pool"]), span: fold.span,
    facePool: async () => ctx.facePool(named !== null && /^\d+$/.test(named) ? Number(named) : answeredFace),
  });
  const lines = [`  final: ${out.lifts.length} gem(s) lifted${out.homes.length === 0 ? "" : ` into ${out.homes.join(", ")}`}`];
  for (const l of out.lifts) lines.push(`    ${l.id} · ${l.kind} -> ${l.home}`);
  if (out.otakiage !== null) lines.push(`  o-takiage lane:${pet}: burned ${out.otakiage.burned.length}; held ${out.otakiage.held.length}; bytes ${out.otakiage.bytes.before} -> ${out.otakiage.bytes.after}${out.otakiage.ash === null ? "" : `; ash ${out.otakiage.slug} at ${out.otakiage.ash.slice(0, 12)}`}`);
  if (out.refused !== null) lines.push(`  o-takiage lane:${pet} refused: ${out.refused.message}`);
  if (out.residue !== null) lines.push(`  residue ${pet}: ${out.residue.fields["standing-bytes"]} of ${out.residue.fields["written-bytes"]} bytes stand (ratio ${out.residue.fields["ratio"] || "none"}); ${out.residue.fields["gems"]} gem(s), ${out.residue.fields["gem-bytes"]} bytes lifted; record ${out.residue.title}`);
  return { data: { lifts: out.lifts, homes: out.homes, otakiage: out.otakiage, refused: out.refused, residue: out.residue }, lines };
}

/**
 * A BARE HUM FOLDS AN OVER-BUDGET SLOT'S SETTLED LINES. The lane fold reads stream entries; the record's own slots grow by the
 * instances' hands and past their budget nothing trimmed them. Each over-budget slot folds its dated-before-today lines oldest
 * first, only as far as the excess runs, each through the manual fold's path (out of the slot, then burned to the month's ash
 * ledger). A ruling or an operator's quoted words stand gems and an undated or current line stands unsettled: both hold, named, never burned.
 */
async function humSlots(args: ParsedArgs, ctx: Ctx, rec: Record_, pet: string): Promise<{ data: Array<Record<string, unknown>>; lines: string[] }> {
  const day = ctx.now().toISOString().slice(0, 10);
  const data: Array<Record<string, unknown>> = [];
  const out: string[] = [];
  for (const s of measure(rec).slots.filter((x) => x.over && x.slot !== STACK_SLOT && x.budget !== null)) {
    const read = await readSlot(args, "hum", rec, s.slot);
    if (read === null) continue;
    const { fold, held } = settledSlotLines(read.body, day);
    let excess = s.bytes - s.budget!;
    const picked: string[] = [];
    for (const line of fold) { if (excess <= 0) break; picked.push(line); excess -= bytesOf(line) + 1; }
    const gems = held.filter((h) => h.why === "gem").length;
    const burned: string[] = [];
    if (picked.length > 0) {
      crossingHolds(rec, wordOf(args.options["instance"]));
      for (const line of picked) {
        try { await foldLine(args, rec, s.slot, line); burned.push(line); } catch (e) { if (!(e instanceof SpiritRefusal && e.code === "spirit-fold-gone")) throw e; }
      }
    }
    if (burned.length > 0) {
      const stamp = ctx.now();
      const ash = burned.map((line) => foldAshLine(stamp, pet, rec.uri, s.slot, line));
      let ledger: string | null = null;
      let last: unknown = null;
      for (let round = 0; round < ASH_ROUNDS && ledger === null; round++) {
        try { ledger = await burnToAshes(args, "hum", ash, stamp); } catch (e) { last = e; }
      }
      if (ledger === null) {
        for (const line of burned) await mergeSlot(args, rec, s.slot, { add: line });
        const why = last instanceof SpiritRefusal ? last.message : String(last);
        throw new SpiritRefusal("spirit-ashes-refused", `spirit-ashes-refused: the ash ledger refused the ${burned.length} line(s) folded from ${rec.uri}${s.slot} (${why.slice(0, 300)}), so they returned to the slot's end. Hum again once the ledger answers: \`lares spirit hum ${pet}\``, 4);
      }
      await writeSide(args, "hum", rec, { distilled: stamp.toISOString() });
    }
    data.push({ slot: s.slot, bytes: s.bytes, budget: s.budget, folded: burned.length, held: held.map((h) => ({ why: h.why, line: redactedText(h.line.trim()).slice(0, 120) })) });
    out.push(`  ${s.slot} ${s.bytes} / ${s.budget}: ${burned.length} settled line(s) folded to the ash ledger${gems > 0 ? `; ${gems} gem line(s) held for a lift` : ""}${held.length - gems > 0 ? `; ${held.length - gems} unsettled held` : ""}`);
  }
  return { data, lines: out };
}

/** The flags hum once took to pick its fold; a passed one answers a note naming the bare form, then runs bare. */
const RETIRED_HUM_FLAGS = ["streams", "lane"] as const;
function retiredHumNote(args: ParsedArgs, pet: string): string | null {
  const passed = RETIRED_HUM_FLAGS.filter((name) => args.flags[name] !== undefined || args.options[name] !== undefined);
  return passed.length === 0 ? null : `note: ${passed.map((n) => `${n}=`).join(" ")} retired; a bare \`lares spirit hum ${pet}\` folds the pet's own talk, the landed lane's traces and measures the slots: ran bare`;
}

async function hum(args: ParsedArgs, ctx: Ctx): Promise<number> {
  const pet = petOf(args, "hum");
  const note = retiredHumNote(args, pet);
  const ask = foldAsk(args, "pulse");
  spanOf(args, null);
  const fold = wordOf(args.options["fold"]);
  const lineWord = wordOf(args.options["line"]);
  if (lineWord !== null && fold === null) throw new DoorUsage(`line=<n> rides beside fold='#/<slot>' (\`lares spirit hum ${pet} fold='#/instances' line=3\`)`);
  // Hum reads the pet's one record. A bare hum (the lane fold) also marks, so a lane whose writers beat through `lares msg` and never
  // woke as a spirit answers too: its stream family stands as the warrant and the starter shrine founds. Everything else refuses by name.
  const rec = fold === null && (await resolveRecord(args, "hum", pet, true)) === null && await streamFamilyStands(args, pet)
    ? await foundedRecord(args, ctx, "hum", pet)
    : (await resolveRecord(args, "hum", pet))!;
  const folded = fold === null ? await foldSpirit(args, pet, ask, null) : null;
  if (fold === null) {
    const laneFolded = await humFold(args, pet, ctx, rec);
    const slotFolded = await humSlots(args, ctx, rec, pet);
    const final = laneFolded.final ? await humFinal(args, ctx, pet, laneFolded) : null;
    const stack = stackOf(rec.fields);
    const m = measure(rec);
    const over = m.slots.filter((s) => s.over);
    emit(args, {
      ok: true, data: { pet, uri: rec.uri, profiles: profilesOf(stack), stack: stack.map((h) => ({ cap: h.cap, value: h.value, tagged: h.tagged })), ...m, advisory: advisoryLine(rec), every: rec.every, oversize: over.map((s) => s.slot), fold: laneFolded.data, slotFold: slotFolded.data, ...(final === null ? {} : { final: final.data }), ...(note === null ? {} : { note }), ...(folded === null ? {} : foldData(folded)) },
      human: () => {
        if (note !== null) console.log(note);
        if (folded !== null) console.log(`${folded.carrier ?? unfoldedLine(folded, rec.uri)}\n`);
        console.log(`lares spirit hum ${pet} · ${rec.uri}`);
        for (const line of laneFolded.lines) console.log(line);
        for (const line of slotFolded.lines) console.log(line);
        for (const line of final?.lines ?? []) console.log(line);
        console.log(`  ${stackLine(pet, rec.fields)}`);
        console.log(`  ${STACK_SLOT.padEnd(14)} ${String(stack.length).padStart(5)} cap(s): lares spirit hum ${pet} fold='${STACK_SLOT}' lists them`);
        for (const s of m.slots) console.log(`  ${s.over ? "⚠" : " "} ${s.slot.padEnd(14)} ${String(s.bytes).padStart(5)}${s.budget === null ? "" : ` / ${s.budget}`}`);
        console.log(`  ${advisoryLine(rec, true)}`);
        if (over.length > 0) console.log(`  fold a line from each: lares spirit hum ${pet} fold='${over[0]!.slot}' (lists its lines), then line=<n>`);
      },
    });
    return 0;
  }
  const read = await readSlot(args, "hum", rec, fold);
  if (read === null) throw slotMissing(rec, fold);
  const lines = read.body.split("\n");
  if (lineWord === null) {
    emit(args, {
      ok: true, data: { pet, uri: rec.uri, slot: fold, lines: lines.map((text, i) => ({ n: i + 1, text, digest: slotDigest(text) })) },
      human: () => {
        console.log(`${rec.uri}${fold}: pick the line to fold with line=<n> expect=<its digest>`);
        lines.forEach((text, i) => console.log(`  ${String(i + 1).padStart(3)}  ${slotDigest(text)}  ${text}`));
      },
    });
    return 0;
  }
  crossingHolds(rec, wordOf(args.options["instance"]));
  const unechoed = await echoHolds(args, "hum", rec, wordOf(args.options["instance"]), ctx);
  // THE LISTED LINE, BY ITS DIGEST. The number reads the listing this instance saw; `expect=` names that line's digest, so a sibling's
  // write between the listing and the fold folds the line this instance chose (wherever it moved), or nothing.
  const expect = wordOf(args.options["expect"]);
  if (expect === null || !SLOT_DIGEST.test(expect)) throw new DoorUsage(`line=<n> rides beside expect=<the line's digest> (16 hex), as \`lares spirit hum ${pet} fold='${fold}'\` lists each line's`);
  const n = /^[1-9][0-9]*$/.test(lineWord) ? Number(lineWord) : NaN;
  const at = pickLine(lines, lineWord, expect);
  if (at < 0) {
    throw new SpiritRefusal("spirit-fold-gone", `spirit-fold-gone: no line in ${rec.uri}${fold} reads the digest ${expect} (a sibling instance folded or rewrote it since the listing); nothing landed. List the lines again: \`lares spirit hum ${pet} fold='${fold}'\``, 4);
  }
  const picked = lines[at]!;
  if (picked.trim() === "") {
    throw new DoorUsage(`line=${lineWord} names no line holding words in ${fold} (it holds ${lines.length}); \`lares spirit hum ${pet} fold='${fold}'\` numbers them`);
  }
  // The mandate's cap leaves as it lands, by the door's own act; every other cap unstrings by any instance.
  if (fold === STACK_SLOT) {
    const named = capLine(picked);
    if (named !== null) capHolds(pet, named.cap);
  }
  // The fold lands first, at slot grain: past a sibling's write it re-reads and finds its line by content, so a shifted slot folds
  // the line this instance chose and never another. Only once the patch lands does the line burn to the ledger.
  const stamp = ctx.now();
  const receipt = await foldLine(args, rec, fold, picked);
  const ashLine = foldAshLine(stamp, pet, rec.uri, fold, picked);
  // The ash write retries a bounded number of times; a ledger that keeps refusing gets the line back in the slot, never lost.
  let ledger: string | null = null;
  let last: unknown = null;
  for (let round = 0; round < ASH_ROUNDS && ledger === null; round++) {
    try { ledger = await burnToAshes(args, "hum", [ashLine], stamp); } catch (e) { last = e; }
  }
  if (ledger === null) {
    await mergeSlot(args, rec, fold, { add: picked });
    const why = last instanceof SpiritRefusal ? last.message : last instanceof Printed ? `the ledger's door refused (exit ${last.exit})` : String(last);
    throw new SpiritRefusal("spirit-ashes-refused", `spirit-ashes-refused: the ash ledger refused the folded line ${ASH_ROUNDS} times (${why.slice(0, 300)}), so the line returned to the slot's end: ${redactedText(picked.trim()).slice(0, 300)}. Fold it again once the ledger answers: \`lares spirit hum ${pet} fold='${fold}'\``, 4);
  }
  await writeSide(args, "hum", rec, { distilled: stamp.toISOString() });
  const foldSelf = wordOf(args.options["instance"]);
  if (foldSelf !== null) await joinPresence(args, rec, foldSelf, ctx);
  emit(args, {
    ok: true, data: { pet, uri: rec.uri, slot: fold, folded: picked.trim(), ledger, ...receipt, ...(unechoed === null ? {} : { unechoed }) },
    human: () => console.log(`${unechoed === null ? "" : `${unechoed}\n`}folded line ${n} of ${rec.uri}${fold} into ${ledger}\n  ${picked.trim()}\n  base: ${String(receipt["canonicalHash"] ?? "")}`),
  });
  return 0;
}

// ── the carry · residue ────────────────────────────────────────────────────────────────────────────────────────────

/** A hum's words, read whole (`line` names the hum that lands them, for the cure): the strict guard reads the UNCUT text, and only then the text cuts at the cap. */
async function residueWords(args: ParsedArgs, line: string): Promise<{ text: string; cut: boolean }> {
  const file = wordOf(args.options["file"]);
  const inline = typeof args.options["text"] === "string" ? args.options["text"] : null;
  if (Number(file !== null) + Number(inline !== null) !== 1) throw new DoorUsage("name exactly one source: file=<path|-> (stdin carries a long text) or text=<words>");
  const raw = file !== null ? await sourceText("file", file) : inline!;
  if (raw.trim() === "") throw new DoorUsage("the residue holds no words; nothing lands");
  const shapes = secretCount(raw);
  if (shapes > 0) {
    throw new SpiritRefusal("spirit-secret-shaped", `spirit-secret-shaped: the words hold ${shapes} secret-shaped string(s), so nothing landed; clear them at the source, then land them by hand: \`lares spirit ${line} file=<scrubbed path>\``, 4);
  }
  return residueCut(raw);
}

/** Land one residue record, already guarded; a record already standing at the address lands nothing. */
async function landResidue(args: ParsedArgs, label: string, title: string, text: string, fields: Record<string, string>): Promise<"put" | "exists"> {
  const receipt = await door(args, label, "tiddler-put", { recipe: RECIPE, title, text, create: true, fields });
  const decision = String(receipt["decision"] ?? "");
  if (decision === "put") return "put";
  if (decision === "exists") return "exists";
  throw new SpiritRefusal("spirit-write-refused", `spirit-write-refused: the tiddler door answered ${decision || "nothing"} for ${title}; read it: \`lares get title=${title}\``, 4);
}

/**
 * HOOKS NEVER WRITE THE CARD'S SLOTS. The carry lands as its own record, with its lineage, and touches the card not at all: no
 * #/instances line, no field. The answer hands back the line for the next instance to file through `ah` (the true-up names it). (A
 * hook's `om` does write the card's fields that order instances: the wake epoch, the presence, the crossing, the spirit-id; never a slot.)
 */
async function landCarry(args: ParsedArgs, ctx: Ctx): Promise<number> {
  const pet = petOf(args, "hum");
  const instance = wordOf(args.options["instance"]) ?? "";
  if (instance !== "" && !INSTANCE.test(instance)) throw new DoorUsage("instance= names a session id (letters, digits, '-' and '_')");
  // The carry writes nothing to the card; its lineage runs per instance, so each instance keeps its own chain.
  const rec = (await resolveRecord(args, "hum", pet))!;
  const { text, cut } = await residueWords(args, `hum ${pet} end=compaction`);
  const key = rec.id ?? pet;
  const { rows: chain } = await latestCarry(args, "hum", [...new Set([key, pet])]);
  // Each instance keeps its own chain; an instance with none yet takes the newest carry any instance landed.
  const parent = carryParent(chain, instance);
  const hash = spiritHash(text);
  const title = compactionTitle(key, hash);
  const stamp = ctx.now();
  const day = stamp.toISOString().slice(0, 10);
  const depth = carryDepth(parent);
  const landed = await landResidue(args, "hum", title, text, carryFields({ pet, key, instance, base: rec.base, parent, now: stamp }));
  const line = instancesLine(day, hash, pet, instance, title);
  const fileIt = `lares spirit ah ${pet} slot='#/instances' add=${shq(line)}${instance !== "" ? ` instance=${instance}` : ""}`;
  emit(args, {
    ok: true, data: { pet, uri: rec.uri, spiritId: key, title, hash, depth, parent: parent?.title ?? null, landed, cut, filed: false, instancesLine: line, unfiled: `file the ${COMPACTION_DISPLAY}'s #/instances line: ${fileIt}` },
    human: () => {
      console.log(`${landed === "put" ? "landed" : "already stands"}: ${title} (depth ${depth})${cut ? ` (cut at ${RESIDUE_CAP_CHARS} chars)` : ""}`);
      console.log(`  the card stays untouched; file its line by your own act: ${fileIt}`);
    },
  });
  return 0;
}

/**
 * The transcripts `transcripts=` names, read from disk: a file reads alone, a directory reads its `*.jsonl` files sorted by
 * name (never by mtime). Each agent's hand-back witnesses as one reading; whatever reads no hand-back answers a named unread
 * line with the read that cures it.
 */
function transcriptWitness(path: string, pet: string): Witnessed[] {
  let files: string[];
  try {
    files = statSync(path).isDirectory() ? readdirSync(path).filter((n) => n.endsWith(".jsonl")).sort().map((n) => join(path, n)) : [path];
  } catch (e) {
    return [unreadWitness(path, `the path reads nothing (${(e as NodeJS.ErrnoException).code ?? "unreadable"})`, `ls -l ${shq(path)}`)];
  }
  if (files.length === 0) return [unreadWitness(path, "the directory holds no *.jsonl transcript", `ls ${shq(path)}`)];
  return files.flatMap((file): Witnessed[] => {
    let jsonl: string;
    try { jsonl = readFileSync(file, "utf8"); } catch (e) {
      return [unreadWitness(basename(file), `the transcript reads nothing (${(e as NodeJS.ErrnoException).code ?? "unreadable"})`, `ls -l ${shq(file)}`)];
    }
    const handbacks = transcriptHandbacks(jsonl);
    if (handbacks.length === 0) return [unreadWitness(basename(file), "the transcript holds no JSON event", `head -n 1 ${shq(file)}`)];
    return handbacks.map(({ agent, text }) => {
      const source = handbacks.length === 1 ? basename(file) : `${basename(file)}#${agent}`;
      return text === null || text.trim() === ""
        ? unreadWitness(source, "the agent's stream ends with no hand-back text", `tail -n 2 ${shq(file)}`)
        : witnessOf(source, text, pet);
    });
  });
}

/**
 * THE RETURN WITNESS (`hum <pet> witness=true [transcripts=<dir|file>]`): every hand-back landed under the pet (its residue
 * records, in title order) and every hand-back the named transcripts carry, read for the frame and the Personas. One receipt
 * line per reading, one tally; it exits 0 on every reading, a dropped frame reading as a named tell with its seed slot.
 */
async function witnessResidue(args: ParsedArgs, pet: string): Promise<number> {
  const listed = await door(args, "hum", "wiki-filter", { recipe: RECIPE, filter: residueFilter([pet]) });
  const titles = residueOf([pet], titlesOf(listed)).filter((t) => !isCarry(t)).sort();
  const readings: Witnessed[] = [];
  for (const title of titles) {
    const text = (await fieldsOf(args, "hum", title))["text"] ?? "";
    readings.push(text.trim() === "" ? unreadWitness(title, "the record holds no words", `lares get title=${shq(title)}`) : witnessOf(title, text, pet));
  }
  const dir = wordOf(args.options["transcripts"]);
  if (dir !== null) readings.push(...transcriptWitness(dir, pet));
  const lines = readings.map(witnessLine);
  const tally = witnessTally(pet, readings);
  emit(args, {
    ok: true,
    data: {
      pet, witness: true, lines, tally,
      readings: readings.map((w) => (w.kind === "unread" ? w : { kind: w.kind, source: w.source, ...w.reading })),
    },
    human: () => { for (const line of lines) console.log(line); console.log(tally.line); },
  });
  return 0;
}

/**
 * One stream's return landed as residue. It lands under its own pet name alone: a mask tag never reaches a familiar's record, nor
 * mints its spirit-id. THE KEY MAKES IT IDEMPOTENT: the same words under the same key land once, however often a hook fires or
 * a fire retries. A key the line names (`key=<session:agent>`) leads; a stream naming its bearing keys by it, so two streams
 * returning the same words land apart; a pet alone keys by its words.
 */
async function landReport(args: ParsedArgs, ctx: Ctx, pet: string, bearing: string | null): Promise<{ title: string; hash: string; landed: "put" | "exists"; cut: boolean }> {
  const { text, cut } = await residueWords(args, `hum ${pet}${bearing === null ? "" : ` bearing=${bearing}`}`);
  const salt = wordOf(args.options["key"]) ?? (bearing === null ? null : `${pet}:${bearing}`);
  const hash = residueHash(text, salt);
  const title = residueTitle(pet, hash);
  const landed = await landResidue(args, "hum", title, text, { ...residueFields(pet, ctx.now()), ...(bearing === null ? {} : { bearing }) });
  return { title, hash, landed, cut };
}

// ── the hum door: a stream's end ────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Who returns: a Spirit by its pet (the pet-name grammar, PET_NAME), and the bearing its stream took where the line names
 * one (`bearing=<ha.ka.ba>`), which picks its summons edge among the pet's.
 */
function returnerOf(args: ParsedArgs): { pet: string; bearing: string | null; tag: string } {
  const pet = args.positional[1] ?? "";
  if (pet === "") throw new DoorUsage("a returning hum names who returns: `lares spirit hum <pet> file=-` (the report on stdin), `bearing=<ha.ka.ba>` for one stream of it");
  if (!PET.test(pet)) throw new SpiritRefusal("spirit-pet-malformed", `spirit-pet-malformed: "${pet}" reads as no pet name (${PET_NAME_LAW}); name the one who returns as its filing line does: \`lares spirit hum <pet> file=-\``, 2);
  const bearing = wordOf(args.options["bearing"]);
  if (bearing !== null && !SPIRIT_BEARING.test(bearing)) throw new DoorUsage(`bearing= names a three-term ha.ka.ba root (got "${bearing}")`);
  return { pet, bearing, tag: bearing === null ? pet : `${pet} bearing=${bearing}` };
}


/**
 * THE ONE HUM DOOR (lar:///ha.ka.ba/memory/rulings/the-breath-om-ah-hum): a stream ends here, whether its body exits or its
 * context compacts, and the words it carries pick what lands (`../hum-end.ts`). `end=compaction` lands the carry; `witness=true`
 * reads the landed returns; words (`file=`, `text=`, `record=`) land the stream's return; a bare hum rests the record whole.
 */
async function humDoor(args: ParsedArgs, ctx: Ctx): Promise<number> {
  const end = humEndOf(args);
  if (end === null) throw new DoorUsage(`end= names how the stream ends: ${HUM_ENDS.join(" or ")} (got "${args.options["end"]}")`);
  if (end === "compaction") return await landCarry(args, ctx);
  if (switchOf(args, "witness")) return await witnessResidue(args, petOf(args, "hum"));
  if (humReturns(args)) return hostSideOf(args, ctx.seat) ? await humReturnOnHost(args, ctx.seat) : await humReturn(args, ctx);
  return await hum(args, ctx);
}

/**
 * A STREAM'S RETURN. Every fire that wakes into the house ends by this line, whatever harness carries it: a Claude sub-agent's
 * hook, a Codex or Copilot session, a woken body, a hand. THE RECORD STANDS FIRST: a report (`file=`, `text=`) lands as residue
 * under the pet's own name, keyed idempotently; `record=` names one already landed, and the door reads it (and the hash the line
 * names) before anything else moves. THEN THE EDGE, where one stands: the pet's wake edge names the record. A return no edge
 * answers lands all the same.
 */
async function humReturn(given: ParsedArgs, ctx: Ctx): Promise<number> {
  // THE EXIT FILES THE RETURN (seat-by-intent): a line naming no one returns as the seat its bench carries, found by the
  // walk from the working directory, or by `bench=` where a summoner relays the body's last report.
  const back = seatReturnOf(given, ctx.seat);
  const returner = given.positional[1];
  if (returner === undefined && "nobody" in back) throw new DoorUsage(`a returning hum names who returns: \`lares spirit hum <pet> file=-\`, or runs inside a seated bench (${back.nobody})`);
  const seat: SeatReturn | null = "nobody" in back ? null : returner === undefined || seatNamed(back.card, returner) ? back : null;
  const args: ParsedArgs = returner === undefined && seat !== null ? { ...given, positional: [given.positional[0] ?? "hum", seat.card.pet], options: { bearing: seat.card.bearing, ...given.options } } : given;
  const who = returnerOf(args);
  const named = wordOf(args.options["record"]);
  const sources = Number(named !== null) + Number(wordOf(args.options["file"]) !== null) + Number(typeof args.options["text"] === "string");
  if (sources !== 1) throw new DoorUsage(`a returning hum names exactly one return: file=<path|-> (stdin carries the report), text=<words>, or record=<uri>[@<hash>] (a record already landed); e.g. \`lares spirit hum ${who.tag} file=-\``);
  let record: string;
  let landed: "put" | "exists" | "standing";
  let cut = false;
  let hash: string | null;
  if (named !== null) {
    const ref = recordRefOf(named);
    if (ref === null) throw new DoorUsage(`record= names a landed record as <lar uri>[@<hash>] (got "${named}")`);
    const back = await recordOf(args, "hum", ref.uri);
    if (back.hash === null) throw new SpiritRefusal("return-unknown", `return-unknown: no record stands at ${ref.uri} under the face that answered; nothing landed. Hum the report itself: \`lares spirit hum ${who.tag} file=<path|->\``, 4);
    if (ref.hash !== null && ref.hash !== back.hash && ref.hash !== back.hash.replace(/^[a-z0-9]+[:-]/, "")) {
      throw new SpiritRefusal("return-moved", `return-moved: ${ref.uri} reads ${back.hash} now, another hash than the line names (${ref.hash}); nothing landed. Read it, then name the hash it holds: \`lares get title=${shq(ref.uri)}\``, 4);
    }
    record = ref.uri; landed = "standing"; hash = back.hash;
  } else {
    const report = await landReport(args, ctx, who.pet, who.bearing);
    record = report.title; landed = report.landed; cut = report.cut; hash = report.hash;
  }
  // THE EDGE RIDES AFTER THE RECORD: the pet's summons edge (on the bearing the line names) names it, where one stands.
  const closed = await ctx.edge({ pet: who.pet, bearing: who.bearing, record });
  // THE SEAT CLOSES AFTER THE RECORD AND THE EDGE: ah speaks the instance's line on its shrine, strand-marked, then the card leaves.
  const closedSeat = seat === null ? null : { ...(await seatAh(args, ctx, seat, record)), ...(await revokeSeat({ door: (label, verb, verbArgs) => door(args, label, verb, verbArgs), now: ctx.now }, seat, record, ctx.seat)) };
  emit(args, {
    ok: true,
    data: { pet: who.pet, bearing: who.bearing, record, title: record, hash, landed, cut, edge: closed, ...(closedSeat === null ? {} : { seat: closedSeat }) },
    human: () => {
      console.log(`${landed === "put" ? "returned" : landed === "exists" ? "already returned" : "return stands"}: ${who.tag} → ${record}${cut ? ` (cut at ${RESIDUE_CAP_CHARS} chars)` : ""}`);
      if (closed === null) console.log("  no summons edge names it; the record stands on its own");
      else console.log(`  edge: ${closed.edge} (offered by ${closed.offerer || "hand"})`);
      if (closedSeat !== null) console.log(`  seat: ${seat!.card.session} revoked (${seat!.bench}); ah ${closedSeat.ah} on #/instances as the ${closedSeat.strand}; hum at landing: ${closedSeat.hum}`);
      const join = closed?.join;
      if (join !== undefined) console.log(join.title === null ? `  no msg joined the summoner's stream: ${join.why ?? "nothing landed"}` : `  msg: ${join.title} on ${join.stream} (${join.decision === "standing" ? "stands" : `re ${join.re.join(", ")}`})`);
    },
  });
  return 0;
}

/**
 * THE SEAT'S AH AT THE EXIT: one line on the shrine's `#/instances`, the one mind speaking at this aperture. Each line keeps its
 * strand (which instance, which body, exit or pipe) and the report's first words. A shrine that answers no write leaves the
 * hand-back standing and says why; the card still revokes.
 */
async function seatAh(args: ParsedArgs, ctx: Ctx, seat: SeatReturn, record: string): Promise<{ ah: string }> {
  const said = ((await recordOf(args, "hum", record)).fields["text"] ?? "").split("\n").map((l) => l.trim()).find((l) => l !== "") ?? "";
  const words = redactedText(said).slice(0, 160);
  const relay = seat.strand === "pipe" ? ` relayed-by/${ctx.summoned() ?? "the-summoner"}` : "";
  const line = `* ${seat.card.session} · body/${seat.card.body} · strand/${seat.strand}${relay} · ${ctx.now().toISOString().slice(0, 10)}: ${words === "" ? "" : `${words} · `}${record}`;
  const rec = await foundedRecord(args, ctx, "hum", seat.card.pet);
  try { return { ah: String((await mergeSlot(args, rec, "#/instances", { add: line }))["decision"] ?? "put") }; }
  catch (e) { if (e instanceof SpiritRefusal) return { ah: `refused (${e.code})` }; throw e; }
}

// ── otakiage ───────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * WORDS NO HOME HOLDS: a stream entry the class law reads as a ruling, a hand-back, the operator's words or an open finding, and a
 * hand-back record, burn only once a hum lifted them (the `ash-ready` mark); a distill mark alone never unlocks them.
 */
function unliftedWords(title: string, fields: Readonly<Record<string, string>>): string | null {
  if ((fields["tags"] ?? "").split(/\s+/).includes(ASH_READY)) return null;
  if (title.startsWith(STREAM_STAGE) && (fields["note"] ?? "").trim() !== "") {
    const cls = entryClassOf(fields);
    return cls === "plain" ? null : `it carries ${cls === "finding" ? "an open finding" : cls === "operator-words" ? "the operator's words" : `a ${cls}`}; hum lifts it first (\`lares spirit hum <pet>\`)`;
  }
  return /-handback-/.test(title) ? "a hand-back record holds words no home keeps yet; hum lifts it first" : null;
}

async function otakiage(args: ParsedArgs, ctx: Ctx): Promise<number> {
  const scope = wordOf(args.options["scope"]);
  if (scope !== null) return await otakiageByScope(args, ctx, scope);
  const pet = petOf(args, "otakiage");
  releaseByHand(ctx.hand, `lares spirit otakiage ${pet}`);
  const rec = (await resolveRecord(args, "otakiage", pet))!;
  const key = await keyOf(args, "otakiage", rec);
  const keys = [...new Set([key, pet])];
  const listed = await door(args, "otakiage", "wiki-filter", { recipe: RECIPE, filter: residueFilter(keys), fields: [...LINEAGE_FIELDS] });
  const titles = residueOf(keys, rowsOf(listed).map((r) => r.title));
  // A carry a standing carry names as its parent holds the chain: the child burns first.
  const parents = carryParents(rowsOf(listed), titles);
  const stamp = ctx.now();
  const day = stamp.toISOString().slice(0, 10);
  // Hold what the last distill mark leaves uncovered, what a link still reaches, and every row whose words no home holds yet.
  const burnable: string[] = [];
  const held: Array<{ title: string; why: string }> = [];
  for (const title of titles) {
    const got = await door(args, "otakiage", "tiddler-get", { recipe: RECIPE, title });
    const t = got["tiddler"] as { fields?: Record<string, string> } | null | undefined;
    const fields = t?.fields ?? {};
    const landed = landedOf(fields);
    const undistilled = distillHold(rec.distilled, landed);
    if (undistilled !== null) { held.push({ title, why: undistilled }); continue; }
    const wordsHeld = unliftedWords(title, fields);
    if (wordsHeld !== null) { held.push({ title, why: wordsHeld }); continue; }
    if (isCarry(title) && parents.has(title.slice(-12))) { held.push({ title, why: `a standing ${COMPACTION_DISPLAY} names it as its parent` }); continue; }
    const links = titlesOf(await door(args, "otakiage", "wiki-filter", { recipe: RECIPE, filter: `[[${title}]backlinks[]]` }));
    if (links.length > 0) { held.push({ title, why: `${links.length} link(s) still reach it (${links.slice(0, 3).join(", ")})` }); continue; }
    const mentions = titlesOf(await door(args, "otakiage", "wiki-filter", { recipe: RECIPE, filter: `[search[${title}]] -[[${title}]]` }));
    if (mentions.length > 0) { held.push({ title, why: `${mentions.length} record(s) still name it (${mentions.slice(0, 3).join(", ")})` }); continue; }
    burnable.push(title);
  }
  const distill = `lares spirit ah ${pet} distill=true`;
  // THE ASH IS THE GIT HISTORY: the scoped rite pins every row whole (fields, text, note) in the face projection's git, drills the
  // restore from that commit, and only then deletes; the wiki keeps one ledger line naming the commit.
  let burned: string[] = [];
  let ledger: string | null = null;
  if (burnable.length > 0) {
    const named = wordOf(args.options["face"]);
    const out = await otakiageScoped((verb, verbArgs) => door(args, "otakiage", verb, verbArgs), {
      scope: `pet:${pet}`, since: null, pool: wordOf(args.options["pool"]), day, dry: false, recipe: RECIPE, titles: burnable,
      facePool: async () => ctx.facePool(named !== null && /^\d+$/.test(named) ? Number(named) : answeredFace),
    });
    burned = out.burned; ledger = out.ash === null ? null : `ash ${out.slug} at ${out.ash.slice(0, 12)}; restore one: ${out.restore}`;
    for (const h of out.held) held.push(h);
  }
  emit(args, {
    ok: true, data: { pet, uri: rec.uri, kept: rec.uri, burned, held, ledger, distill },
    human: () => {
      console.log(`lares spirit otakiage ${pet}: the card stays at ${rec.uri}`);
      if (burned.length === 0 && held.length === 0) console.log("  no residue stands under this spirit");
      for (const title of burned) console.log(`  burned ${title}`);
      for (const h of held) console.log(`  held ${h.title}: ${h.why}`);
      if (ledger) console.log(`  ashes: ${ledger}`);
      console.log(`  distill what the residue taught into a slot the card holds, then set the mark (a card of any shape takes it): ${distill}`);
    },
  });
  return 0;
}

/** `otakiage scope=…` — the rite by a named scope (`./spirit-otakiage.ts`): the wave runs it after a crest naps, or a hand does. */
async function otakiageByScope(args: ParsedArgs, ctx: Ctx, scope: string): Promise<number> {
  // THE POOL DERIVES FROM THE FACE unless named: the face `face=` names, else the face the burn's doors answered under.
  const named = wordOf(args.options["face"]);
  const facePool = async (): Promise<string> => ctx.facePool(named !== null && /^\d+$/.test(named) ? Number(named) : answeredFace);
  if (scope === "landed") return await shedByLanded(args, ctx, facePool);
  const out = await otakiageScoped((verb, verbArgs) => door(args, "otakiage", verb, verbArgs), {
    scope, since: wordOf(args.options["since"]), pool: wordOf(args.options["pool"]), day: wordOf(args.options["day"]), dry: switchOf(args, "dry"), recipe: RECIPE, facePool,
  });
  emit(args, {
    ok: true, data: { ...out },
    human: () => {
      console.log(`lares spirit otakiage scope=${out.scope}${out.dry ? " dry=true" : ""}: ${out.dry ? `would burn ${out.burnable.length}` : `burned ${out.burned.length}`} ash-ready tiddler(s); held ${out.held.length}; bytes ${out.bytes.before} -> ${out.bytes.after}`);
      if (out.lanes.length > 0) console.log(`  lanes: ${out.lanes.join(", ")}`);
      for (const title of out.dry ? out.burnable : out.burned) console.log(`  ${out.dry ? "would burn" : "burned"} ${title}`);
      for (const h of out.held) console.log(`  held ${h.title}: ${h.why}`);
      if (out.ash !== null) console.log(`  ash ${out.slug} at ${out.ash.slice(0, 12)}; restore one: ${out.restore}`);
    },
  });
  return 0;
}

/** `otakiage scope=landed [dry=true]` — every lane git shows inside develop sheds its bookkeeping (`./spirit-otakiage.ts` `shedLanded`). */
async function shedByLanded(args: ParsedArgs, ctx: Ctx, facePool: () => Promise<string>): Promise<number> {
  const out = await shedLanded((verb, verbArgs) => door(args, "otakiage", verb, verbArgs), {
    recipe: RECIPE, pool: wordOf(args.options["pool"]), dry: switchOf(args, "dry"), facePool, landed: ctx.landed,
  });
  emit(args, {
    ok: true, data: { ...out },
    human: () => {
      console.log(`lares spirit otakiage scope=landed${out.dry ? " dry=true" : ""}: ${out.lanes.length} landed lane(s) ${out.dry ? "would shed" : "shed"}; ${out.skipped.length} skipped; ${out.staleness}`);
      for (const l of out.lanes) console.log(`  ${l.lane}: ${out.dry ? `would mark ${l.marks}` : `burned ${l.burned}`} tiddler(s), ${l.lifts} gem(s) lift${l.refused === null ? "" : `; refused: ${l.refused}`}`);
      for (const k of out.skipped) console.log(`  skipped ${k.lane}: ${k.why}`);
    },
  });
  return 0;
}

// ── found ──────────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * `lares spirit found work=<slug> lead=<words> [dry=true]` — a lane's work record founds from its course item in the vessel's
 * own engine, as one change: the item leaves `state/course` and lands whole in `work/<slug>` (`lane-found-verb.ts`). The
 * CLI forwards the words and prints the answer; no host script reads or writes either record.
 */
async function found(args: ParsedArgs): Promise<number> {
  const work = wordOf(args.options["work"]);
  const lead = wordOf(args.options["lead"]);
  if (work === null || lead === null) {
    throw new SpiritRefusal("spirit-found-unnamed", "spirit-found-unnamed: name the lane and the course item: `lares spirit found work=<slug> lead=<words>` (add `dry=true` to preview). Nothing moved.", 2);
  }
  const dry = switchOf(args, "dry");
  const out = await door(args, "found", "lane-found", { work, lead, ...(dry ? { dry: true } : {}) });
  // CLAIMS NAME THEIR FILES: `touches=<paths or globs>` lands on the founded work record's `touches` field, which `seat` reads to
  // refuse an overlap and the crest reads to order its rounds. A dry run lands nothing.
  const touches = wordOf(args.options["touches"]);
  if (!dry && touches !== null) await door(args, "found", "tiddler-put", { recipe: RECIPE, title: String(out["work"]), fields: { touches } });
  emit(args, {
    ok: true, data: { ...out },
    human: () => {
      console.log(`${dry ? "would found" : "founded"} ${String(out["work"])} from the course item (${String(out["row"] ?? "").length} bytes, moved whole)`);
      if (dry) console.log(`  found it: lares spirit found work=${work} lead='${lead}'`);
    },
  });
  return 0;
}

// ── the door ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** The door's context, its seams filled with the live host's where a suite names none. */
function ctxOf(args: ParsedArgs, seams: SpiritSeams): Ctx {
  const ctx: Ctx = {
    hand: seams.hand ?? (() => readOwnHand({ proveRoute: false })),
    now: seams.now ?? (() => new Date()),
    // THE SHORE IS THE DOOR: a launch lands as an ask record in the forge wiki, through this call's own door.
    launch: seams.launch ?? ((ask) => askLaunch((label, verb, verbArgs) => door(args, label, verb, verbArgs))(ask)),
    edge: seams.edge ?? ((ask) => closeEdge(summonCtx(args, ctx), ask)),
    summoned: seams.summoned ?? (() => summonedStream(process.env)),
    seat: seams.seat ?? {},
    facePool: seams.facePool ?? hostFacePool,
    landed: seams.landed ?? defaultLandedRead,
    heads: seams.heads ?? defaultHeads,
  };
  return ctx;
}

/**
 * `lares msg to=<pet> shrine=<uri>@<hash> bearing=<ha.ka.ba> [launch keys]` — A WAKE CROSSES AS MSG. One stream wakes another by a
 * msg to that pet carrying the pin of its shrine's head: the summons machinery (`./spirit-summon.ts`) holds the pin, lands the
 * edge and the `summoned` entry on the pet's stream, and asks the forge for a body there. om reads its own pet's record alone and
 * never launches. The call door hands a msg naming `shrine=` here; every other msg rides the engine.
 */
export async function cmdMsgWake(args: ParsedArgs, seams: SpiritSeams = {}): Promise<number> {
  const ctx = ctxOf(args, seams);
  answeredFace = null;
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
  const ctx = ctxOf(args, seams);
  answeredFace = null;
  return guardDoor(args, `spirit ${verb}`, async () => {
    try {
      const v = verb as Exclude<Verb, "help">;
      switch (v) {
        case "om": {
          // THE AGENT TRUES ITS OWN BEARING at its first act: the card records the agent's, the familiar's brief only proposed one.
          // A wake under a pin (`shrine=`) names the bearing its summons or seat already set, so it trues nothing.
          const trued = wordOf(args.options["shrine"]) === null ? wordOf(args.options["bearing"]) : null;
          if (trued !== null && seatReturnOf(args, ctx.seat) !== null && !("nobody" in seatReturnOf(args, ctx.seat))) {
            const steered = await (hostSideOf(args, ctx.seat) ? steerOnHost({ ...args, options: { ...args.options, to: trued } }, ctx.seat) : steerSeat({ ...args, options: { ...args.options, to: trued } }, summonCtx(args, ctx), ctx.seat));
            if (steered !== 0) return steered;
          }
          return await om(args, ctx);
        }
        case "ah":            return await ah(args, ctx);
        case "hum":           return await humDoor(args, ctx);
        case "otakiage":      return await otakiage(args, ctx);
        case "seat":          return hostSideOf(args, ctx.seat) ? await seatOnHost(args, ctx.seat) : await seatLane(args, { ...summonCtx(args, ctx), landShrine: (pet, words) => landStarter(args, pet, words) }, ctx.seat);
        case "steer":         return hostSideOf(args, ctx.seat) ? await steerOnHost(args, ctx.seat) : await steerSeat(args, summonCtx(args, ctx), ctx.seat);
        case "found":         return await found(args);
        default:              return refuseUsage(args, "spirit", helpLines("spirit"), `unknown verb "${tableCovers(v)}"`);
      }
    } catch (e) {
      if (e instanceof Printed) return e.exit;
      if (e instanceof SpiritRefusal) {
        emit(args, { ok: false, error: { code: e.code, message: e.message }, human: () => console.error(`lares spirit ${verb}: ${e.message}`) });
        return e.exit;
      }
      throw e;
    }
  });
}
