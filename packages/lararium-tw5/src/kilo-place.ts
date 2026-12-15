/**
 * kilo-place: THE SPRITE'S DUTY, A PURE PASS BEHIND PORTS (lar:///ha.ka.ba/lares/docs/pono/spirit-circle/kilo). An owed intent
 * states what it asks and the needs it carries; the pass reads the place records the wiki holds, places the intent in two steps
 * (a hard filter on declared needs, then a soft preference), and writes the wake a keeper answers ~ or leaves the owed intent
 * visibly unmatched, naming the refusing clause. It launches nothing and reads no host: every fact arrives as a record.
 *
 * Records:
 *   `lar:///ha.ka.ba/memory/owed/<slug>` an owed intent: `need-<key>` fields (grant, act, cap, toolchain as word lists; shell,
 *       web, edit, lares-door, doors-only as yes/no; custody-class, realm as one word), an optional `place` it names, `landed`
 *       once it closed; every other field rides onto the wake (to, bearing, shrine, cap, model, prompt, note, about, act, ...).
 *   `lar:///ha.ka.ba/lararium/place/<slug>` a place's declared affordances (the porch's and the forge's own records).
 *   `lar:///ha.ka.ba/memory/wake/owed-<slug>` the wake kilo writes: `tags: wake`, `breath: ask`, `place`, `owed`.
 *   `lar:///ha.ka.ba/lararium/kau/kilo` the wiki's pointer: kilo wakes only where it stands; its `bound` names the crowding count.
 *   `lar:///ha.ka.ba/lararium/kilo/crowding` stands, aloud, while more owed intents stay open than the bound.
 */
import { STAGE_ROOT } from "@lararium/mesh/stage-roots";

export const OWED = `${STAGE_ROOT}owed/`;
export const WAKE = `${STAGE_ROOT}wake/`;
export const PLACE = "lar:///ha.ka.ba/lararium/place/";
export const KILO_POINTER = "lar:///ha.ka.ba/lararium/kau/kilo";
export const CROWDING = "lar:///ha.ka.ba/lararium/kilo/crowding";
/** The default summon place: a wake that names no place breathes on the herm lanai (ruling shrine-streams-as-tiddlers). */
export const DEFAULT_PLACE = "herm-lanai";
export const DEFAULT_BOUND = 12;

export type Fields = Readonly<Record<string, string>>;

/** The reads and writes the pass takes; a Map in a test, a TW5 wiki behind `modules/kilo` in an island. */
export interface PlaceWiki {
  get(title: string): Fields | undefined;
  put(fields: Fields): void;
  remove(title: string): void;
  titles(prefix: string): string[];
}

type NeedKind = "list" | "bool" | "scalar";
/** Each need an owed intent may name, the place field that answers it, and how the two compare. */
const NEEDS: Readonly<Record<string, readonly [field: string, kind: NeedKind]>> = {
  grant: ["grants", "list"], act: ["acts", "list"], cap: ["caps", "list"], toolchain: ["toolchain", "list"],
  shell: ["shell", "bool"], web: ["web", "bool"], edit: ["edit", "bool"], "lares-door": ["lares-door", "bool"], "doors-only": ["doors-only", "bool"],
  "custody-class": ["custody-class", "scalar"], realm: ["realm", "scalar"],
};
const NEED = "need-";
/** Fields kilo keeps for itself: they never ride from the owed intent onto the wake. */
const OWN = new Set(["title", "tags", "text", "place", "unmatched", "landed", "created", "modified", "creator", "modifier", "revision", "bag", "type"]);

const words = (s: string | undefined): string[] => (s ?? "").split(/\s+/).filter(Boolean);
const slugOf = (title: string, prefix: string): string => title.slice(prefix.length);

/** The needs an owed intent carries: its `need-*` fields, and its `cap` as a cap need (a place must run the harness it names). */
export function needsOf(owed: Fields): Map<string, string> {
  const needs = new Map<string, string>();
  for (const [k, v] of Object.entries(owed)) if (k.startsWith(NEED) && v.trim() !== "") needs.set(k.slice(NEED.length), v.trim());
  if (owed["cap"] && !needs.has("cap")) needs.set("cap", owed["cap"]);
  return needs;
}

/** One place's refusal of one need, or null where the place declares it. An unknown declaration never holds. */
function refusal(need: string, asked: string, place: Fields): string | null {
  const spec = NEEDS[need];
  if (spec === undefined) return `${need} (no place declares it; teach the place records the need first)`;
  const [field, kind] = spec, offered = place[field];
  if (kind === "list") {
    const have = words(offered);
    const lack = words(asked).filter((w) => !have.includes(w));
    return lack.length === 0 ? null : `${need} ${lack.join(" ")} (declares ${offered?.trim() || "none"})`;
  }
  if (kind === "bool") {
    if (asked !== "yes" && asked !== "no") return `${need} ${asked} (a need reads yes or no)`;
    return offered === asked ? null : `${need} ${asked} (declares ${offered || "nothing"})`;
  }
  return offered !== undefined && offered !== "unknown" && offered === asked ? null : `${need} ${asked} (declares ${offered || "nothing"})`;
}

