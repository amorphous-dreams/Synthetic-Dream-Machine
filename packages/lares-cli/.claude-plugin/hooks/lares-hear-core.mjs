/*
 * lares-hear-core — IRIS'S EWER, THE BODY HEARS BETWEEN CALLS (lar:///ha.ka.ba/shrine/sprite/iris#/ewer;
 * lar:///ha.ka.ba/memory/rulings/the-breath-om-ah-hum). After each tool call (PostToolUse) and at each turn's start (UserPromptSubmit)
 * a summoned body reads what moved on its pins since it last heard:
 *
 *   your stream     its own stream tiddler `<shrine>/<bearing>` (orders a hand adds mid-stream)
 *   a sibling       every other stream tiddler under its shrine: their ahs, so the arms of one Spirit breathe as one animal
 *   your shrine     the shrine's `#/intent` and `#/kulana`
 *   the inbox       every msg in the one msg shape (lar:///ha.ka.ba/memory/rulings/one-msg-shape) whose `msg-to` names this stream,
 *                   its shrine or its pet, read in the stream's own wiki and in the shrine's; each line names its `msg-from`
 *
 * Where something moved it hands ONE compact block (who, the `lar:` address, the first line a stream or a sibling moved by) and moves
 * its cursor; where nothing moved it hands NOTHING, no "no news" line (the operator: "Iris should remain silent if there's no changes
 * in this stream's inbox, to avoid context-stutter/bloat-drift"). Each move hands once.
 *
 * A MSG POURS WHOLE (lar:///ha.ka.ba/memory/rulings/msg-carries-whole-words): a msg's words land multi-line and uncapped in the
 * entry its `caused-by` names (the wire pass carries the note's one line alone), so the ear reads that entry and hands the msg's
 * whole words, indented under its line; a msg is addressed speech, never a log line to skim.
 *
 * NEVER ITS OWN BREATH ECHOED BACK. A body hears no msg its own stream sent, and no line its own tool call wrote into its stream:
 * the call's words (`said`, read off the hook's input) name what this body just landed, so a tail line those words carry reads as
 * its own ah and moves the cursor unheard. A hand's order landing in the same stream still reads.
 *
 * THE CURSOR RESTS IN RECORDS, never a clock and never a scratch file: `lar:///ha.ka.ba/memory/seat/<pet>/ear-<bearing>` in the
 * shrine's wiki (never the stream's realm: hum's fold and the landed sweep read `seat/<pet>/` beside the shrine, so the cursor leaves
 * with the pet's other seat traces), its text one JSON map of each pin's length and digest. The first hearing on a stream (no cursor yet) only lays
 * it, since the wake read the stream whole; a cursor moves only where something moved, so a quiet call writes nothing.
 *
 * Every read and write rides injected doors (`deps.read`, `deps.write`), so a test runs no CLI. Pure otherwise.
 */
import { createHash } from "node:crypto";

/** The summoned stream a body serves (`LARES_SUMMONED=<pet>@<address>`): its pet, title, address, shrine, bearing and realm. */
export function summonedOf(env) {
  const raw = String(env?.LARES_SUMMONED ?? "").trim();
  const at = raw.indexOf("@");
  if (at < 0) return null;
  const address = raw.slice(at + 1);
  const m = /^lar:\/\/([a-z][a-z0-9-]{0,62})?\/(ha\.ka\.ba\/shrine\/spirit\/([a-z0-9][a-z0-9-]{0,62})\/([a-z0-9][a-z0-9._-]*))$/.exec(address);
  if (m === null || m[3] !== raw.slice(0, at)) return null;
  return { pet: m[3], title: `lar:///${m[2]}`, address, shrine: `lar:///ha.ka.ba/shrine/spirit/${m[3]}`, bearing: m[4], recipe: m[1] ?? null };
}

/** Where a stream's hearing cursor rests: the memory stage's seat class, one record per stream (a segment holds no dot). */
export const earTitle = (at) => `lar:///ha.ka.ba/memory/seat/${at.pet}/ear-${at.bearing.replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "")}`;

/** The shrine slots a body hears. */
export const HEARD_SLOTS = Object.freeze(["#/intent", "#/kulana"]);

