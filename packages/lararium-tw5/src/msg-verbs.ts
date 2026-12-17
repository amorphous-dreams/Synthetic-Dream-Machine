/**
 * msg-verbs — `msg`, THE DOOR THAT LANDS AN ENTRY (the
 * carrier lar:///engine.msg.lands, address `lar:///engine.msg.lands`, a candidate).
 *
 *   msg { recipe, stream, note, to?, re?, about?, slug?, prev?, bearing?, carry?, mode?, mood?, stance?, aperture?, span?, driftWard?, seat?, model?, launch?, dry? }
 *       → { recipe, stream, title, prev, root, founded, decision, … the put's receipt }       one entry lands
 *   msg { recipe, stream, read: "inbox", about? } → { recipe, stream, inbox: [{ title, has, … }], total, clues: [{ title, has, about, ward }] }   (`mu=?0`)
 *   msg { recipe, stream, retract: true, title? } → { recipe, stream, title, decision: "retracted", withheld }   (`mu=00`)
 *   msg { recipe, stream, mend: true, order } → { recipe, stream, decision: "mended", heads, mended }   (the stated order re-links a forked stream; no order, no mend)
 *
 * ONE AFFORDANCE. A msg with no `to` lands on the caller's own stream (a thought, a note to self); with `to`, it addresses a
 * Spirit by its pet (the pet-name grammar: no `#`, which carries the slot); `bearing` names the ha.ka.ba bearing the writer takes on its Spirit's one stream. A braid needs no verb: `re` takes several entries. A beat carries pointers:
 * `about` names a title at its hash, a beat's `note` holds one line of 300 characters or fewer, a msg `to=` carries whole words
 * (multi-line, uncapped, in the entry's text; its `note` the first line a log reads: msg-carries-whole-words), and the entry's fields carry the writer's
 * `set` panel (`mode`, `mood`, `mu`, `stance`, `aperture`, `span`, `drift-ward`). The panel's tool-carry rides the `carry` param and
 * lands as the entry's `mu` field, since the call's own `mu` names the depth of the call (inbox, retract, dry).
 *
 * THE ONE MSG SHAPE, BY THE ONE ROAD (lar:///ha.ka.ba/memory/rulings/one-msg-shape; ahi-nalu's "same road, not only same shape").
 * A msg whose `to` names a Spirit by its pet lands its entry alone, carrying `from` (the sender: the stream address `from=` names,
 * which a summoned body's terminal fills from its summons) beside `to`. The door writes nothing at the addressee: kilo's `wire` pass
 * hears the entry land and reads it as a one-shot wire (`msg-wire.ts`), landing the one msg shape at the addressee's shrine
 * (`<shrine>/msg/hear/<slug>`: `msg-to`, `msg-from`, `caused-by` the entry, `listenable` `msg`, `subscribable` `hear`, the note and
 * about as fields) by the road every papalohe firing lands by. The answer names that address as `delivers`. A `to` naming a place
 * by its `lar:` address (`lar://<space>/…`, `<realm>:lar://<space>/…`) binds the wire's far end to it: the pass lands the msg here
 * carrying `place` and crosses it to the space the island book binds that word to, the road a standing wire crosses by; the answer
 * names `place` beside `delivers` (msg.names.another-island). A msg never folds into an ah.
 *
 * THE LOG GRAPH (`msg-log`). The stream's root stands at `lar:///ha.ka.ba/memory/stream/<pet>` and names its
 * seat, face and model; the first msg founds it. A summons's first entry carries its `launch` (the shrine pin and each launch
 * param, `LAUNCH_FIELDS` in `@lararium/mesh/spirit-summons`) as the entry's own fields, so the launch lands before any process starts.
 * Each entry lands at `<root>-<h8>-<slug>`, `h8` the first eight hex of
 * the SHA-256 over its birth fields (stream, prev, re, to, about, note), so its title never recomputes. `prev` takes the
 * stream's one head; a stream showing two heads refuses `stream-forked` and names each head as a call, and a `prev` naming no
 * entry of the stream refuses `prev-unknown`.
 *
 * SEEN, WITHOUT FLAGS OR CLOCKS. The inbox (`mu=?0`) reads the entries addressed to the stream (its Spirit) that no entry of
 * the stream names directly in `re`, over the reader's view alone. Beside it stand the OPEN CLUES (`msg-log`' `cluesOf`):
 * the entries carrying `drift-ward` and `about` that no entry names in `re`, their pin still standing (`pointer-stands`), the
 * ones the stream wrote, or, where the call names `about`, the ones pointing at that title from any stream. A retract (`mu=00`) removes the caller's own entry, the
 * stream's one head where no `title` names it, while the view shows no record naming it in `re` (`msg-answered`) and no entry
 * of the stream naming it as `prev` (`msg-followed`); the answer counts the records behind another face's wall that name it
 * (`withheld`). Once answered, an entry stands in the history: a reply corrects it.
 *
 * EVERY WRITE RIDES THE PUT LAW. The root and the entry land through `tiddler-put` (`create`), so the cap, the Kahu predicate,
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
import { LAUNCH_FIELDS } from "@lararium/mesh/spirit-summons";
import { PET_NAME_LAW } from "@lararium/mesh/spirit-shrine";
import type { VerbContext, VerbReactor } from "./verb-dispatcher.js";
import { makeTiddlerDeleteReactor, makeTiddlerPutReactor, readerViewOf, type ReaderViewWiki, type TiddlerVerbOptions } from "./tiddler-verbs.js";
import { CallRefusal, cureCall, type CallSeat } from "./modules/call.js";
import { dryDepthOf, muWordsOf } from "./modules/mu.js";
import { APERTURE_RANKS, isApertureFault, readAperture } from "./modules/aperture.js";
import { hasLine, param } from "./has-line.js";
import { clueOf, chainOf, cluesOf, entryOf, entryTitleOf, headsOf, inboxOf, noteLineOf, reOf, streamRootOf, type StreamClue, type StreamEntry } from "./msg-log.js";
import { NOTE_MAX, isAddress, isBearing, noteFault, readStream, slugOf } from "./breath-grammar.js";
import { pointerStands, type PinWiki } from "./pointer-stands.js";
import { HEARD_FIELD, seatNamed } from "./stream-hearing.js";
import { msgLandingOf, msgTargetOf, shrineMsgTitle, shrineOf as shrineOfPet } from "./msg-wire.js";

/** The msg carrier's address. */
export const MSG_ADDRESS = "lar:///engine.msg.lands";
const SCENT_MODES = ["recruit", "alarm", "trail", "gather", "prime", "gift"] as const;

