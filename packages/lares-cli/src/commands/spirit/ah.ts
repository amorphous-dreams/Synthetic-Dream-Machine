/** DAM: imports shrine, stream and door laws and injected spirit helpers; holds no state. */


import { type HandReading } from "@lararium/node";

import { spanOf } from "./wake.js";
import { appendToStream, slots, streamFromWake } from "./slots.js";

import { door } from "./door.js";
import { summons } from "./summon.js";

import { sourceText } from "./words.js";

import { INSTANCE_ID, CAS_ROUNDS, DISTILL_SLOT, fieldsAndHashOf, SLOT_DIGEST, SPIRIT_RECIPE, SpiritRefusal, ashLedgerOf, bytesOf, foldOut, ledgerDescription, presenceRead, redactedText, tiddlersOf, shq, slotDigest, slotMissing, writerField, cardField, cardSlotHeld, type SpiritAwake, type SpiritRecord, type SpiritTiddler } from "@lararium/mesh/spirit-shrine";

import { STACK_SLOT, STREAMS_SLOT, capLine, spiritOf } from "@lararium/mesh/spirit-stack";

import { STREAM_STAGE, noteFault, streamRootOf } from "@lararium/tw5/stream-entries";
import { WEAVE_HEARD_FIELD, freshOf, heardCursorOf, heardEntryOf, heardLedgerMove, movesForward, sessionWriterOf, streamOrderOf, type HeardEntry } from "@lararium/tw5/stream-hearing";
import { type FoldWrite } from "@lararium/tw5/memory-close-fold";



import { emit } from "../../render.js";


import { DoorUsage, tryDoor, wordOf } from "../door-call.js";


import type { ParsedArgs } from "../../parse-args.js";

const RECIPE = SPIRIT_RECIPE;
const INSTANCE = INSTANCE_ID;
type Record_ = SpiritRecord;
type Entry = SpiritTiddler;
export interface Hearing {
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

export function ahOf<C extends { hand: () => HandReading; now: () => Date }>(deps: {
 petOf: (args: ParsedArgs, verb: string) => string;
 switchOf: (args: ParsedArgs, name: string) => boolean;
 foundedRecord: (args: ParsedArgs, ctx: C, label: string, pet: string) => Promise<Record_>;
 joinPresence: (args: ParsedArgs, rec: Record_, instance: string, ctx: C) => Promise<SpiritAwake[]>;
} & Pick<ReturnType<typeof slots>, "casFields" | "readSlot" | "patchSlot" | "mergeSlot" | "writeSide"> & Pick<ReturnType<typeof summons<C>>, "newShrine" | "crossingHolds">) {
const { petOf, switchOf, foundedRecord, joinPresence, casFields, readSlot, patchSlot, mergeSlot, writeSide, newShrine, crossingHolds } = deps;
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

/**
 * `lares spirit ah <pet> distill=true` ~ THE DISTILL MARK BY ITSELF: the hand names that the residue's lesson already stands in the
 * record (any slot the card holds), and the mark lands on the sibling record whatever shape the card takes, so otakiage burns what
 * landed before it. A card with no #/open takes this where the slot write refuses `spirit-slot-missing`.
 */
async function distillMark(args: ParsedArgs, ctx: C, pet: string): Promise<number> {
  const rec = await foundedRecord(args, ctx, "ah", pet);
  const stamp = ctx.now().toISOString();
  await writeSide(args, "ah", rec, { distilled: stamp });
  emit(args, {
    ok: true, data: { pet, uri: rec.uri, distilled: stamp },
    human: () => console.log(`distill mark set: ${rec.uri} (otakiage burns the residue that landed before ${stamp})`),
  });
  return 0;
}

/** Land words in this body's own stream tiddler, `<shrine>/<bearing>`; the bearing reads off the summoned wake, never off a guess. */
async function streamAdd(args: ParsedArgs, pet: string, words: string): Promise<number> {
  const recordRead = async (a: ParsedArgs, label: string, title: string) => fieldsAndHashOf(await door(a, label, "tiddler-get", { recipe: SPIRIT_RECIPE, title }));
  const stream = await streamFromWake(recordRead, args, pet, process.env);
  const receipt = await appendToStream(door, args, spiritOf(pet), stream, words.endsWith("\n") ? words : `${words}\n`);
  const title = `${spiritOf(pet)}/${stream}`;
  emit(args, {
    ok: true, data: { pet, stream: title, ...receipt },
    human: () => console.log(`${String(receipt["decision"])}: ${title}`),
  });
  return 0;
}

async function ah(args: ParsedArgs, ctx: C): Promise<number> {
  const pet = petOf(args, "ah");
  if (args.flags["new"] === true) return await newShrine(args, pet);
  // SPAN: the scale this utterance speaks at, validated before any door opens; the aperture a hand names never stands in for it.
  const spoke = wordOf(args.options["span"]) === null ? null : spanOf(args, null);
  if (switchOf(args, "distill")) return await distillMark(args, ctx, pet);
  const slot = wordOf(args.options["slot"]);
  // NO SLOT, WORDS GIVEN: a beat on the Spirit's stream, answered with what its siblings wrote since this instance's cursor.
  if (slot === null && args.options["add"] === undefined && (wordOf(args.options["file"]) !== null || typeof args.options["text"] === "string")) return await weaveBeat(args, ctx, pet);
  // NO SLOT, add= GIVEN (or the view named): the words land in this stream's own tiddler, `<shrine>/<bearing>`, never in the
  // `#/streams` view, which holds no words of its own (lar:///ha.ka.ba/memory/rulings/shrine-streams-as-tiddlers).
  if ((slot === null || slot === STREAMS_SLOT) && typeof args.options["add"] === "string") return await streamAdd(args, pet, args.options["add"]);
  if (slot === STREAMS_SLOT) throw new DoorUsage(`${STREAMS_SLOT} reads as a view over the shrine's stream tiddlers and holds no words; land words in your own stream: \`lares spirit ah ${pet} add=<words>\``);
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
  }
  const rec = await foundedRecord(args, ctx, "ah", pet);
  if (slot !== STACK_SLOT && rec.kind === "card" && cardField(slot) === null) throw cardSlotHeld(rec, slot);
  crossingHolds(rec, wordOf(args.options["instance"]));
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
    // The slot's last writer names a later clash's other side; a lesson distilled into #/open sets the distill mark (otakiage burns
    // only residue that landed before it). Both ride the sibling record, so the card's base holds.
    await writeSide(args, "ah", rec, { [writerField(slot)]: who, ...(spoke === null ? {} : { [`span-${slot.slice(2)}`]: spoke }), ...(slot === DISTILL_SLOT ? { distilled: ctx.now().toISOString() } : {}) });
  }
  if (self !== null) await joinPresence(args, rec, self, ctx);
  emit(args, {
    ok: true, data: { pet, uri: rec.uri, slot, ...(spoke === null ? {} : { span: spoke }), ...receipt },
    human: () => console.log(`${String(receipt["decision"])}: ${rec.uri}${slot} (${String(receipt["bytes"])} bytes)\n  base: ${String(receipt["canonicalHash"] ?? "")}`),
  });
  return 0;
}

