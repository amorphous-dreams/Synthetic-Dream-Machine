/** DAM: imports fold, residue and door laws and injected spirit helpers; holds no state. */
import { FORGE_BRANCH, STAGE_ROOT } from "@lararium/mesh/stage-roots";
import { SPIRIT_BEARING, recordRefOf, shrinePinOf } from "@lararium/mesh/spirit-summons";
import { type HandReading } from "@lararium/node";

import { foldAsk, spanOf, foldSpirit, foldData, unfoldedLine } from "./wake.js";
import { slots } from "./slots.js";
import { omOf } from "./om.js";
import { ahOf } from "./ah.js";
import { door, Printed, faceAnswered } from "./door.js";
import { summons } from "./summon.js";
import { transcriptWitness } from "./transcript-witness.js";
import { residueWords } from "./words.js";

import { ASH_ROUNDS, CAS_ROUNDS, INSTANCE_ID, PET_NAME, PET_NAME_LAW, RESIDUE_CAP_CHARS, SLOT_DIGEST, SPIRIT_RECIPE, SpiritRefusal, advisoryLine, instancesLine, bytesOf, carryFields, carryDepth, carryParent, compactionTitle, foldAshLine, settledSlotLines, isCarry, measure, pickLine, redactedText, residueFields, residueFilter, residueHash, residueOf, residueTitle, tiddlersOf, shq, slotBody, slotDigest, slotMissing, spiritHash, titlesOf, type SpiritRecord } from "@lararium/mesh/spirit-shrine";
import { unreadWitness, witnessLine, witnessOf, witnessTally, type Witnessed } from "@lararium/mesh/spirit-witness";
import { ACT_SLUG, LANDED_HEAD, STACK_SLOT, WORK_SLOT, actSlugOf, landWorkAct, profilesOf, spiritOf, stackLine, stackOf, workSlotActs } from "@lararium/mesh/spirit-stack";
import { unfoldRank } from "@lararium/mesh/spirit-unfold";
import { ASH_READY, STREAM_STAGE, entryOf, settledOf, type StreamEntry } from "@lararium/tw5/stream-entries";

import { ASK, laneFold, type FoldWorld } from "@lararium/tw5/memory-close-fold";
import { COMPACTION_DISPLAY } from "../../spirit-words.js";
import { HUM_ENDS, humEndOf, humReturns } from "../../hum-end.js";
import { type StreamLanding } from "../spirit-summon.js";
import { emit } from "../../render.js";

import { LANE_FIELDS, finalHum } from "../spirit-otakiage.js";
import { DoorUsage, wordOf } from "../door-call.js";
import { authorOf, seatOf, unansweredFilter } from "../../wake-reads.js";

import type { ParsedArgs } from "../../parse-args.js";

