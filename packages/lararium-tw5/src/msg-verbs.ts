/**
 * msg-verbs — `msg`, THE DOOR THAT LANDS AN ENTRY (lar:///ha.ka.ba/kahua/memory/course/comms-ux-enacts landings 14 and 15; the
 * carrier lar:///engine.msg.lands, address `lar:///engine.msg.lands`, a candidate).
 *
 *   msg { recipe, stream, note, to?, re?, about?, verdict?, slug?, prev?, carry?, mode?, mood?, stance?, aperture?, span?, driftWard?, seat?, model?, mandate?, dry? }
 *       → { recipe, stream, title, prev, root, founded, decision, … the put's receipt }       one entry lands
 *   msg { recipe, stream, read: "inbox", about? } → { recipe, stream, inbox: [{ title, has, … }], total, clues: [{ title, has, about, ward }] }   (`mu=?0`)
 *   msg { recipe, stream, retract: true, title? } → { recipe, stream, title, decision: "retracted", withheld }   (`mu=00`)
 *   msg { recipe, stream, mend: true, order } → { recipe, stream, decision: "mended", heads, mended }   (the stated order re-links a forked stream; no order, no mend)
 *
 * ONE AFFORDANCE. A msg with no `to` lands on the caller's own stream (a thought, a note to self); with `to`, it addresses an
 * entity or one instance. A braid needs no verb: `re` takes several entries. A msg carries pointers, never prose briefs:
 * `about` names a title at its hash, `note` holds one line of 300 characters or fewer, and the entry's fields carry the writer's
 * `set` panel (`mode`, `mood`, `mu`, `stance`, `aperture`, `span`, `drift-ward`). The panel's tool-carry rides the `carry` param and
 * lands as the entry's `mu` field, since the call's own `mu` names the depth of the call (inbox, retract, dry).
 *
 * THE LOG GRAPH (`stream-entries`). The stream's root stands at `lar:///ha.ka.ba/kahua/memory/stream/<pet>-<n>` and names its
 * seat, face, model and mandate; the first msg founds it. Each entry lands at `<root>-<h8>-<slug>`, `h8` the first eight hex of
 * the SHA-256 over its birth fields (stream, prev, re, to, about, note), so its title never recomputes. `prev` takes the
 * stream's one head; a stream showing two heads refuses `stream-forked` and names each head as a call, and a `prev` naming no
 * entry of the stream refuses `prev-unknown`.
 *
 * SEEN, WITHOUT FLAGS OR CLOCKS. The inbox (`mu=?0`) reads the entries addressed to the stream (or its entity) that no entry of
 * the stream names directly in `re`, over the reader's view alone. Beside it stand the OPEN CLUES (`stream-entries`' `cluesOf`):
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
import type { VerbContext, VerbReactor } from "./verb-dispatcher.js";
import { makeTiddlerDeleteReactor, makeTiddlerPutReactor, readerViewOf, type ReaderViewWiki, type TiddlerVerbOptions } from "./tiddler-verbs.js";
import { CallRefusal, cureCall, type CallSeat } from "./modules/call.js";
import { dryDepthOf, muWordsOf } from "./modules/mu.js";
import { APERTURE_RANKS, isApertureFault, readAperture } from "./modules/aperture.js";
import { hasLine, param } from "./has-line.js";
import { NOTE_MAX, clueOf, chainOf, cluesOf, entryOf, entryTitleOf, headsOf, inboxOf, isAddress, isPetName, isRepoAddress, noteFault, readStream, reOf, slugOf, streamRootOf, oldStreamRootOf, type StreamClue, type StreamEntry } from "./stream-entries.js";
import { pointerStands, type PinWiki } from "./pointer-stands.js";
import { oldTwinOf } from "@lararium/mesh/stage-roots";
import { HEARD_FIELD, seatNamed } from "./stream-hearing.js";

/** The msg carrier's address. */
export const MSG_ADDRESS = "lar:///engine.msg.lands";
/** The waves' one control act: a control word lands as an entry to a repository branch (git-nalu's host loop answers it). */
export const WAVE_STEERS_ADDRESS = "lar:///engine.wave.steers";
/** The words the wave loop takes; finish, alone and bounce name a head's branch. Mirrors `GIT_CONTROLS` in @lararium/mesh/git-nalu. */
export const WAVE_CONTROLS: readonly string[] = ["take", "finish", "alone", "bounce", "raise", "hold-raise", "release-raise"];
const WAVE_HEAD_CONTROLS: readonly string[] = ["finish", "alone", "bounce"];
const SCENT_MODES = ["recruit", "alarm", "trail", "gather", "prime", "gift"] as const;

