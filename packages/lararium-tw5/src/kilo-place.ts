/**
 * kilo-place: THE SPRITE'S DUTY, A PURE PASS BEHIND PORTS (lar:///ha.ka.ba/lares/docs/pono/spirit-circle/kilo). AN OWED ACT IS
 * A STREAM TIDDLER (lar:///ha.ka.ba/memory/rulings/an-owed-act-is-a-stream-tiddler): the work a spirit owes a body rests as its
 * own stream `<shrine>/<bearing>`, its title the work's true name, its text the work in words, and its fields what the sprite
 * reads: `breath: owed` (until a keeper answers: then `om` -> `ah` -> `hum`), `place`, `cap`, `model` and the `need-<key>`
 * affordances (grant, act, cap, toolchain as space-joined word lists; shell, web, edit, lares-door, doors-only as yes/no;
 * custody-class, realm as one word). No line of prose carries a machine field: `#/intent` stays words for people.
 *
 * The pass reads the place records the wiki holds, places each owed stream in two steps (a hard filter on declared needs, then a
 * soft preference), and writes `place` and the msg fields ONTO THE OWED STREAM ITSELF, only what lacks
 * (lar:///ha.ka.ba/memory/rulings/the-shrine-carries-the-lifecycle: the summons IS the stream; no wake record) ~ or leaves the
 * stream visibly unmatched as an act stream in the Agathodaemon sprite's own shrine, naming the refusing clause. It launches
 * nothing and reads no host: every fact arrives as a record.
 *
 * Records:
 *   `lar:///ha.ka.ba/shrine/spirit/<pet>/<bearing>` breathing `owed`: the source kilo reads (`[prefix[<shrine>/]breath[owed]]`).
 *       A hand lays one through the put door: `lares put title=lar://forge/<shrine path>/<bearing> fields='{"breath":"owed","need-shell":"yes"}' text=<the work>`.
 *   `lar:///ha.ka.ba/lararium/place/<slug>` a place's declared affordances (the porch's and the forge's own records), shipped as
 *       the lararium plugin's shadows (`tiddlers-lararium/place-*.tid`), so every wiki that loads the plugin holds them; the pass
 *       reads shadows and tiddlers both, and a tiddler laid at the same title overrides the shipped one.
 *   THE OWED STREAM takes the one msg shape (one-msg-shape): `msg-to` its own title, `msg-from` kilo's placement pass,
 *       `caused-by` its title and key, `listenable` `owed`, `subscribable` `om`, `place`, and `doors-only` where the place
 *       declares it; its breath stays `owed` until the keeper at `place` answers on it (`om`, or `refused` naming why). It carries
 *       no prompt: the keeper speaks the one line from the stream (`lares spirit om <pet> stream=<address>`). A stream that breathes
 *       anything but `owed` belongs to its keeper, and the pass leaves it alone.
 *   `lar:///ha.ka.ba/shrine/sprite/agathodaemon/unmatched-<key>` stands while no place meets an owed stream, in the msg shape
 *       (`msg-from` the stream, `caused-by` the stream and the key, `breath: refused`, `refused: place-unmatched`, `why` the
 *       clause); it leaves when a place answers, or the stream stops owing or leaves. `<key>` hashes the stream's title.
 *   `lar:///ha.ka.ba/lararium/kau/kilo` the wiki's pointer: kilo wakes only where it stands; its `passes` names the passes it
 *       runs (`placement`, `proposals`, `talos`; both of the first two where it names none), its `bound` the crowding count, its
 *       `island` the petname this wiki's island answers to (the forge wiki's `forge`; none: it answers only to hostless `lar:///…`).
 *
 * THE ISLAND FIRST (lar:///ha.ka.ba/memory/rulings/who-at-island): before placing, the pass asks of each stream "does its
 * `msg-to` name my island?". A hostless `msg-to`, or one naming the pointer's own island, reads here (the pass strips only its own
 * island); a `msg-to` naming any other island belongs there, and the pass leaves the stream whole, naming it as a crossing in its
 * answer (`crossing`) for the carrier between islands (Iris), which stands no carrier yet.
 *   `lar:///ha.ka.ba/lararium/kilo/crowding` stands, aloud, while more owed streams stay open than the bound.
 */
