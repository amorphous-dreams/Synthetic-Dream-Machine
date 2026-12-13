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
 * what the spirit holds and grants nothing (tags gather, ocaps authorize), so any instance strings one. Beneath the pet name a stable `spirit-id` keys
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
 *                                   default `#/open`; answered findings to the lane's `finding/<lane>#/findings`; protected entries to the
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
 * Meme: lar:///ha.ka.ba/memory/rulings/the-breath-om-ah-hum
 * · the ʻĀlana Circle: lar:///ha.ka.ba/lares/docs/pono/spirit-circle (ruling lar:///ha.ka.ba/memory/rulings/2026-11-25-alana-circle-code)
 */


import { faceRoot, readOwnHand, type HandReading } from "@lararium/node";
import { liveSurfaceDoors } from "./surface.js";

import { slots } from "./spirit/slots.js";
import { omOf } from "./spirit/om.js";
import { ahOf, type Hearing } from "./spirit/ah.js";
import { humOf } from "./spirit/hum.js";
import { door, Printed, faceAnswered, forgetFace } from "./spirit/door.js";
import { summons, shrineCarrier } from "./spirit/summon.js";
export { shrineCarrier } from "./spirit/summon.js";


import { isCarrierType } from "@lararium/mesh/carrier-type";
import { SHRINE_SLOTS, LINEAGE_FIELDS, MEMORY_PREFIX, PET_NAME, SPIRIT_RECIPE, SpiritRefusal, carryParents, distillHold, landedOf, fieldsAndHashOf, handRefusal, isCarry, residueFilter, residueOf, tiddlersOf, shq, sideOf, spiritRecordOf, spiritUnknown, titlesOf, cardRecordOf, type SpiritAwake, type SpiritRecord } from "@lararium/mesh/spirit-shrine";

import { spiritOf } from "@lararium/mesh/spirit-stack";

import { ASH_READY, STREAM_STAGE } from "@lararium/tw5/stream-entries";

import { entryClassOf } from "@lararium/tw5/memory-close-fold";
import { COMPACTION_DISPLAY } from "../spirit-words.js";

import { askLaunch, closeEdge, summonInstance, summonedStream, type Launch, type StreamLanding, type SummonCtx } from "./spirit-summon.js";
import { emit, refuseUsage } from "../render.js";
import { helpLines } from "../command-help.js";
import { defaultHeads, defaultLandedRead, otakiageScoped, shedLanded, type LandedRead } from "./spirit-otakiage.js";
import { DoorUsage, guardDoor, tryDoor, wordOf } from "./door-call.js";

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
export const SPIRIT_VERBS = ["help", "om", "ah", "hum", "otakiage", "found"] as const;
type Verb = (typeof SPIRIT_VERBS)[number];

const RECIPE = SPIRIT_RECIPE;
const PET = PET_NAME;
type Record_ = SpiritRecord;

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

const { casFields, writeSide, keyOf, readSlot, patchSlot, mergeSlot } = slots(door, recordOf);
const { offeringFor, handHolds, capHolds, echoHolds, summon, echo, crossingHolds, markCrossing, newShrine } = summons<Ctx>({ door, recordOf, resolveRecord, foundedRecord, casFields, joinPresence: (args: ParsedArgs, rec: Record_, instance: string, ctx: Ctx): Promise<SpiritAwake[]> => joinPresence(args, rec, instance, ctx), face: faceAnswered });

// ── the ʻĀlana Circle: the offering and the echo ─────────────────────────────────────────────────────────────────────

