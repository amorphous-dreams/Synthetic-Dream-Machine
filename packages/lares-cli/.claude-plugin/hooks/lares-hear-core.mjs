/*
 * lares-hear-core — the stream a body serves and the hearings it asks. News arrives as one line a thing (who, its address, its
 * first line), rendered in the island by `$:/lares/ewer/pour`; the words stay whole where they rest. Msgs sent to the stream itself
 * reach it between tool calls; everything else (a sibling's ah, its shrine's slots, msgs to the shrine or pet) waits for a turn.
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
const selfNames = (at) => [...new Set([at.title, at.address, ...(at.recipe === null ? [] : [`lar://${at.recipe}/${at.title.slice("lar:///".length)}`])])];

/** What one pour holds, in characters: a few lines; the rest pour at the asks after. */
export const CUP = 2000;

/** The wikis a spirit's streams breathe in: home (null, the worn face's daemon wiki), then the wiki of each place that wakes a mind. */
export const PLACES = Object.freeze([null, "herm", "forge"]);

/**
 * The hearings of one stream, two per wiki the spirit breathes in (an act runs in one wiki's engine): `direct`, the msgs sent to
 * the stream itself, and the rest. Each keeps its own marks, so the two never take each other's words. The stream's own wiki first.
 */
export function hearingsOf(at) {
  const own = selfNames(at);
  const wide = toNames(at).filter((n) => !own.includes(n));
  const list = (names) => names.map((n) => `[[${n}]]`).join(" ");
  const msgs = (names) => names.map((n) => `[field:msg-to[${n}]]`).join(" ");
  const base = { "ewer-shrine": at.shrine, "ewer-bearing": at.bearing, "ewer-room": String(CUP), "ewer-self": list(own) };
  return [...new Set([at.recipe, ...PLACES])].flatMap((recipe) => {
    const key = `${at.pet}/${at.bearing}/${recipe ?? "home"}`;
    // A sibling's ahs, never its stream record or this stream's own words: the watch wakes on what a pour can hand on.
    const pins = `[[${at.title}]] [prefix[${at.shrine}/]has[bearing]search:title:literal[/ah/]!prefix[${at.title}/]] [[${at.shrine}#/intent]] [[${at.shrine}#/kulana]] ${msgs(wide)}`;
    return [
      // ONE WATCH A WIKI, over everything either hearing reads; its move stirs both.
      { recipe, direct: true, watch: null, key: `${key}/direct`, params: { ...base, "ewer-to": list(own), "ewer-pins": msgs(own) } },
      { recipe, direct: false, watch: `${msgs(own)} ${pins}`, key, params: { ...base, "ewer-to": list(wide), "ewer-pins": pins } },
    ];
  });
}

/** A line as the asker can follow it: a record another wiki holds names that wiki in its address. */
export const lineAt = (recipe, line) => (recipe === null ? line : line.replace(/^(· .*? · )lar:\/\/\//, `$1lar://${recipe}/`));