/** The sender a msg names: a `lar:` address (`from=`, the stream a summons serves), else null (the wire reads the writer's shrine). */
function senderOf(args: Readonly<Record<string, unknown>>, stream: string): string | null {
  const from = textArg(args, "from");
  if (from === null) return null;
  if (!/^lar:\/\/[^\s]*$/.test(from)) {
    throw new CallRefusal("from-malformed", `"${from}" reads no sender address: from names the stream the msg leaves, a lar: address (lar://<space>/ha.ka.ba/shrine/spirit/<pet>/<bearing>)`, cureCall("msg", { stream, from: "<lar: address>", note: "<one line>" }));
  }
  return from;
}

/** The panel fields an entry carries, as the call names them and as the entry's fields hold them. */
const PANEL: ReadonlyArray<readonly [arg: string, field: string]> = [
  ["mode", "mode"], ["mood", "mood"], ["carry", "mu"], ["stance", "stance"], ["aperture", "aperture"], ["span", "span"], ["driftWard", "drift-ward"],
];
/** The root fields a msg may name: the stream's seat and model (its face reads off the session). */
const ROOT_FIELDS = ["seat", "model"] as const;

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
    throw new CallRefusal("stream-unnamed", "a msg names the stream it writes as (`<pet>`, the Spirit's one stream)", cureCall("msg", { stream: "<pet>", note: "<one line>" }));
  }
  // A stream reads its Spirit's pet by the pet-name grammar: every stream of a Spirit writes its one stream, and a bearing tells two writers apart.
  const read = readStream(stream);
  if (read === null) {
    throw new CallRefusal("stream-malformed", `"${stream}" reads no stream name: a stream reads its Spirit's pet, and ${PET_NAME_LAW} (a bearing tells two writers apart: bearing=<ha.ka.ba root>)`, cureCall("msg", { stream: "<pet>", note: "<one line>" }));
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

/** The birth hash: the first eight hex of the SHA-256 over the entry's birth fields, canonical JSON. */
export function birthHashOf(birth: { stream: string; prev: string | null; re: readonly string[]; to: string | null; about: string | null; note: string }): string {
  return sha256HexBytesSync(canonicalJsonBytes({ stream: birth.stream, prev: birth.prev ?? "", re: [...birth.re], to: birth.to ?? "", about: birth.about ?? "", note: birth.note })).slice(0, 8);
}

/** An entry's has line: who wrote it, to whom, about what, its note as the tagline. */
function entryHas(title: string, fields: Readonly<Record<string, unknown>> | undefined): string {
  const at = (key: string): string => (typeof fields?.[key] === "string" ? String(fields[key]) : "");
  const params = [param("from", at("stream")), ...(at("to") ? [param("to", at("to"))] : []), ...(at("about") ? [param("about", at("about"))] : []), ...(at("prev") ? [param("prev", at("prev"))] : [])];
  return hasLine(title, params, at("note"));
}

/** The call a reader runs to name `prev` on a forked stream. */
const forkCure = (stream: string, heads: readonly string[], note: string): string => heads.map((head) => cureCall("msg", { stream, prev: head, note })).join(" · ");

/** Every clue the view holds, read once. */
function cluesIn(wiki: ReaderViewWiki): StreamClue[] {
  const out: StreamClue[] = [];
  wiki.each((tiddler, title) => { const clue = clueOf(title, tiddler.fields); if (clue !== null) out.push(clue); });
  return out;
}

/** THE INBOX (`mu=?0`): the entries addressed to the stream or its entity that no entry of the stream names in `re`, and the open clues. */
async function readInbox(opts: TiddlerVerbOptions, args: Readonly<Record<string, unknown>>, ctx: VerbContext): Promise<Record<string, unknown>> {
  const stream = streamOf(args);
  const { recipe, view } = await readerViewOf(opts, args, ctx, "msg");
  const entries = entriesIn(view);
  const titles = inboxOf(entries, entries, stream);
  const inbox = titles.map((title) => {
    const fields = view.getTiddler(title)?.fields;
    return { title, has: entryHas(title, fields), from: String(fields?.["stream"] ?? ""), note: String(fields?.["note"] ?? "") };
  });
  // THE OPEN CLUES, A VIEW AND NEVER A LEDGER: `about` names a title (its pin, where given, left off) and reads every stream's
  // clues on it; absent, the stream's own.
  const about = lineOf(args, "about", "about");
  const all = cluesIn(view);
  const byTitle = new Map(all.map((clue) => [clue.entry.title, clue]));
  const open = cluesOf(all, entries, "open", (pointer) => pointerStands(view as unknown as PinWiki, pointer), about === null ? { stream } : { about });
  const clues = open.map((title) => ({ title, has: entryHas(title, view.getTiddler(title)?.fields), about: byTitle.get(title)!.about, ward: byTitle.get(title)!.ward }));
  const words = [inbox.length === 0 ? "the inbox stands empty" : `${inbox.length} unseen`, ...(clues.length > 0 ? [`${clues.length} open clue${clues.length === 1 ? "" : "s"}`] : [])].join("; ");
  return {
    has: hasLine(streamRootOf(stream), [param("stream", stream), param("inbox", inbox.length), param("clues", clues.length)], words),
    recipe, stream, inbox, total: inbox.length, clues,
  };
}

/** THE RETRACT (`mu=00`): the caller's own entry leaves while nothing names it. */
async function retract(opts: TiddlerVerbOptions, del: VerbReactor, args: Readonly<Record<string, unknown>>, ctx: VerbContext): Promise<Record<string, unknown>> {
  const stream = streamOf(args);
  const { recipe, view, wiki, visible } = await readerViewOf(opts, args, ctx, "msg");
  const entries = entriesIn(view);
  const mine = entries.filter((entry) => entry.stream === stream);
  const headOf = (): string => {
    const heads = headsOf(mine, entries, stream);
    if (heads.length === 0) throw new CallRefusal("msg-absent", `stream ${stream} holds no entry to withdraw`, cureCall("msg", { stream, mu: "?0" }));
    if (heads.length > 1) {
      throw new CallRefusal("stream-forked", `stream ${stream} shows ${heads.length} heads; name the entry the retract withdraws`, heads.map((head) => cureCall("msg", { stream, mu: "00", title: head })).join(" · "));
    }
    return heads[0]!;
  };
  const title = textArg(args, "title") ?? headOf();
  const entry = entries.find((e) => e.title === title);
  if (entry === undefined) throw new CallRefusal("msg-absent", `"${title}" names no entry this view holds`, cureCall("get", { filter: `[lares.heads[${stream}]]` }));
  if (entry.stream !== stream) {
    throw new CallRefusal("msg-not-yours", `"${title}" stands in stream ${entry.stream}; a retract withdraws the caller's own entry, and a reply answers another's`, cureCall("msg", { stream, re: title, note: "<one line>" }));
  }
  const answered: string[] = [];
  view.each((tiddler, held) => { if (held !== title && reOf(tiddler.fields).includes(title)) answered.push(held); });
  if (answered.length > 0) {
    throw new CallRefusal("msg-answered", `${answered.length} record${answered.length === 1 ? "" : "s"} name${answered.length === 1 ? "s" : ""} "${title}" in re (${answered.slice(0, 3).join(", ")}), so it stands in the history; a reply corrects it`, cureCall("msg", { stream, re: title, note: "<the correction>" }));
  }
  const followed = mine.filter((e) => e.prev === title).map((e) => e.title);
  if (followed.length > 0) {
    throw new CallRefusal("msg-followed", `"${title}" stands before ${followed.join(", ")} in its stream; withdraw the head first`, followed.map((next) => cureCall("msg", { stream, mu: "00", title: next })).join(" · "));
  }
  let withheld = 0;
  wiki.each((tiddler, held) => { if (held !== title && !visible(held) && reOf(tiddler.fields).includes(title)) withheld++; });
  const receipt = await del({ ...containerOf(args), title }, ctx);
  const decision = receipt["decision"] === "removed" ? "retracted" : receipt["decision"];
  return {
    ...receipt,
    has: hasLine(title, [param("stream", stream), param("decision", String(decision)), param("withheld", withheld)], "a msg withdrawn before any reply named it"),
    recipe, stream, title, decision, withheld,
  };
}

/**
 * THE MEND (`mend=true order=<h1,h2,...>`): a forked stream heals by one act. The caller states the heads oldest first; each later
 * branch's bottom entry takes the previous head as its `prev`, so one head stays. The door proves no order alone (an entry carries
 * no clock the node trusts), so a call that names no order, or one that omits or invents a head, refuses and names the heads.
 */
async function mend(opts: TiddlerVerbOptions, put: VerbReactor, args: Readonly<Record<string, unknown>>, ctx: VerbContext): Promise<Record<string, unknown>> {
  const stream = streamOf(args);
  const { recipe, view } = await readerViewOf(opts, args, ctx, "msg");
  const entries = entriesIn(view);
  const mine = entries.filter((entry) => entry.stream === stream);
  const heads = headsOf(mine, entries, stream);
  if (heads.length < 2) return { recipe, stream, decision: "whole", heads, mended: [] };
  const order = listArg(args["order"]);
  const proven = order.length === heads.length && new Set(order).size === heads.length && order.every((title) => heads.includes(title));
  if (!proven) {
    throw new CallRefusal("mend-order-unproven", `stream ${stream} shows ${heads.length} heads (${heads.join(", ")}); the door proves no order alone, so name every head once, oldest first`, cureCall("msg", { stream, mend: true, order: heads.join(" ") }));
  }
  const byTitle = new Map(mine.map((entry) => [entry.title, entry] as const));
  const mended: Array<{ title: string; prev: string }> = [];
  const claimed = new Set<string>(chainOf(order[0]!, (title) => byTitle.get(title)?.prev ?? null));
  for (let i = 1; i < order.length; i++) {
    let bottom = byTitle.get(order[i]!)!;
    const seen = new Set<string>([bottom.title]);
    while (bottom.prev !== null && byTitle.has(bottom.prev) && !seen.has(bottom.prev) && !claimed.has(bottom.prev)) { bottom = byTitle.get(bottom.prev)!; seen.add(bottom.title); }
    for (const title of chainOf(order[i]!, (t) => byTitle.get(t)?.prev ?? null)) claimed.add(title);
    mended.push({ title: bottom.title, prev: order[i - 1]! });
  }
  if (typeof args["dry"] === "string") return { recipe, stream, decision: "mend-dry", heads: [order[order.length - 1]!], mended };
  const container = containerOf(args);
  for (const { title, prev } of mended) await put({ ...container, title, fields: { prev } }, ctx);
  return { recipe, stream, decision: "mended", heads: [order[order.length - 1]!], mended };
}

/** THE LANDING: the root where none stands, then the entry, both through the put law; a dry carry lands nothing. */
async function land(opts: TiddlerVerbOptions, put: VerbReactor, args: Readonly<Record<string, unknown>>, ctx: VerbContext): Promise<Record<string, unknown>> {
  const stream = streamOf(args);
  const given = typeof args["note"] === "string" ? args["note"].trim() : "";
  const to = textArg(args, "to");
  // A MSG CARRIES WHOLE WORDS (msg-carries-whole-words): an entry addressed `to=` lands its words multi-line and uncapped in its
  // text, its `note` the one line a log reads; a beat (no `to`) keeps the ah's one-line `NOTE_MAX` law.
  const whole = to !== null && given !== "" && noteFault(given) !== null ? given : null;
  const note = whole === null ? given : noteLineOf(whole);
  const fault = noteFault(note);
  if (fault !== null) {
    const cut = [...note.replace(/[\r\n]+/g, " ")].slice(0, NOTE_MAX).join("").trim();
    const why = fault === "note-needed" ? "a msg lands words in its note" : fault === "note-one-line" ? "a beat's note holds one line (a msg to=<pet> carries whole words)" : `a beat's note holds ${NOTE_MAX} characters or fewer (this one holds ${[...note].length}); a msg to=<pet> carries whole words`;
    throw new CallRefusal(fault, why, cureCall("msg", { stream, note: cut === "" ? "<one line>" : cut }));
  }
  if (to !== null && !isAddress(to)) {
    throw new CallRefusal("to-malformed", `"${to}" reads no address: to names a Spirit by its pet (lares-alpha; ${PET_NAME_LAW}), a place by its lar: address (lar://<space>/<root>/…, <realm>:lar://<space>/…, or lar:///<root>/… here) or a repository's branch (github.com/<owner>/<repo>@<branch>)`, cureCall("msg", { stream, to: "<pet>", note }));
  }
  const about = lineOf(args, "about", "about");
  const scent = lineOf(args, "scent", "scent");
  if (scent !== null && !(SCENT_MODES as readonly string[]).includes(scent)) {
    throw new VerbRefusal("msg-scent-unknown", `msg-scent-unknown: unknown scent "${scent}"; scents: ${SCENT_MODES.join(" · ")}`);
  }
  // SPAN: the scale the entry speaks at, beside the aperture it took in; the ladder reads a rank, a level 0..20 or N/rank.
  const span = lineOf(args, "span", "span");
  if (span !== null && isApertureFault(readAperture(span))) {
    throw new VerbRefusal("span-unknown", `span-unknown: span "${span}" stands off the ladder; it names one of ${APERTURE_RANKS.join(" · ")}, a level 0..20, or the pair (10/measure). Nothing landed`);
  }
  const supersedes = listArg(args["supersedes"]);
  const topic = lineOf(args, "topic", "topic");
  if (topic !== null && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(topic)) {
    throw new VerbRefusal("msg-topic-malformed", `msg-topic-malformed: "${topic}" reads no lowercase hyphen-joined topic slug`);
  }
  const re = listArg(args["re"]);
  const writer = lineOf(args, "writer", "writer");
  // THE CURSOR A BEAT MOVES (weave#/hearing): `heard` names the writer's seat, and once the entry lands that seat hears it.
  const heardWord = lineOf(args, "heard", "heard");
  const seat = heardWord === null ? null : seatNamed(heardWord);
  if (heardWord !== null && seat === null) {
    throw new CallRefusal("heard-malformed", `"${heardWord}" names no seat: heard names a seat by its record (lar:///ha.ka.ba/memory/seat/<pet>/<ha>) or by its pet (the pet's own seat)`, cureCall("msg", { stream, heard: "<pet>", note }));
  }
  // THE WRITER'S BEARING (spirit-names-lose-the-hash): what tells two writers on the Spirit's one stream apart, never a counter.
  const bearing = lineOf(args, "bearing", "bearing");
  if (bearing !== null && !isBearing(bearing)) {
    throw new CallRefusal("bearing-malformed", `"${bearing}" reads no bearing: a bearing names a three-term ha.ka.ba root (spirit.names.drop-the-hash), bare or under a lar: URI`, cureCall("msg", { stream, bearing: "<ha.ka.ba root>", note }));
  }
  const sender = senderOf(args, stream);
  const { recipe, view } = await readerViewOf(opts, args, ctx, "msg");
  const entries = entriesIn(view);
  const mine = entries.filter((entry) => entry.stream === stream);
  let prev = textArg(args, "prev");
  if (prev !== null) {
    if (!mine.some((entry) => entry.title === prev)) {
      throw new CallRefusal("prev-unknown", `"${prev}" names no entry of stream ${stream} this view holds`, cureCall("get", { filter: `[lares.heads[${stream}]]` }));
    }
  } else {
    const heads = headsOf(mine, entries, stream);
    if (heads.length > 1) throw new CallRefusal("stream-forked", `stream ${stream} shows ${heads.length} heads (${heads.join(", ")}); name the one this msg follows`, forkCure(stream, heads, note));
    prev = heads[0] ?? null;
  }
  const h8 = birthHashOf({ stream, prev, re, to, about, note: whole ?? note });
  const title = entryTitleOf(stream, h8, slugOf(textArg(args, "slug") ?? note));
  // THE WRITER STAMPS ITS ENTRY: `created` and `modified` annotate when the entry landed (a later rite, o-takiage's burn day,
  // reads its day off the entry), and decide nothing: the title rides the birth fields alone, and order rides `prev`.
  const stamp = stringifyDate(new Date());
  const fields: Record<string, string> = { stream, note, created: stamp, modified: stamp, ...(whole === null ? {} : { text: whole }) };
  if (prev !== null) fields["prev"] = prev;
  if (re.length > 0) fields["re"] = stringifyList(re);
  if (to !== null) fields["to"] = to;
  if (to !== null && sender !== null) fields["from"] = sender;
  if (about !== null) fields["about"] = about;
  if (topic !== null) fields["topic"] = topic;
  if (scent !== null) fields["scent"] = scent;
  if (supersedes.length > 0) fields["supersedes"] = stringifyList(supersedes);
  if (writer !== null) fields["writer"] = writer;
  if (bearing !== null) fields["bearing"] = bearing;
  for (const [arg, field] of PANEL) { const value = lineOf(args, arg, field); if (value !== null) fields[field] = value; }
  const launch = args["launch"];
  if (launch !== null && typeof launch === "object") for (const key of LAUNCH_FIELDS) { const value = lineOf(launch as Record<string, unknown>, key, key); if (value !== null) fields[key] = value; }
  const root = streamRootOf(stream);
  const founds = view.getTiddler(root) === undefined;
  const rootFields: Record<string, string> = { stream };
  const worn = ctx.worn?.group ?? ctx.worn?.presenter ?? ctx.presenter;
  if (typeof worn === "string" && worn !== "") rootFields["face"] = worn;
  for (const key of ROOT_FIELDS) { const value = lineOf(args, key, key); if (value !== null) rootFields[key] = value; }
  const container = containerOf(args);
  const dry = typeof args["dry"] === "string" ? args["dry"] : null;
  const answer = (receipt: Record<string, unknown>, extra: Record<string, unknown> = {}): Record<string, unknown> => ({
    ...receipt,
    has: hasLine(title, [param("stream", stream), ...(prev !== null ? [param("prev", prev)] : []), ...(to !== null ? [param("to", to)] : []), param("h8", h8)], note),
    recipe, stream, title, prev, root, founded: founds && dry === null, ...extra,
  });
  if (dry !== null) {
    const receipt = await put({ ...container, title, fields, create: true, dry }, ctx);
    return answer(receipt, { founds });
  }
  // THE ROOT FIRST, where none stands: a second writer racing the founding meets `exists`, and the entry lands beside it.
  if (founds) await put({ ...container, title: root, fields: rootFields, create: true }, ctx);
  else if (ROOT_FIELDS.some((key) => rootFields[key] !== undefined)) {
    const named = Object.fromEntries(ROOT_FIELDS.filter((key) => rootFields[key] !== undefined).map((key) => [key, rootFields[key]!]));
    await put({ ...container, title: root, fields: named }, ctx);
  }
  const landed = await put({ ...container, title, fields, create: true }, ctx);
  const stands = String(landed["decision"] ?? "") === "put";
  // The seat hears the beat only once the beat stands: a refused or dry landing moves no cursor.
  if (seat !== null && stands) await put({ ...containerOf(args), title: seat, fields: { [HEARD_FIELD]: title } }, ctx);
  // THE ONE ROAD: the wire pass lands the addressee's record off this entry; the door names where it lands.
  // A place's address names the island word the pass crosses to (`place`), read through the island book when the entry lands.
  const target = stands && to !== null ? msgTargetOf(to) : null;
  const delivers = target === null ? null : shrineMsgTitle(to!, sender ?? shrineOfPet(stream), title);
  const place = target === null ? null : msgLandingOf(target).place;
  return answer(landed, { ...(seat === null ? {} : { heard: seat }), ...(delivers === null ? {} : { delivers }), ...(place === null ? {} : { place }) });
}

/** The msg door over one wiki's engine: inbox, retract, or a landing, as the call's depth names it. */
export function makeMsgReactor(opts: TiddlerVerbOptions): VerbReactor {
  const put = makeTiddlerPutReactor(opts);
  const del = makeTiddlerDeleteReactor(opts);
  return async (args, ctx) => {
    if (args["read"] === "inbox") return readInbox(opts, args, ctx);
    if (args["retract"] === true) return retract(opts, del, args, ctx);
    if (args["mend"] === true) return mend(opts, put, args, ctx);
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
