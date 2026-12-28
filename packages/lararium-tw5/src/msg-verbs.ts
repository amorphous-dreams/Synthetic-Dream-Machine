/**
 * msg-verbs — `msg`, THE DOOR THAT LANDS ONE TURN CROSSING (the carrier lar:///engine.msg.lands, a candidate;
 * lar:///ha.ka.ba/memory/rulings/msg-papalohe-one-model).
 *
 *   msg { recipe, stream, note, to?, from?, caused-by?, about?, slug?, carry?, mode?, mood?, stance?, aperture?, ooda-ha?, drift-ward?, summoned?, dry? }
 *       → { recipe, stream, title, decision, delivers?, place?, … the put's receipt }   one msg lands
 *   msg { recipe, stream, read: "inbox", about? } → { recipe, stream, inbox: [{ title, has, … }], total, clues: [{ title, has, about, ward }] }   (`mu=?0`)
 *   msg { recipe, stream, retract: true, title? } → { recipe, stream, title, decision: "retracted", withheld }   (`mu=00`)
 *
 * A MSG CARRIES ONE TURN (msg-keeps-the-chiasmus, msg-carries-whole-words): its whole words (`note`, multi-line and uncapped,
 * landing in the entry's text where they run past one log line; the entry's `note` field keeps the one line a log reads), `to`
 * and `from`, and the turn's chiasmus keys (the drift-ward and the open gauges: mode, mood, mu, stance, aperture, ooda-ha). The
 * tool-carry rides the `carry` param and lands as the entry's `mu` field, since the call's own `mu` names the depth of the call.
 * `caused-by` names what the msg answers, one cause or a braid's several, as a TW5 list in canonical order. A msg with no `to`
 * lands on the caller's own stream; with `to`, it addresses a Spirit by its pet, a place by its `lar:` address, or a branch.
 *
 * THE ONE KEY. A msg keys by (from, caused-by in canonical order, to, the whole words): its entry lands at
 * `<root>-<h8>-<slug>`, `h8` the first eight hex of the SHA-256 over that key, and the addressee's msg keys by that entry. A
 * sprite's rerun writes the same words and meets the entry standing (`exists`); a mind's follow-up writes new words and lands a
 * new msg; a braid lands ONE msg, whatever order its causes were named in.
 *
 * ONE RULE IN THE VESSEL (`summonedArgs`): every door hands the raw `LARES_SUMMONED` word as `summoned`; the vessel fills the
 * stream and `from` off it, and reads `to` through the island book this wiki's own label records hold (`@lararium/mesh`
 * `islandBookOfRecords`), refusing `address-out-of-reach` before any entry lands. No door defaults a key. The entry carries `from`
 * wherever a sender names it, `to` or none, so the shrine reads a reply as its stream's answer (`shrine-hearing`); no writer field
 * and no seat cursor ride a msg.
 *
 * THE ADDRESS NAMES THE WIKI (`restsWhereAddressed`). A `to` in a wiki this caller reaches lands the msg there, whole, as one
 * tiddler, and a `title` names the wiki a retract works in; so an answer in the herm rests beside the note it answers.
 *
 * A PERSON WRITES ON A STREAM OF THEIR OWN. `stream=daemon` reads as `daemon-<key>`, the key of the face that speaks, and the msg
 * leaves from that person's trail; where no face speaks it refuses `speaker-unknown`. No face writes or withdraws as another.
 *
 * THE ONE ROAD (lar:///ha.ka.ba/memory/rulings/one-msg-shape). The door writes a msg directly at the addressee's shrine;
 * for another face it leaves that one tiddler through the receiving face's put door. For a place on another vessel it writes the entry carrying `from` beside `to`, and kilo's `wire` pass reads it as a one-shot wire (`msg-wire.ts`), landing the msg shape at the addressee's shrine
 * (`<shrine>/msg/hear/<slug>`: `msg-to`, `msg-from`, `caused-by` the entry, `listenable` `msg`, `subscribable` `hear`, the note,
 * `about` and the chiasmus keys as fields) by the road every papalohe firing lands by. The answer names that address as
 * `delivers`. A `to` naming a place on another island lands the msg here carrying `place`, and the pass crosses it to the space the
 * island book binds that word to; the answer names `place` beside `delivers` (msg.names.another-island). A msg never folds into an ah.
 *
 * ONE THREAD (`msg-log`). `caused-by` alone says what answers what: a msg follows no other, a stream keeps no root and no head.
 *
 * SEEN, WITHOUT FLAGS OR CLOCKS. The inbox (`mu=?0`) reads the letters on the caller's trail that no entry of the caller answers
 * in `caused-by`, over the reader's view alone (`shrine-hearing`, the one inbox). Beside it stand the OPEN CLUES (`msg-log`' `cluesOf`):
 * the entries carrying `drift-ward` and `about` that no entry names in `caused-by`, their pin still standing (`pointer-stands`),
 * the ones the stream wrote, or, where the call names `about`, the ones pointing at that title from any stream. A retract
 * (`mu=00`) removes the caller's own entry, named by `title`, while the view shows no record
 * naming it in `caused-by` (`msg-answered`); the answer counts
 * the records behind another face's wall that name it (`withheld`). Once answered, an entry stands in the history: a reply corrects it.
 *
 * EVERY WRITE RIDES THE PUT LAW. The entry lands through `tiddler-put` (`create`), so the cap, the Kahu predicate,
 * the receipt and the dry seat stand as they stand for any record; a retract rides `tiddler-delete`. A dry carry (`mu=_`) walks
 * the entry's put to the last step and lands nothing.
 *
 * Runs daemon-side (a plain module, never a plugin tiddler).
 *
 * Meme: lar:///engine.msg.lands
 */
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { canonicalJsonBytes, sha256HexBytesSync } from "@lararium/mesh/crypto";
import { parseTitleList, stringifyDate, stringifyList } from "@lararium/mesh/field-form";
import { ISLAND_LABELS_FILTER, ISLAND_LABEL_PREFIX, islandBookOfRecords, streamRefOf } from "@lararium/mesh/spirit-summons";
import { PET_NAME_LAW } from "@lararium/mesh/spirit-shrine";
import { foldAddressParams, placeOf, type AddressReach } from "@lararium/mesh/address-fold";
import { speakerOf, type VerbContext, type VerbReactor } from "./verb-dispatcher.js";
import { makeTiddlerDeleteReactor, makeTiddlerPutReactor, readerViewOf, type CoveredWords, type ReaderViewWiki, type TiddlerVerbOptions } from "./tiddler-verbs.js";
import { CallRefusal, cureCall, type CallSeat } from "./modules/call.js";
import { dryDepthOf, muWordsOf } from "./modules/mu.js";
import { hasLine, param } from "./has-line.js";
import { CAUSED_BY, canonicalCauses, causedByOf, clueOf, cluesOf, entryOf, entryTitleOf, noteLineOf, type StreamClue, type StreamEntry } from "./msg-log.js";
import { isAddress, isPlaceAddress, readSessionName, readStream, slugOf } from "./breath-grammar.js";
import { pointerStands, type PinWiki } from "./pointer-stands.js";
import { owedOf, readerOf, type Reader } from "./shrine-hearing.js";
import { msgLandingOf, msgTargetOf, shrineMsgTitle, shrineOf as shrineOfPet } from "./msg-wire.js";