// ── the weave shows what is new ──────────────────────────────────────────────────────────────────────────────────

/** The Spirit's stream every instance beats on: its pet alone, the one stream every stream of the Spirit writes. */
const weaveStreamOf = (pet: string): string => pet;
/** The most beats a wake or an ah lists; the count names the rest. */
const WEAVE_SHOWN = 5;

/** What the weave shows one instance: the sibling beats new since its cursor, the msgs still pending, the head its cursor moves to. */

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
      for (const listedEntry of tiddlersOf(listed.output)) { const entry = heardEntryOf(listedEntry.title, listedEntry.fields); if (entry !== null) all.push(entry); }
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
async function weaveBeat(args: ParsedArgs, ctx: C, pet: string): Promise<number> {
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
    const entries = tiddlersOf(listed.output).filter((entry) => typeof entry.fields["drift-ward"] === "string" && typeof entry.fields["about"] === "string");
    if (entries.length === 0) return null;
    const named = entries.slice(0, WAKE_CLUES).map((entry) => `[[${entry.title}]] · ${String(entry.fields["drift-ward"]).slice(0, 120)}`).join("; ");
    const more = entries.length > WAKE_CLUES ? `; ${entries.length - WAKE_CLUES} more: lares msg stream=${shq(stream)} mu='?0'` : "";
    return `Open clues on ${stream} (${entries.length}; each names the joint that breaks first on outside contact, and a msg naming it in re carries the contact's result): ${named}${more}`;
  } catch {
    return null;
  }
}

/** The fields a stream entry's listing reads in one filter call per page: the log graph's edges, its note, its tags. */
const STREAM_FIELDS = ["title", "stream", "prev", "re", "to", "note", "tags"] as const;
/** The most pages a stream listing walks; a graph past it reads partial, and a partial graph folds nothing. */
const STREAM_PAGES = 256;
/** The slot settled entries fold into where `slot=` names none: the shrine's `#/kulana`, where every distill lands. */
const STREAM_FOLD_SLOT = "#/kulana";

/** Every stream entry the view holds, page by page; a listing that never ends refuses, since a partial graph misreads heads and seen. */
async function streamEntries(args: ParsedArgs): Promise<Entry[]> {
  const out: Entry[] = [];
  let after: string | null = null;
  for (let page = 0; page < STREAM_PAGES; page++) {
    const listed = await door(args, "hum", "wiki-filter", { recipe: RECIPE, filter: `[prefix[${STREAM_STAGE}]has[note]]`, fields: [...STREAM_FIELDS], ...(after === null ? {} : { after }) });
    out.push(...tiddlersOf(listed));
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
  return tiddlersOf(listed).length > 0;
}

return { ah, foldLine, weaveHears, weaveMove, burnToAshes, openCluesLine, streamEntries, foldPut, streamFamilyStands, STREAM_FOLD_SLOT };
}
