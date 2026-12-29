/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/deserializer
type: application/javascript
module-type: tiddlerdeserializer
\*/
/**
 * deserializer — TW5 causal-island boundary module for text/memetic-wikitext+tiddlywiki.
 *
 * Heleuma ba: this TS source compiles to an CJS plugin tiddler at
 * lar:///ha.ka.ba/lararium/tw5/modules/deserializer
 * (module-type: tiddlerdeserializer, key: text/memetic-wikitext+tiddlywiki).
 *
 * Parsing MUST happen inside the TW5 VM on live clients (FFZ invariant).
 * This file is the causal-island boundary: text/memetic-wikitext+tiddlywiki enters,
 * TiddlerFields[] (parent + ahu-slot children) leave.
 * Non-TW5 adaptation stops at this shore; decomposition law begins here.
 *
 * Isomorphic: no TW5 dep.
 *
 * Incoming (disk → wiki):
 *   memeticWikitextDeserializer — TW5 tiddlerdeserializer contract.
 *   One carrier per text: one fence mask, one heading, one span reader (`readFrame`) — a stream of
 *   carriers belongs to the SYN-framed profile, never to this one.
 *   Parent text model: ahu definition blocks → kahea references (children authoritative).
 *
 * Outgoing (wiki → disk):
 *   expandMemeRefs — published on the face as `$tw.lares.meme.recompose` by the
 *   meme-face startup module (island law: if it CAN happen in the TW5 Wiki VM
 *   causal island, it MUST happen there). Inverts the incoming transform: reads
 *   child bodies, reconstructs the whole definition-form carrier.
 */

import { carriageUri, familyParentOf, partOwnerOf, rootAddressOf, type CarriagePart, type FamilyReference } from "@lararium/mesh/family";
import {
  carrierHeadLinePattern,
  carrierHeadPattern,
  fencedSpans,
  inMask,
  maskedExec,
  maskedExecAll,
  META_FENCE_RE,
  PLAIN_OPEN_RE,
  frameHex,
  readFrame,
  frameCarrier,
  stampCarrier,
  frameShape,
  verdictOf,
  type FrameRead,
  type FrameHeadSpec,
} from "@lararium/memetic-frame";
import { metaTomlKey, renderMetaTomlLine } from "./meme-normalize.js";
import { lendHostGlobals } from "./host-globals-lend.js";
import {
  findTopLevelAhuBlocks,
  scanAhu,
  type AhuBlock,
  type AhuScan,
  KAHEA_REF_RE,
  ownCalls,
  callsWhole,
} from "./meme-ast/ahu-scan.js";

// ── THE CODE SETS COME FROM THE DECLARATION (marks.ts) ──────────────────────────────────────────────
// The heading is the one head reader's (`carrierHeadPattern`); the STX/ETX/EOT division the one span
// reader's (`readFrame`). What stays here reads the head's NAMED code binding.
/** The SOH variant a head names through its `code=` binding, captured. */
const SOH_CODE_PARAM_RE = new RegExp(`^<<\\^[^>\\n]*?\\bcode=\\s*\`&#x(${frameHex("SOH")});\``);
import { parseTaploFields } from "./toml-ast.js";
import { CARRIER_TYPE, CARRIER_TYPES, isCarrierType } from "@lararium/mesh/carrier-type";
import { HANDLE_ONLY_FIELDS } from "@lararium/mesh/content-handle";
import { formOf, parseDate, parseTitleList, stringifyDate } from "@lararium/mesh/field-form";

import { getGrammar, resetGrammar } from "./grammar-cache.js";
export type { GrammarRules } from "./meme-ast/types.js";
export { getGrammar, resetGrammar };

export interface TiddlerFields {
  title?: string;
  text?: string;
  tags?: string | string[];
  type?: string;
  created?: string;
  modified?: string;
  creator?: string;
  modifier?: string;
  revision?: string;
  list?: string | string[];
  [field: string]: string | string[] | undefined;
}

// ---------------------------------------------------------------------------
// memeticWikitextDeserializer — the TW5 module export
//
// TW5 registers tiddlerdeserializer modules keyed by content-type.
// The compiled CJS exports: exports["<type>"] = this function, once per spelling. TW5 keys deserializer
// modules by type string, so a carrier stored under the unsuffixed name needs its own export or the
// file reads as plain text and yields no records at all.
// ---------------------------------------------------------------------------

export function memeticWikitextDeserializer(
  text:   string,
  fields: Record<string, unknown>,
): TiddlerFields[] {
  return deserializeCarrier(text, fields).records;
}

/** A carrier read at the shore: its records, and the floor the read laid (null where nothing fenced). */
export interface CarrierReading {
  readonly records: TiddlerFields[];
  readonly floor: QuoteblockFloor | null;
  /** The bytes the records were split from: folded once (BOM, CRLF), and fenced where the floor stood. */
  readonly text: string;
  /** The carrier as the span reader divides it — its division and its ahu scan; null for an empty text.
   *  A torn frame's records hold verbatim, but its reading still stands for the carrier check. */
  readonly read: CarrierRead | null;
  /** What the carrier wrote between end-of-text and end-of-transmission; "" where no heading or slot stands. */
  readonly slotText: string;
}