/** The msg carrier's address. */
export const MSG_ADDRESS = "lar:///engine.msg.lands";

/**
 * THE MSG A COVERING SENDS (a-covered-edit-tells-its-face): the vower's stream tells the face whose newer words a delete set aside, or a
 * late save turned into a draft, naming the title and the read that brings them back. Null where nobody lost a word from view: the page's
 * words still read live, or the words that stepped down came from the saver.
 */
export function coveredMsgOf(by: string, face: string, title: string, covered: CoveredWords): Record<string, unknown> | null {
  const { stepped, draft, at, named, words } = covered, record = named[0]?.title ?? title;
  if (stepped === false || (stepped === true && named[0]?.by === by)) return null;
  const note = stepped === undefined ? `${title}: ${words}`
    : `${record}: saved over by ${by}, from an older read. The newer words on your page rest ${draft === undefined ? "in its history" : `whole as a draft: lares get ${draft}`}${at === undefined ? "" : `; the page as it stood: lares get title="${record}" at=${at}`}`;
  return { recipe: "default", stream: by, to: face, note };
}

/** The word a person's own stream takes in a call, and the trail every face keeps in each wiki, its key beneath it. */
const PERSON = "daemon", TRAIL = "lar:///ha.ka.ba/shrine/daemon";

/** The call as the person who speaks it: their own stream, leaving from their own trail. Every other call passes as given. */
function spokenBy(args: Record<string, unknown>, ctx: VerbContext): Record<string, unknown> {
  if (textArg(args, "stream") !== PERSON) return args;
  const key = speakerOf(ctx)["speaker-key"];
  if (key === "") throw new CallRefusal("speaker-unknown", "no face speaks, so no key opens a person's stream; wear a face and send the words again. Nothing landed");
  const from = textArg(args, "from");
  return { ...args, stream: `${PERSON}-${key}`, from: from === null || from === TRAIL ? `${TRAIL}/${key}` : from };
}