// ── the crossing ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** The seams a suite names: the hand reading (the house gate over this command's own branch), the clock, the launch cap and the edge door. */
export interface SpiritSeams { /** The stream a summons started this session under (`LARES_SUMMONED`); a suite names its own. */ readonly summoned?: () => string | null; readonly hand?: HandRead; readonly now?: () => Date; /** The host launch cap; a suite names a stub, so no test starts a model. */ readonly launch?: Launch; /** The door that closes a summons edge (see `EdgeClose`); the summons door's `closeEdge` where a suite names none. */ readonly edge?: EdgeClose; /** The face's projection root (its pool), for a face index or the worn face; a suite names its own. */ readonly facePool?: FacePool; /** Which lanes git shows inside develop (`scope=landed`); a suite names its own. */ readonly landed?: LandedRead; /** The shas a lane\'s branches stand at now (a hum\'s final reads the latest head); a suite names its own. */ readonly heads?: (lane: string) => Promise<string[]> }
interface Ctx { readonly now: () => Date; readonly hand: HandRead; readonly launch: Launch; readonly edge: EdgeClose; readonly summoned: () => string | null; readonly facePool: FacePool; readonly landed: LandedRead; readonly heads: (lane: string) => Promise<string[]> }
/** The face's projection root for a face index (null: the face the operator wears), where its projection git stands. */
export type FacePool = (face: number | null) => Promise<string>;
/** THE POOL THE FACE HOLDS: the surface door's own face root (`faces/<pet name>`), as `lares surface commit` reads it. */
const hostFacePool: FacePool = async (face) => {
  const doors = liveSurfaceDoors();
  const asked = { command: "surface", positional: [], options: face === null ? {} : { face: String(face) }, flags: {} } as unknown as ParsedArgs;
  return faceRoot(doors.projections(), (await doors.face(asked)).petname);
};
/** What the summons door borrows from this one: its door call (the answering face kept), the hand read, the clock, the launch cap. */
const summonCtx = (args: ParsedArgs, ctx: Ctx): SummonCtx => ({
  door: (label, verb, verbArgs) => door(args, label, verb, verbArgs), face: faceAnswered, hand: () => handHolds(ctx), now: ctx.now, launch: ctx.launch,
  soft: (verb, verbArgs) => tryDoor(args, { verb, args: verbArgs }), summoned: ctx.summoned,
});

/** Which summons edge a stream's hum closes (who returns, and the record that stands): the pet's, on the bearing where the line names one. */
export interface EdgeAsk { readonly pet: string; readonly bearing: string | null; readonly record: string }
/** What a closed edge answers: its address, who offered it, and whether this call named the record on it. */
export interface EdgeClosed { readonly edge: string; readonly offerer: string; readonly decision: "put" | "standing"; /** The return's msg on the summoner's stream (landing 17); absent where the edge door names none. */ readonly join?: StreamLanding }
/**
 * THE SUMMONS EDGE RIDES OPTIONAL. A return's record stands on its own; an edge adds one more record that names it. The door
 * that keeps summons edges answers here: the edge it closed, or null where none names the instance. It refuses by its own codes.
 * The summons door's `closeEdge` (`./spirit-summon.ts`) stands behind it, borrowing this door's call through `summonCtx`.
 */
export type EdgeClose = (ask: EdgeAsk) => Promise<EdgeClosed | null>;

// ── om ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

const { latestCarry, joinPresence, om } = omOf<Ctx>({ fieldsOf, petOf, resolveRecord, foundedRecord, summonCtx, openCluesLine: (args: ParsedArgs, stream: string): Promise<string | null> => openCluesLine(args, stream), weaveHears: (args: ParsedArgs, rec: Record_, pet: string, instance: string | null): Promise<Hearing | null> => weaveHears(args, rec, pet, instance), weaveMove: (args: ParsedArgs, label: string, rec: Record_, instance: string, title: string, order: readonly string[]): Promise<void> => weaveMove(args, label, rec, instance, title, order), casFields, readSlot, keyOf, offeringFor, markCrossing });

// ── ah ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

const { ah, foldLine, weaveHears, weaveMove, burnToAshes, openCluesLine, streamEntries, foldPut, streamFamilyStands, STREAM_FOLD_SLOT } = ahOf<Ctx>({ petOf, switchOf, foundedRecord, joinPresence, casFields, readSlot, patchSlot, mergeSlot, writeSide, newShrine, summon, echo, capHolds, crossingHolds, echoHolds });

const { humDoor } = humOf<Ctx>({ petOf, switchOf, fieldsOf, recordOf, resolveRecord, foundedRecord, readSlot, mergeSlot, writeSide, capHolds, crossingHolds, echoHolds, joinPresence, latestCarry, foldLine, burnToAshes, streamEntries, foldPut, streamFamilyStands, STREAM_FOLD_SLOT });