/** The deserializer with its floor in hand — for a reader (the three-way gate) that grades the fence too. */
export function deserializeCarrier(
  text:   string,
  fields: Record<string, unknown>,
): CarrierReading {
  // A plain server's sandbox lends no TextEncoder; the hashing below needs one whichever path reached
  // here, startup module or not.
  lendHostGlobals(globalThis, typeof process === "undefined" ? undefined : process);
  // Carrier-bytes law (memetic-wikitext-framing #carrier-bytes): carriers rest as UTF-8, LF, no BOM.
  // A TOLERANT READ, documented: a platform wrote a BOM or CRLF, not an author, so the boundary folds
  // them once, here, and every stratum downstream sees one byte law. The gradient names them and
  // `lares meme normalize` writes the canonical bytes back — the tolerance is never the rest state.
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  if (text.includes("\r")) text = text.replace(/\r\n?/g, "\n");
  const baseUri = String(fields?.["title"] ?? "");
  // THE FRAME READS FIRST, AND THE QUOTEBLOCK FLOOR SITS RIGHT BEHIND IT (`ahu.mem#/quoteblock-floor`).
  // Every door that reads a carrier — the bag doors, the three-way gate, and TW5's own import, drop,
  // paste and boot-folder load through this registered deserializer — reads the same fence, because the
  // fence is laid here. TW5's contract is synchronous fields-out with no refuse channel, so a torn frame
  // holds verbatim as ONE flagged record (a gate above refuses it on its own grade), and a fence carries
  // a field that names it on the record the operator reviews.
  // The SHAPE is all a decomposing carrier needs; the digest answers only whether a fence must re-stamp
  // a check that matched the arriving body, so it runs where a fence lands and nowhere else.
  const shape = frameShape(text);
  let stream = readStream(text);
  // The carrier is divided and its ahu stack scanned ONCE; the floor, the split and the carrier check
  // read that one reading. A torn frame splits no records — they hold verbatim — but its reading still
  // stands as the evidence a check names (a close swallowed by a fence, content stranded past ETX).
  let read = readCarrier(carrierOf(stream, baseUri, text));
  if (shape.kind === "torn") {
    const held = heldTorn(baseUri, text, fields);
    return { records: [held], floor: null, text, read, slotText: stream.slotText };
  }
  const arrived = text;
  const floor = shape.kind === "bare"
    ? null
    : layFloor(baseUri, text, read, () => { const k = verdictOf(arrived, shape).kind; return k === "match" || k === "head-unbound"; });
  if (floor) {
    text = floor.text;
    stream = readStream(text);
    read = readCarrier(carrierOf(stream, baseUri, text));
  }
  if (!read) return { records: [], floor, text, read, slotText: "" };
  const tiddlers = safeSplitMeme(read, asStringFields(fields));
  const { carrier, prologue, postamble, slotText } = stream;
  // The file-level carriage — the prologue above the head and the bytes past the frame — rides as ONE
  // record each under the carrier, never a copy per tiddler (a copy on every record of a carrier once
  // put 4,015 copies of one string in the corpus).
  const carriage: TiddlerFields[] = [];
  if (carrier) {
    const root = String(tiddlers[0]!["title"]);
    if (prologue.length > 0) carriage.push(...carriageRecord(root, "prologue", prologue));
    // The head names its namespace and its code by NAMED params, the one spelling a head is read in;
    // the frame verdict's tear stays unread here. A page under the Kapu head (&#x0011;)
    // says so in a plain field of its own, `kapu`, and the head follows from that field.
    const namespace = (/^<<\^[^>\n]*?\bnamespace=`([^`]*)`/.exec(carrier.text)?.[1] ?? "").trim();
    if (namespace.length > 0) for (const t of tiddlers) t["namespace"] = namespace;
    if (SOH_CODE_PARAM_RE.exec(carrier.text)?.[1] === "0011") tiddlers[0]!["kapu"] = "true";
    // WHAT MAY STAND BETWEEN ETX AND EOT — nothing. ETX ends the text and carries its own check in its
    // `bcc` slot (@lararium/memetic-frame check.ts holds the why). Content after ETX is the carrier
    // check's to refuse (`carrier-check.ts`), and a retired trailer check there tears the frame; this
    // reader stamps no reading onto a record, and an arriving check needs no record — the emitter mints
    // one over every framed body.
    if (postamble.trim().length > 0 || slotText.trim().length > 0) {
      carriage.push(...carriageRecord(root, "postamble", postamble));
    }
  }
  const result = [...tiddlers, ...carriage];
  return { records: result, floor, text, read, slotText: stream.slotText };
}

// ---------------------------------------------------------------------------
// THE QUOTEBLOCK FLOOR, whole-chunk grain — a pure, idempotent text transform
// ---------------------------------------------------------------------------

/** The quoteblock floor's code — on the diagnostics channel, and on the alert rail it surfaces on. */
export const QUOTEBLOCKED_CODE = "quoteblocked";

/** Every fault that tears a text's frame, joined; null where the frame reads. A held record keeps its bytes, so any reader may ask again. */
export function tearIn(text: string): string | null {
  const shape = frameShape(text);
  return shape.kind === "torn" ? shape.faults.map((fault) => fault.message).join("; ") : null;
}

/** The faults that keep a page whole: its frame's tears, or section marks no split can honour. Null where the page cuts clean. */
export function uncuttable(text: string): string | null {
  return tearIn(text) ?? ([...new Set(scanAhu(text).faults.map((f) => `${f.code} ${f.slot}`.trim()))].join(", ") || null);
}

/** The faults a whole-page fence holds, read back through the fence; null for a text the floor never fenced. */
export function fencedFaults(uri: string, text: string): string | null {
  const fence = /^(`{3,})text\n([\s\S]*)\n\1\s*$/.exec(text.trimStart());
  return fence ? quoteblockFloor(uri, fence[2]!, false)?.message ?? null : null;
}

/** The type bytes are held under when no frame reads them as a meme: the bytes, unread. */
export const BARE_DATA_TYPE = "text/plain";

/**
 * A torn frame, held: ONE record carrying the bytes verbatim — no meta lifted, no slot split, the frame's
 * faults on the record. Division would mean choosing where the text ends, and no reader chooses in
 * silence; a gate above refuses the carrier on the frame's own grade.
 */
function heldTorn(uri: string, text: string, fields: Record<string, unknown>): TiddlerFields {
  return { ...asStringFields(fields), title: uri, type: BARE_DATA_TYPE, text };
}

/**
 * Fence a body as a quoteblock the frame mask recognises — a backtick run strictly longer than any run
 * already inside the body (so the body can never read as the fence's own closer), with an info string
 * so the fenced body reads as deliberately quoted rather than an accidental code sample. Every sigil
 * inside goes inert (fence-mask) until the operator unwraps it. Both grains of the floor fence through
 * this one function: the whole chunk here, one ahu body where a caller asks it.
 */
