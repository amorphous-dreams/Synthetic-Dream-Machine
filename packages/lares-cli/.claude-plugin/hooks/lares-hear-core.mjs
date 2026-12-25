/*
 * lares-hear-core — IRIS'S EWER, THE BODY HEARS BETWEEN CALLS (lar:///ha.ka.ba/shrine/sprite/iris#/ewer;
 * lar:///ha.ka.ba/memory/rulings/the-breath-om-ah-hum). After each tool call (PostToolUse) and at each turn's start (UserPromptSubmit)
 * a summoned body hears what moved on its pins since it last heard: its own stream and its entries, its siblings and theirs, its
 * shrine's `#/intent` and `#/kulana`, and every msg in the one msg shape whose `msg-to` names this stream, its shrine or its pet.
 * Where something moved it hands ONE compact block; where nothing moved, NOTHING. Each move hands once; a msg pours whole; a
 * body never hears its own breath echoed back.
 *
 * THE EWER HEARS IN WIKITEXT (lar:///ha.ka.ba/course/the-ewer-pours-in-wikitext): the pins, the marks, what moved and the block
 * live in the island, `$:/lares/ewer/pour` (the memetic-wikitext plugin), run by the `ewer-pour` door; the marks rest at
 * `$:/state/lares/ewer/<pet>/<bearing>/<wiki>`, so no process holds them. This module names the stream and the pins a hearing
 * forwards (`hearingsOf`), and what a hook reads off its input.
 */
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

const FAMILIAR = /^(?:lar:\/\/)?([a-z0-9][a-z0-9-]{0,62}):familiar(?:@[^\s/]+)?\/([a-z0-9-]+\.[a-z0-9-]+\.[a-z0-9-]+)$/;

/** The stream mark a familiar's session title (`<pet>:familiar[@<host>]/<a.b.c>`) names, in the launch's own shape, or null. */
export function familiarMark(title) {
  const m = FAMILIAR.exec(String(title ?? "").trim());
  return m === null ? null : `${m[1]}@lar:///ha.ka.ba/shrine/spirit/${m[1]}/${m[2]}`;
}

/**
 * THE STREAM A FAMILIAR'S SESSION SERVES (spirit-streams-hold-parity): its title names the pet and the bearing outright, so its wake
 * and its end ride the road a summoned body's do, read by the one reader (`summonedOf`). Null where the title names no bearing.
 */
export const familiarStream = (title) => { const mark = familiarMark(title); return mark === null ? null : summonedOf({ LARES_SUMMONED: mark }); };

/** The names a msg reaches this stream by: the stream (either form), its shrine (either form), its pet. A sibling's own name reaches the sibling alone. */
export function toNames(at) {
  const realm = at.recipe === null ? [] : [`lar://${at.recipe}/${at.shrine.slice("lar:///".length)}`];
  return [...new Set([at.address, at.title, at.shrine, ...realm, at.pet])];
}

/** The inbox read: every msg whose `msg-to` holds one of those names. */
export const inboxFilter = (at) => toNames(at).map((n) => `[field:msg-to[${n}]]`).join(" ");

/** The names a body's own stream answers to, as a `msg-from` spells it. */
const selfNames = (at) => [at.title, at.address, ...(at.recipe === null ? [] : [`lar://${at.recipe}/${at.title.slice("lar:///".length)}`])];

/** What one pour holds, in characters: Claude keeps a hook's words whole only under 10,000, and the head line and the seat's own line ride beside the pour. */
export const CUP = 8800;

/** The wikis a spirit's streams breathe in: home (null, the worn face's daemon wiki), then the wiki of each place that wakes a mind. */
export const PLACES = Object.freeze([null, "herm", "forge"]);

/**
 * The hearings one ask forwards, one per wiki the spirit breathes in (an act runs in one wiki's engine): a sibling's mark reaches a
 * stream wherever either of them rests (lar:///ha.ka.ba/memory/rulings/ahs-flow-to-every-stream-msg-goes-direct). Every hearing
 * reads the same pins: the shrine's slots, its streams and their entries, and the inbox. The stream's own wiki comes first.
 */
export function hearingsOf(at) {
  const params = {
    "ewer-shrine": at.shrine, "ewer-bearing": at.bearing, "ewer-room": String(CUP),
    "ewer-to": toNames(at).map((n) => `[[${n}]]`).join(" "), "ewer-self": selfNames(at).map((n) => `[[${n}]]`).join(" "),
    "ewer-pins": `[[${at.title}]] [prefix[${at.shrine}/]] [[${at.shrine}#/intent]] [[${at.shrine}#/kulana]] ${inboxFilter(at)}`,
  };
  return [...new Set([at.recipe, ...PLACES])].map((recipe) => ({ recipe, key: `${at.pet}/${at.bearing}/${recipe ?? "home"}`, params: { ...params } }));
}

/** A line as the asker can follow it: a record another wiki holds names that wiki in its address. */
export const lineAt = (recipe, line) => (recipe === null ? line : line.replace(/^(· .*? · )lar:\/\/\//, `$1lar://${recipe}/`));

/** The one block a hearing hands: its head, then each moved line the wikis rendered. */
export const hearBlock = (at, lines, more = 0) =>
  `Iris hears ${lines.length} moved on ${at.title} since your last call (read any whole: lares get title=<address> aperture=arc):\n${lines.join("\n")}${more > 0 ? `\n· ${more} more wait: they pour at your next calls` : ""}`;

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

/** Stop's notice: a pending count alone, never the block and never a stop held. */
export const pendingLine = (at, n) => `Iris: ${n} unheard on ${at.title}; the next tool call or turn hands them.`;