/** The inbox read: every msg whose `msg-to` names this stream (either form), its shrine (either form) or its pet. */
export function inboxFilter(at) {
  const realm = at.recipe === null ? [] : [`lar://${at.recipe}/${at.shrine.slice("lar:///".length)}`];
  const names = [...new Set([at.address, at.title, at.shrine, ...realm, at.pet])];
  return names.map((n) => `[field:msg-to[${n}]]`).join(" ");
}

/** The body of one `<<~ ahu slot=`#/x`>>` … `<<~/ahu>>` slot inside a record's text, or null where it stands absent. */
export function slotBody(text, slot) {
  const open = `<<~ ahu slot=\`${slot}\`>>`;
  const from = String(text ?? "").indexOf(open);
  if (from < 0) return null;
  const rest = String(text).slice(from + open.length);
  const end = rest.indexOf("<<~/ahu>>");
  return (end < 0 ? rest : rest.slice(0, end)).trim();
}

const digest = (text) => createHash("sha256").update(text).digest("hex").slice(0, 16);

/** One pin's mark in the cursor: its length and digest, enough to tell an append (a new tail) from a rewrite. */
export const markOf = (text) => ({ n: text.length, h: digest(text) });

/** The cursor a record's text holds, or null where none stands (or it reads as no map). */
export function cursorOf(text) {
  try {
    const v = JSON.parse(String(text ?? ""));
    return v !== null && typeof v === "object" && !Array.isArray(v) && v.pins !== null && typeof v.pins === "object" ? v.pins : null;
  } catch { return null; }
}

const firstLine = (text, chars = 160) => {
  const line = String(text).split("\n").map((l) => l.trim()).find((l) => l !== "") ?? "";
  return line.length > chars ? `${line.slice(0, chars - 1)}…` : line;
};

/** The lines a pin's append added since `was` (read from the first touched line's start), or null where the pin was rewritten. */
export function tailLines(text, was) {
  if (!(was && typeof was.n === "number" && was.n <= text.length && digest(text.slice(0, was.n)) === was.h)) return null;
  const from = text[was.n] === "\n" || was.n === 0 ? was.n : text.lastIndexOf("\n", was.n - 1) + 1;
  return text.slice(from).split("\n").map((l) => l.trim()).filter((l) => l !== "");
}

/**
 * What moved on one pin: where it grew by an append, the first line its new tail touches (read from that line's start, so an
 * append inside a line reads whole); else the first line of its whole text.
 */
export function movedLine(text, was) {
  const tail = tailLines(text, was);
  return tail === null ? firstLine(text) : firstLine(tail.join("\n"));
}

/** A word as the echo tell compares it: letters and digits alone, so a shell's quoting and a JSON escape never hide a line. */
const bare = (text) => String(text).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