export function quoteblockFence(body: string): string {
  let maxRun = 0;
  for (const run of body.match(/`+/g) ?? []) maxRun = Math.max(maxRun, run.length);
  const fence = "`".repeat(Math.max(3, maxRun + 1));
  return `${fence}text\n${body}\n${fence}`;
}

/** What the floor laid: the fenced text, the carrier root it fenced, and its account of why. */
export interface QuoteblockFloor {
  readonly text: string;
  /** The carrier root the fence stands under. */
  readonly root: string;
  readonly message: string;
}

/**
 * THE QUOTEBLOCK FLOOR, whole-chunk grain (`ahu.mem#/quoteblock-floor`). Runs the family split's own
 * reader — the machine `ahu-scan` stack, under the fence mask, never the grammar — over the carrier's
 * framed body. Where that decomposition leaves an ERROR (`ahu-orphan-close`: a closer that closes
 * nothing), a MISSING (`ahu-unbalanced-open`: an opener whose closer never arrives) or a slot declared twice (`ahu-repeated-slot`), the carrier's
 * WHOLE body (everything after its root meta, up to ETX) fences as one quoteblock: no family stands yet
 * to hold a sound remainder, so the carrier is the only grain. The frame, the head and the root meta
 * stay outside the fence, so the record keeps its address and fields; `restamp` re-stamps a check that
 * matched the arriving body over the fenced one.
 *
 * Pure and idempotent: a fenced body masks every sigil it holds, so a second pass finds no fault and
 * answers null. Null as well when the carrier decomposes. The caller reads the frame first — a torn
 * frame never reaches this read, because a fence over a tear would hide it inside a span that reads
 * sound. Vocabulary never reaches it either: a dialect edit can change how a meme reads, never whether
 * it fences.
 */
export function quoteblockFloor(uri: string, text: string, restamp: boolean): QuoteblockFloor | null {
  // The deserializer's tolerant read, folded once here too, so the offsets below index the bytes it reads.
  let folded = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  if (folded.includes("\r")) folded = folded.replace(/\r\n?/g, "\n");
  return layFloor(uri, folded, readCarrier(carrierText(folded, uri)), () => restamp);
}

/** The floor over a folded text and the carrier already read from it. `restamp` is asked only once a fence lands. */
function layFloor(uri: string, folded: string, read: CarrierRead | null, restamp: () => boolean): QuoteblockFloor | null {
  if (!read) return null;
  const { division, scan } = read;
  if (scan.faults.length === 0 || division.body === "") return null;
  const at = folded.indexOf(read.text);
  if (at < 0) return null;
  // The body opens after STX (or after the head, where no STX stands) and past the root meta.
  const headLength = read.text.length - division.noSoh.length;
  const opens = headLength + (division.frame.stx ? division.frame.stx.end : 0);
  const bodyAt = read.text.indexOf(division.body, opens);
  if (bodyAt < 0) return null;
  const cut = at + bodyAt;
  const joined = folded.slice(0, cut) + quoteblockFence(division.body) + folded.slice(cut + division.body.length);
  const named = [...new Set(scan.faults.map((f) => `${f.code} ${f.slot}`.trim()))];
  return {
    text: restamp() ? stampCarrier(joined) : joined,
    root: read.uri,
    message: `${uri}: the family split cannot decompose this carrier (${named.join(", ")}) — the whole ` +
      `chunk is fenced as one quoteblock, inert until the operator unwraps it`,
  };
}

/**
 * A text, read once as the ONE carrier it carries (memetic-wikitext-framing #/frame-security: this frame
 * frames records — a carrier travels whole, and a stream of carriers belongs to the SYN-framed profile):
 * the carrier's own bytes, and the file-level carriage around them.
 */
interface StreamReading {
  /** The heading through the mark that closes it, with the address the heading names; null with no heading. */
  readonly carrier: CarrierText | null;
  /** The bytes above the heading, the declaration excepted — the frame owns the declaration. */
  readonly prologue: string;
  /** The bytes past the release (past ETX, where no release stands). */
  readonly postamble: string;
  /** What the carrier wrote between end-of-text and end-of-transmission. */
  readonly slotText: string;
}

function readStream(text: string): StreamReading {
  // ONE MASK, ONE HEADING, ONE SPAN READER. The live heading opens the carrier; the span reader
  // (`readFrame`, the reader the block check and the gradient divide by) closes it — at the first live
  // ETX after the first live STX, or at the release where no text frame stands. No ahu sigil, quoted
  // mark, or mark spelled outside the control head moves the close. A second heading is the frame
  // verdict's tear (`second-soh`) and never reaches a division.
  const spans = fencedSpans(text);
  const head = maskedExec(text, carrierHeadPattern("g"), spans);
  if (!head) return { carrier: null, prologue: "", postamble: "", slotText: "" };
  const from = head.index;
  const frame = readFrame(text.slice(from), spans
    .filter((sp) => sp.end > from)
    .map((sp) => ({ ...sp, start: Math.max(0, sp.start - from), end: sp.end - from })));
  const close = frame.etx ?? frame.eot;
  const carrierEnd = from + (close ? close.end : text.length - from);
  // ETX AND EOT ARE DIFFERENT GLYPHS AND STAY APART. The slot between them carries the block check and
  // nothing else; content stranded there stays legible to the carrier check instead of vanishing in the
  // render.
  const release = frame.etx && frame.eot ? frame.eot : null;
  const slotText = release ? text.slice(from + frame.etx!.end, from + release.index) : "";
  // Past the release there stands only the frame's own trailing newline; the postamble reads to the end.
  const frameEnd = release ? from + release.end : carrierEnd;
  // THE FRAME OWNS THE DECLARATION; `prologue` carries bytes beyond it, once, on the carrier.
  const prologue = text.slice(0, from).replace(/^<<!DOCTYPE[^>\n]*>>\n?\n?/m, "");
  return {
    carrier: { uri: head[1] ?? "", text: text.slice(from, carrierEnd) },
    prologue,
    postamble: frameEnd < text.length ? text.slice(frameEnd) : "",
    slotText,
  };
}

/** One carrier of a text: the address it names and the bytes the records are split from. */
export interface CarrierText {
  readonly uri:  string;
  readonly text: string;
}

/**
 * The carrier a text carries, as the deserializer divides it — or the whole text under `baseUri` where
 * no heading stands; null for a text holding nothing. The carrier check reads the same division the
 * records were split from.
 */
export function carrierText(text: string, baseUri: string): CarrierText | null {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  if (text.includes("\r")) text = text.replace(/\r\n?/g, "\n");
  return carrierOf(readStream(text), baseUri, text);
}

/** The carrier one reading divides a (folded) text into. */
function carrierOf(stream: StreamReading, baseUri: string, text: string): CarrierText | null {
  if (stream.carrier) return { uri: stream.carrier.uri || baseUri, text: stream.carrier.text };
  return text.trim() ? { uri: baseUri, text } : null;
}

/** One carrier, read once: its address and bytes, their division, and the ahu scan of the body. */
export interface CarrierRead extends CarrierText {
  readonly division: CarrierDivision;
  readonly scan: AhuScan;
}

/** Divide the carrier and scan its body's ahu stack — the one reading the floor and the split share. */
function readCarrier(carrier: CarrierText | null): CarrierRead | null {
  if (!carrier) return null;
  const division = divideCarrier(carrier.text);
  return { ...carrier, division, scan: scanAhu(division.body) };
}

// ---------------------------------------------------------------------------
// safeSplitMeme — LOSS-LESS split (Goal B).
//
// A split failure NEVER truncates — it falls back to the verbatim whole, flagged (drop-honesty): one
// un-split tiddler holding every byte beats a silent truncation. AI-session turns arrive bare (no
// carrier sigils) and ride this via the no-SOH fallback — they split clean (no ahu → verbatim parent)
// or, if malformed, degrade legibly.
// ---------------------------------------------------------------------------

function safeSplitMeme(read: CarrierRead, fields: TiddlerFields): TiddlerFields[] {
  const { uri, text } = read;
  try {
    return splitMemeToTiddlers(uri, read, fields);
  } catch (err) {
    console.warn(`[memetic-deserializer] split failed for ${uri} — verbatim fallback (drop-honesty): ${err instanceof Error ? err.message : String(err)}`);
    return [{ ...fields, title: uri, text } as TiddlerFields];
  }
}

// ---------------------------------------------------------------------------
// splitMemeToTiddlers — parse one meme (SOH→ETX span) into parent + children.
//
// `read` = the carrier the span reader divided: heading line → ETX inclusive.
// On exit: parent.text = body proper only (SOH/meta/STX/ETX stripped).
// Child tiddlers: one per non-control ahu slot; text = slot body proper.
// ---------------------------------------------------------------------------

// The head line, stripped at ingest. Control sigils live on ONE line by law — the shore's line pattern
// never crosses one (a greedy multi-line match swallows from a quoted `<<~` mention down to the real
// closer).
const SOH_LINE_RE = carrierHeadLinePattern();

function stripLeadingNewlines(text: string): string {
  return text.replace(/^\n+/, "");
}

function stripEdgeNewlines(text: string): string {
  return text.replace(/^\n+|\n+$/g, "");
}

/** A meta fence as the reader found it: its TOML and where the fence stands. */
export interface MetaFence {
  readonly content: string;
  readonly start:   number;
  readonly end:     number;
}

/**
 * One carrier's text, divided — the frame, the bytes between the head and STX, the root meta, the
 * body. The records split from this division, and the carrier check reads the same one, so a check
 * never judges bytes the records were not built from.
 */
export interface CarrierDivision {
  /** The carrier text with its head line stripped. */
  readonly noSoh: string;
  /** The one span reader's division of `noSoh`. */
  readonly frame: FrameRead;
  /** The bytes between the head and STX, verbatim — carried, never read for fields. */
  readonly headerText: string;
  /** The root meta fence: the first construct of the body. */
  readonly bodyMeta: MetaFence | null;
  /** The authored body after its root meta, edge-trimmed — what the records split from. */
  readonly body: string;
}

export function divideCarrier(text: string): CarrierDivision {
  // Fence-mask law: a QUOTED control sigil (in a code fence or inline code) never frames the carrier —
  // before the mask, a fenced ETX mention truncated everything after it (real corpus loss).
  const noSoh = text.replace(SOH_LINE_RE, "");   // anchored at 0 — never fenced
  // THE ONE SPAN READER DIVIDES THE CARRIER (`readFrame`): the first live STX opens the text, the first
  // live ETX after it closes it, and a quoted mark — a teaching example in a fence — frames nothing.
  // The same rule the block check verifies by, so the body this split reads is the body the check
  // covers, byte for byte.
  //
  // A carrier that frames no body still closes its transmission, so where no ETX stands the body ends
  // at the release — otherwise the author's own close rides inside the body and the projection mints
  // a second one below it. The newline ahead of a closing mark is the frame's padding, never body.
  const frame = readFrame(noSoh);
  const closeMark = frame.etx ?? frame.eot;
  const closeAt = closeMark ? closeMark.index - (noSoh[closeMark.index - 1] === "\n" ? 1 : 0) : -1;
  const stripped = closeMark ? noSoh.slice(0, closeAt) : noSoh;
  // The STX the reader found, with the newline the frame pads it with — or none, where the text has no
  // bound (or the only STX stands past the close, which bounds nothing).
  const stx = frame.stx && frame.stx.index < stripped.length ? frame.stx : null;
  // ONE MODEL FOR EVERY CARRIER: routing outside, authored document inside. The bytes between the head
  // and STX ride VERBATIM as carriage, and no field is read from them — root metadata opens the BODY,
  // and a meta fence standing above STX is the frame verdict's fault (`meta-before-stx`), never a block
  // this reader recovers. NO STX MEANS ALL BODY: a carrier that supplies identity without framing has
  // left its document boundary short, rather than declared a second document kind.
  const headerText = stx ? stripped.slice(0, stx.index) : "";
  const bodyRegion = stripLeadingNewlines(stx
    ? stripped.slice(stx.end + (noSoh[stx.end] === "\n" ? 1 : 0))
    : stripped);
  // THE FENCE MUST OPEN THE BODY TO COUNT, because every OTHER meta block belongs to the ahu tiddler it
  // sits in. A slot’s fence carries its local metadata and `extractSlotStructure` projects it onto the
  // child record. One positional law holds: the opening root fence names the carrier, each later local
  // fence names its slot, and neither reaches into the other. Whitespace is spacing, never content.
  const candidate = findMetaFence(bodyRegion, false);
  const bodyMeta = candidate && bodyRegion.slice(0, candidate.start).trim() === "" ? candidate : null;
  const body = stripEdgeNewlines(bodyMeta ? stripLeadingNewlines(bodyRegion.slice(bodyMeta.end)) : bodyRegion);
  return { noSoh, frame, headerText, bodyMeta, body };
}

function splitMemeToTiddlers(
  uri:        string,
  read:       CarrierRead,
  baseFields: TiddlerFields,
): TiddlerFields[] {
  const { headerText, bodyMeta, body } = read.division;
  const rootFields = bodyMeta ? fieldifyToml(bodyMeta.content) : {};
  // A CARRIER IS A ROOT: every door refuses a fragment-carrying address before a split runs, so the
  // carrier's own URI is the root its slots compose under.
  const { children, rewrittenText } = splitRecursive(uri, body, read.scan.blocks);

  const parent: TiddlerFields = {
    ...baseFields,
    ...rootFields,
    title: uri,
    type:  rootFields.type ?? CARRIER_TYPE,
    text:  stripEdgeNewlines(rewrittenText),
  };
  // Spacing between the head and STX is the frame's padding; anything more rides as carriage.
  return [wholeCalls(parent), ...children.map(wholeCalls), ...carriageRecord(uri, "header-text", headerText.trim() === "" ? "" : headerText)];
}

/** A record's own calls in full: a file writes `#/slot`, memory holds the address (`callsWhole`). */
const wholeCalls = (record: TiddlerFields): TiddlerFields => {
  const text = record["text"];
  const whole = typeof text === "string" ? callsWhole(String(record["title"]), text) : text;
  return whole === text ? record : { ...record, text: whole as string };
};

// ---------------------------------------------------------------------------
// splitRecursive — full-depth ahu walk producing a flat tiddler set.
//
// Each ahu sigil at every depth becomes its own tiddler. The bag stays flat;
// the URI fragment-path (`#/parent/child/grandchild`) carries the hierarchy.
// A section's title and the call above it name its parent; no field repeats them.
// The text returned for each tiddler has its own ahu blocks rewritten to
// `<<~ kahea ahu #slot>>` references; child tiddlers hold the body bytes
// authoritatively.
//
// LAW: THE DECOMPOSER IS MACHINE, AND VOCABULARY NEVER DECOMPOSES. The split
// composes from `findTopLevelAhuBlocks` alone — engine-fixed regexes under the
// fence mask. It reads no `SharktoothSigil` tiddler and never calls
// `getGrammar`, so `splitRecursive`, `splitBodyTiddler` and the carrier
// deserializer cut the same records whatever dialect the wiki holds. Weld:
// `tests/decomposer-machine-weld.test.ts`.
// ---------------------------------------------------------------------------

function splitRecursive(
  rootUri:          string,
  text:             string,
  blocks:           readonly AhuBlock[],  // `text`'s top-level blocks — the carrier's own scan at the root
): { children: TiddlerFields[]; rewrittenText: string } {
  const allChildren: TiddlerFields[] = [];
  let cursor = 0;
  let rewritten = "";
  for (const block of blocks) {
    rewritten += text.slice(cursor, block.openStart);
    // READ relation (never MINT): an authored nested open already carries its WHOLE path from the
    // carrier root by canon — `block.slot` is taken verbatim, never composed.
    // A relative or parent-colliding open is the CHECK layer's fault to name
    // (`nested-slot-outside-parent`), not this reader's to tolerate or repair.
    const childUri      = rootUri + block.slot;
    // ONE SLOT, ONE ADDRESS. The scanner admits the rooted spelling only; the record and its call
    // carry that same spelling, so a reader needs no compatibility normalization.
    const slot          = block.slot;
    const bodyText      = text.slice(block.bodyStart, block.bodyEnd);
    const inner         = splitRecursive(rootUri, bodyText, findTopLevelAhuBlocks(bodyText));
    const childStructure = extractSlotStructure(inner.rewrittenText);

    const childUriPath  = childUri.startsWith("lar:///") ? childUri.slice(7) : childUri;
    // Record hygiene: no record carries a `file-path`, root or child — residency rides the envelope.

    allChildren.push({
      // Default carrier type; a child slot's OWN declared meta `type` (e.g. text/markdown) rides in
      // childStructure.fields and OVERRIDES this default via the spread — a typed child keeps its
      // type instead of losing it to the memetic-wikitext hardcode. (The parent carrier stays
      // memetic by construction — this deserializer runs because the carrier IS memetic.)
      type:              CARRIER_TYPE,
      ...childStructure.fields,
      title:             childUri,
      text:              childStructure.text,
      "uri-path":        childUriPath,
    });
    // MINT ON DIFFERENCE, NEVER ON DEFAULT. The render (expandRefs below) already falls back to the
    // canonical spelling — the ahu opener naming the slot and its plain closer — whenever no worksite carriage record
    // exists for a slot. So the split side must NOT mint one when the authored bytes already ARE that
    // canonical spelling: a record there would be a derived value stored, re-deriving the same bytes
    // the render would have emitted for free. Only authored bytes that DIFFER from the canonical
    // default (alternate spacing, the `fragment`/`/fragment` spelling, …) carry content worth a record.
    const openBytes  = text.slice(block.openStart, block.bodyStart);
    const closeBytes = text.slice(block.bodyEnd, block.closeEnd);
    allChildren.push(
      ...(openBytes  === worksiteOpenSigil(slot) ? [] : carriageRecord(childUri, "worksite-open",  openBytes)),
      ...(closeBytes === WORKSITE_CLOSE_SIGIL    ? [] : carriageRecord(childUri, "worksite-close", closeBytes)),
      ...carriageRecord(childUri, "preamble",  childStructure.preamble  ?? ""),
      ...carriageRecord(childUri, "postamble", childStructure.postamble ?? ""),
    );
    allChildren.push(...inner.children);
    rewritten += `<<~ kahea ahu slot=\`${slot}\`>>`;
    cursor = block.closeEnd;
  }
  rewritten += text.slice(cursor);
  return { children: allChildren, rewrittenText: rewritten };
}

// ---------------------------------------------------------------------------
// findMetaFence — locate a ```toml meta``` (or plain ```toml```) fence block.
// Used by both header-region and slot-body TOML extraction.
// ---------------------------------------------------------------------------

// THE FENCE IS SHARED, WHOLE: opener and close (`META_FENCE_RE`, memetic-frame). `findMetaFence` hands back
// `start`/`end` and the render rests on those offsets, so the close stays the first tick run and `\n?`;
// the frame's head binding, carrier-shape and the root-meta locator read the body by the same close, so no
// reader binds against bytes this split never parses (blind security read A3).
const PLAIN_FENCE_RE = new RegExp(PLAIN_OPEN_RE.source + "([\\s\\S]*?)```\\n?");

export function findMetaFence(text: string, allowPlain = false): MetaFence | null {
  // The meta fence IS a fence — accept a match starting AT a span opener,
  // reject one buried inside another span (a ````-quoted teaching example).
  const m = maskedExec(text, META_FENCE_RE, undefined, true)
    ?? (allowPlain ? maskedExec(text, PLAIN_FENCE_RE, undefined, true) : null);
  if (!m) return null;
  return { content: m[1] ?? "", start: m.index, end: m.index + m[0].length };
}

// ---------------------------------------------------------------------------
// extractSlotStructure — split a slot body into preamble + meta fields + text
// + postamble. Same shape as the disk-version full-meme split, applied to
// every ahu slot so each slot is itself a valid "full published meme MD
// file" projection.
//
// Convention:
//   - THE FENCE MUST OPEN ITS HEAD. A labelled meta fence heads the slot it opens; content standing
//     BEFORE it means the fence heads nothing — it is body, the way a teaching example is. The parent
//     law (memetic-wikitext-framing #authoring: the fence that OPENS a carrier heads it) reaches every slot the same way.
//
//     Post-meta content in the head STANDS — that is the bindings zone, authored, and it re-emits
//     between the meta and the body. Pre-meta content does not, and no `preamble` field stands: a zone
//     that names a shape the grammar forbids holds bytes nothing should have written.
//   - fields    = parsed from the meta toml block (operator-authored keys).
//   - text      = body proper — from the first inner kahea ref to the last
//     inner kahea ref end (inclusive of refs for sub-slot reconstruction).
//   - postamble = text AFTER the last inner kahea ref (trailing prose).
//
// When no inner sigils exist:
//   - meta present: preamble holds pre-meta prose + meta marker + post-meta
//     prose; text = "".
//   - no meta:      text = whole body, preamble = "".
// ---------------------------------------------------------------------------

interface SlotStructure {
  readonly preamble:  string;
  readonly fields:    TiddlerFields;
  readonly text:      string;
  readonly postamble: string;
}

/** The fields a write's own moment stamps; a fence holding nothing else says nothing a hand wrote. */
export const STAMPS: readonly string[] = ["created", "creator", "modified", "modifier"];

/**
 * A SECTION'S WORDS AS ITS FILE READS THEM: a `toml meta` fence heading them holds the section's own fields, never its text, so a
 * section read and put back carries no fence into its words. Stamps stay out, since the write dates itself. A fence of stamps alone
 * under the first leaves with it.
 */
export function sectionWords(bodyText: string): { readonly text: string; readonly fields: TiddlerFields } {
  const first = extractSlotStructure(bodyText);
  const said = (fields: TiddlerFields): [string, unknown][] => Object.entries(fields).filter(([name]) => name !== "title" && !STAMPS.includes(name));
  let text = first.text + first.postamble;
  for (let next = extractSlotStructure(text); Object.keys(next.fields).length > 0 && said(next.fields).length === 0; next = extractSlotStructure(text)) text = next.text + next.postamble;
  return { text, fields: Object.fromEntries(said(first.fields)) as TiddlerFields };
}

function extractSlotStructure(bodyText: string): SlotStructure {
  // Only a LABELED ```toml meta fence carries slot identity. A plain ```toml
  // fence is operator CONTENT (teaching matter, config examples) — swallowing
  // it into fields mutated content on round-trip (key reorder, re-alignment,
  // the fence relabeled `toml meta`). Carrier-whole law: content bytes survive
  // whole.
  // A fence preceded by content heads nothing. Whitespace does not count as content — a blank line
  // between the ahu sigil and the fence is spacing, not prose.
  const metaCandidate = findMetaFence(bodyText, false);
  const metaM = metaCandidate && bodyText.slice(0, metaCandidate.start).trim() === ""
    ? metaCandidate
    : null;

  let preamble = "";
  let fields: TiddlerFields = {};
  let remainder = bodyText;

  if (metaM) {
    // A fence that OPENS its head has only spacing above it, and spacing is not content — capturing it
    // gave `preamble` a whitespace value that re-emitted as an meta key and shrank on the next read.
    preamble  = "";
    fields    = fieldifyToml(metaM.content);
    remainder = bodyText.slice(metaM.end);
  }

  // Find LAST kahea ref — trailing prose becomes postamble. Quoted refs
  // (fenced/inline-code) stay content, never structure (fence-mask law). The slot path is the
  // scanner's own (`KAHEA_REF_RE`): a rooted path (`#/a/b/c`) addresses a nested fragment and MUST
  // round-trip whole.
  let lastEnd = -1;
  for (const m of maskedExecAll(remainder, KAHEA_REF_RE)) {
    lastEnd = m.index + m[0].length;
  }

  let text      = remainder;
  let postamble = "";
  if (lastEnd >= 0 && lastEnd < remainder.length) {
    text      = remainder.slice(0, lastEnd);
    postamble = remainder.slice(lastEnd);
  }

  // No meta, no refs: the whole body is text.
  if (!metaM && lastEnd < 0) {
    text     = bodyText;
    preamble = "";
  }

  return {
    preamble,
    fields,
    text: stripEdgeNewlines(text),
    postamble,
  };
}

// ---------------------------------------------------------------------------
// fieldifyToml — convert raw TOML key=value text into TiddlerFields
// ---------------------------------------------------------------------------

function fieldifyToml(toml: string): TiddlerFields {
  const out: TiddlerFields = {};
  for (const [k, v] of Object.entries(parseTaploFields(toml))) {
    // `title` is carried in the root authorial block so identity can be checked against SOH. The
    // record title remains the canonical SOH-derived key; a mismatch is the carrier check's to name.
    if (k === "title") { out[k] = String(v); continue; }
    // `text` derives from the body; an authored `text` key is ignored here and named by the carrier check.
    if (k === "text")  continue;
    out[k] = Array.isArray(v) ? (v as unknown[]).map(String) : String(v);
  }
  return out;
}

// ---------------------------------------------------------------------------
// asStringFields — project unknown-typed baseFields to string values only
// ---------------------------------------------------------------------------

function asStringFields(fields: Record<string, unknown>): TiddlerFields {
  const out: TiddlerFields = {};
  for (const [k, v] of Object.entries(fields)) {
    if (v === null || v === undefined) continue;
    if (Array.isArray(v)) out[k] = (v as unknown[]).map(String);
    else                  out[k] = String(v);
  }
  return out;
}

export { memeticWikitextDeserializer as "text/memetic-wikitext+tiddlywiki" };

// ---------------------------------------------------------------------------
// splitBodyTiddler — Path H save-side auto-split
//
// Splits a tiddler's body text at ahu block boundaries without the full
// SOH/STX/ETX envelope processing (which is for disk ingest only).
//
// Used by IslandAdaptor.saveTiddler's "direct" handler when a user saves
// a tiddler whose body contains `<<~ ahu` blocks — symmetric with the disk
// sync path (ONE parser, FOUR call sites law).
//
// Returns:
//   parent   — same tiddler with `text` rewritten (ahu blocks → kahea refs)
//   children — one TiddlerFields per ahu slot, deep-recursed
//
// If no ahu blocks exist in bodyText the function returns { parent: fields,
// children: [] } with no allocation — callers can skip the tombstone scan.
//
// Machine, never vocabulary: `splitRecursive` cuts every ahu block at every
// depth into its own tiddler, from the engine-fixed block finder under the
// fence mask alone, and reads no grammar tiddler.
// ---------------------------------------------------------------------------

export function splitBodyTiddler(
  rootUri:        string,
  fragmentPrefix: string,  // "" for a root; "#/a" for a slot child saved at its own address
  bodyText:       string,
  baseFields:     TiddlerFields,
): { parent: TiddlerFields; children: TiddlerFields[] } {
  const uri = rootUri + fragmentPrefix;
  if (!bodyText.includes("<<~ ahu")) {
    return { parent: wholeCalls({ ...baseFields, title: uri, text: bodyText }), children: [] };
  }
  const { children, rewrittenText } = splitRecursive(rootUri, bodyText, findTopLevelAhuBlocks(bodyText));
  const parent: TiddlerFields = { ...baseFields, title: uri, text: rewrittenText };
  return { parent: wholeCalls(parent), children: children.map(wholeCalls) };
}

// ---------------------------------------------------------------------------
// expandMemeRefs — the recompose inverse (wiki → disk)
//
// Doctrine (disk-projection#granularity): every path back to disk MUST route
// through the recompose inverse (`expandMemeRefs` / `exportMemeText`). This
// function inverts the incoming shore transform above: it reads the
// parent's normalized records, splices each `<<~ kahea ahu #slot>>` marker
// back into its child's full definition form (recursively), and reassembles
// the carrier envelope (prologue · SOH · preamble · meta · header · STX ·
// body · ETX · EOT · postamble).
//
// Canonical-form law (handoff #pattern-integrities §2) binds the output:
//   1. idempotent render — canonical input round-trips byte-identical
//      (sigil spacing `<<^ code="&#x0002;">>`, one-blank-line block margins);
//   2. framing normalizes once — the meta block re-emits sorted + aligned
//      from fields (authored key order and padding do not survive the
//      record stratum);
//   3. parse∘render ≡ records — proven by the round-trip harness, never
//      by assertion.
//
// Pure function over a fields reader: no I/O, no TW5 dependency — the same
// shore module owns both directions, so the harness proves the pair.
// ---------------------------------------------------------------------------

export type FieldsReader = (title: string) => TiddlerFields | undefined;

// The single deny-set: STRUCTURAL / ENVELOPE fields never re-emit into the meta
// fence — they rebuild from the envelope + record stratum on recompose, so
// emitting them into the TOML DOUBLES the body (title/text) or the framing.
//
// The telemetry fence (operator ruling 2026-07-20): sensorium/worldline telemetry
// routes through Py on capture, and a sensorium→wiki pull MUST carry ALL its
// metadata. So `lar_*` sensorium fields (`lar_agent_handle`, `lar_ffz`,
// `lar_root_handle`, …) round-trip WHOLE — no prefix carries a blanket denial.
//
// NO OPERATOR NAME SITS HERE. TiddlyWiki restricts no field name and MultiWikiServer restricts two,
// so this set holds those two and their record-stratum siblings and nothing else. The grammar's OWN
// carriage — the prologue, the preamble, the header text, the slot a fragment fills, the parent it
// hangs from, the bytes trailing the frame — rides the `$…` namespace TW5 keeps for a host, which
  // `emitMetaToml` drops wholesale. An author writing `postamble` or `slot` receives an ordinary
// custom field that round-trips like any other, because the grammar stands on no bare word.
//
// A namespace covers what a name-list forgets: a carriage word read as carriage and denied nowhere
// would emit into the meta AND rebuild as structure, so an operator's value comes back undefined and
// the projection never settles.
const META_DENY: ReadonlySet<string> = new Set([
  // The body, and the store's own counter. A date stands as a witness: it rides into the file like any field, and no door
  // reads two texts that differ in a stamp alone as different words (`withoutStamps`).
  "text", "revision",
  // Residency rides the envelope: the bag holds where a carrier rests and the title names
  // content, so `file-path` never re-emits, on a root or a child.
  "file-path",
  // The skinny handle's pointer internals (content-handle): a recomposed carrier carries its body
  // inline, so a `_canonical_uri` or `_integrity` re-emitted here would lie about the bytes beneath it.
  ...HANDLE_ONLY_FIELDS,
]);
// Authored identity re-emits: the deny-set
// holds MACHINE stamps only. `type` re-emits verbatim — the carrier
// self-describes its content type at rest (TW5's content-type field shares the
// name exactly; round trip = identity). `namespace` re-emits as explicit
// Unicode escapes — glyphs render on the SOH line, the TOML lists their
// codepoints. `created` re-emits because 11 corpus carriers author it as a
// human date and the LOAD→project path stamps it nowhere (a future
// wiki-edit stamping created would surface in the projection diff — the
// operator's signature surface — not silently). `source-file` re-emits
// for the same reason: 71 doc memes author it to name the TS source they
// document; the shore path stamps it nowhere.

// Children additionally drop the derived coordinate: `uri-path` comes from the title.
// Everything ELSE the author wrote re-emits verbatim (deny holds MACHINE
// stamps only): `type` self-describes the child's content family, `namespace`,
// `created`, `source-file`, `tags` all round-trip = identity, exactly as on
// the parent — a child that authored them keeps them.
const CHILD_META_DENY: ReadonlySet<string> = new Set([
  ...META_DENY, "title", "uri-path",
]);

function fmtTomlValue(v: string | string[]): string {
  if (Array.isArray(v)) {
    return "[" + v.map((s) =>
      '"' + String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n") + '"'
    ).join(", ") + "]";
  }
  const s = String(v);
  // BARE ONLY WHEN IT READS BACK. A string writes bare only where TOML reads the bare lexeme back to
  // the same string: a TOML integer (no leading zero, no `-0`) inside the safe-integer range. `0310`
  // written bare breaks the whole block on the next read; `-0` and a run past 2^53 read back respelled.
  if (/^(?:0|-?[1-9]\d*)$/.test(s) && Number.isSafeInteger(Number(s))) return s;
  if (s === "true" || s === "false") return s;
  return '"' + s.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n").replace(/\r/g, "\\r") + '"';
}

/**
 * The namespace's canonical meta form: every non-ASCII codepoint as an
 * HTML-entity hexcode — the same idiom the carrier's control sigils speak
 * (`&#x0950;` beside `&#x0004;`). The glyphs render on the SOH line; the
 * TOML lists their codes. The SOH extraction holds field authority at
 * parse (glyphs), so the entity string re-derives stably each render.
 */
function fmtNamespaceEntities(v: string): string {
  let out = '"';
  for (const ch of String(v)) {
    const cp = ch.codePointAt(0)!;
    if (ch === "\\") out += "\\\\";
    else if (ch === '"') out += '\\"';
    else if (cp >= 0x20 && cp < 0x7f) out += ch;
    else out += "&#x" + cp.toString(16).toUpperCase().padStart(4, "0") + ";";
  }
  return out + '"';
}

/** Canonical meta TOML: sorted keys, equals-signs aligned to the longest key.
 *  `lar_*` sensorium/worldline metadata re-emits WHOLE (the telemetry fence —
 *  see META_DENY); the deny-set names the only
 *  denials by exact key (structural/envelope + the two parse-grade markers).
 *  TW5-internal `$…` fields stay off the operator's TOML. */
/** Field-value equality across the string | string[] carrier shapes (undefined never matches). */
function sameFieldValue(a: TiddlerFields[string] | undefined, b: TiddlerFields[string] | undefined): boolean {
  if (a === undefined || b === undefined) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    const aa = Array.isArray(a) ? a : [a];
    const bb = Array.isArray(b) ? b : [b];
    return aa.length === bb.length && aa.every((x, i) => x === bb[i]);
  }
  return a === b;
}

/**
 * ONE WRITTEN FORM FOR A TITLE LIST AND A DATE. A date (`created`, `modified`) stands in the engine as a `Date` and writes as TiddlyWiki's
 * own UTC string. A members field (`field-form.ts`: `tags`, `list`) may arrive as TiddlyWiki's title-list
 * string (`a [[b c]]`) or as the engine's array; the projector recomposes from the one and the meme door from the other. Both read here, so the field lands as
 * the array before it renders, and the carrier writes it as one TOML array (one string per title, `[[…]]` never written):
 * the form every committed carrier holds, and the one a title holding a space survives whole in.
 */
function fieldsAsWritten(fields: TiddlerFields): TiddlerFields {
  let out: TiddlerFields | undefined;
  for (const k of Object.keys(fields)) {
    const v = fields[k];
    const form = formOf(fields, k);
    if (form === "instant" && v !== undefined && typeof v !== "string") {
      const date = parseDate(v);
      if (date !== null) (out ??= { ...fields })[k] = stringifyDate(date);
    }
    if (typeof v !== "string" || form !== "members") continue;
    (out ??= { ...fields })[k] = [...(parseTitleList(v) ?? [])];
  }
  return out ?? fields;
}

// `parentFields`, when present, drives child INHERITANCE: a child writes a field ONLY when it
// DIFFERS from the parent's (or the parent lacks it). A field that matches the parent floats down
// silently — the author sees it once, at the level that set it, never re-stamped on every fragment.
// Both sides read their title lists as arrays first, so a store-shaped child matches an engine-shaped parent.
function emitMetaToml(raw: TiddlerFields, deny: ReadonlySet<string>, rawParent?: TiddlerFields): string {
  const fields = fieldsAsWritten(raw);
  const parentFields = rawParent && fieldsAsWritten(rawParent);
  const keys = Object.keys(fields).sort().filter((k) => {
    if (deny.has(k)) return false;
    const v = fields[k];
    if (v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0)) return false;
    // Inherited-and-matching → skip (write only what the child changes from its parent).
    if (parentFields && sameFieldValue(v, parentFields[k])) return false;
    return true;
  });
  if (keys.length === 0) return "";
  // The column law lives in meme-normalize, so the projector's render and `meme normalize` agree.
  const pad = Math.max(...keys.map((k) => metaTomlKey(k).length));
  return keys.map((k) => {
    const v = fields[k] as string | string[];
    const rendered = k === "namespace" && typeof v === "string"
      ? fmtNamespaceEntities(v)
      : fmtTomlValue(v);
    return renderMetaTomlLine(metaTomlKey(k), rendered, pad);
  }).join("\n") + "\n";
}