/**
 * WHERE A MSG RESTS: the wiki its `to` names, wherever this caller reaches that wiki under its own face. The address then reads as
 * a title there, and a sender's bare address takes the realm it stands in, so its reader finds the way back; a person's trail
 * stands in every wiki and stays bare. A `to` in another face's realm, or one no word reaches, passes as given.
 */
export function restsWhereAddressed(params: Readonly<Record<string, unknown>>, reach: AddressReach): Readonly<Record<string, unknown>> {
  const to = textArg(params, "to");
  if (to === null || !isPlaceAddress(to) && !/^[a-z0-9-]+:lar:\/\/\//.test(to)) return params;
  const folded = foldAddressParams({ title: to }, reach.book, reach);
  if (folded.refusal !== undefined || folded.visit !== undefined) return params;
  const read = folded.params, there = read["recipe"], here = textArg(params, "recipe") ?? "default";
  if (typeof there !== "string") return params;
  const { summoned: _said, ...rest } = params;
  const sent: Record<string, unknown> = { ...rest, ...summonedArgs({ stream: params["stream"], from: params["from"], summoned: params["summoned"] }), to: read["title"], recipe: there };
  const stream = textArg(sent, "stream");
  if (there === here || stream === null || stream === PERSON) return sent;
  const from = textArg(sent, "from") ?? shrineOfPet(stream);
  return { ...sent, from: from.startsWith("lar:///") ? placeOf(from, here, reach) ?? from : from };
}

/** The sender a msg names: a `lar:` address (`from=`, the stream a summons serves), else null (the wire reads the writer's shrine). */
function senderOf(args: Readonly<Record<string, unknown>>, stream: string): string | null {
  const from = textArg(args, "from");
  if (from === null) return null;
  if (!/^(?:[a-z0-9-]+:)?lar:\/\/[^\s]*$/.test(from)) {
    throw new CallRefusal("from-malformed", `"${from}" reads no sender address: from names the stream the msg leaves, a lar: address (lar://<space>/ha.ka.ba/shrine/spirit/<pet>/<bearing>)`, cureCall("msg", { stream, from: "<lar: address>", note: "<words>" }));
  }
  return from;
}

/**
 * The turn's chiasmus keys a msg carries beside its words (msg-keeps-the-chiasmus): the drift-ward and the open gauges, as the call
 * names them and as the entry's fields hold them. The tool-carry rides `carry`, since the call's own `mu` names its depth.
 */
export const PANEL: ReadonlyArray<readonly [arg: string, field: string]> = [
  ["mode", "mode"], ["mood", "mood"], ["carry", "mu"], ["stance", "stance"], ["aperture", "aperture"], ["oodaHa", "ooda-ha"], ["driftWard", "drift-ward"],
];
/** The passage a msg speaks to, as a margin note carries it: the text it stands beside and the words it points at, edge spaces and all. */
export const PASSAGE: ReadonlyArray<readonly [arg: string, field: string]> = [
  ["noteOf", "note-of"], ["annotateText", "annotate-text"], ["annotatePrefix", "annotate-prefix"], ["annotateSuffix", "annotate-suffix"],
];
const textArg = (args: Readonly<Record<string, unknown>>, key: string): string | null => {
  const v = args[key];
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
};

/** A list arg: an array (the seat), or a TiddlyWiki list string (a terminal, a sigil). */
const listArg = (raw: unknown): string[] => {
  if (Array.isArray(raw)) return raw.map((v) => String(v).trim()).filter((v) => v !== "");
  return typeof raw === "string" ? [...(parseTitleList(raw) ?? [])] : [];
};

/** The container a write rides: the call's own (the face it wears already chose the engine these options answer in). */
const containerOf = (args: Readonly<Record<string, unknown>>): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  for (const key of ["recipe", "bag", "realm"]) if (args[key] !== undefined) out[key] = args[key];
  return out;
};