/** Every string a tool call's input carries (Claude and Codex `tool_input`, Copilot `toolArgs`), joined: what the call said. */
export function saidOf(input) {
  const out = [];
  const walk = (v, depth) => {
    if (depth > 6 || v === null || v === undefined) return;
    if (typeof v === "string") { out.push(v); if (/^\s*[{[]/.test(v)) { try { walk(JSON.parse(v), depth + 1); } catch { /* words alone */ } } }
    else if (Array.isArray(v)) for (const x of v) walk(x, depth + 1);
    else if (typeof v === "object") for (const x of Object.values(v)) walk(x, depth + 1);
  };
  walk(input?.tool_input ?? input?.toolArgs ?? null, 0);
  return out.join("\n");
}

/** The tail lines this body's own call did not say: a hand's words, a sibling's; its own ah drops. */
export function unsaidLines(lines, said) {
  const words = bare(said);
  if (words === "") return lines;
  return lines.filter((line) => { const b = bare(line); return b !== "" && !words.includes(b); });
}

/** A record as a read door answers it: its fields (text among them); a bare string reads as its text. */
const recordOf = (v) => (typeof v === "string" ? { text: v } : v !== null && typeof v === "object" ? v : { text: "" });
const field = (r, key) => (typeof r?.[key] === "string" ? r[key].trim() : "");

/**
 * A msg's words as its pin holds them: its text, else its `note` (a hand's msg the wire pass landed carries its note as a field),
 * else what fired and what it asks (a papalohe msg carries no words); its cause beside.
 */
export function msgText(r, words = "") {
  const body = String(words ?? "").trim() || field(r, "text") || field(r, "note") || `${field(r, "listenable") || "?"} -> ${field(r, "subscribable") || "?"}`;
  const cause = field(r, "caused-by");
  return cause === "" ? body : `${body}\n(caused-by ${cause})`;
}

/** The names a body's own stream answers to, as a `msg-from` spells it. */
const selfNames = (at) => new Set([at.title, at.address, ...(at.recipe === null ? [] : [`lar://${at.recipe}/${at.title.slice("lar:///".length)}`])]);

/** The bearing a sibling stream tiddler holds under the shrine (`<shrine>/<bearing>`, one segment), or null for any other title. */
export function siblingOf(at, title) {
  if (!title.startsWith(`${at.shrine}/`) || title === at.title) return null;
  const rest = title.slice(at.shrine.length + 1);
  return rest !== "" && !rest.includes("/") ? rest : null;
}

/**
 * A STREAM'S WORDS, ITS ENTRIES COMPOSED IN (ah.lands.as-its-own-entry; the one law `streamWordsOf` holds in @lararium/mesh
 * spirit-stack): the head's brief, then each entry `<stream>/ah/<h8>` (one holding its `bearing`) in the order it breathed, so a
 * new breath reads as an appended tail. `records` maps titles to fields.
 */
export function composedText(title, head, records) {
  const prefix = `${title}/ah/`;
  const ahs = Object.entries(records)
    .filter(([t, v]) => t.startsWith(prefix) && field(recordOf(v), "bearing") !== "")
    .map(([t, v]) => ({ t, created: field(recordOf(v), "created"), text: String(recordOf(v).text ?? "").replace(/\s+$/, "") }))
    .sort((a, b) => (a.created === b.created ? (a.t < b.t ? -1 : 1) : a.created < b.created ? -1 : 1));
  return [String(head ?? "").replace(/\s+$/, ""), ...ahs.map((a) => a.text)].filter((t) => t !== "").join("\n");
}

/**
 * The pins as read now: `{ key: { title, who, text, self? } }`. `stream` is the stream's text, `shrine` the shrine's, `records`
 * every other record the reads answered by title (siblings and msgs, each as its fields); the stream's own record rides its pin.
 */
export function pinsOf(at, { stream = null, shrine = null, slots = {}, records = {}, inbox = undefined, causes = {} }) {
  const pins = {};
  if (typeof stream === "string") pins[at.title] = { title: at.title, who: "your stream", text: stream, self: true };
  for (const slot of HEARD_SLOTS) {
    // A slot rests as its own record (`<shrine>#/intent`), else inside the shrine's text.
    const body = typeof slots[slot] === "string" ? slots[slot].trim() : typeof shrine === "string" ? slotBody(shrine, slot) : null;
    if (body !== null) pins[`${at.shrine}${slot}`] = { title: `${at.shrine}${slot}`, who: "your shrine", text: body };
  }
  const mine = selfNames(at);
  const all = { ...records, ...(inbox ?? {}) };
  for (const [title, raw] of Object.entries(all)) {
    if (title === at.title || title === earTitle(at)) continue;
    const r = recordOf(raw);
    if (field(r, "msg-to") !== "" || inbox?.[title] !== undefined) {
      const from = field(r, "msg-from");
      if (mine.has(from)) continue;
      const cause = causes[field(r, "caused-by")];
      pins[title] = { title, who: from || "inbox", text: msgText(r, cause === undefined ? "" : field(recordOf(cause), "text")), whole: true };
      continue;
    }
    const bearing = siblingOf(at, title);
    if (bearing !== null && typeof r.text === "string") pins[title] = { title, who: `sibling ${bearing}`, text: composedText(title, r.text, all) };
  }
  return pins;
}

/** The pins that moved since `was` (a pin new to the cursor counts as moved), each with its line; `said` drops this body's own ah. */
export function movedOf(pins, was, said = "") {
  const out = [];
  for (const [key, p] of Object.entries(pins)) {
    const w = was[key];
    if (w && w.h === digest(p.text) && w.n === p.text.length) continue;
    if (p.self) {
      const tail = tailLines(p.text, w);
      if (tail !== null) {
        const heard = unsaidLines(tail, said);
        if (heard.length === 0) continue;
        out.push({ key, title: p.title, who: p.who, line: firstLine(heard.join("\n")) });
        continue;
      }
    }
    out.push({ key, title: p.title, who: p.who, line: p.whole ? p.text.trim() : movedLine(p.text, w) });
  }
  return out;
}

/** The msgs' causes to read whole: every `caused-by` a msg record among `records` names. */
export function causesOf(records) {
  const out = new Set();
  for (const raw of Object.values(records)) {
    const r = recordOf(raw);
    const cause = field(r, "caused-by");
    if (field(r, "msg-to") !== "" && cause !== "" && /^lar:/.test(cause)) out.add(cause);
  }
  return [...out];
}

/** The one block a hearing hands: who, the address, the note's first line; never the whole text. */
export function hearBlock(at, moved) {
  const lines = moved.map((m) => {
    const [head = "", ...rest] = m.line.split("\n");
    return `· ${m.who} · ${m.title}${head === "" ? "" : ` · ${head}`}${rest.map((l) => `\n    ${l}`).join("")}`;
  });
  return `Iris hears ${moved.length} moved on ${at.title} since your last call (read any whole: lares get title=${at.recipe ? `lar://${at.recipe}/<root>/<path>` : "<address>"} aperture=arc):\n${lines.join("\n")}`;
}

/**
 * One hearing. `deps.read(filter, recipe)` answers `{title: fields}` (a bare string reads as the text; null where the door
 * refused); `deps.write(title, text)` lays the cursor. `move=false` (Stop) reads the count and moves nothing; `said` carries the
 * call's own words (`saidOf`). Answers `{ block, pending }`:
 * the block to hand (null where nothing moved), the count moved.
 */
export function hearOnce(at, deps, { move = true, said = "" } = {}) {
  const ear = earTitle(at);
  const realm = deps.read(`[[${at.title}]] [prefix[${at.shrine}/]] ${inboxFilter(at)}`, at.recipe);
  if (realm === null) return { block: null, pending: 0 };
  // THE SHRINE'S WIKI: the shrine record, the msgs landed beside it (`lares msg` lands where the call rides; the default wiki), and
  // the cursor, which rests beside its shrine so the pet's fold and landed sweep (they read `seat/<pet>/` there) take it.
  const home = deps.read(`[[${at.shrine}]] [prefix[${at.shrine}#/]] [[${ear}]] ${inboxFilter(at)}`, null) ?? {};
  const shrineRec = home[at.shrine] === undefined ? null : recordOf(home[at.shrine]);
  const records = {};
  for (const [t, v] of Object.entries(realm)) if (t !== at.title) records[t] = v;
  const inbox = {};
  for (const [t, v] of Object.entries(home)) if (t !== at.shrine && t !== ear && records[t] === undefined && field(recordOf(v), "msg-to") !== "") inbox[t] = v;
  const streamRec = realm[at.title] === undefined ? null : recordOf(realm[at.title]);
  // A MSG POURS WHOLE: the entries the msgs name as their cause, read in the wiki the msg door lands them in.
  const named = causesOf({ ...records, ...inbox });
  const causes = named.length === 0 ? {} : (deps.read(named.map((t) => `[[${t}]]`).join(" "), null) ?? {});
  const slots = Object.fromEntries(HEARD_SLOTS.map((slot) => [slot, home[`${at.shrine}${slot}`] === undefined ? undefined : String(recordOf(home[`${at.shrine}${slot}`]).text ?? "")]));
  const pins = pinsOf(at, { stream: streamRec === null ? null : composedText(at.title, streamRec.text, records), shrine: shrineRec === null ? null : String(shrineRec.text ?? ""), slots, records, inbox, causes });
  const was = home[ear] === undefined ? null : cursorOf(recordOf(home[ear]).text);
  const now = Object.fromEntries(Object.entries(pins).map(([k, p]) => [k, markOf(p.text)]));
  if (was === null) {
    if (move) deps.write(ear, JSON.stringify({ stream: at.title, pins: now }));
    return { block: null, pending: 0 };
  }
  const changed = Object.entries(now).some(([k, m]) => !was[k] || was[k].h !== m.h || was[k].n !== m.n);
  const all = movedOf(pins, was, said);
  if (!move) return { block: null, pending: all.length };
  if (!changed) return { block: null, pending: 0 };
  // This body's own ah moves the cursor with the rest and hands no line.
  deps.write(ear, JSON.stringify({ stream: at.title, pins: now }));
  return { block: all.length === 0 ? null : hearBlock(at, all), pending: all.length };
}

/** Stop's notice: a pending count alone, never the block and never a stop held. */
export const pendingLine = (at, n) => `Iris: ${n} unheard on ${at.title}; the next tool call or turn hands them.`;