// The captured slot mirrors AHU_OPEN_RE's grammar, slash-path included — a
// `#/a/b` slot addresses a nested fragment; a `#[\w-]+`-only capture stopped at
// the first `/`, so the ref never matched its child and the whole slot body
// dropped from the render (the ahu-drop). The path re-composes verbatim below.
/**
 * CARRIAGE RIDES ITS OWN RECORD, at an address derived from the carrier's.
 *
 * Four parts of a carrier hold CONTENT rather than a value: the prologue above the declaration, the
 * preamble beneath the head, the header text before STX, the bytes trailing the frame. A tiddler field
 * cannot hold any of them across a `.tid` projection — TW5 parses a field header line by line, so only
 * `text` may carry a newline (boot.js, `application/x-tiddler`). A field that can only survive inside
 * one file format is a field that cannot travel.
 *
 * So each becomes a record with a `text`, on the rails that already carry ahu fragments: a deterministic
 * address under the carrier's own, which names the title it hangs on (`partOwnerOf`), and no kahea marker anywhere — the frame splices these by POSITION, which
 * is the only signal the bytes ever carried.
 *
 * The `$` marks the host's slot and keeps the address whole; a `$:/`-prefixed system title would break
 * the carriage away from the thing it belongs to.
 *
 * A value with no newline stays a plain field the page itself carries (`kapu`).
 */