/** The stream a call names, read and checked; a call naming none refuses with a cure. */
function streamOf(args: Readonly<Record<string, unknown>>): string {
  const stream = textArg(args, "stream");
  if (stream === null) {
    throw new CallRefusal("stream-unnamed", "a msg names the stream it writes as (`<pet>`, the Spirit's one stream)", cureCall("msg", { stream: "<pet>", note: "<words>" }));
  }
  // A stream reads its Spirit's pet by the pet-name grammar: every stream of a Spirit writes its one stream.
  const read = readStream(stream);
  if (read === null) {
    throw new CallRefusal("stream-malformed", `"${stream}" reads no stream name: a stream reads its Spirit's pet, and ${PET_NAME_LAW}`, cureCall("msg", { stream: "<pet>", note: "<words>" }));
  }
  return read.pet;
}

/** One line a panel or pointer field takes: never blank, never two lines. */
function lineOf(args: Readonly<Record<string, unknown>>, key: string, field: string): string | null {
  const value = textArg(args, key);
  if (value !== null && /[\r\n]/.test(value)) throw new VerbRefusal("field-one-line", `field-one-line: msg's ${field} holds one line; nothing landed`);
  return value;
}

/** Every entry the view holds, read once. */
function entriesIn(wiki: ReaderViewWiki): StreamEntry[] {
  const out: StreamEntry[] = [];
  wiki.each((tiddler, title) => { const entry = entryOf(title, tiddler.fields); if (entry !== null) out.push(entry); });
  return out;
}

/**
 * THE ONE KEY'S HASH (msg-papalohe-one-model): the first eight hex of the SHA-256 over (from, caused-by in canonical order, to,
 * the whole words), canonical JSON. The entry's title and the addressee's msg both key by it, so one turn lands one msg.
 */
export function birthHashOf(key: { from: string; causedBy: readonly string[]; to: string | null; words: string }): string {
  return sha256HexBytesSync(canonicalJsonBytes({ from: key.from, "caused-by": canonicalCauses(key.causedBy), to: key.to ?? "", words: key.words })).slice(0, 8);
}

/**
 * THE SUMMONS WORD, READ IN THE VESSEL (msg-papalohe-one-model, one rule in the vessel): every door hands the raw
 * `LARES_SUMMONED` word (`<pet>@<stream address>`) as `summoned`, and this one rule reads it. The pet reads by the pet-name
 * grammar, and the address names a stream of that pet's shrine. Null where the word reads neither. Pure.
 */
export function summonsOf(raw: unknown): { readonly pet: string; readonly address: string | null } | null {
  if (typeof raw !== "string") return null;
  const word = raw.trim();
  const at = word.indexOf("@");
  const pet = at < 0 ? word : word.slice(0, at);
  const address = at < 0 ? null : word.slice(at + 1);
  if (readStream(pet) === null || readStream(pet)!.pet !== pet) return null;
  if (address !== null && (address.includes("@") || streamRefOf(address)?.pet !== pet)) return null;
  return { pet, address };
}

