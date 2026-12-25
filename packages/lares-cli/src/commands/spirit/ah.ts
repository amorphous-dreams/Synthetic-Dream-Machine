/** DAM: imports shrine, stream and door laws and injected spirit helpers; holds no state. */


import { type HandReading } from "@lararium/node";

import { spanOf } from "./wake.js";
import { ahHomeOf, ahPutOf, landAh, slots } from "./slots.js";

import { door, homeArgs } from "./door.js";
import { summons } from "./summon.js";

import { ECHO_HEAD, breathWords, headOf, landedEcho, namesAFile, sourceText, wordsEcho } from "./words.js";

import { INSTANCE_ID, DISTILL_SLOT, SLOT_DIGEST, SPIRIT_RECIPE, SpiritRefusal, redactedText, tiddlersOf, shq, cardField, cardSlotHeld, type SpiritRecord, type SpiritTiddler } from "@lararium/mesh/spirit-shrine";

import { AH_SEGMENT, STACK_SLOT, STREAMS_SLOT, capLine, spiritOf } from "@lararium/mesh/spirit-stack";
import { placelessTitle } from "@lararium/mesh/realm-prefix";

import { STREAM_STAGE } from "@lararium/tw5/msg-log";
import { type FoldWrite } from "@lararium/tw5/memory-close-fold";



import { emit } from "../../render.js";


import { DoorUsage, tryDoor, wordOf } from "../door-call.js";


import { GLOBAL_PARAMS, type ParsedArgs } from "../../parse-args.js";

const RECIPE = SPIRIT_RECIPE;
const INSTANCE = INSTANCE_ID;
type Record_ = SpiritRecord;
type Entry = SpiritTiddler;
/** One sibling ah as the weave reads it: its title, the stream it breathed in (its parent, who breathed), its words. */
export interface HeardAh { readonly title: string; readonly stream: string; readonly note: string }
export interface Hearing {
  readonly stream: string;
  readonly fresh: readonly HeardAh[];
  readonly inbox: ReadonlyArray<{ readonly title: string; readonly from: string; readonly note: string }>;
  readonly lines: readonly string[];
}