export { CARRIAGE_PARTS, carriageUri, type CarriagePart } from "@lararium/mesh/family";

/** One carriage record, or nothing where the part holds no content. */
function carriageRecord(carrierUri: string, part: CarriagePart, text: string): TiddlerFields[] {
  if (text === "") return [];
  return [{
    title:              carriageUri(carrierUri, part),
    type:               CARRIER_TYPE,
    text,
  }];
}

/** What a carriage part holds for a carrier, read through the same reader the frame reads records by. */
function carriageText(reader: FieldsReader, carrierUri: string, part: CarriagePart): string {
  const r = reader(carriageUri(carrierUri, part));
  return r && typeof r["text"] === "string" ? (r["text"] as string) : "";
}

/** The canonical worksite opener for `slot`: the one spelling the split compares authored bytes against and the recompose mints. */
export const worksiteOpenSigil = (slot: string): string => "<<~ ahu slot=`" + slot + "`>>";
/** The canonical worksite closer. */
export const WORKSITE_CLOSE_SIGIL = "<<~/ahu>>";

/**
 * The opener and closer a worksite's file holds: the authored delimiters where a carriage record keeps them, else the canonical
 * pair. The recompose and the drawn page's marks (`lar.sigil`) read this one answer.
 */
export function worksiteSigils(reader: FieldsReader, childUri: string, slot: string): { readonly open: string; readonly close: string } {
  return {
    open: carriageText(reader, childUri, "worksite-open") || worksiteOpenSigil(slot),
    close: carriageText(reader, childUri, "worksite-close") || WORKSITE_CLOSE_SIGIL,
  };
}