/**
 * THE SUMMONED CALL FILLED (one rule in the vessel): a msg carrying `summoned` writes as the summoned Spirit where it names no
 * stream, and on its own stream it leaves from the summoned stream's address (`from`, the shrine msg's `msg-from`). A value the
 * call names wins, and a word that reads no summons fills nothing.
 */
export function summonedArgs(args: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const { summoned, ...rest } = args;
  const summons = summonsOf(summoned);
  if (summons === null) return rest;
  const stream = textArg(rest, "stream") ?? summons.pet;
  const own = stream === summons.pet;
  return {
    ...rest, stream,
    ...(own && rest["from"] === undefined && summons.address !== null ? { from: summons.address } : {}),
  };
}

/** An entry's has line: who wrote it, to whom, about what, its note as the tagline. */
function entryHas(title: string, fields: Readonly<Record<string, unknown>> | undefined): string {
  const at = (key: string): string => (typeof fields?.[key] === "string" ? String(fields[key]) : "");
  const params = [param("from", at("stream") || at("msg-from")), ...(at("to") ? [param("to", at("to"))] : []), ...(at("about") ? [param("about", at("about"))] : [])];
  return hasLine(title, params, at("note"));
}

/** Every clue the view holds, read once. */
function cluesIn(wiki: ReaderViewWiki): StreamClue[] {
  const out: StreamClue[] = [];
  wiki.each((tiddler, title) => { const clue = clueOf(title, tiddler.fields); if (clue !== null) out.push(clue); });
  return out;
}

/** Every record the view holds, read once. */
function recordsIn(wiki: ReaderViewWiki): Array<readonly [string, Readonly<Record<string, unknown>>]> {
  const out: Array<readonly [string, Readonly<Record<string, unknown>>]> = [];
  wiki.each((tiddler, title) => { out.push([title, tiddler.fields]); });
  return out;
}

/**
 * THE INBOX (`mu=?0`): the letters on the caller's trail that nothing answers, read by the one inbox (`shrine-hearing`). A summoned
 * stream or a person reads its own trail's letters and counts the bare pet's beside them; a bare pet reads the pet's. Beside
 * them stand the open clues.
 */
async function readInbox(opts: TiddlerVerbOptions, args: Readonly<Record<string, unknown>>, ctx: VerbContext): Promise<Record<string, unknown>> {
  const stream = streamOf(args);
  const { recipe, view } = await readerViewOf(opts, args, ctx, "msg");
  const records = recordsIn(view);
  const own = readerOf(textArg(args, "from") ?? "");
  const reader: Reader = own !== null && own.writer === stream ? own : readerOf(stream)!;
  const fieldsOf = (title: string): Readonly<Record<string, unknown>> | undefined => view.getTiddler(title)?.fields;
  const inbox = owedOf(records, reader).map((title) => {
    const fields = fieldsOf(title);
    return { title, has: entryHas(title, fields), from: letterWriter(fields), note: String(fields?.["note"] ?? "") };
  });
  // THE PET'S LETTERS ARE NOBODY'S DEBT: a stream sees how many stand and the filter that lists them.
  const pets = reader.stream !== null && !stream.startsWith(`${PERSON}-`) ? owedOf(records, readerOf(stream)!).length : 0;
  // THE OPEN CLUES, A VIEW AND NEVER A LEDGER: `about` names a title (its pin, where given, left off) and reads every stream's
  // clues on it; absent, the stream's own.
  const entries = entriesIn(view);
  const about = lineOf(args, "about", "about");
  const all = cluesIn(view);
  const byTitle = new Map(all.map((clue) => [clue.entry.title, clue]));
  const open = cluesOf(all, entries, "open", (pointer) => pointerStands(view as unknown as PinWiki, pointer), about === null ? { stream } : { about });
  const clues = open.map((title) => ({ title, has: entryHas(title, view.getTiddler(title)?.fields), about: byTitle.get(title)!.about, ward: byTitle.get(title)!.ward }));
  const words = [inbox.length === 0 ? "the inbox stands empty" : `${inbox.length} unanswered`, ...(clues.length > 0 ? [`${clues.length} open clue${clues.length === 1 ? "" : "s"}`] : [])].join("; ");
  return {
    has: hasLine(shrineOfPet(stream), [param("stream", stream), param("inbox", inbox.length), param("clues", clues.length)], words),
    recipe, stream, reader: reader.stream ?? stream, inbox, total: inbox.length, pets, clues,
  };
}

