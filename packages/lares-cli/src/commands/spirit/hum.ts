/** DAM: imports fold, residue and door laws and injected spirit helpers; holds no state. */
import { FORGE_BRANCH, STAGE_ROOT } from "@lararium/mesh/stage-roots";
import { SPIRIT_BEARING } from "@lararium/mesh/spirit-summons";
import { type HandReading } from "@lararium/node";

import { foldAsk, spanOf, foldSpirit, foldData, unfoldedLine } from "./wake.js";
import { slots } from "./slots.js";
import { omOf } from "./om.js";
import { ahOf } from "./ah.js";
import { door, homeArgs } from "./door.js";
import { transcriptWitness } from "./transcript-witness.js";
import { landedEcho, residueWords, wordsEcho } from "./words.js";

import { INSTANCE_ID, PET_NAME, PET_NAME_LAW, RESIDUE_CAP_CHARS, SPIRIT_RECIPE, SpiritRefusal, advisoryLine, carryFields, carryDepth, carryParent, compactionTitle, isCarry, measure, residueFilter, residueOf, tiddlersOf, shq, slotDigest, slotMissing, spiritHash, titlesOf, type SpiritRecord } from "@lararium/mesh/spirit-shrine";
import { unreadWitness, witnessLine, witnessOf, witnessTally, type Witnessed } from "@lararium/mesh/spirit-witness";
import { KULANA_SLOT, LANDED_HEAD, STACK_SLOT, profilesOf, stackLine, stackOf } from "@lararium/mesh/spirit-stack";
import { unfoldRank } from "@lararium/mesh/spirit-unfold";
import { ASH_READY, STREAM_STAGE, entryOf, settledOf, type StreamEntry } from "@lararium/tw5/msg-log";

import { ASK, laneFold, type FoldWorld } from "@lararium/tw5/memory-close-fold";
import { HUM_ENDS, humEndOf, humReturns } from "../../hum-end.js";
import { returnUnanswered, type StreamLanding } from "../spirit-summon.js";
import { emit } from "../../render.js";

import { LANE_FIELDS, finalHum } from "../spirit-otakiage.js";
import { DoorUsage, tryDoor, wordOf } from "../door-call.js";
import { headsOfWord } from "../../landed-read.js";
import { authorOf, owedFilter } from "../../wake-reads.js";

import type { ParsedArgs } from "../../parse-args.js";

const RECIPE = SPIRIT_RECIPE;
const PET = PET_NAME;
const INSTANCE = INSTANCE_ID;
type Record_ = SpiritRecord;
type HumCtx = { hand: () => HandReading; now: () => Date; summoned: () => string | null; edge: (ask: { pet: string; bearing: string | null; stream: string | null; words: string; landed?: string | null }) => Promise<{ edge: string; offerer: string; decision: "put" | "standing"; join?: StreamLanding; landed?: string | null; shrine?: string } | null> };
/** Where a lane fold lands its talk: the asked slot, else the fold slot where the record holds it, else the `#/kulana` every shrine
 *  carries (every distill lands there) ~ never the `#/streams` view, which holds no words of its own. Pure. */
export function laneFoldSlot(holds: readonly string[], asked: string | null, fold: string = KULANA_SLOT): string {
  return asked ?? (holds.includes(fold) ? fold : KULANA_SLOT);
}