/** What a carrier root's head names, read off its record: the address, the namespace glyphs, the Kapu variant. */
export function carrierHeadOf(f: TiddlerFields, memeUri: string): FrameHeadSpec {
  return { uri: memeUri, namespace: typeof f["namespace"] === "string" ? f["namespace"] : "", kapu: f["kapu"] === "true" };
}

/** A carrier root's meta fence as its file holds it, or the empty string where the root writes no meta. */
function rootMetaBlock(f: TiddlerFields): string {
  const meta = emitMetaToml(f, META_DENY);
  return meta ? "```toml meta\n" + meta + "```" : "";
}

/** Whether `caller` draws `section`: true once, for the title its family hangs it on. */
type SectionHolder = (caller: string, section: string) => boolean;

function sectionHolder(reader: FieldsReader): SectionHolder {
  const drawn = new Set<string>(), calls = new Map<string, FamilyReference[]>();
  const refs = (title: string): FamilyReference[] => {
    let named = calls.get(title);
    if (named === undefined) {
      const page = rootAddressOf(title);
      calls.set(title, named = ownCalls(title, String(reader(title)?.["text"] ?? "")).map((call) => ({ kind: "kahea", to: page + call.slot })));
    }
    return named;
  };
  const view = { titles: () => [], read: reader, refs };
  return (caller, section) => {
    if (drawn.has(section)) return false;
    const holder = familyParentOf(view, section);
    if (holder !== null && holder !== caller && partOwnerOf(holder) !== caller) return false;
    drawn.add(section);
    return true;
  };
}