export type Placement =
  | { readonly placed: string; readonly place: Fields }
  | { readonly placed: null; readonly clause: string };

/**
 * Orleans two-step. The hard filter keeps the places that declare every need; the soft preference then takes the place the
 * intent names, else the default summon place, else the first by slug. A named place that fails the filter refuses outright:
 * the intent asked for it, so no other place answers in its stead.
 */
export function placeOwed(owed: Fields, places: ReadonlyMap<string, Fields>): Placement {
  const needs = needsOf(owed);
  const named = owed["place"]?.trim() || null;
  const considered = named === null ? [...places.keys()].sort() : [named];
  if (named !== null && !places.has(named)) return { placed: null, clause: `place ${named}: no place record stands for it in this wiki` };
  if (considered.length === 0) return { placed: null, clause: "no place record stands in this wiki" };
  const refused: string[] = [], fit: string[] = [];
  for (const slug of considered) {
    const why = [...needs].map(([need, asked]) => refusal(need, asked, places.get(slug)!)).filter((r): r is string => r !== null);
    if (why.length === 0) fit.push(slug); else refused.push(`${slug} refuses ${why.join("; ")}`);
  }
  if (fit.length === 0) return { placed: null, clause: `no place meets the needs: ${refused.join(" · ")}` };
  const placed = fit.includes(DEFAULT_PLACE) ? DEFAULT_PLACE : fit[0]!;
  return { placed, place: places.get(placed)! };
}

/** The wake a placed owed intent asks: its own fields carried, then what the place declares the keeper reads. */
export function wakeFieldsOf(owedTitle: string, owed: Fields, placed: string, place: Fields): Record<string, string> {
  const carried = Object.fromEntries(Object.entries(owed).filter(([k]) => !OWN.has(k) && !k.startsWith(NEED)));
  return {
    ...carried,
    ...(owed["text"] && !owed["prompt"] ? { prompt: owed["text"] } : {}),
    title: `${WAKE}owed-${slugOf(owedTitle, OWED)}`,
    tags: "wake", breath: "ask", place: placed, owed: owedTitle,
    // The porch starts only a doors-only body; a place that declares doors-only hands the keeper that word.
    ...(place["doors-only"] === "yes" ? { "doors-only": "true" } : {}),
  };
}

/** The pointer's bound: the count of open owed intents past which the house names the crowding aloud. */
export const boundOf = (pointer: Fields | undefined): number => {
  const n = Number(pointer?.["bound"]);
  return Number.isInteger(n) && n > 0 ? n : DEFAULT_BOUND;
};

export interface PlaceAnswer { readonly woke: string[]; readonly unmatched: string[]; readonly open: number; readonly crowded: boolean }

/**
 * One pass over the owed intents named (or every one, where a place or the pointer moved). Converges: peers running it write
 * the same records, and a pass over records that already stand writes nothing. A wake that stands, whatever its breath, belongs
 * to its keeper and the pass leaves it alone.
 */
export function placePass(wiki: PlaceWiki, heard?: readonly string[]): PlaceAnswer {
  const places = new Map<string, Fields>();
  for (const title of wiki.titles(PLACE)) { const f = wiki.get(title); if (f) places.set(slugOf(title, PLACE), f); }
  const all = wiki.titles(OWED);
  const owedTitles = heard === undefined ? all : heard.filter((t) => t.startsWith(OWED));
  const woke: string[] = [], unmatched: string[] = [];
  for (const title of owedTitles) {
    const owed = wiki.get(title);
    if (owed === undefined || owed["landed"]) continue;
    const at = placeOwed(owed, places);
    if (at.placed === null) {
      unmatched.push(title);
      if (owed["unmatched"] !== at.clause) wiki.put({ ...owed, title, unmatched: at.clause });
      continue;
    }
    if (owed["unmatched"] !== undefined) {
      const { unmatched: _gone, ...rest } = owed;
      wiki.put({ ...rest, title });
    }
    const want = wakeFieldsOf(title, owed, at.placed, at.place);
    if (wiki.get(want["title"]!) !== undefined) continue;
    wiki.put(want);
    woke.push(want["title"]!);
  }
  // The bound: counted over the open intents, named aloud, never an eviction.
  const open = all.filter((t) => { const f = wiki.get(t); return f !== undefined && !f["landed"]; }).length;
  const bound = boundOf(wiki.get(KILO_POINTER));
  const crowded = open > bound;
  const was = wiki.get(CROWDING);
  if (crowded && (was?.["open"] !== String(open) || was["bound"] !== String(bound))) {
    wiki.put({ title: CROWDING, open: String(open), bound: String(bound), text: `${open} owed intents stand open, past the bound of ${bound}; kilo still places each, and names the crowding until the count falls.` });
  }
  if (!crowded && was !== undefined) wiki.remove(CROWDING);
  return { woke, unmatched, open, crowded };
}