/** Who wrote a letter: the entry's stream, else the address it left from. */
const letterWriter = (fields: Readonly<Record<string, unknown>> | undefined): string => String(fields?.["stream"] ?? fields?.["msg-from"] ?? "");

/** THE RETRACT (`mu=00`): the caller's own entry leaves while nothing names it. */
async function retract(opts: TiddlerVerbOptions, del: VerbReactor, args: Readonly<Record<string, unknown>>, ctx: VerbContext): Promise<Record<string, unknown>> {
  const stream = streamOf(args);
  const { recipe, view, wiki, visible } = await readerViewOf(opts, args, ctx, "msg");
  const entries = entriesIn(view);
  const title = textArg(args, "title");
  if (title === null) throw new CallRefusal("msg-absent", "a withdrawal names the msg it takes back, by `title`", cureCall("get", { filter: `[all[tiddlers]field:stream[${stream}]has[note]]` }));
  const entry = entries.find((e) => e.title === title);
  if (entry === undefined) throw new CallRefusal("msg-absent", `"${title}" names no entry this view holds`, cureCall("get", { filter: `[all[tiddlers]field:stream[${stream}]has[note]]` }));
  if (entry.stream !== stream) {
    throw new CallRefusal("msg-not-yours", `"${title}" stands in stream ${entry.stream}; a retract withdraws the caller's own entry, and a reply answers another's`, cureCall("msg", { stream, "caused-by": title, note: "<words>" }));
  }
  const answered: string[] = [];
  view.each((tiddler, held) => { if (held !== title && causedByOf(tiddler.fields).includes(title)) answered.push(held); });
  if (answered.length > 0) {
    throw new CallRefusal("msg-answered", `${answered.length} record${answered.length === 1 ? "" : "s"} name${answered.length === 1 ? "s" : ""} "${title}" in caused-by (${answered.slice(0, 3).join(", ")}), so it stands in the history; a reply corrects it`, cureCall("msg", { stream, "caused-by": title, note: "<the correction>" }));
  }
  let withheld = 0;
  wiki.each((tiddler, held) => { if (held !== title && !visible(held) && causedByOf(tiddler.fields).includes(title)) withheld++; });
  // THIS COPY LEAVES, AND NOTHING GETS HIDDEN.
  // A wiki that stacks a layer this face has not read refuses a delete with no way named; the second ask names `reveal`.
  let receipt = await del({ ...containerOf(args), title }, ctx);
  if (receipt["decision"] === "refused" && receipt["refusal"] === "delete-mode-needed") receipt = await del({ ...containerOf(args), title, mode: "reveal" }, ctx);
  const decision = receipt["decision"] === "removed" ? "retracted" : receipt["decision"];
  return {
    ...receipt,
    has: hasLine(title, [param("stream", stream), param("decision", String(decision)), param("withheld", withheld)], "a msg withdrawn before any reply named it"),
    recipe, stream, title, decision, withheld,
  };
}