import { sha256HexSync } from "@lararium/mesh/crypto";
import { WIKI_WORD, qualifiedLarOf } from "@lararium/mesh/realm-prefix";
import { DEFAULT_PLACE, SPIRIT_PREFIX, entryStreamOf } from "@lararium/mesh/spirit-stack";

/** Every shrine's root; an owed stream stands under one. */
export const SHRINE = SPIRIT_PREFIX;
/** The Agathodaemon sprite's shrine (lar:///ha.ka.ba/memory/rulings/a-sprite-keeps-a-shrine): its act streams rest beneath. */
export const SPRITE = "lar:///ha.ka.ba/shrine/sprite/agathodaemon";
/** Where an owed act no place meets rests: an act stream of the sprite's own. */
export const UNMATCHED = `${SPRITE}/unmatched-`;
/** Who sends the owed stream's msg: kilo's placement pass. */
export const PLACEMENT = "lar:///ha.ka.ba/lararium/kilo/placement";
export const PLACE = "lar:///ha.ka.ba/lararium/place/";
export const KILO_POINTER = "lar:///ha.ka.ba/lararium/kau/kilo";
export const CROWDING = "lar:///ha.ka.ba/lararium/kilo/crowding";
export { DEFAULT_PLACE };
/** The passes a pointer naming none runs: the talos pass wakes only where a pointer names it (the forge wiki's). */
export const DEFAULT_PASSES: readonly string[] = ["placement", "proposals"];
export const DEFAULT_BOUND = 12;

export type Fields = Readonly<Record<string, string>>;

/** The reads and writes the pass takes; a Map in a test, a TW5 wiki behind `modules/kilo` in an island. */
export interface PlaceWiki {
  get(title: string): Fields | undefined;
  put(fields: Fields): void;
  remove(title: string): void;
  /** Every title under `prefix`; `shadows` reads a plugin's shadow records too (the place records ship in the lararium plugin). */
  titles(prefix: string, shadows?: boolean): string[];
}

type NeedKind = "list" | "bool" | "scalar";
/** Each need an owed stream may name, the place field that answers it, and how the two compare. */
const NEEDS: Readonly<Record<string, readonly [field: string, kind: NeedKind]>> = {
  work: ["work", "list"], act: ["acts", "list"], cap: ["caps", "list"], toolchain: ["toolchain", "list"],
  shell: ["shell", "bool"], web: ["web", "bool"], edit: ["edit", "bool"], "lares-door": ["lares-door", "bool"], "doors-only": ["doors-only", "bool"],
  "custody-class": ["custody-class", "scalar"], realm: ["realm", "scalar"],
};
/** Every field a place record answers a need with. */
export const PLACE_FIELDS: readonly string[] = [...new Set(Object.values(NEEDS).map(([field]) => field))];
const NEED = "need-";
/** The breath an owed stream holds until a keeper answers it. */
export const OWED = "owed";

const words = (s: string | undefined): string[] => (s ?? "").split(/\s+/).filter(Boolean);
const slugOf = (title: string, prefix: string): string => title.slice(prefix.length);

/** The pet and stream a stream title names (`<shrine>/<bearing>`); null where the title stands outside every shrine, names its root or a slot alone, or names an entry. */
export function sourceOf(title: string): { pet: string; shrine: string; stream: string } | null {
  if (!title.startsWith(SHRINE) || title.includes("#") || entryStreamOf(title) !== null) return null;
  const [pet, ...tail] = title.slice(SHRINE.length).split("/");
  if (!pet || /\s/.test(pet)) return null;
  const stream = tail.join("/");
  return stream !== "" ? { pet, shrine: `${SHRINE}${pet}`, stream } : null;
}