export function humOf<C extends HumCtx>(deps: {
 petOf: (args: ParsedArgs, verb: string) => string;
 /** The stream the line or the summons names, read with no ask. */
 streamSaid: (args: ParsedArgs, pet: string) => { readonly title: string; readonly address: string } | null;
 switchOf: (args: ParsedArgs, name: string) => boolean;
 fieldsOf: (args: ParsedArgs, label: string, title: string) => Promise<Record<string, string>>;
 resolveRecord: (args: ParsedArgs, label: string, pet: string, soft?: boolean) => Promise<Record_ | null>;
 foundedRecord: (args: ParsedArgs, ctx: C, label: string, pet: string) => Promise<Record_>;
} & Pick<ReturnType<typeof slots>, "readSlot" | "mergeSlot"> & Pick<ReturnType<typeof omOf<C>>, "latestCarry"> & Pick<ReturnType<typeof ahOf<C>>, "streamEntries" | "foldPut" | "streamFamilyStands" | "STREAM_FOLD_SLOT">) {
const { petOf, streamSaid, switchOf, fieldsOf, resolveRecord, foundedRecord, readSlot, mergeSlot, latestCarry, streamEntries, foldPut, streamFamilyStands, STREAM_FOLD_SLOT } = deps;
/** What a fold of the lane answers: its data for the answer, and its human lines for the terminal. */
interface HumFold { readonly data: Record<string, unknown>; readonly lines: string[]; /** The lane as the fold read it, for the final hum's lifts. */ readonly world: FoldWorld; /** True on the lane's final hum: its crest landed, the whole lane read. */ readonly final: boolean; readonly span: string }

/**
 * THE WHOLE REST OF A BARE `hum <pet>` (close-folds before it: the close only closes).
 * The pet's own talk (stream entries the island's leaf classes plain or answered-finding, once `settledOf` reads them settled)
 * folds always; the lane's other traces (seat cursors, invitation, aftermath request) fold only where hum's own lane-head
 * gate reads the lane landed. Plain talk folds to one line per stream in `slot=` (default `#/kulana`, where every distill lands), each
 * answered finding lands its own line, with its answer, in the lane's `finding/<lane>#/findings`, an entry carrying a protection mark joins
 * the day's one ask record, and rulings, returns, operator words and open findings stay. Only once the lines land does each
 * folded entry take `ash-ready` and a `folded` field: the final hum burns them once the lane lands, and nothing here deletes.
 */
async function humFold(args: ParsedArgs, pet: string, ctx: C, rec: SpiritRecord): Promise<HumFold> {
  const slot = laneFoldSlot(measure(rec).slots.map((x) => x.slot), wordOf(args.options["slot"]), STREAM_FOLD_SLOT);
  const day = ctx.now().toISOString().slice(0, 10);
  const heard = await streamEntries(args);
  const entries = heard.map((item) => entryOf(item.title, item.fields)).filter((entry): entry is StreamEntry => entry !== null);
  const settled = new Set(settledOf(entries, entries, pet));
  const M = STAGE_ROOT;
  const listed = await door(args, "hum", "wiki-filter", { recipe: RECIPE, filter: `[prefix[${STREAM_STAGE}${pet}-]] [prefix[${M}seat/${pet}/]] [prefix[${FORGE_BRANCH}${pet}]] [prefix[${M}aftermath/${pet}]] [[${M}aftermath-invitation/${pet}]] [[${M}lane-head/${pet}]] [[${ASK}${day}]]`, fields: [...LANE_FIELDS] });
  const held = new Map<string, Record<string, string>>(tiddlersOf(listed).map((entry) => [entry.title, Object.fromEntries(Object.entries(entry.fields).map(([k, v]) => [k, String(v)]))]));
  const world = { get: (t: string) => held.get(t), titles: (prefix: string) => [...held.keys()].filter((t) => t.startsWith(prefix)).sort() };
  // APERTURE bounds non-final reads; SPAN scales the lines the fold writes.
  const taken = wordOf(args.options["aperture"]);
  const reach = taken === null ? null : unfoldRank(taken);
  // THE LANE'S HEADS ARRIVE AS DATA (forge-hand.hum.heads-arrive-as.data): the host's hand reads the branch heads and names them
  // (`heads=`, tools/hum-heads.mjs); the vessel reads no git. None named, the lane-head fact's own heads stand.
  const heads = headsNamed(args);
  let fold = laneFold(world, pet, { day, settled, ...(heads === null ? {} : { heads }), span: spanOf(args, "measure")!, talkOnly: reach === "pulse" || reach === "beat" });
  // Landing, not presentation reach, decides the final fold.
  if (fold.landed && (reach === "pulse" || reach === "beat")) fold = laneFold(world, pet, { day, settled, ...(heads === null ? {} : { heads }), span: spanOf(args, "measure")! });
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
  const data = { slot, span: fold.span, classes: fold.classes, landed: fold.landed, heads, lines: fold.lines, folded, unmarked, asked: fold.asked, ask: fold.ask?.title ?? null, findings: fold.findings?.title ?? null, bytes: fold.bytes, ...(findings === null ? {} : { findingsPut: findings }), ...(ask === null ? {} : { askPut: ask }), ...(Object.keys(receipt).length === 0 ? {} : { receipt }) };
  const out: string[] = [`  fold: ${folded.length} trace${folded.length === 1 ? "" : "s"} marked ${ASH_READY} into ${rec.uri}${slot}; bytes ${fold.bytes.before} -> ${fold.bytes.after} once the landing burns them`];
  out.push(`  classes: ${Object.entries(fold.classes).map(([k, n]) => `${k}/${n}`).join(" ")}`);
  for (const line of fold.lines) out.push(`  ${line}`);
  if (fold.findings !== null) out.push(`  answered findings folded into ${fold.findings.title}`);
  if (fold.asked.length > 0) out.push(`  ${fold.asked.length} entr(ies) wait on the face's named human yes in ${fold.ask?.title ?? `${ASK}${day}`}`);
  if (!fold.landed) out.push(`  the lane has not landed (${STAGE_ROOT}lane-head/${pet} reads no head inside develop): its own talk folded, its other traces wait; hum again once it lands`);
  if (unmarked.length > 0) out.push(`  ${unmarked.length} refused the mark (a re-run marks them): ${unmarked.slice(0, 3).join(", ")}`);
  return { data, lines: out, world, final: fold.landed, span: fold.span };
}

/**
 * THE FINAL HUM (`./spirit-otakiage.ts` `finalHum`): once the lane landed, the hum lifts the lane's gems into their homes and burns
 * the traces it marked under the lane-head's landed head, the receipt Talos's landing rides; git holds the ashes.
 */
async function humFinal(args: ParsedArgs, pet: string, fold: HumFold): Promise<{ data: Record<string, unknown>; lines: string[] }> {
  const out = await finalHum((verb, verbArgs) => door(args, "hum", verb, verbArgs), { lane: pet, world: fold.world, recipe: RECIPE });
  const lines = [`  final: ${out.lifts.length} gem(s) lifted${out.homes.length === 0 ? "" : ` into ${out.homes.join(", ")}`}`];
  for (const l of out.lifts) lines.push(`    ${l.id} · ${l.kind} -> ${l.home}`);
  if (out.burn !== null) lines.push(`  burned ${out.burn.burned.length}; held ${out.burn.held.length}; receipt ${out.burn.receipt} (git holds the ashes)`);
  if (out.refused !== null) lines.push(`  ${out.refused.message}`);
  if (out.floor !== "absent") lines.push(`  floor: the herm's last/${pet} verdict ${out.floor === "removed" ? "leaves with the lane" : `stays (${out.floor})`}`);
  return { data: { lifts: out.lifts, homes: out.homes, burn: out.burn, refused: out.refused, floor: out.floor }, lines };
}

/** The branch heads the host's hand named (`heads=<sha,…>`), or null where it named none; a word naming no sha refuses usage. */
function headsNamed(args: ParsedArgs): string[] | null {
  const word = wordOf(args.options["heads"]);
  if (word === null) return null;
  const heads = headsOfWord(word);
  if (heads === null) throw new DoorUsage(`heads= names the lane's branch heads as git shas, 7 to 64 hex, comma joined; the host's hand reads them: \`node tools/hum-heads.mjs <pet>\` (got "${word}")`);
  return heads;
}

/** The flags hum once took to pick its fold; a passed one answers a note naming the bare form, then runs bare. */
const RETIRED_HUM_FLAGS = ["streams", "lane"] as const;
function retiredHumNote(args: ParsedArgs, pet: string): string | null {
  const passed = RETIRED_HUM_FLAGS.filter((name) => args.flags[name] !== undefined || args.options[name] !== undefined);
  return passed.length === 0 ? null : `note: ${passed.map((n) => `${n}=`).join(" ")} retired; a bare \`lares spirit hum ${pet}\` folds the pet's own talk, the landed lane's traces and measures the slots: ran bare`;
}

async function hum(args: ParsedArgs, ctx: C): Promise<number> {
  const pet = petOf(args, "hum");
  headsNamed(args);
  const note = retiredHumNote(args, pet);
  const ask = foldAsk(args, "pulse");
  spanOf(args, null);
  const fold = wordOf(args.options["fold"]);
  const lineWord = wordOf(args.options["line"]);
  if (lineWord !== null) throw lineBurned(pet, fold);
  // Hum reads the pet's one record. A bare hum (the lane fold) also marks, so a lane whose writers beat through `lares msg` and never
  // woke as a spirit answers too: its stream family stands as the warrant and the starter shrine founds. Everything else refuses by name.
  const rec = fold === null && (await resolveRecord(args, "hum", pet, true)) === null && await streamFamilyStands(args, pet)
    ? await foundedRecord(args, ctx, "hum", pet)
    : (await resolveRecord(args, "hum", pet))!;
  const folded = fold === null ? await foldSpirit(args, pet, ask, null) : null;
  if (fold === null) {
    const laneFolded = await humFold(args, pet, ctx, rec);
    const final = laneFolded.final ? await humFinal(args, pet, laneFolded) : null;
    const stack = stackOf(rec.fields);
    const m = measure(rec);
    const over = m.slots.filter((s) => s.over);
    emit(args, {
      ok: true, data: { pet, uri: rec.uri, profiles: profilesOf(stack), stack: stack.map((h) => ({ cap: h.cap, value: h.value, tagged: h.tagged })), ...m, advisory: advisoryLine(rec), every: rec.every, oversize: over.map((s) => s.slot), fold: laneFolded.data, ...(final === null ? {} : { final: final.data }), ...(note === null ? {} : { note }), ...(folded === null ? {} : foldData(folded)) },
      human: () => {
        if (note !== null) console.log(note);
        if (folded !== null) console.log(`${folded.carrier ?? unfoldedLine(folded, rec.uri)}\n`);
        console.log(`lares spirit hum ${pet} · ${rec.uri}`);
        for (const line of laneFolded.lines) console.log(line);
        for (const line of final?.lines ?? []) console.log(line);
        console.log(`  ${stackLine(pet, rec.fields)}`);
        console.log(`  ${STACK_SLOT.padEnd(14)} ${String(stack.length).padStart(5)} cap(s): lares spirit hum ${pet} fold='${STACK_SLOT}' lists them`);
        for (const s of m.slots) console.log(`  ${s.over ? "⚠" : " "} ${s.slot.padEnd(14)} ${String(s.bytes).padStart(5)}${s.budget === null ? "" : ` / ${s.budget}`}`);
        console.log(`  ${advisoryLine(rec, true)}`);
        if (over.length > 0) console.log(`  trim each by hand: lares spirit hum ${pet} fold='${over[0]!.slot}' lists its lines and digest, then lares spirit ah ${pet} slot='${over[0]!.slot}' file=- base=<digest> writes it whole`);
      },
    });
    return 0;
  }
  const read = await readSlot(args, "hum", rec, fold);
  if (read === null) throw slotMissing(rec, fold);
  const lines = read.body.split("\n");
  const digest = slotDigest(read.body);
  emit(args, {
    ok: true, data: { pet, uri: rec.uri, slot: fold, digest, lines: lines.map((text, i) => ({ n: i + 1, text, digest: slotDigest(text) })) },
    human: () => {
      console.log(`${rec.uri}${fold} (digest ${digest}): to trim it, write it whole under that digest: lares spirit ah ${pet} slot='${fold}' file=- base=${digest}`);
      lines.forEach((text, i) => console.log(`  ${String(i + 1).padStart(3)}  ${slotDigest(text)}  ${text}`));
    },
  });
  return 0;
}

/**
 * THE FOLD BURNED (lar:///ha.ka.ba/memory/rulings/shrine-streams-as-tiddlers): no verb moves one line out of a slot to an ash
 * ledger any more; a delete in one body raced an append in another. A hand trims a slot by writing it whole under the digest it
 * read (a sibling's add since lands a stanza, never a clobber), and the face's git keeps every word a commit saw.
 */
function lineBurned(pet: string, fold: string | null): DoorUsage {
  const slot = fold ?? "#/<slot>";
  return new DoorUsage(`line= retired with the fold (git holds the ashes): list the slot and its digest with \`lares spirit hum ${pet} fold='${slot}'\`, then write it whole without the line: \`lares spirit ah ${pet} slot='${slot}' file=- base=<digest>\``);
}

// ── the carry · residue ────────────────────────────────────────────────────────────────────────────────────────────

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
 * slot line, no field; its lineage (`parent`, `depth`, `instance`) holds the path across instances (era A sunset, 2026-12-14: the
 * #/instances line a next instance filed burned). (A hook's `om` writes the shrine's `spirit-id` once, where none stands; never a slot. No record orders instances.)
 */
async function landCarry(args: ParsedArgs, ctx: C): Promise<number> {
  const pet = petOf(args, "hum");
  const instance = wordOf(args.options["instance"]) ?? "";
  if (instance !== "" && !INSTANCE.test(instance)) throw new DoorUsage("instance= names a session id (letters, digits, '-' and '_')");
  // The carry writes nothing to the card; its lineage runs per instance, so each instance keeps its own chain.
  const rec = (await resolveRecord(args, "hum", pet))!;
  const { text, cut } = await residueWords(args, `hum ${pet} end=compaction`);
  const key = rec.id ?? pet;
  const { entries: chain, unread } = await latestCarry(args, "hum", [...new Set([key, pet])]);
  // Each instance keeps its own chain; one with none yet takes the newest on its bearing (`carryParent`).
  const bearing = returnerOf(args).bearing;
  const parent = carryParent(chain, instance, bearing);
  const hash = spiritHash(text);
  const title = compactionTitle(key, hash);
  const stamp = ctx.now();
  const depth = carryDepth(parent);
  const landed = await landResidue(args, "hum", title, text, { ...carryFields({ pet, key, instance, base: rec.base, parent, now: stamp, bearing }), ...(unread ? { "lineage-unread": "true" } : {}) });
  emit(args, {
    ok: true, data: { pet, uri: rec.uri, spiritId: key, title, hash, depth, parent: parent?.title ?? null, landed, cut, ...(unread ? { unread: "carry lineage list unread at home" } : {}) },
    human: () => {
      console.log(`${landed === "put" ? "landed" : "already stands"}: ${title} (depth ${depth})${cut ? ` (cut at ${RESIDUE_CAP_CHARS} chars)` : ""}`);
      console.log(unread ? "  carry lineage list unread at home; this carry marks its parent unknown" : "  the card stays untouched; the carry's lineage holds the path");
    },
  });
  return 0;
}

/**
 * THE RETURN WITNESS (`hum <pet> witness=true [transcripts=<dir|file>]`): every return landed under the pet (its residue
 * records, in title order) and every return the named transcripts carry, read for the frame and the Personas. One receipt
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

// ── the hum door: a stream's end ────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Who returns: a Spirit by its pet (the pet-name grammar, PET_NAME), and the bearing its stream took where the line names
 * one (`bearing=<ha.ka.ba>`), which picks its summons edge among the pet's.
 */
function returnerOf(args: ParsedArgs): { pet: string; bearing: string | null; tag: string } {
  const pet = args.positional[1] ?? "";
  if (pet === "") throw new DoorUsage("a returning hum names who returns and the stream it ends, its words on stdin: `lares spirit hum <pet> bearing=<ha.ka.ba> <<'EOF' … EOF`");
  if (!PET.test(pet)) throw new SpiritRefusal("spirit-pet-malformed", `spirit-pet-malformed: "${pet}" reads as no pet name (${PET_NAME_LAW}); name the one who returns as its filing line does: \`lares spirit hum <pet> bearing=<ha.ka.ba> <<'EOF' … EOF\``, 2);
  const bearing = wordOf(args.options["bearing"]);
  if (bearing !== null && !SPIRIT_BEARING.test(bearing)) throw new DoorUsage(`bearing= names a three-term ha.ka.ba root (got "${bearing}")`);
  return { pet, bearing, tag: bearing === null ? pet : `${pet} bearing=${bearing}` };
}


/**
 * THE ONE HUM DOOR (lar:///ha.ka.ba/memory/rulings/the-breath-om-ah-hum): a stream ends here, whether its body exits or its
 * context compacts, and the words it carries pick what lands (`../hum-end.ts`). `end=compaction` lands the carry; `witness=true`
 * reads the landed returns; a hum naming its stream (`bearing=`, `stream=`) lands the stream's return, its words on stdin; a bare hum rests the record whole.
 */
async function humDoor(args: ParsedArgs, ctx: C): Promise<number> {
  const end = humEndOf(args);
  if (end === null) throw new DoorUsage(`end= names how the stream ends: ${HUM_ENDS.join(" or ")} (got "${args.options["end"]}")`);
  if (end === "compaction") return await landCarry(args, ctx);
  if (switchOf(args, "witness")) return await witnessResidue(args, petOf(args, "hum"));
  // A RETURN: the line names its stream, or the process a summons started names this pet (its stream answers the words).
  if (humReturns(args) || (args.positional[1] !== undefined && ctx.summoned() === args.positional[1])) return await humReturn(args, ctx);
  return await hum(args, ctx);
}

/**
 * A STREAM'S RETURN. Every fire that wakes into the house ends by this line, whatever harness carries it: a woken body, a Codex or
 * Copilot session, a hand. THE RETURN LANDS IN THE STREAM (lar:///ha.ka.ba/memory/rulings/the-shrine-carries-the-lifecycle; the
 * return record leaves the vocabulary): its words, on stdin (the one road a breath's words ride), land as the last entry of the stream
 * the summons started (`LARES_SUMMONED`), the address the line names (`stream=`), or the pet's stream on `bearing=`; the stream
 * takes `returned`, and the summoner's own stream a line naming it. A return no stream answers refuses `return-streamless`.
 */
async function humReturn(given: ParsedArgs, ctx: C): Promise<number> {
  // THE EXIT FILES THE RETURN: a line naming no one returns as the Spirit its summons names (`LARES_SUMMONED`).
  const summoned = given.positional[1] === undefined ? ctx.summoned() : null;
  if (given.positional[1] === undefined && summoned === null) throw new DoorUsage("a returning hum names who returns and its stream, its words on stdin: `lares spirit hum <pet> bearing=<ha.ka.ba> <<'EOF' … EOF`, or runs in a process a summons started (LARES_SUMMONED names its pet)");
  const args: ParsedArgs = summoned !== null ? { ...given, positional: [given.positional[0] ?? "hum", summoned] } : given;
  const who = returnerOf(args);
  // A STREAM CLOSES AS IT LANDS (rulings/an-owed-act-is-a-stream-tiddler): `landed=<sha>` lays `landed` on the stream's own tiddler.
  const landedHead = wordOf(args.options["landed"]);
  if (landedHead !== null && !LANDED_HEAD.test(landedHead)) throw new DoorUsage(`landed= names the head that reached develop as a git sha, 7 to 40 hex (got "${landedHead}")`);
  // The words read off stdin and pass the strict guard before the door hears anything; the stream's findings read next.
  const read = await residueWords(args, `hum ${who.pet}${who.bearing === null ? "" : ` bearing=${who.bearing}`}`);
// The return card reads the findings where the stream rests at home; one that rests away, or in another face's home, asks its shrine first.
  const said = streamSaid(args, who.pet);
  const unread = args.options["home"] || (said !== null && said.address !== said.title) ? await answersAll(args, who.pet, said?.title ?? who.pet) : null;
  const words = read.text, cut = read.cut;
  const stream = wordOf(args.options["stream"]);
  const closed = await ctx.edge({ pet: who.pet, bearing: who.bearing, stream, words, ...(landedHead === null ? {} : { landed: landedHead }) });
  if (closed === null) throw new SpiritRefusal("return-streamless", `return-streamless: no stream answers ${who.tag}: no summons started this process under one, and the line names none; nothing landed. Name the stream the words belong in: \`lares spirit hum ${who.pet} bearing=<ha.ka.ba> <<'EOF' … EOF\` (or stream=<address>)`, 4);
  emit(args, {
    ok: true,
    data: { pet: who.pet, bearing: who.bearing, stream: closed.edge, cut, edge: closed, words: wordsEcho(words.replace(/\s+$/, "")), ...(unread === null ? {} : { unread }), ...(landedHead === null ? {} : { landed: closed.landed ?? null }) },
    human: () => {
      console.log(`returned: ${who.tag} → ${closed.edge}${cut ? ` (cut at ${RESIDUE_CAP_CHARS} chars)` : ""}`);
      // WHAT LANDED, ECHOED: the body reads the head and length of its words, and can hum again where they read wrong.
      console.log(`  ${landedEcho(words.replace(/\s+$/, ""))}`);
      if (unread !== null) console.log(`  ${unread}`);
      if (landedHead !== null) console.log(closed.landed ? `  landed: ${closed.edge} reads landed ${closed.landed}` : `  landed: not laid; the stream answered no landing`);
      const join = closed.join;
      if (join !== undefined) console.log(join.title === null ? `  no line joined the summoner's stream: ${join.why ?? "nothing landed"}` : `  msg: ${join.title} on ${join.stream}`);
    },
  });
  return 0;
}

/**
 * THE RETURN ANSWERS ALL FIRST (lar:///ha.ka.ba/lares/api/pono/weave#/close): before anything lands, the return reads the partner
 * findings its shrine holds for the returning stream (a sibling arm's msg whose note opens `finding:`) that no entry the stream
 * wrote answers in `caused-by` (`[lares.owed[<stream>],[findings]]`; the ewer's pour answers nothing), and refuses
 * `return-unanswered` naming each one and the msg that answers it, so no return lands over an unanswered finding.
 */
async function answersAll(args: ParsedArgs, pet: string, reader: string): Promise<string | null> {
  const query = { recipe: RECIPE, filter: owedFilter(reader, true), fields: ["title", "note", "msg-from", "caused-by"] };
  let result: Record<string, unknown>;
  if (args.options["home"]) {
    const read = await tryDoor(args, { verb: "wiki-filter", args: homeArgs(args, "wiki-filter", query) }).catch(() => null);
    if (read === null || !read.ok) return "Partner findings unread at home.";
    result = read.output;
  } else result = await door(args, "hum", "wiki-filter", query);
  const open = tiddlersOf(result);
  if (open.length === 0) return null;
  const named = open.map((msg) => `${msg.title} (${authorOf(msg.fields)}: ${String(msg.fields["note"] ?? "").replace(/\s+/g, " ").trim()})`);
  throw returnUnanswered(pet, reader, named);
}

return { humDoor };
}