/** THE LANDING: one tiddler through the put law; a dry carry lands nothing. */
async function land(opts: TiddlerVerbOptions, put: VerbReactor, args: Readonly<Record<string, unknown>>, ctx: VerbContext): Promise<Record<string, unknown>> {
  const stream = streamOf(args);
  // A MSG CARRIES WHOLE WORDS (msg-carries-whole-words): the words land multi-line and uncapped in the entry's text wherever they
  // run past one log line, and `note` holds the one line a log reads. No length refuses a msg; only words absent do.
  const given = typeof args["note"] === "string" ? args["note"].trim() : "";
  if (given === "") throw new CallRefusal("note-needed", "a msg lands words in its note", cureCall("msg", { stream, note: "<words>" }));
  const note = noteLineOf(given);
  const whole = note === given ? null : given;
  // A SESSION ANSWERS TO THE NAME ITS TITLE WEARS (lar:///ha.ka.ba/kina/a-house-letter-shows-no-hearer): the entry keeps the stream's address.
  const said = ctx.messageLeave?.to ?? textArg(args, "to"), session = said === null ? null : readSessionName(said);
  const to = session === null ? said : `${shrineOfPet(session.pet)}/${session.bearing}`;
  if (to !== null && !isAddress(to)) {
    throw new CallRefusal("to-malformed", `"${to}" reads no address: to names a Spirit by its pet (lares-alpha; ${PET_NAME_LAW}), a place by its lar: address (lar://<space>/<root>/…, <realm>:lar://<space>/…, or lar:///<root>/… here) or a repository's branch (github.com/<owner>/<repo>@<branch>)`, cureCall("msg", { stream, to: "<pet>", note }));
  }
  let about = lineOf(args, "about", "about");
  // CAUSED-BY, THE ONE BACKWARD EDGE (msg-papalohe-one-model): what this msg answers, one cause or a braid's several, as a TW5
  // list in canonical order, so a braid keys by its causes and never by the order a hand named them.
  let causedBy = canonicalCauses(listArg(args["causedBy"]));
  const sender = senderOf(args, stream);
  const localFrom = sender ?? shrineOfPet(stream);
  const homeAddress = (ref: string): string => `${ctx.messageLeave!.fromRealm}:lar://${ctx.messageLeave!.fromWiki === "default" ? "" : ctx.messageLeave!.fromWiki}/${ref.slice("lar:///".length)}`;
  const from = ctx.messageLeave?.fromRealm && localFrom.startsWith("lar:///") && stream !== PERSON ? homeAddress(localFrom) : localFrom;
  const { recipe, wiki } = await readerViewOf(opts, args, ctx, "msg");
  // A pointer to a record in the sender's wiki must still name that wiki from the receiving face.
  if (ctx.messageLeave?.fromRealm) {
    const qualify = (ref: string): string => {
      const title = ref.replace(/@(?:heads:|sha256-).*$/, "");
      return title.startsWith("lar:///") && wiki.getTiddler(title) ? homeAddress(ref) : ref;
    };
    causedBy = canonicalCauses(causedBy.map(qualify));
    if (about !== null) about = qualify(about);
  }
  // THE ISLAND BOOK READS `to` IN THE VESSEL: a place on another island crosses only where this wiki's own label records bind its
  // word to a space; a word they bind none to refuses before any entry lands, rather than landing an `unreached` drop.
  const target = to === null ? null : msgTargetOf(to);
  const place = target === null ? null : msgLandingOf(target).place;
  if (place !== null && islandBookOfRecords(wiki.filterTiddlers(ISLAND_LABELS_FILTER).map((t) => wiki.getTiddler(t)?.fields ?? {})).spaceOf(place) === null) {
    throw new CallRefusal("address-out-of-reach", `to=${to} names the island ${place}, and this wiki's island book binds no space to it; name an island the book binds (its labels rest at ${ISLAND_LABEL_PREFIX}…), or a Spirit by its pet`, cureCall("msg", { stream, to: "<pet>", note }));
  }
  // THE ONE KEY (msg-papalohe-one-model): (from, caused-by in canonical order, to, the whole words). A sprite's rerun writes the
  // same words and meets the entry standing; a mind's follow-up writes new words and lands a new msg.
  // THE SAME WORDS BESIDE ANOTHER PASSAGE make another msg, so the passage keys with the words.
  const passage = PASSAGE.flatMap(([arg, field]) => (typeof args[arg] === "string" && args[arg] !== "" ? [[field, args[arg]] as const] : []));
  const h8 = birthHashOf({ from, causedBy, to, words: passage.length === 0 ? given : JSON.stringify([given, ...passage]) });
  const entryTitle = entryTitleOf(stream, h8, slugOf(textArg(args, "slug") ?? note));
  const local = target !== null && place === null;
  const title = local ? shrineMsgTitle(to!, from, entryTitle) : entryTitle;
  // THE WRITER STAMPS ITS ENTRY: `created` and `modified` annotate when the entry landed (a later rite, o-takiage's burn day,
  // reads its day off the entry), and decide nothing: the title rides the key alone, and `caused-by` says what answers what.
  const stamp = stringifyDate(new Date());
  const fields: Record<string, string> = { stream, note, created: stamp, modified: stamp, ...(whole === null ? {} : { text: whole }) };
  if (local) Object.assign(fields, { text: given, "msg-to": target!, "msg-from": from, listenable: "msg", subscribable: "hear" });
  if (causedBy.length > 0) fields[CAUSED_BY] = stringifyList(causedBy);
  if (to !== null) fields["to"] = to;
  if (sender !== null) fields["from"] = from;
  if (about !== null) fields["about"] = about;
  Object.assign(fields, Object.fromEntries(passage));
  for (const [arg, field] of PANEL) { const value = lineOf(args, arg, field); if (value !== null) fields[field] = value; }
  const container = containerOf(args);
  const dry = typeof args["dry"] === "string" ? args["dry"] : null;
  const answer = (receipt: Record<string, unknown>, extra: Record<string, unknown> = {}): Record<string, unknown> => ({
    ...receipt,
    has: hasLine(title, [param("stream", stream), ...(to !== null ? [param("to", to)] : []), param("h8", h8)], note),
    recipe, stream, title, ...extra,
  });
  if (dry !== null) return answer(await put({ ...container, title, fields, create: true, dry }, ctx));
  if (ctx.messageLeave) {
    const addressed = ctx.messageLeave.address(title);
    return answer(await ctx.messageLeave.send({ title, fields, create: true }), { title: addressed, delivers: addressed });
  }
  const landed = await put({ ...container, title, fields, create: true }, ctx);
  const stands = String(landed["decision"] ?? "") === "put";
  // The local title uses the same virtual entry key the wire used. A crossing still rides the wire pass.
  const delivers = stands && target !== null ? (local ? title : shrineMsgTitle(to!, from, title)) : null;
  return answer(landed, { ...(delivers === null ? {} : { delivers }), ...(delivers === null || place === null ? {} : { place }) });
}

