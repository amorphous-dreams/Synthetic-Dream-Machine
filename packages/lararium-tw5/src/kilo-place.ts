/**
 * kilo-place: THE SPRITE'S DUTY, A PURE PASS BEHIND PORTS (lar:///ha.ka.ba/lares/docs/pono/spirit-circle/kilo). An owed intent
 * stands in a shrine, in plain words (lar:///ha.ka.ba/memory/rulings/shrine-streams-as-tiddlers): a `# owed · …` act line in the
 * spirit's `#/intent` slot or in one of its streams `<shrine>/<stream>`. The pass reads the place records the wiki holds, places
 * the intent in two steps (a hard filter on declared needs, then a soft preference), and writes `place` and the msg fields ONTO
 * THE OWED STREAM ITSELF, only what lacks (lar:///ha.ka.ba/memory/rulings/the-shrine-carries-the-lifecycle: the summons IS the
 * stream; no wake record) ~ or leaves the intent visibly unmatched as an act stream in the Agathodaemon sprite's own shrine,
 * naming the refusing clause. It launches nothing and reads no host: every fact arrives as a record.
 *
 * The owed act's grammar (the act grammar `workSlotActs` reads, with one leading mark, the mirror of `landed <head> · `):
 *   `# owed · ''Heading.'' words… place=forge-node cap=codex-cli need-shell=yes`. Only an act that leads with `owed ·` owes a
 *   wake: a stream's other open acts (a course item, a note) stay the spirit's own work. `place`, `cap`, `model` and the
 *   `need-<key>` words ride as `key=value` (grant, act, cap, toolchain as `+`-joined word lists; shell, web, edit, lares-door,
 *   doors-only as yes/no; custody-class, realm as one word). The act closes as every act closes (`landed <head> · `, `done`, a
 *   strike, a check), and a closed act owes nothing.
 *
 * Records:
 *   `lar:///ha.ka.ba/shrine/spirit/<pet>#/intent` and `lar:///ha.ka.ba/shrine/spirit/<pet>/<stream>` the sources kilo reads.
 *   `lar:///ha.ka.ba/lararium/place/<slug>` a place's declared affordances (the porch's and the forge's own records).
 *   THE OWED STREAM (`<shrine>/<stream>` for an act in a stream; `<shrine>/<act slug>` for an act in `#/intent`, made where it
 *       stands absent, its words the act's) takes the one msg shape (one-msg-shape): `msg-to` its own title, `msg-from` kilo's
 *       placement pass, `caused-by` the source and the act's key, `listenable` `owed`, `subscribable` `om`, `place`, then `act`
 *       (the heading's slug), `cap`/`model` where the act names them, `doors-only` where the place declares it, and `breath: ask`.
 *       It carries no prompt: the keeper speaks the one line from the stream (`lares spirit om <pet> stream=<address>`). A stream
 *       that already breathes belongs to its keeper, and the pass leaves it alone; one stream answers one owed act at a time.
 *   `lar:///ha.ka.ba/shrine/sprite/agathodaemon/unmatched-<key>` stands while no place meets an owed act, in the msg shape
 *       (`msg-from` the source, `caused-by` the source and the key, `breath: refused`, `refused: place-unmatched`, `why` the
 *       clause); it leaves when a place answers or the act closes. `<key>` hashes the source and the act's slug.
 *   `lar:///ha.ka.ba/lararium/kau/kilo` the wiki's pointer: kilo wakes only where it stands; its `passes` names the passes it
 *       runs (`placement`, `proposals`, `talos`; both of the first two where it names none), its `bound` the crowding count, its
 *       `island` the petname this wiki's island answers to (the forge wiki's `forge`; none: it answers only to hostless `lar:///…`).
 *
 * THE ISLAND FIRST (lar:///ha.ka.ba/memory/rulings/who-at-island): before placing, the pass asks of each source "does its
 * `msg-to` name my island?". A hostless `msg-to`, or one naming the pointer's own island, reads here (the pass strips only its own
 * island); a `msg-to` naming any other island belongs there, and the pass leaves the source whole, naming it as a crossing in its
 * answer (`crossing`) for the carrier between islands (Iris), which stands no carrier yet.
 *   `lar:///ha.ka.ba/lararium/kilo/crowding` stands, aloud, while more owed intents stay open than the bound.
 */
import { sha256HexSync } from "@lararium/mesh/crypto";
import { ACT_CLOSED, INTENT_SLOT, SPIRIT_PREFIX, actHeadingOf, actSlugOf, entryStreamOf, workSlotActs } from "@lararium/mesh/spirit-stack";

/** Every shrine's root; an owed intent stands under one. */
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
/** The default summon place: a wake that names no place breathes on the herm lanai (ruling shrine-streams-as-tiddlers). */
export const DEFAULT_PLACE = "herm-lanai";
/** The passes a pointer naming none runs: the talos pass wakes only where a pointer names it (the forge wiki's). */
export const DEFAULT_PASSES: readonly string[] = ["placement", "proposals"];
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
/** The `key=value` words an owed act carries beside its `need-<key>` words: they ride onto the wake. */
const CARRIED = ["place", "cap", "model"] as const;