/** The panel fields an entry carries, as the call names them and as the entry's fields hold them. */
const PANEL: ReadonlyArray<readonly [arg: string, field: string]> = [
  ["mode", "mode"], ["mood", "mood"], ["carry", "mu"], ["stance", "stance"], ["aperture", "aperture"], ["span", "span"], ["driftWard", "drift-ward"],
];
/** The root fields a msg may name: the stream's seat, model and mandate (its face reads off the session). */
const ROOT_FIELDS = ["seat", "model", "mandate"] as const;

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
    throw new CallRefusal("stream-unnamed", "a msg names the stream it writes as (`<pet>#<n>`, the summoned instance's name)", cureCall("msg", { stream: "<pet>#<n>", note: "<one line>" }));
  }
  // A bare pet name names the Spirit's weave: its one shared stream, the first instance (`weave` reads `weave#1`).
  if (isPetName(stream)) return `${stream}#1`;
  if (readStream(stream) === null) {
    throw new CallRefusal("stream-malformed", `"${stream}" reads no stream name: a stream reads <pet>#<n>, the pet lowercase and hyphen-joined, the instance lowercase letters and digits`, cureCall("msg", { stream: "<pet>#<n>", note: "<one line>" }));
  }
  return stream;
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
  const note = typeof args["note"] === "string" ? args["note"].trim() : "";
  const fault = noteFault(note);
  if (fault !== null) {
    const cut = [...note.replace(/[\r\n]+/g, " ")].slice(0, NOTE_MAX).join("").trim();
    const why = fault === "note-needed" ? "a msg lands one line of note" : fault === "note-one-line" ? "a note holds one line" : `a note holds ${NOTE_MAX} characters or fewer (this one holds ${[...note].length}); a longer thought rides about= as a pointer`;
    throw new CallRefusal(fault, why, cureCall("msg", { stream, note: cut === "" ? "<one line>" : cut }));
  }
  const to = textArg(args, "to");
  if (to !== null && !isAddress(to)) {
    throw new CallRefusal("to-malformed", `"${to}" reads no address: to names an entity (lares-alpha), one instance (lares-alpha#00003) or a repository's branch (github.com/<owner>/<repo>@<branch>)`, cureCall("msg", { stream, to: "<pet>", note }));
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
  // THE QUEUE'S PROOF (GateFirstInTheForge): a queue line from a seated bench carries the small gate's verdict id, the revision
  // the door wrote its verdict over, so the wave can land that proof without gating an unchanged head again.
  const verdict = lineOf(args, "verdict", "verdict");
  if (verdict !== null && !/^[0-9a-f]{40}$/.test(verdict)) {
    throw new VerbRefusal("msg-verdict-malformed", `msg-verdict-malformed: verdict "${verdict}" reads no 40-hex revision (the one a door wrote its verdict over); nothing landed`);
  }
  const writer = lineOf(args, "writer", "writer");
  // THE CURSOR A BEAT MOVES (weave#/hearing): `heard` names the writer's seat, and once the entry lands that seat hears it.
  const heardWord = lineOf(args, "heard", "heard");
  const seatNew = heardWord === null ? null : seatNamed(heardWord);
  if (heardWord !== null && seatNew === null) {
    throw new CallRefusal("heard-malformed", `"${heardWord}" names no seat: heard names a seat by its record (lar:///ha.ka.ba/memory/seat/<pet>/<n>) or its instance (<pet>#<n>)`, cureCall("msg", { stream, heard: "<pet>#<n>", note }));
  }
  const { recipe, view } = await readerViewOf(opts, args, ctx, "msg");
  // DUAL READ: a seat mirror standing under the prior root takes the cursor there.
  const seatTwin = seatNew === null ? null : oldTwinOf(seatNew);
  const seat = seatNew !== null && seatTwin !== null && view.getTiddler(seatNew) === undefined && view.getTiddler(seatTwin) !== undefined ? seatTwin : seatNew;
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
  const h8 = birthHashOf({ stream, prev, re, to, about, note });
  const title = entryTitleOf(stream, h8, slugOf(textArg(args, "slug") ?? note));
  // THE WRITER STAMPS ITS ROW: `created` and `modified` annotate when the entry landed (a later rite, o-takiage's burn day,
  // reads its day off the row), and decide nothing: the title rides the birth fields alone, and order rides `prev`.
  const stamp = stringifyDate(new Date());
  const fields: Record<string, string> = { stream, note, created: stamp, modified: stamp };
  if (prev !== null) fields["prev"] = prev;
  if (re.length > 0) fields["re"] = stringifyList(re);
  if (to !== null) fields["to"] = to;
  if (about !== null) fields["about"] = about;
  if (topic !== null) fields["topic"] = topic;
  if (scent !== null) fields["scent"] = scent;
  if (supersedes.length > 0) fields["supersedes"] = stringifyList(supersedes);
  if (writer !== null) fields["writer"] = writer;
  if (verdict !== null) fields["verdict"] = verdict;
  for (const [arg, field] of PANEL) { const value = lineOf(args, arg, field); if (value !== null) fields[field] = value; }
  const newRoot = streamRootOf(stream);
  // DUAL READ: a stream founded under the prior root keeps its root there; a new stream founds under the new one.
  const oldRoot = oldStreamRootOf(stream);
  const root = view.getTiddler(newRoot) === undefined && view.getTiddler(oldRoot) !== undefined ? oldRoot : newRoot;
  const founds = view.getTiddler(root) === undefined;
  const rootFields: Record<string, string> = { stream };
  const worn = ctx.worn?.group ?? ctx.worn?.presenter ?? ctx.presenter;
  if (typeof worn === "string" && worn !== "") rootFields["face"] = worn;
  for (const key of ROOT_FIELDS) { const value = lineOf(args, key, key); if (value !== null) rootFields[key] = value; }
  const container = { ...containerOf(args), ...(typeof args["work"] === "string" && args["work"] !== "" ? { work: args["work"] } : {}) };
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
  // The seat hears the beat only once the beat stands: a refused or dry landing moves no cursor.
  if (seat !== null && String(landed["decision"] ?? "") === "put") await put({ ...containerOf(args), title: seat, fields: { [HEARD_FIELD]: title } }, ctx);
  return answer(landed, seat === null ? {} : { heard: seat });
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
  // THE WAVES' CONTROL (nalu-landings L4): one act for every control and every peer. It folds into a msg landing: the entry goes
  // to the repository branch, its note `control <word> [<branch>]`, its `about` the head's branch; the wave loop answers it.
  [WAVE_STEERS_ADDRESS]: {
    verb: "msg",
    fold: ({ control, branch, mu: _mu, ...rest }) => {
      const stream = typeof rest["stream"] === "string" ? rest["stream"] : "<pet>#<n>";
      const to = typeof rest["to"] === "string" ? rest["to"].trim() : "";
      const word = typeof control === "string" ? control.trim() : "";
      const head = typeof branch === "string" ? branch.trim() : "";
      if (!isRepoAddress(to)) throw new CallRefusal("wave-address", `"${to}" reads no repository branch: to names <host>/<owner>/<repo>@<branch>`, cureCall("engine.wave.steers", { stream, to: "<host>/<owner>/<repo>@<branch>", control: word || "take" }));
      if (!WAVE_CONTROLS.includes(word)) throw new CallRefusal("wave-control-unknown", `"${word}" names no wave control; the words: ${WAVE_CONTROLS.join(" · ")} (no word holds the waves: a hand that needs them aside takes the wave's own lock around its act, as lares rite kukulu and lares up do, and the wave runs again the instant the kernel frees it)`, cureCall("engine.wave.steers", { stream, to, control: "take" }));
      if (WAVE_HEAD_CONTROLS.includes(word) && head === "") throw new CallRefusal("wave-control-branch", `${word} names the head's branch`, cureCall("engine.wave.steers", { stream, to, control: word, branch: "<branch>" }));
      return { ...rest, to, note: head === "" ? `control ${word}` : `control ${word} ${head}`, ...(head === "" ? {} : { about: head }) };
    },
  },
});
