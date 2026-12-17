/** DAM: imports shrine, stream and door laws and injected spirit helpers; holds no state. */


import { type HandReading } from "@lararium/node";

import { spanOf } from "./wake.js";
import { landAh, slots, summonedStreamOf } from "./slots.js";

import { door } from "./door.js";
import { summons } from "./summon.js";

import { sourceText } from "./words.js";

import { INSTANCE_ID, DISTILL_SLOT, SLOT_DIGEST, SPIRIT_RECIPE, SpiritRefusal, redactedText, tiddlersOf, shq, cardField, cardSlotHeld, type SpiritRecord, type SpiritTiddler } from "@lararium/mesh/spirit-shrine";

import { STACK_SLOT, STREAMS_SLOT, capLine } from "@lararium/mesh/spirit-stack";

import { STREAM_STAGE, streamRootOf } from "@lararium/tw5/msg-log";
import { noteFault } from "@lararium/tw5/breath-grammar";
import { freshOf, heardEntryOf, sessionWriterOf, type HeardEntry } from "@lararium/tw5/stream-hearing";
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
  readonly lines: readonly string[];
}

export function ahOf<C extends { hand: () => HandReading; now: () => Date }>(deps: {
 petOf: (args: ParsedArgs, verb: string) => string;
 switchOf: (args: ParsedArgs, name: string) => boolean;
 foundedRecord: (args: ParsedArgs, ctx: C, label: string, pet: string) => Promise<Record_>;
 } & Pick<ReturnType<typeof slots>, "mergeSlot" | "writeFields"> & Pick<ReturnType<typeof summons<C>>, "newShrine">) {
const { petOf, switchOf, foundedRecord, mergeSlot, writeFields, newShrine } = deps;
/**
 * `lares spirit ah <pet> distill=true` ~ THE DISTILL MARK BY ITSELF: the hand names that the residue's lesson already stands in the
 * record (any slot the card holds), and the mark lands on the shrine's own `distilled` field whatever shape it takes, so otakiage burns what
 * landed before it. A card with no #/kulana takes this where the slot write refuses `spirit-slot-missing`.
 */
async function distillMark(args: ParsedArgs, ctx: C, pet: string): Promise<number> {
  const rec = await foundedRecord(args, ctx, "ah", pet);
  const stamp = ctx.now().toISOString();
  await writeFields(args, "ah", rec, { distilled: stamp });
  emit(args, {
    ok: true, data: { pet, uri: rec.uri, distilled: stamp },
    human: () => console.log(`distill mark set: ${rec.uri} (otakiage burns the residue that landed before ${stamp})`),
  });
  return 0;
}

/**
 * Land words as one entry of this body's own stream (`<stream>/ah/<h8>`), where its launch's address says the stream rests; never
 * a guess off the pet. The stream's head keeps its brief; the entry holds this breath's words alone.
 */
async function streamAdd(args: ParsedArgs, ctx: C, pet: string, words: string): Promise<number> {
  const at = summonedStreamOf(pet, process.env);
  const receipt = await landAh(door, args, at, words, { writer: pet, breath: "ah", now: ctx.now() });
  emit(args, {
    ok: true, data: { pet, stream: at.title, at: at.address, recipe: at.recipe, ...receipt },
    human: () => console.log(`${String(receipt["decision"])}: ${String(receipt["title"])} (in ${at.address})`),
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
  if ((slot === null || slot === STREAMS_SLOT) && typeof args.options["add"] === "string") return await streamAdd(args, ctx, pet, args.options["add"]);
  if (slot === STREAMS_SLOT) throw new DoorUsage(`${STREAMS_SLOT} reads as a view over the shrine's stream tiddlers and holds no words; land words in your own stream: \`lares spirit ah ${pet} add=<words>\``);
  if (!slot || !/^#\/[^\s$]+$/.test(slot)) throw new DoorUsage(`slot='#/<name>' names the slot to true (\`lares spirit hum ${pet}\` lists them), or text=<one line> lands a beat on the stream`);
  const file = wordOf(args.options["file"]);
  const text = typeof args.options["text"] === "string" ? args.options["text"] : null;
  const add = typeof args.options["add"] === "string" ? args.options["add"] : null;
  if (Number(file !== null) + Number(text !== null) + Number(add !== null) !== 1) {
    throw new DoorUsage("name exactly one source: file=<path|-> or text=<words> (the slot's whole body), or add=<line> (one line at its end)");
  }
  if (slot === STACK_SLOT) {
    // THE STACK TAKES ONE CAP PER add=, or a whole write under the stack digest its writer read (base=), so no write ever drops a
    // cap it never read; a whole write without the line is how a hand unstrings one (the fold that did it burned with the ash ledger).
    if (add === null && wordOf(args.options["base"]) === null) throw new DoorUsage(`the stack takes one cap per line: \`lares spirit ah ${pet} slot='${STACK_SLOT}' add='<a.b.c> <value>'\` strings one; to unstring one, \`lares spirit hum ${pet} fold='${STACK_SLOT}'\` lists the stack and its digest, then \`lares spirit ah ${pet} slot='${STACK_SLOT}' file=- base=<digest>\` writes it whole`);
    if (add !== null && capLine(add) === null) throw new SpiritRefusal("spirit-cap-malformed", `spirit-cap-malformed: "${redactedText(add.replace(/\s+/g, " ").trim()).slice(0, 80)}" names no cap; nothing landed. A line reads a three-term address then its value: \`lares spirit ah ${pet} slot='${STACK_SLOT}' add='spirit.lane.holds <the lane>'\``, 2);
  }
  const rec = await foundedRecord(args, ctx, "ah", pet);
  if (slot !== STACK_SLOT && rec.kind === "card" && cardField(slot) === null) throw cardSlotHeld(rec, slot);
  const self = wordOf(args.options["instance"]);
  if (self !== null && !INSTANCE.test(self)) throw new DoorUsage("instance= names a session id (letters, digits, '-' and '_')");
  const words = file !== null ? await sourceText("file", file) : text;
  const line = add?.replace(/\s+/g, " ").trim() ?? null;
  if (line === "") throw new DoorUsage("add= names one non-empty line");
  const base = line !== null ? null : wordOf(args.options["base"]);
  if (base !== null && !SLOT_DIGEST.test(base)) throw new DoorUsage(`base= names the slot digest this instance read (16 hex; \`lares spirit om ${pet}\` or the last ah hands it back)`);
  // THE GATE READS THE CHAIN: an AI seat and a branch nothing attests alike name the digest they read; a mark alone decides nothing.
  if (line === null && base === null && "refusal" in ctx.hand()) {
    throw new SpiritRefusal("spirit-base-needed", `spirit-base-needed: a whole-slot write from an AI seat names the slot digest it read, so a sibling's write since never drops: base=<slot digest> (om's wake lists each slot's; the last ah hands back its own). Nothing landed. To add one line, add= needs none`, 2);
  }
  const who = self !== null ? `${pet}:${self}` : "a hand at the terminal";
  const receipt = await mergeSlot(args, rec, slot, line !== null ? { add: line } : { words: words!, base, who });
  if (receipt["decision"] === "put") {
    // A lesson distilled into #/kulana sets the distill mark on the shrine itself (otakiage burns only residue that landed before
    // it); git and the store's CRDT keep who wrote the slot, so no writer field lands.
    if (slot === DISTILL_SLOT) await writeFields(args, "ah", rec, { distilled: ctx.now().toISOString() });
  }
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
 * THE WEAVE SHOWS THE SIBLING BEATS: one read of the Spirit's stream and one of its inbox. An instance reads the tail of the
 * entries another writer wrote; a hand naming no instance reads the tail whole. No cursor stands (the presence record and its
 * `weave-heard` ledger burned with it; the stream tiddlers carry each breath). Soft: a door that answers nothing leaves the weave unread and never
 * stops the act that asked.
 */
async function weaveHears(args: ParsedArgs, pet: string, instance: string | null): Promise<Hearing | null> {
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
    const siblings = freshOf(all, stream, instance === null ? null : sessionWriterOf(pet, instance));
    // The newest WEAVE_SHOWN sibling beats show; the count names the rest.
    const fresh = siblings.slice(-WEAVE_SHOWN);
    const waiting = siblings.length - fresh.length;
    const asked = await tryDoor(args, { verb: "msg", args: { recipe: RECIPE, stream, read: "inbox" } });
    const inbox = asked.ok && Array.isArray(asked.output["inbox"]) ? (asked.output["inbox"] as Array<Record<string, unknown>>).map((e) => ({ title: String(e["title"] ?? ""), from: String(e["from"] ?? ""), note: String(e["note"] ?? "") })) : [];
    const shown = fresh;
    const lines = [
      fresh.length === 0 ? `Weave ${stream}: no sibling beat stands.` : `Weave ${stream}: ${fresh.length + waiting} sibling beat${fresh.length + waiting === 1 ? "" : "s"}${waiting > 0 ? ` (the newest ${fresh.length} below; ${waiting} older stand on the stream)` : ""}:`,
      ...shown.map((e) => `  ${tailOf(e.title)} · ${e.writer} · ${redactedText(e.note).slice(0, 200)}`),
      inbox.length === 0 ? "No msg pending." : `${inbox.length} msg pending (answer one with \`lares msg stream=${stream} re=<title> note=<line>\`):`,
      ...inbox.map((e) => `  ${tailOf(e.title)} · from ${e.from} · ${redactedText(e.note).slice(0, 200)}`),
    ];
    return { stream, fresh, inbox, lines };
  } catch {
    return null;
  }
}

/**
 * `lares spirit ah <pet> text=<one line> [instance=<session>]` ~ A BEAT: the line lands on the Spirit's stream (the msg door's
 * landing, the instance's address as its writer), and the answer carries the newest sibling beats and the msgs pending.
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
  await foundedRecord(args, ctx, "ah", pet);
  const heard = await weaveHears(args, pet, instance);
  const stream = weaveStreamOf(pet);
  const landed = await door(args, "ah", "msg", { recipe: RECIPE, stream, note: redactedText(note), ...(instance === null ? {} : { writer: sessionWriterOf(pet, instance) }) });
  const title = String(landed["title"] ?? "");
  const lines = [`beat: ${tailOf(title)} on ${stream}`, ...(heard === null ? [`Weave ${stream}: unread this time; read it: lares get filter='[prefix[${streamRootOf(stream)}-]has[note]]'`] : heard.lines)];
  emit(args, { ok: true, data: { pet, stream, title, decision: landed["decision"] ?? null, fresh: (heard?.fresh ?? []).map((e) => ({ title: e.title, writer: e.writer, note: e.note })), inbox: heard?.inbox ?? [], text: lines.join("\n") }, human: () => console.log(lines.join("\n")) });
  return 0;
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

return { ah, weaveHears, openCluesLine, streamEntries, foldPut, streamFamilyStands, STREAM_FOLD_SLOT };
}