const words = (s: string | undefined): string[] => (s ?? "").split(/\s+/).filter(Boolean);
const slugOf = (title: string, prefix: string): string => title.slice(prefix.length);

/** The mark that makes an open act owe a wake, ahead of its words. */
export const OWED_MARK = /^owed\s+·\s+/i;

/** One owed act as kilo reads it out of a source: where it stands, its heading's slug, its words, and the placement words it carries. */
export interface OwedAct {
  /** The source title: `<shrine>#/intent` or `<shrine>/<stream>`. */
  readonly source: string;
  readonly pet: string;
  readonly shrine: string;
  /** The stream's name, or `#/intent`. */
  readonly stream: string;
  readonly slug: string;
  readonly heading: string;
  /** The act's words past its mark, the `key=value` words kept: what the woken body reads. */
  readonly words: string;
  /** `place`, `cap`, `model` and every `need-<key>` the act names (a list's `+` read as a space), the fields `placeOwed` reads. */
  readonly fields: Fields;
  /** The key the msg's cause and the unmatched stream take: the source and the slug, hashed. */
  readonly key: string;
}

/** The pet and stream a source title names; null where the title stands outside every shrine or names its root alone. */
export function sourceOf(title: string): { pet: string; shrine: string; stream: string } | null {
  if (!title.startsWith(SHRINE)) return null;
  const rest = title.slice(SHRINE.length);
  const slot = rest.endsWith(INTENT_SLOT) ? rest.slice(0, -INTENT_SLOT.length) : null;
  const [pet, ...tail] = (slot ?? rest).split("/");
  if (!pet || /[#\s]/.test(pet)) return null;
  if (slot !== null) return tail.length === 0 ? { pet, shrine: `${SHRINE}${pet}`, stream: INTENT_SLOT } : null;
  const stream = tail.join("/");
  return stream !== "" && !stream.includes("#") ? { pet, shrine: `${SHRINE}${pet}`, stream } : null;
}

/** The open owed acts a source's text names, in order. A twin slug in one source answers once, the first. */
export function owedActsOf(source: string, text: string): OwedAct[] {
  const at = sourceOf(source);
  if (at === null) return [];
  const out: OwedAct[] = [];
  const seen = new Set<string>();
  for (const act of workSlotActs(text)) {
    if (act.landed || !OWED_MARK.test(act.text)) continue;
    const body = act.text.replace(OWED_MARK, "");
    if (ACT_CLOSED.test(body)) continue;
    const fields: Record<string, string> = {};
    for (const m of body.matchAll(/(?:^|\s)([a-z][a-z-]*)=(\S+)/g)) {
      const k = m[1]!;
      if ((CARRIED as readonly string[]).includes(k) || k.startsWith(NEED)) fields[k] = m[2]!.replace(/\+/g, " ");
    }
    const heading = actHeadingOf(body);
    const slug = actSlugOf(heading);
    if (slug === "" || seen.has(slug)) continue;
    seen.add(slug);
    out.push({ source, ...at, slug, heading, words: body, fields, key: sha256HexSync(`${source}\n${slug}`).slice(0, 16) });
  }
  return out;
}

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

/** The words an owed act's own stream holds where the pass makes it (an act in `#/intent`): who, where it stands, and the act. */
export const wakeTextOf = (act: OwedAct): string =>
  `${act.pet} owes the act in ${act.source}, "${act.heading}" (act=${act.slug}): ${act.words}`;

/**
 * The stream an owed act wakes: the stream it stands in, or, for an act in `#/intent`, the stream its slug names. An act landed
 * in an entry (`<stream>/ah/<h8>`, ah.lands.as-its-own-entry) wakes the stream that entry breathes in: an entry lands once and
 * never takes the msg fields itself.
 */
export const owedStreamOf = (act: OwedAct): string => (act.stream === INTENT_SLOT ? `${act.shrine}/${act.slug}` : entryStreamOf(act.source) ?? act.source);

/** The msg fields a placed owed act lands on its stream: the one msg shape, the act, what the place declares the keeper reads. */
export function wakeFieldsOf(act: OwedAct, placed: string, place: Fields): Record<string, string> {
  const title = owedStreamOf(act);
  return {
    title, "msg-to": title, "msg-from": PLACEMENT, "caused-by": `${act.source}@${act.key}`, listenable: "owed", subscribable: "om",
    place: placed, act: act.slug, breath: "ask",
    ...(act.fields["cap"] ? { cap: act.fields["cap"] } : {}),
    ...(act.fields["model"] ? { model: act.fields["model"] } : {}),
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

/** The pointer's bound: the count of open owed intents past which the house names the crowding aloud. */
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
  return /^[a-z][a-z0-9-]{0,62}$/.test(word) ? word : null;
};
/**
 * DOES THIS MSG-TO NAME MY ISLAND? A source with no `msg-to`, a hostless one (`lar:///…`), or one naming `own` (`lar://<own>/…`)
 * reads here; one naming any other island (or no `lar:` address at all) reads as crossing, never stripped.
 */
export function msgHere(msgTo: string | undefined, own: string | null): boolean {
  const word = (msgTo ?? "").trim();
  if (word === "" || word.startsWith("lar:///")) return true;
  const island = /^lar:\/\/([a-z][a-z0-9-]{0,62})\//.exec(word)?.[1] ?? null;
  return island !== null && island === own;
}

/** Every source title the wiki holds: each shrine's `#/intent` slot and each stream. */
const sourcesOf = (wiki: PlaceWiki): string[] => wiki.titles(SHRINE).filter((t) => sourceOf(t) !== null);

/**
 * One pass over the sources named (or every one, where a place or the pointer moved). Converges: peers running it write the
 * same records, and a pass over records that already stand writes nothing. A wake that stands, whatever its breath, belongs to
 * its keeper and the pass leaves it alone. An unmatched record whose act closed, left its source or found a place leaves.
 */
export function placePass(wiki: PlaceWiki, heard?: readonly string[]): PlaceAnswer {
  const places = new Map<string, Fields>();
  for (const title of wiki.titles(PLACE)) { const f = wiki.get(title); if (f) places.set(slugOf(title, PLACE), f); }
  const own = islandOfPointer(wiki.get(KILO_POINTER));
  // THE ISLAND FIRST: a source whose msg-to names another island stays whole, a crossing left for the carrier between islands.
  const crossing: string[] = [];
  const mine = (source: string): boolean => {
    // An entry reads its island off the stream it breathes in.
    const here = msgHere(wiki.get(entryStreamOf(source) ?? source)?.["msg-to"], own);
    if (!here && !crossing.includes(source)) crossing.push(source);
    return here;
  };
  const all = sourcesOf(wiki).filter(mine);
  const read = heard === undefined ? all : heard.filter((t) => sourceOf(t) !== null && mine(t));
  const actsAt = (source: string): OwedAct[] => owedActsOf(source, wiki.get(source)?.["text"] ?? "");
  const woke: string[] = [], unmatched: string[] = [], standing = new Set<string>();
  for (const source of read) {
    for (const act of actsAt(source)) {
      const at = placeOwed(act.fields, places);
      const mark = `${UNMATCHED}${act.key}`;
      if (at.placed === null) {
        unmatched.push(mark);
        standing.add(mark);
        const was = wiki.get(mark);
        if (was?.["why"] !== at.clause || was["owed"] !== source || was["act"] !== act.slug) {
          wiki.put({
            title: mark, "msg-to": SPRITE, "msg-from": source, "caused-by": `${source}@${act.key}`, listenable: "owed", subscribable: "place",
            breath: "refused", refused: "place-unmatched", why: at.clause, owed: source, act: act.slug,
            text: `${act.pet} owes "${act.heading}" in ${act.stream}; no place answers it: ${at.clause}`,
          });
        }
        continue;
      }
      // THE MSG LANDS ON THE OWED STREAM, only what lacks: a stream that already breathes belongs to its keeper.
      const want = wakeFieldsOf(act, at.placed, at.place);
      const was = wiki.get(want["title"]!);
      if (was?.["breath"] !== undefined && was["breath"] !== "") continue;
      if (woke.includes(want["title"]!)) continue;
      wiki.put({ ...(was === undefined ? { text: wakeTextOf(act) } : was), ...pick(want, was) });
      woke.push(want["title"]!);
    }
  }
  // An unmatched record over a source this pass read leaves once its act finds a place.
  const readSet = new Set(read);
  for (const title of wiki.titles(UNMATCHED)) {
    if (standing.has(title)) continue;
    const owner = wiki.get(title)?.["owed"] ?? "";
    if (readSet.has(owner) || crossing.includes(owner) || sourceOf(owner) === null || wiki.get(owner) === undefined) wiki.remove(title);
  }
  // The bound: counted over the open owed acts, named aloud, never an eviction.
  const open = all.reduce((n, source) => n + actsAt(source).length, 0);
  const bound = boundOf(wiki.get(KILO_POINTER));
  const crowded = open > bound;
  const was = wiki.get(CROWDING);
  if (crowded && (was?.["open"] !== String(open) || was["bound"] !== String(bound))) {
    wiki.put({ title: CROWDING, open: String(open), bound: String(bound), text: `${open} owed intents stand open, past the bound of ${bound}; kilo still places each, and names the crowding until the count falls.` });
  }
  if (!crowded && was !== undefined) wiki.remove(CROWDING);
  return { woke, unmatched, open, crowded, crossing };
}