/** Does a stream's record owe a wake? Its breath reads `owed`. */
export const owes = (fields: Fields | undefined): boolean => (fields?.["breath"] ?? "").trim() === OWED;
/** The key the msg's cause and the unmatched stream take: the owed stream's title, hashed. */
export const owedKeyOf = (title: string): string => sha256HexSync(title).slice(0, 16);

/**
 * The needs an owed stream carries: its `need-*` fields, its `cap` (a place must run the harness it names) and its `work`, the word a
 * person types: `read` (the wikis, the code, the web; findings land in the wiki) or `change` (files, builds, a push, on a bench).
 * Each place declares the work it holds room for, so the word a person says decides the room (lar:///ha.ka.ba/course/one-road-for-every-helper).
 */
export function needsOf(owed: Fields): Map<string, string> {
  const needs = new Map<string, string>();
  for (const [k, v] of Object.entries(owed)) if (k.startsWith(NEED) && v.trim() !== "") needs.set(k.slice(NEED.length), v.trim());
  for (const word of ["work", "cap"]) if (owed[word] && !needs.has(word)) needs.set(word, owed[word]);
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

/** The msg fields a placed owed stream takes: the one msg shape, the place, what the place declares the keeper reads. */
export function wakeFieldsOf(title: string, placed: string, place: Fields): Record<string, string> {
  return {
    title, "msg-to": title, "msg-from": PLACEMENT, "caused-by": `${title}@${owedKeyOf(title)}`, listenable: "owed", subscribable: "om", place: placed,
    // The porch starts only a doors-only body; a place that declares doors-only hands the keeper that word.
    ...(place["doors-only"] === "yes" ? { "doors-only": "true" } : {}),
  };
}

/** The passes the wiki's pointer names: its `passes` words, or the defaults where it names none; none where no pointer stands. */
export const passesOf = (pointer: Fields | undefined): ReadonlySet<string> => {
  if (pointer === undefined) return new Set();
  const named = (pointer["passes"] ?? "").split(/[\s,]+/).filter(Boolean);
  return new Set(named.length > 0 ? named : DEFAULT_PASSES);
};

/** The pointer's bound: the count of open owed streams past which the house names the crowding aloud. */
export const boundOf = (pointer: Fields | undefined): number => {
  const n = Number(pointer?.["bound"]);
  return Number.isInteger(n) && n > 0 ? n : DEFAULT_BOUND;
};

/** Each msg key the stream lacks (an absent or blank field), so a write lays only what lacks over the stream's own. */
function pick(want: Fields, was: Fields | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(want)) if (was === undefined || (was[k] ?? "") === "") out[k] = v;
  return out;
}

export interface PlaceAnswer { readonly woke: string[]; readonly unmatched: string[]; readonly open: number; readonly crowded: boolean; readonly crossing: string[] }

/** The island the wiki's pointer answers to: its `island` word, or null (this wiki answers only to hostless addresses). */
export const islandOfPointer = (pointer: Fields | undefined): string | null => {
  const word = (pointer?.["island"] ?? "").trim();
  return WIKI_WORD.test(word) ? word : null;
};
/**
 * DOES THIS MSG-TO NAME MY ISLAND? A source with no `msg-to`, a hostless one (`lar:///…`), or one naming `own` (`lar://<own>/…`)
 * reads here; one naming any other island (or no `lar:` address at all) reads as crossing, never stripped.
 */
export function msgHere(msgTo: string | undefined, own: string | null): boolean {
  const word = (msgTo ?? "").trim();
  if (word === "" || word.startsWith("lar:///")) return true;
  const lar = qualifiedLarOf(word);
  return lar !== null && lar.owner === null && lar.who === null && lar.slug !== null && lar.slug === own;
}

