/*
 * lares-hear-core — THE BODY HEARS BETWEEN CALLS (lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens/hooks.serve.every-hand, the
 * familiar's design, ahi-nalu). After each tool call (PostToolUse) and at each turn's start (UserPromptSubmit) a summoned body
 * reads what changed on its own pins since it last heard: its stream, its shrine's `#/intent` and `#/kulana`, and its inbox (the
 * msgs whose `msg-to` names this stream, its shrine or its pet). Where something moved it hands ONE compact block (who, the `lar:`
 * address, the note's first line; never the whole text) and moves its cursor; where nothing moved it hands NOTHING, no "no news"
 * line, so a quiet stream costs the body no context (the operator: "Iris should remain silent if there's no changes in this
 * stream's inbox, to avoid context-stutter/bloat-drift").
 *
 * THE CURSOR RESTS IN RECORDS, never a clock and never a scratch file: `lar:///ha.ka.ba/memory/seat/<pet>/ear-<bearing>` under the
 * stream's own realm, its text one JSON map of each pin's length and digest. The first hearing on a stream (no cursor yet) only
 * lays it, since the wake read the stream whole; a cursor moves only where something moved, so a quiet call writes nothing.
 *
 * Every read and write rides injected doors (`deps.read`, `deps.title`, `deps.write`), so a test runs no CLI. Pure otherwise.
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

/**
 * What moved on one pin: where it grew by an append, the first line its new tail touches (read from that line's start, so an
 * append inside a line reads whole); else the first line of its whole text.
 */
export function movedLine(text, was) {
  if (was && typeof was.n === "number" && was.n <= text.length && digest(text.slice(0, was.n)) === was.h) {
    const from = text[was.n] === "\n" || was.n === 0 ? was.n : text.lastIndexOf("\n", was.n - 1) + 1;
    return firstLine(text.slice(from));
  }
  return firstLine(text);
}

/**
 * The pins as read now: `{ key: { title, who, text } }`. `stream` is the stream's text, `shrine` the shrine's, `inbox` the msgs'
 * texts by title (the stream's own record excluded: it rides its own pin).
 */
export function pinsOf(at, { stream = null, shrine = null, inbox = {} }) {
  const pins = {};
  if (typeof stream === "string") pins[at.title] = { title: at.title, who: "your stream", text: stream };
  for (const slot of HEARD_SLOTS) {
    const body = typeof shrine === "string" ? slotBody(shrine, slot) : null;
    if (body !== null) pins[`${at.shrine}${slot}`] = { title: `${at.shrine}${slot}`, who: "your shrine", text: body };
  }
  for (const [title, text] of Object.entries(inbox)) if (title !== at.title && typeof text === "string") pins[title] = { title, who: "inbox", text };
  return pins;
}

/** The pins that moved since `was` (a pin new to the cursor counts as moved), each with its line. */
export function movedOf(pins, was) {
  return Object.entries(pins)
    .filter(([key, p]) => { const w = was[key]; return !w || w.h !== digest(p.text) || w.n !== p.text.length; })
    .map(([key, p]) => ({ key, title: p.title, who: p.who, line: movedLine(p.text, was[key]) }));
}

/** The one block a hearing hands: who, the address, the note's first line; never the whole text. */
export function hearBlock(at, moved) {
  const lines = moved.map((m) => `· ${m.who} · ${m.title}${m.line === "" ? "" : ` · ${m.line}`}`);
  return `Iris hears ${moved.length} moved on ${at.title} since your last call (read any whole: lares get title=<address> aperture=arc${at.recipe ? ` recipe=${at.recipe}` : ""}):\n${lines.join("\n")}`;
}

/**
 * One hearing. `deps.read(filter, recipe)` answers `{title: text}` (null where the door refused); `deps.title(title, recipe)`
 * answers one record's fields (null where none); `deps.write(title, text, recipe)` lays the cursor. `move=false` (Stop) reads
 * the count and moves nothing; `skip(title)` names a pin another pour already handed this call. Answers `{ block, pending }`: the block to hand (null where nothing moved), the count moved.
 */
export function hearOnce(at, deps, { move = true, skip = () => false } = {}) {
  const ear = earTitle(at);
  const realm = deps.read(`[[${at.title}]] [[${ear}]] ${inboxFilter(at)}`, at.recipe);
  if (realm === null) return { block: null, pending: 0 };
  const shrine = deps.read(`[[${at.shrine}]]`, null)?.[at.shrine] ?? null;
  const inbox = Object.fromEntries(Object.entries(realm).filter(([t]) => t !== at.title && t !== ear));
  const pins = pinsOf(at, { stream: realm[at.title] ?? null, shrine, inbox });
  const was = realm[ear] === undefined ? null : cursorOf(realm[ear]);
  const now = Object.fromEntries(Object.entries(pins).map(([k, p]) => [k, markOf(p.text)]));
  if (was === null) {
    if (move) deps.write(ear, JSON.stringify({ stream: at.title, pins: now }), at.recipe);
    return { block: null, pending: 0 };
  }
  const all = movedOf(pins, was);
  if (all.length === 0) return { block: null, pending: 0 };
  if (!move) return { block: null, pending: all.length };
  // A pin the ewer already poured this call (`skip`) moves the cursor with the rest and hands no second line.
  const moved = all.filter((m) => !skip(m.title));
  // Each inbox msg names its sender (`msg-from`), read off its own record: only the moved ones, never the whole inbox.
  for (const m of moved) {
    if (m.who !== "inbox") continue;
    const from = deps.title?.(m.title, at.recipe)?.["msg-from"];
    if (typeof from === "string" && from.trim() !== "") m.who = from.trim();
  }
  deps.write(ear, JSON.stringify({ stream: at.title, pins: now }), at.recipe);
  return { block: moved.length === 0 ? null : hearBlock(at, moved), pending: moved.length };
}

/** Stop's notice: a pending count alone, never the block and never a stop held. */
export const pendingLine = (at, n) => `Iris: ${n} unheard on ${at.title}; the next tool call or turn hands them.`;
