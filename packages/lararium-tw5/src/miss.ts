/**
 * miss — WHAT A READER HEARS WHERE NO MEME OR TIDDLER STANDS (lar:///ha.ka.ba/lares/api/pono/here-and-home#/law): the kind, what stands
 * beneath the address, and what stands near it. It reads titles alone, and the caller passes only titles its reader may see.
 *
 * NEAR COMES FROM QUESTIONS, NEVER A SCORE: does a three-term root stand further along the path; does a plain title carry these
 * letters; does the same path stand under `lar:///ha.ka.ba`; and, for a word before a colon (`todo:road/crest`), does a full title
 * end so. A match sits beside the miss and never answers in its place.
 */
import type { Miss } from "@lararium/mesh/wiki-title";

const LAR = "lar:///";
const HOME = `${LAR}ha.ka.ba/`;
const BEARING = /^[^.#@]+\.[^.#@]+\.[^.#@]+(?:#|$)/;
const NAMES = 32;
const NEAR = 3;

const lettersOf = (path: string): string => {
  try { return decodeURIComponent(path).toLowerCase(); } catch { return path.toLowerCase(); }
};

export function missOf(asked: string, titles: Iterable<string>): Miss {
  const at = asked.replace(/\/+$/, "");
  const word = at.startsWith(LAR) ? null : /^[\w-]+:\/*(.+)$/.exec(at);
  const path = at.startsWith(LAR) ? at.slice(LAR.length) : word?.[1] ?? at;
  const parts = path.split("/");
  const root = parts.findIndex((part, i) => BEARING.test(part) && (i > 0 || !at.startsWith(LAR)));
  const paths = [path, ...(BEARING.test(parts[0]!) ? [parts.slice(1).join("/")] : [])].filter((p) => p !== "");
  const roads = [...(root < 0 ? [] : [`${LAR}${parts.slice(root).join("/")}`]), ...paths.map((p) => `${HOME}${p}`)].filter((a) => a !== at);
  const letters = new Set(paths.map(lettersOf));
  const beneath = new Set<string>(), stood = new Set<string>(), plain: string[] = [], tails: string[] = [];
  for (const title of titles) {
    const next = title.startsWith(at) ? /^(?:\/([^/#]+)|(#\/[^/]+))/.exec(title.slice(at.length)) : null;
    if (next !== null) beneath.add(next[1] ?? next[2]!);
    for (const road of roads) if (title === road || title.startsWith(`${road}/`)) stood.add(road);
    if (!title.startsWith("lar:")) { if (title !== asked && letters.has(title.toLowerCase())) plain.push(title); }
    else if (word !== null && title.endsWith(`/${path}`)) tails.push(title);
  }
  tails.sort((a, b) => a.length - b.length || a.localeCompare(b));
  const near = [...new Set([...roads.filter((road) => stood.has(road)), ...plain, ...tails])].slice(0, NEAR);
  return {
    kind: beneath.size === 0 ? "nothing-here" : "beneath-only",
    ...(beneath.size === 0 ? {} : { beneath: { count: beneath.size, names: [...beneath].sort().slice(0, NAMES) } }),
    ...(near.length === 0 ? {} : { near }),
  };
}