export function ahOf<C extends { hand: () => HandReading; now: () => Date }>(deps: {
 /** The stream this line names (`stream=`, `bearing=`) or a summons started this body under, by the hum's own resolver; null for a familiar's bare breath. */
 streamOf: (args: ParsedArgs, ctx: C, pet: string) => Promise<{ readonly title: string; readonly recipe: string; readonly address: string } | null>;
 /** The stream the line or the summons names, read with no ask; null for a familiar's bare breath. */
 streamSaid: (args: ParsedArgs, pet: string) => { readonly title: string; readonly address: string } | null;
 petOf: (args: ParsedArgs, verb: string) => string;
 switchOf: (args: ParsedArgs, name: string) => boolean;
 foundedRecord: (args: ParsedArgs, ctx: C, label: string, pet: string) => Promise<Record_>;
 } & Pick<ReturnType<typeof slots>, "mergeSlot" | "writeFields"> & Pick<ReturnType<typeof summons<C>>, "newShrine">) {
const { petOf, switchOf, foundedRecord, mergeSlot, writeFields, newShrine, streamOf, streamSaid } = deps;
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

/** The card that lands a breath and draws its weave, and the words of the line this terminal reads itself. */
const BREATHES = "lar:///face.spirit.breathes";
const READ_HERE: readonly string[] = [...GLOBAL_PARAMS, "face", "bearing", "stream", "instance", "span"];

/**
 * ONE BREATH, ONE ASK: the card lands the page where the stream itself rests and draws the weave in the same answer. A word of the
 * line this terminal never reads rides along, so the card refuses it by name. Null where that wiki holds no such stream.
 */
async function breathes(args: ParsedArgs, at: { readonly title: string; readonly address: string }, words: string, now: Date): Promise<{ title: string; decision: string; weave: string } | null> {
  const page = ahPutOf({ title: at.title, recipe: RECIPE }, words, { breath: "ah", now });
  const rest = Object.fromEntries(Object.entries({ ...args.flags, ...args.options }).filter(([name]) => !READ_HERE.includes(name)));
  const said = await door(args, "ah", "call", { verb: BREATHES, surface: "cli", params: { ...rest, title: `${at.address}${page.title.slice(at.title.length)}`, words: page.text, created: page.fields["created"] } });
  const wrote = Array.isArray(said["wrote"]) && said["wrote"].length > 0, weave = String(said["human"] ?? "");
  return !wrote && weave === "" ? null : { title: page.title, decision: wrote ? "put" : "exists", weave };
}

/** What the pet's home wiki tells a stream that rests in another, asked beside the breath. A home that gives no answer never stops the breath. */
const hearsHome = (args: ParsedArgs, stream: string, now: Date): Promise<string> =>
  door(args, "ah", "call", { verb: BREATHES, surface: "cli", params: { title: `${stream}${AH_SEGMENT}hears`, words: "-", created: ahPutOf({ title: stream, recipe: RECIPE }, "-", { breath: "ah", now }).fields["created"], hear: "home" } })
    .then((said) => String(said["human"] ?? ""), () => "sibling breaths unread, no answer came.");

/**
 * `lares spirit ah <pet> <<'EOF' … EOF` ~ ONE AH, ITS OWN TIDDLER (ah.lands.everywhere): its words ride stdin (`breathWords`) and
 * land once at `<stream>/ah/<h8>`, in the stream the line or the summons names, else at the shrine root's own ah group. A bearing's
 * stream may rest in another wiki: where the first ask finds none, the terminal looks for it and asks there. Another face's home
 * (`home=`) runs no card for a visitor, so it takes the bare put, owed while that face stays locked, and the weave's own reads.
 */
async function ahLands(args: ParsedArgs, ctx: C, pet: string): Promise<number> {
  const raw = await breathWords(args, `\`lares spirit ah ${pet} <<'EOF'\` then what landed (its commit, what tested green), then \`EOF\` (or pipe them: \`… | lares spirit ah ${pet}\`)`);
  const instance = wordOf(args.options["instance"]);
  if (instance !== null && !INSTANCE.test(instance)) throw new DoorUsage("instance= names a session id (letters, digits, '-' and '_')");
  // The words as they land: an entry keeps no trailing whitespace (ahPutOf), so the echo reads what stands.
  const words = redactedText(raw).replace(/\s+$/, ""), now = ctx.now(), root = ahHomeOf(pet, {});
  let at: { readonly title: string; readonly address: string }, landed: { title: string; decision: string; weave: string } | null;
  let away: Promise<string> | null = null;
  if (args.options["home"]) {
    const home = await streamOf(args, ctx, pet) ?? root;
    const put = await landAh(door, args, home, words, { breath: "ah", now });
    const heard = await weaveHears(args, pet, home === root ? null : home.title);
    at = home;
    landed = { title: String(put["title"]), decision: String(put["decision"]), weave: heard?.lines.join("\n") ?? "Sibling ahs and inbox unread at home." };
  } else {
    at = streamSaid(args, pet) ?? root;
    if (at.address !== at.title) away = hearsHome(args, at.title, now);
    landed = await breathes(args, at, words, now);
    const far = landed === null && at !== root ? await streamOf(args, ctx, pet) : null;
    if (far !== null && far.address !== at.address) { away = hearsHome(args, far.title, now); landed = await breathes(args, at = far, words, now); }
  }
  if (landed === null) {
    if (at === root) await foundedRecord(args, ctx, "ah", pet);
    throw new SpiritRefusal("spirit-stream-unopened", `spirit-stream-unopened: no stream stands at ${at.address}, so nothing landed; open it, then breathe again: \`lares spirit om ${pet} bearing=<heading.angle.dynamic>\``, 4);
  }
  const { title, decision } = landed;
  const weave = away === null ? landed.weave : [landed.weave, `At the pet's home: ${await away}`].join("\n");
  const text = [`${decision}: ${title} (in ${at.address})`, `  ${landedEcho(words)}`, weave].join("\n");
  emit(args, { ok: true, data: { pet, stream: at.title, at: at.address, title, decision, ...wordsEcho(words), text }, human: () => console.log(text) });
  return 0;
}

async function ah(args: ParsedArgs, ctx: C): Promise<number> {
  const pet = petOf(args, "ah");
  if (args.flags["new"] === true) return await newShrine(args, pet);
  // SPAN: the scale this utterance speaks at, validated before any door opens; the aperture a hand names never stands in for it.
  const spoke = wordOf(args.options["span"]) === null ? null : spanOf(args, null);
  if (switchOf(args, "distill")) return await distillMark(args, ctx, pet);
  const slot = wordOf(args.options["slot"]);
  // NO SLOT: one ah, its words on stdin, lands as its own tiddler under the shrine, in this body's stream or at the shrine root,
  // never in the `#/streams` view, which holds no words of its own (lar:///ha.ka.ba/memory/rulings/shrine-streams-as-tiddlers).
  if (slot === STREAMS_SLOT) throw new DoorUsage(`${STREAMS_SLOT} reads as a view over the shrine's stream tiddlers and holds no words; land an ah, its words on stdin: \`lares spirit ah ${pet} <<'EOF' … EOF\``);
  if (slot === null) return await ahLands(args, ctx, pet);
  if (!/^#\/[^\s$]+$/.test(slot)) throw new DoorUsage(`slot='#/<name>' names the slot to true (\`lares spirit hum ${pet}\` lists them); with no slot, an ah lands its words off stdin`);
  const file = wordOf(args.options["file"]);
  const text = typeof args.options["text"] === "string" ? args.options["text"] : null;
  const add = typeof args.options["add"] === "string" ? args.options["add"] : null;
  if (Number(file !== null) + Number(text !== null) + Number(add !== null) !== 1) {
    throw new DoorUsage("name exactly one source: file=<path|-> or text=<words> (the slot's whole body), or add=<line> (one line at its end)");
  }
  // A PATH NEVER STANDS IN FOR ITS WORDS (kina/landing-carries-a-path): text= and add= land their value as it reads.
  const worded = text ?? add;
  if (worded !== null && namesAFile(worded)) {
    throw new DoorUsage(`${text !== null ? "text" : "add"}= takes words, and ${worded.trim()} names a file here, so nothing landed: file=${worded.trim()} lands its words as the slot's whole body; a line naming the path carries words beside it`);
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

/** The most sibling ahs a wake or an ah lists; the count names the rest. */
const WEAVE_SHOWN = 5;
const tailOf = (title: string): string => title.slice(title.lastIndexOf("/") + 1);
/**
 * THE WEAVE SHOWS THE SIBLING AHS: one read of the shrine's ahs (every tiddler under `<shrine>/` holding `/ah/` and a `breath`:
 * each stream's and the root's own) and one of the inbox. A breath on a stream reads every ah but its own stream's; a hand naming
 * no stream reads them all. No cursor stands. Soft: a door that answers nothing leaves the weave unread and never stops the act
 * that asked.
 */
async function weaveHears(args: ParsedArgs, pet: string, own: string | null): Promise<Hearing | null> {
  try {
    const shrine = spiritOf(pet);
    const mine = own === null ? null : placelessTitle(own);
    const home = args.options["home"];
    const inboxRead = home
      ? tryDoor(args, { verb: "wiki-filter", args: homeArgs(args, "wiki-filter", { recipe: RECIPE, filter: `[lares.inbox[${pet}]]`, fields: ["title", "stream", "note"] }) }).catch(() => null)
      : tryDoor(args, { verb: "msg", args: { recipe: RECIPE, stream: pet, read: "inbox" } }).catch(() => null);
    const all: HeardAh[] = [];
    let after: string | null = null;
    for (let page = 0; page < STREAM_PAGES; page++) {
      const listed = await tryDoor(args, { verb: "wiki-filter", args: homeArgs(args, "wiki-filter", { recipe: RECIPE, filter: `[prefix[${shrine}/]search:title:literal[${AH_SEGMENT}]has[breath]sort[created]]`, fields: ["title", "breath", "created", "text"], ...(after === null ? {} : { after }) }) });
      if (!listed.ok) return null;
      for (const e of tiddlersOf(listed.output)) {
        const at = e.title.lastIndexOf(AH_SEGMENT);
        const words = typeof e.fields["text"] === "string" ? e.fields["text"] : "";
        if (at <= 0 || words.trim() === "") continue;
        all.push({ title: e.title, stream: e.title.slice(0, at), note: headOf(words) });
      }
      after = typeof listed.output["next"] === "string" && listed.output["next"] !== "" ? listed.output["next"] : null;
      if (after === null) break;
    }
    const siblings = all.filter((e) => e.stream !== mine);
    const fresh = siblings.slice(-WEAVE_SHOWN);
    const waiting = siblings.length - fresh.length;
    const asked = await inboxRead;
    const inbox = asked !== null && asked.ok ? (home
      ? tiddlersOf(asked.output).map((e) => ({ title: e.title, from: String(e.fields["stream"] ?? ""), note: String(e.fields["note"] ?? "") }))
      : Array.isArray(asked.output["inbox"]) ? (asked.output["inbox"] as Array<Record<string, unknown>>).map((e) => ({ title: String(e["title"] ?? ""), from: String(e["from"] ?? ""), note: String(e["note"] ?? "") })) : []) : [];
    const whereOf = (e: HeardAh): string => (e.stream === shrine ? "the shrine" : tailOf(e.stream));
    const lines = [
      fresh.length === 0 ? `Weave ${pet}: no sibling ah stands.` : `Weave ${pet}: ${fresh.length + waiting} sibling ah${fresh.length + waiting === 1 ? "" : "s"}${waiting > 0 ? ` (the newest ${fresh.length} below; ${waiting} older stand under the shrine)` : ""}:`,
      ...fresh.map((e) => `  ${whereOf(e)}/ah/${tailOf(e.title)} · ${redactedText(e.note)}`),
      home && (asked === null || !asked.ok) ? "The inbox unread at home." : inbox.length === 0 ? "No msg pending." : `${inbox.length} msg pending (answer one with \`lares msg stream=${pet} caused-by=<title> note=<words>\`):`,
      ...inbox.map((e) => `  ${tailOf(e.title)} · from ${e.from} · ${redactedText(e.note).slice(0, ECHO_HEAD)}`),
    ];
    return { stream: pet, fresh, inbox, lines };
  } catch {
    return null;
  }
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
const STREAM_FIELDS = ["title", "stream", "prev", "caused-by", "to", "note", "tags"] as const;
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