/**
 * Splice child definition blocks back over their kahea markers, full depth.
 * Quoted markers (fenced/inline-code) stay verbatim — the operator SHOWS
 * the grammar there, the recompose never expands inside the mask.
 *
 * A section draws once, where its family holds it (`familyParentOf`). Every other mention keeps its short call, so a file
 * never carries two copies that a hand could edit apart, and two sections that name each other end.
 */
function expandRefs(reader: FieldsReader, rootUri: string, text: string, parentFields: TiddlerFields, holds: SectionHolder, caller = rootUri): string {
  const mask = fencedSpans(text);
  return text.replace(KAHEA_REF_RE, (marker, before: string, page: string | undefined, slot: string, after: string, offset: number) => {
    if (inMask(mask, offset) || (page !== undefined && page !== rootUri)) return marker;
    // READ relation: the kahea marker already carries the slot's full rooted address (split emits it
    // verbatim), so the child's path is the marker's slot, never recomposed against `fragmentPrefix`.
    const slotPath = slot;
    const child = reader(rootUri + slotPath);
    if (!child || !holds(caller, rootUri + slotPath)) return before + slot + after;   // missing child: the file keeps the call, short — honest residue, never invented bytes
    // Diff the child against ITS parent; recurse with the child as the next level's parent.
    const meta   = emitMetaToml(child, CHILD_META_DENY, parentFields);
    const inner = expandRefs(reader, rootUri, String(child["text"] ?? ""), child, holds, rootUri + slotPath);
    const pre   = carriageText(reader, rootUri + slotPath, "preamble");
    const post  = carriageText(reader, rootUri + slotPath, "postamble");
    // The meta block sits FLUSH against the ahu sigil line (mirroring the parent carrier's SOH+meta) —
    // a single newline, no blank between. A blank line then separates any content below. A preamble
    // (rare) keeps the older sigil-then-blank spacing since content precedes the meta there.
    const metaBlock = meta ? "```toml meta\n" + meta + "```" : "";
    const rest     = stripEdgeNewlines(inner + post);
    // A whitespace-only preamble (`"\n\n"`) carries no content — treat it as none so the meta
    // still hugs the sigil line. Only REAL preamble content routes to the sigil-then-blank form.
    const hasPre   = pre.trim() !== "";
    let opened: string;
    if (hasPre) {
      opened = `\n\n${stripEdgeNewlines(pre + (metaBlock ? "\n\n" + metaBlock : "") + (rest ? "\n\n" + rest : ""))}`;
    } else if (metaBlock) {
      opened = `\n${metaBlock}${rest ? "\n\n" + rest : ""}`;
    } else {
      // An empty child carries no body — leave `opened` bare so the fixed closer supplies
      // the single blank line; a filled one opens on the sigil-then-blank spacing.
      opened = rest ? `\n\n${rest}` : "";
    }
    // Both spellings reach one worksite record shape. Worksite carriage bytes hold authored delimiters;
    // an absent carriage uses the shared ahu opener and closer.
    const marks = worksiteSigils(reader, rootUri + slotPath, slot);
    return `${marks.open}${opened}\n\n${marks.close}`;
  });
}