/** Every stream title the wiki holds under a shrine. */
const sourcesOf = (wiki: PlaceWiki): string[] => wiki.titles(SHRINE).filter((t) => sourceOf(t) !== null);

/**
 * One pass over the streams named (or every one, where a place or the pointer moved). Converges: peers running it write the
 * same records, and a pass over records that already stand writes nothing. Only a stream breathing `owed` places; one breathing
 * anything else belongs to its keeper and the pass leaves it alone. An unmatched record whose stream stopped owing, left, or
 * found a place leaves.
 */
export function placePass(wiki: PlaceWiki, heard?: readonly string[]): PlaceAnswer {
  const places = new Map<string, Fields>();
  // The place records ride the lararium plugin as shadows in every wiki (one writer per place: the plugin); a real tiddler overrides one.
  for (const title of wiki.titles(PLACE, true)) { const f = wiki.get(title); if (f) places.set(slugOf(title, PLACE), f); }
  const own = islandOfPointer(wiki.get(KILO_POINTER));
  const here = (title: string): boolean => msgHere(wiki.get(title)?.["msg-to"], own);
  // THE ISLAND FIRST: an owed stream whose msg-to names another island stays whole, a crossing left for the carrier between islands.
  const named = heard === undefined ? sourcesOf(wiki) : heard.filter((t) => sourceOf(t) !== null);
  const crossing = named.filter((t) => owes(wiki.get(t)) && !here(t));
  const read = named.filter((t) => !crossing.includes(t));
  const all = sourcesOf(wiki).filter((t) => owes(wiki.get(t)) && here(t));
  const woke: string[] = [], unmatched: string[] = [], standing = new Set<string>();
  for (const source of read) {
    const fields = wiki.get(source);
    if (!owes(fields)) continue;
    const at = placeOwed(fields!, places);
    const key = owedKeyOf(source);
    const mark = `${UNMATCHED}${key}`;
    if (at.placed === null) {
      unmatched.push(mark);
      standing.add(mark);
      const was = wiki.get(mark);
      if (was?.["why"] !== at.clause || was["owed"] !== source) {
        wiki.put({
          title: mark, "msg-to": SPRITE, "msg-from": source, "caused-by": `${source}@${key}`, listenable: "owed", subscribable: "place",
          breath: "refused", refused: "place-unmatched", why: at.clause, owed: source,
          text: `${sourceOf(source)!.pet} owes ${source}; no place answers it: ${at.clause}`,
        });
      }
      continue;
    }
    // THE MSG LANDS ON THE OWED STREAM, only what lacks: its own fields stand.
    const added = pick(wakeFieldsOf(source, at.placed, at.place), fields);
    if (Object.keys(added).length === 0) continue;
    wiki.put({ ...fields!, ...added });
    woke.push(source);
  }
  // An unmatched record over a stream this pass read leaves once the stream finds a place or stops owing.
  const readSet = new Set(read);
  for (const title of wiki.titles(UNMATCHED)) {
    if (standing.has(title)) continue;
    const owner = wiki.get(title)?.["owed"] ?? "";
    if (readSet.has(owner) || crossing.includes(owner) || sourceOf(owner) === null || wiki.get(owner) === undefined) wiki.remove(title);
  }
  // The bound: counted over the open owed streams, named aloud, never an eviction.
  const open = all.length;
  const bound = boundOf(wiki.get(KILO_POINTER));
  const crowded = open > bound;
  const was = wiki.get(CROWDING);
  if (crowded && (was?.["open"] !== String(open) || was["bound"] !== String(bound))) {
    wiki.put({ title: CROWDING, open: String(open), bound: String(bound), text: `${open} owed streams stand open, past the bound of ${bound}; kilo still places each, and names the crowding until the count falls.` });
  }
  if (!crowded && was !== undefined) wiki.remove(CROWDING);
  return { woke, unmatched, open, crowded, crossing };
}