// ── otakiage ───────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * WORDS NO HOME HOLDS: a stream entry the class law reads as a ruling, a return, the operator's words or an open finding, and a
 * return record, burn only once a hum lifted them (the `ash-ready` mark); a distill mark alone never unlocks them.
 */
function unliftedWords(title: string, fields: Readonly<Record<string, string>>): string | null {
  if ((fields["tags"] ?? "").split(/\s+/).includes(ASH_READY)) return null;
  if (title.startsWith(STREAM_STAGE) && (fields["note"] ?? "").trim() !== "") {
    const cls = entryClassOf(fields);
    return cls === "plain" ? null : `it carries ${cls === "finding" ? "an open finding" : cls === "operator-words" ? "the operator's words" : `a ${cls}`}; hum lifts it first (\`lares spirit hum <pet>\`)`;
  }
  return /\/spirit\/[^/]+-return-[0-9a-f]{12}$/.test(title) ? "a return record holds words no home keeps yet; hum lifts it first" : null;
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
  const titles = residueOf(keys, tiddlersOf(listed).map((r) => r.title));
  // A carry a standing carry names as its parent holds the chain: the child burns first.
  const parents = carryParents(tiddlersOf(listed), titles);
  const stamp = ctx.now();
  const day = stamp.toISOString().slice(0, 10);
  // Hold what the last distill mark leaves uncovered, what a link still reaches, and every entry whose words no home holds yet.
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
  // THE ASH IS THE GIT HISTORY: the scoped rite pins every entry whole (fields, text, note) in the face projection's git, drills the
  // restore from that commit, and only then deletes; the wiki keeps one ledger line naming the commit.
  let burned: string[] = [];
  let ledger: string | null = null;
  if (burnable.length > 0) {
    const named = wordOf(args.options["face"]);
    const out = await otakiageScoped((verb, verbArgs) => door(args, "otakiage", verb, verbArgs), {
      scope: `pet:${pet}`, since: null, pool: wordOf(args.options["pool"]), day, dry: false, recipe: RECIPE, titles: burnable,
      facePool: async () => ctx.facePool(named !== null && /^\d+$/.test(named) ? Number(named) : faceAnswered()),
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
  const facePool = async (): Promise<string> => ctx.facePool(named !== null && /^\d+$/.test(named) ? Number(named) : faceAnswered());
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
 * `lares spirit found work=<pet> lead=<words> [dry=true]` — a course item lands in the Spirit's shrine as the work that drives it,
 * in the vessel's own engine, as one change: the item leaves `state/course` and lands whole in `shrine/spirit/<pet>#/work-drives`
 * (`lane-found-verb.ts`), its numbered lines the open acts om reads. The CLI forwards the words and prints the answer; no host
 * script reads or writes either record.
 */
async function found(args: ParsedArgs): Promise<number> {
  const work = wordOf(args.options["work"]);
  const lead = wordOf(args.options["lead"]);
  if (work === null || lead === null) {
    throw new SpiritRefusal("spirit-found-unnamed", "spirit-found-unnamed: name the Spirit and the course item: `lares spirit found work=<pet> lead=<words>` (add `dry=true` to preview). Nothing moved.", 2);
  }
  const dry = switchOf(args, "dry");
  const out = await door(args, "found", "lane-found", { work, lead, ...(dry ? { dry: true } : {}) });
  emit(args, {
    ok: true, data: { ...out },
    human: () => {
      console.log(`${dry ? "would set" : "set"} the course item into ${String(out["work"])} (${String(out["entry"] ?? "").length} bytes, moved whole${out["created"] === true ? "; the slot founds" : ""})`);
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
  const ctx = ctxOf(args, seams);
  forgetFace();
  return guardDoor(args, `spirit ${verb}`, async () => {
    try {
      const v = verb as Exclude<Verb, "help">;
      switch (v) {
        case "om":            return await om(args, ctx);
        case "ah":            return await ah(args, ctx);
        case "hum":           return await humDoor(args, ctx);
        case "otakiage":      return await otakiage(args, ctx);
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