/**
 * Recompose one whole carrier from its record group.
 *
 * Returns null when the parent record is absent or not memetic-wikitext —
 * the caller falls back to its own law (exportMemeText returns raw text).
 */
export function expandMemeRefs(reader: FieldsReader, memeUri: string): string | null {
  const f = reader(memeUri);
  if (!f) return null;
  // A RECORD THAT IS NOT A CARRIER PROJECTS TO NOTHING, and says so: a type the reader does not
  // admit returns null, the projection writes no file, and this names which record went missing and why.
  if (!isCarrierType(f.type)) {
    if (typeof f["type"] === "string" && (f["type"] as string).includes("memetic-wikitext")) {
      console.warn(`[memetic-deserializer] ${memeUri} declares type "${f["type"] as string}" — not a spelling this reader admits (${CARRIER_TYPES.join(" · ")}); it will not project`);
    }
    return null;
  }

  const meta = rootMetaBlock(f);
  const holds = sectionHolder(reader);

  // THE BODY IS THIS READER'S; THE FRAME IS THE FRAME WRITER'S. Root metadata, carried root content
  // and the root text travel inside STX..ETX — the root follows the same metadata/body pattern as an
  // ahu/fragment worksite, so the check seals parent fields along with the prose.
  const carriedRootContent = [
    carriageText(reader, memeUri, "preamble"),
    expandRefs(reader, memeUri, carriageText(reader, memeUri, "header-text"), f, holds),
  ].filter((s) => s.trim() !== "").join("\n\n");
  const body =
    (meta ? meta + "\n\n" : "")
    + (carriedRootContent ? carriedRootContent + "\n\n" : "")
    + expandRefs(reader, memeUri, String(f.text ?? ""), f, holds);

  // Everything the frame carries is MINTED, never read back from a field: the declaration (a carrier
  // that never carried one gains it on its first projection), the head (both bearing ends quoted, so
  // TiddlyWiki's own parser types it), and the check (computed over the span just framed — a stored
  // check goes stale the moment the bytes move). What the author wrote above the declaration and past
  // the release rides its own carriage record and lands in its position.
  return frameCarrier({
    head: carrierHeadOf(f, memeUri),
    body,
    prologue: carriageText(reader, memeUri, "prologue"),
    postamble: carriageText(reader, memeUri, "postamble"),
  });
}