const RECIPE = SPIRIT_RECIPE;
const PET = PET_NAME;
const INSTANCE = INSTANCE_ID;
type Record_ = SpiritRecord;
type HumCtx = { hand: () => HandReading; now: () => Date; heads: (lane: string) => Promise<string[]>; facePool: (face: number | null) => Promise<string>; summoned: () => string | null; edge: (ask: { pet: string; bearing: string | null; record: string }) => Promise<{ edge: string; offerer: string; decision: "put" | "standing"; join?: StreamLanding; act?: string | null; shrine?: string } | null> };
export function humOf<C extends HumCtx>(deps: {
 petOf: (args: ParsedArgs, verb: string) => string;
 switchOf: (args: ParsedArgs, name: string) => boolean;
 fieldsOf: (args: ParsedArgs, label: string, title: string) => Promise<Record<string, string>>;
 recordOf: (args: ParsedArgs, label: string, title: string) => Promise<{ fields: Record<string, string>; hash: string | null }>;
 resolveRecord: (args: ParsedArgs, label: string, pet: string, soft?: boolean) => Promise<Record_ | null>;
 foundedRecord: (args: ParsedArgs, ctx: C, label: string, pet: string) => Promise<Record_>;
} & Pick<ReturnType<typeof slots>, "readSlot" | "mergeSlot" | "writeSide"> & Pick<ReturnType<typeof summons<C>>, "crossingHolds"> & Pick<ReturnType<typeof omOf<C>>, "joinPresence" | "latestCarry"> & Pick<ReturnType<typeof ahOf<C>>, "foldLine" | "burnToAshes" | "streamEntries" | "foldPut" | "streamFamilyStands" | "STREAM_FOLD_SLOT">) {
const { petOf, switchOf, fieldsOf, recordOf, resolveRecord, foundedRecord, readSlot, mergeSlot, writeSide, crossingHolds, joinPresence, latestCarry, foldLine, burnToAshes, streamEntries, foldPut, streamFamilyStands, STREAM_FOLD_SLOT } = deps;
/** What a fold of the lane answers: its data for the answer, and its human lines for the terminal. */
interface HumFold { readonly data: Record<string, unknown>; readonly lines: string[]; /** The lane as the fold read it, for the final hum's lifts. */ readonly world: FoldWorld; /** True on the lane's final hum: its crest landed, the whole lane read. */ readonly final: boolean; readonly span: string }

/**
 * THE WHOLE REST OF A BARE `hum <pet>` (close-folds before it: the close only closes).
 * The pet's own talk (stream entries the island's leaf classes plain or answered-finding, once `settledOf` reads them settled)
 * folds always; the lane's other traces (heard cursor, touch, invitation, aftermath request) fold only where hum's own lane-head
 * gate reads the lane landed. Plain talk folds to one line per stream in `slot=` (default `#/open`), each
 * answered finding lands its own line, with its answer, in the lane's `finding/<lane>#/findings`, an entry carrying a protection mark joins
 * the day's one ask record, and rulings, returns, operator words and open findings stay. Only once the lines land does each
 * folded entry take `ash-ready` and a `folded` field: o-takiage stays the burn, and nothing here deletes.
 */
async function humFold(args: ParsedArgs, pet: string, ctx: C, rec: SpiritRecord): Promise<HumFold> {
  const slot = wordOf(args.options["slot"]) ?? STREAM_FOLD_SLOT;
  const day = ctx.now().toISOString().slice(0, 10);
  const heard = await streamEntries(args);
  const entries = heard.map((item) => entryOf(item.title, item.fields)).filter((entry): entry is StreamEntry => entry !== null);
  const settled = new Set(settledOf(entries, entries, pet));
  const M = STAGE_ROOT;
  const listed = await door(args, "hum", "wiki-filter", { recipe: RECIPE, filter: `[prefix[${STREAM_STAGE}${pet}-]] [prefix[${M}seat/${pet}/]] [prefix[${M}touch/${pet}]] [prefix[${FORGE_BRANCH}${pet}]] [prefix[${M}aftermath/${pet}]] [[${M}aftermath-invitation/${pet}]] [[${M}lane-head/${pet}]] [[${ASK}${day}]]`, fields: [...LANE_FIELDS] });
  const held = new Map<string, Record<string, string>>(tiddlersOf(listed).map((entry) => [entry.title, Object.fromEntries(Object.entries(entry.fields).map(([k, v]) => [k, String(v)]))]));
  const world = { get: (t: string) => held.get(t), titles: (prefix: string) => [...held.keys()].filter((t) => t.startsWith(prefix)).sort() };
  // APERTURE bounds non-final reads; SPAN scales the lines the fold writes.
  const taken = wordOf(args.options["aperture"]);
  const reach = taken === null ? null : unfoldRank(taken);
  const heads = await ctx.heads(pet);
  let fold = laneFold(world, pet, { day, settled, heads, span: spanOf(args, "measure")!, talkOnly: reach === "pulse" || reach === "beat" });
  // Landing, not presentation reach, decides the final fold.
  if (fold.landed && (reach === "pulse" || reach === "beat")) fold = laneFold(world, pet, { day, settled, heads, span: spanOf(args, "measure")! });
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
  const data = { slot, span: fold.span, classes: fold.classes, landed: fold.landed, lines: fold.lines, folded, unmarked, asked: fold.asked, ask: fold.ask?.title ?? null, findings: fold.findings?.title ?? null, bytes: fold.bytes, ...(findings === null ? {} : { findingsPut: findings }), ...(ask === null ? {} : { askPut: ask }), ...(Object.keys(receipt).length === 0 ? {} : { receipt }) };
  const out: string[] = [`  fold: ${folded.length} trace${folded.length === 1 ? "" : "s"} marked ${ASH_READY} for o-takiage into ${rec.uri}${slot}; bytes ${fold.bytes.before} -> ${fold.bytes.after} once o-takiage burns them`];
  out.push(`  classes: ${Object.entries(fold.classes).map(([k, n]) => `${k}/${n}`).join(" ")}`);
  for (const line of fold.lines) out.push(`  ${line}`);
  if (fold.findings !== null) out.push(`  answered findings folded into ${fold.findings.title}`);
  if (fold.asked.length > 0) out.push(`  ${fold.asked.length} entr(ies) wait on the face's named human yes in ${fold.ask?.title ?? `${ASK}${day}`}`);
  if (!fold.landed) out.push(`  the lane has not landed (${STAGE_ROOT}lane-head/${pet} reads no head inside develop): its own talk folded, its other traces wait; hum again once it lands`);
  if (unmarked.length > 0) out.push(`  ${unmarked.length} refused the mark (a re-run marks them): ${unmarked.slice(0, 3).join(", ")}`);
  return { data, lines: out, world, final: fold.landed, span: fold.span };
}

/**
 * THE FINAL HUM (`./spirit-otakiage.ts` `finalHum`): once the lane's crest landed, the hum lifts the
 * lane's gems into their homes, and hands the residue to o-takiage in the same scope. The pool reads as
 * the scoped rite reads it (`pool=`, LARES_ASH_POOL, else the face's own root).
 */
async function humFinal(args: ParsedArgs, ctx: C, pet: string, fold: HumFold): Promise<{ data: Record<string, unknown>; lines: string[] }> {
  const named = wordOf(args.options["face"]);
  const out = await finalHum((verb, verbArgs) => door(args, "hum", verb, verbArgs), {
    lane: pet, world: fold.world, recipe: RECIPE, pool: wordOf(args.options["pool"]), span: fold.span,
    facePool: async () => ctx.facePool(named !== null && /^\d+$/.test(named) ? Number(named) : faceAnswered()),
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
async function humSlots(args: ParsedArgs, ctx: C, rec: Record_, pet: string): Promise<{ data: Array<Record<string, unknown>>; lines: string[] }> {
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

async function hum(args: ParsedArgs, ctx: C): Promise<number> {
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
    ok: true, data: { pet, uri: rec.uri, slot: fold, folded: picked.trim(), ledger, ...receipt },
    human: () => console.log(`folded line ${n} of ${rec.uri}${fold} into ${ledger}\n  ${picked.trim()}\n  base: ${String(receipt["canonicalHash"] ?? "")}`),
  });
  return 0;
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
 * #/instances line, no field. The answer hands back the line for the next instance to file through `ah` (the true-up names it). (A
 * hook's `om` does write the card's fields that order instances: the wake epoch, the presence, the crossing, the spirit-id; never a slot.)
 */
async function landCarry(args: ParsedArgs, ctx: C): Promise<number> {
  const pet = petOf(args, "hum");
  const instance = wordOf(args.options["instance"]) ?? "";
  if (instance !== "" && !INSTANCE.test(instance)) throw new DoorUsage("instance= names a session id (letters, digits, '-' and '_')");
  // The carry writes nothing to the card; its lineage runs per instance, so each instance keeps its own chain.
  const rec = (await resolveRecord(args, "hum", pet))!;
  const { text, cut } = await residueWords(args, `hum ${pet} end=compaction`);
  const key = rec.id ?? pet;
  const { entries: chain } = await latestCarry(args, "hum", [...new Set([key, pet])]);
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

/**
 * One stream's return landed as residue. It lands under its own pet name alone: a mask tag never reaches a familiar's record, nor
 * mints its spirit-id. THE KEY MAKES IT IDEMPOTENT: the same words under the same key land once, however often a hook fires or
 * a fire retries. A key the line names (`key=<session:agent>`) leads; a stream naming its bearing keys by it, so two streams
 * returning the same words land apart; a pet alone keys by its words.
 */
async function landReport(args: ParsedArgs, ctx: C, pet: string, bearing: string | null, words: { readonly text: string; readonly cut: boolean }): Promise<{ title: string; hash: string; landed: "put" | "exists"; cut: boolean }> {
  const { text, cut } = words;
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
async function humDoor(args: ParsedArgs, ctx: C): Promise<number> {
  const end = humEndOf(args);
  if (end === null) throw new DoorUsage(`end= names how the stream ends: ${HUM_ENDS.join(" or ")} (got "${args.options["end"]}")`);
  if (end === "compaction") return await landCarry(args, ctx);
  if (switchOf(args, "witness")) return await witnessResidue(args, petOf(args, "hum"));
  if (humReturns(args)) return await humReturn(args, ctx);
  return await hum(args, ctx);
}

/**
 * A STREAM'S RETURN. Every fire that wakes into the house ends by this line, whatever harness carries it: a Claude sub-agent's
 * hook, a Codex or Copilot session, a woken body, a hand. THE RECORD STANDS FIRST: a report (`file=`, `text=`) lands as residue
 * under the pet's own name, keyed idempotently; `record=` names one already landed, and the door reads it (and the hash the line
 * names) before anything else moves. THEN THE EDGE, where one stands: the pet's wake edge names the record. A return no edge
 * answers lands all the same.
 */
async function humReturn(given: ParsedArgs, ctx: C): Promise<number> {
  // THE EXIT FILES THE RETURN: a line naming no one returns as the Spirit its summons names (`LARES_SUMMONED`).
  const summoned = given.positional[1] === undefined ? ctx.summoned() : null;
  if (given.positional[1] === undefined && summoned === null) throw new DoorUsage("a returning hum names who returns: `lares spirit hum <pet> file=-`, or runs in a process a summons started (LARES_SUMMONED names its pet)");
  const args: ParsedArgs = summoned !== null ? { ...given, positional: [given.positional[0] ?? "hum", summoned] } : given;
  const who = returnerOf(args);
  const named = wordOf(args.options["record"]);
  const sources = Number(named !== null) + Number(wordOf(args.options["file"]) !== null) + Number(typeof args.options["text"] === "string");
  // A CREST THAT LANDS NAMES ITS HEAD (the-wake.names.its-act): `landed=<sha>` marks the act the return serves landed in the shrine's #/work-drives.
  const landedHead = wordOf(args.options["landed"]);
  if (landedHead !== null && !LANDED_HEAD.test(landedHead)) throw new DoorUsage(`landed= names the head that reached develop as a git sha, 7 to 40 hex (got "${landedHead}")`);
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
    await answersAll(args, who.pet);
    record = ref.uri; landed = "standing"; hash = back.hash;
  } else {
    // The words read and pass the strict guard before the door hears anything; the stream's findings read next.
    const words = await residueWords(args, `hum ${who.pet}${who.bearing === null ? "" : ` bearing=${who.bearing}`}`);
    await answersAll(args, who.pet);
    const report = await landReport(args, ctx, who.pet, who.bearing, words);
    record = report.title; landed = report.landed; cut = report.cut; hash = report.hash;
  }
  // THE EDGE RIDES AFTER THE RECORD: the pet's summons edge (on the bearing the line names) names it, where one stands.
  const closed = await ctx.edge({ pet: who.pet, bearing: who.bearing, record });
  const marked = landedHead === null ? null : await markActLanded(args, shrinePinOf(closed?.shrine)?.pet ?? who.pet, wordOf(args.options["act"]) ?? closed?.act ?? null, landedHead);
  emit(args, {
    ok: true,
    data: { pet: who.pet, bearing: who.bearing, record, title: record, hash, landed, cut, edge: closed, ...(marked === null ? {} : { actLanded: marked }) },
    human: () => {
      console.log(`${landed === "put" ? "returned" : landed === "exists" ? "already returned" : "return stands"}: ${who.tag} → ${record}${cut ? ` (cut at ${RESIDUE_CAP_CHARS} chars)` : ""}`);
      if (closed === null) console.log("  no summons edge names it; the record stands on its own");
      else console.log(`  edge: ${closed.edge} (offered by ${closed.offerer || "hand"})`);
      if (marked !== null) console.log(marked.marked ? `  act landed: ${marked.act} marked landed at ${marked.head.slice(0, 12)} in ${marked.slot}` : `  act not marked: ${marked.why}`);
      const join = closed?.join;
      if (join !== undefined) console.log(join.title === null ? `  no msg joined the summoner's stream: ${join.why ?? "nothing landed"}` : `  msg: ${join.title} on ${join.stream} (${join.decision === "standing" ? "stands" : `re ${join.re.join(", ")}`})`);
    },
  });
  return 0;
}

/**
 * A CREST THAT LANDS MARKS ITS ACT (the-wake.names.its-act): the act a summons served (the edge's `act`, or `act=` on the hum line) reads
 * `landed <head> · …` in the shrine's #/work-drives, so the next wake never reads it open. A hum naming no act, or an act the slot
 * holds landed or absent, marks nothing and says why; the return itself has landed either way.
 */
async function markActLanded(args: ParsedArgs, shrinePet: string, act: string | null, head: string): Promise<{ marked: boolean; act: string; head: string; slot: string; why: string }> {
  const shrine = spiritOf(shrinePet);
  const slotUri = `${shrine}${WORK_SLOT}`;
  const word = act === null ? "" : actSlugOf(act);
  const none = (why: string) => ({ marked: false, act: word, head, slot: slotUri, why });
  if (word === "" || !ACT_SLUG.test(word)) return none(`no act named: the summons carried no act= and the line names none, so the hum marks nothing; name it: \`lares spirit hum ${shrinePet} act=<heading-slug> landed=${head} record=<uri>\``);
  for (let round = 0; round < CAS_ROUNDS; round++) {
    // THE SLOT READS AS ITS OWN SLOT (the meme lens, as `readSlot` reads it) and writes as the text of its own title under the base that read named.
    const out = await door(args, "hum", "tiddler-get", { recipe: RECIPE, title: shrine, meme: true, slot: WORK_SLOT });
    const meme = out["meme"] as { slotText?: string; canonicalHash?: string } | undefined;
    if (typeof meme?.slotText !== "string") return none(`${slotUri} stands nowhere`);
    const body = slotBody(meme.slotText);
    const next = landWorkAct(body, word, head);
    if (next === null) {
      const standing = workSlotActs(body).find((x) => x.slug === word);
      return none(standing?.landed ? `the act "${standing.heading}" already reads landed` : `no open act in ${slotUri} answers "${word}"`);
    }
    const base = String(meme.canonicalHash ?? "");
    const receipt = await door(args, "hum", "tiddler-put", { recipe: RECIPE, title: slotUri, text: next, ...(base !== "" ? { base } : {}) });
    const decision = String(receipt["decision"] ?? "");
    if (decision === "put" || decision === "noop") return { marked: true, act: word, head, slot: slotUri, why: "" };
    if (decision !== "conflict") throw new SpiritRefusal("spirit-write-refused", `spirit-write-refused: the tiddler door answered ${decision || "nothing"} marking ${word} landed in ${slotUri}; the return itself landed. Read the slot: \`lares get title=${shq(slotUri)}\``, 4);
  }
  throw new SpiritRefusal("spirit-write-refused", `spirit-write-refused: ${slotUri} kept moving under ${CAS_ROUNDS} reads, so the landed mark took nothing; the return itself landed. Run the hum again with landed=${head}`, 4);
}

/**
 * THE RETURN ANSWERS ALL FIRST (lar:///ha.ka.ba/lares/api/pono/weave#/close): before anything lands, the return reads its stream's
 * partner findings no entry of its own answers (`[lares.unanswered[<pet>]]`, the seat's holder closing), and refuses
 * `return-unanswered` naming each one and the beat that answers it, so no return lands over an unread finding.
 */
async function answersAll(args: ParsedArgs, pet: string): Promise<void> {
  const open = tiddlersOf(await door(args, "hum", "wiki-filter", { recipe: RECIPE, filter: unansweredFilter(pet, seatOf(pet)), fields: ["title", "note", "writer", "stream", "seat"] }));
  if (open.length === 0) return;
  const named = open.map((entry) => `${entry.title} (${authorOf(entry.fields)}: ${String(entry.fields["note"] ?? "").replace(/\s+/g, " ").trim()})`);
  throw new SpiritRefusal("return-unanswered", `return-unanswered: ${open.length} partner finding${open.length === 1 ? "" : "s"} on ${pet} stand${open.length === 1 ? "s" : ""} unanswered, so nothing landed: ${named.join("; ")}. Answer each with a beat, then return again: \`lares msg stream=${pet} re=${open[0]!.title} note='<answer>'\``, 4);
}

return { humDoor };
}