/** The msg door over one wiki's engine: inbox, retract, or a landing, as the call's depth names it. */
export function makeMsgReactor(opts: TiddlerVerbOptions): VerbReactor {
  const put = makeTiddlerPutReactor(opts);
  const del = makeTiddlerDeleteReactor(opts);
  return async (given, ctx) => {
    const args = spokenBy(summonedArgs(given), ctx);
    if (args["read"] === "inbox") return readInbox(opts, args, ctx);
    if (args["retract"] === true) return retract(opts, del, args, ctx);
    return land(opts, put, args, ctx);
  };
}

/**
 * THE MSG DOOR'S SEAT IN THE CALL REGISTRY: `lar:///engine.msg.lands` answers through the daemon verb `msg`. The depth folds into
 * the reactor's args: `?` reads the inbox, `0` retracts, a dry carry (`_`, `_?`, `_!`) walks the landing dry. Any other carry a
 * layer above tables refuses `mu-cell-empty` and names the plain call, so a depth never lands as a write.
 */
export const MSG_CALL_SEATS: Readonly<Record<string, CallSeat>> = Object.freeze({
  [MSG_ADDRESS]: {
    verb: "msg",
    dry: true,
    rests: restsWhereAddressed,
    fold: ({ mu, ...rest }) => {
      if (typeof mu !== "string") return rest;
      const depth = dryDepthOf(mu);
      if (depth !== null) return { ...rest, dry: depth };
      if (mu === "?0") return { ...rest, read: "inbox" };
      if (mu === "00") return { ...rest, retract: true };
      const stream = typeof rest["stream"] === "string" ? { stream: rest["stream"] } : {};
      throw new CallRefusal("mu-cell-empty", `the msg door answers ?0 (the inbox), 00 (a retract) and the dry depths, and ${mu} (${muWordsOf(mu)}) names none, so it lands nothing`, cureCall("msg", stream));
    },
  },

});
