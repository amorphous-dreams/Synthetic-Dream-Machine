/**
 * answer-address — AN ANSWER NAMES THE WHOLE ADDRESS (lar:///ha.ka.ba/memory/rulings/shores-speak-the-address;
 * lar:///ha.ka.ba/memory/forge/plans/address-absorbs-the-recipe, Build G).
 *
 * A blank wiki reads as here, so a title another wiki answered would read the reader's own wiki once copied back. One pass over a
 * finished answer spells every record it names as the reader stands (`addressOf` in `@lararium/mesh/address-fold`, the fold's own
 * inverse): hostless for the reader's wiki, `lar://<wiki>/…` for another.
 *
 * THE WIRE KEEPS ITS LOCAL TITLE. `title`, `titles`, `uri` and every body stay as the wiki holds them, since hooks, scripts and
 * bases read those bytes; the address rides beside each: `address` by a `title` or a `uri`, `addresses` by `titles`, position for
 * position. A `titles` page that stands in the reader's own wiki carries no second list, since each title there reads as its own
 * address. The has line's name takes the address, so every human line says it once and no `recipe/` token stands beside it.
 *
 * A WRITE AND A MISS NAME THEIR WHOLE PLACE, the reader's own wiki included (`stands`, a rename's `toStands`, a miss in its words): a
 * blank follows the worn face, so it cannot say which face's wiki took the words or held none (kina/a-warm-up-write-wears-the-keeps-face).
 *
 * `address` BESIDE A PLAN KEEPS ITS OLDER SENSE: an answer whose `handler` hands the act to a host or a seat, and a carrier's own
 * act, name the affordance there, and this pass leaves each as it stands.
 */
import { addressOf, faceOfVisit, placeOf, type AddressReach } from "@lararium/mesh/address-fold";
import { mentionsOf, missWords, movedWords, type Mentions, type Miss, type MovedTo } from "@lararium/mesh/wiki-title";
import { quoted } from "./has-line.js";
import { readSigilAttrs } from "./sigil-attrs.js";
import type { CallPlan } from "./modules/call.js";

type Fields = Record<string, unknown>;
const isFields = (v: unknown): v is Fields => typeof v === "object" && v !== null && !Array.isArray(v);

/** Lists of bare titles, and the list their addresses ride in. */
const TITLE_LISTS = { titles: "addresses", relinked: "relinkedAddresses" } as const;
/** Lists of records an answer names, each entry carrying a `title` or a `uri`. */
const RECORD_LISTS = ["entries", "inbox", "clues", "roots"] as const;

/** The layer bag of a wiki names its wiki: `lar:///ha.ka.ba/wikis/<slug>/<layer>`; the daemon wiki answers to `default`. */
const WIKI_LAYER = /^lar:\/\/\/ha\.ka\.ba\/wikis\/([^/]+)\//;

/** The space an answer's records rest in: the recipe it names, else the wiki its layer belongs to, else the one the call bound. */
function spaceOf(answer: Fields, plan: Pick<CallPlan, "params">): string {
  const named = (v: unknown): v is string => typeof v === "string" && v !== "";
  // A VISIT TO A FACE'S NAMED WIKI carries that wiki's word (`wiki`); the visit read no other wiki of the face.
  if (answer["visit"] === true && named(answer["wiki"])) return answer["wiki"];
  if (named(answer["recipe"])) return answer["recipe"];
  const layer = named(answer["bag"]) ? WIKI_LAYER.exec(answer["bag"])?.[1] : undefined;
  if (layer !== undefined) return layer === "daemon" ? "default" : layer;
  const asked = plan.params["recipe"];
  return named(asked) ? asked : "default";
}

/** The has line with its name spelled as an address: the first line's name where it names a record, the rest untouched. */
function hasNamed(has: string, names: (name: string) => string | null): string {
  const name = has.startsWith("<<~ has ") ? readSigilAttrs(has).find((a) => a.name === "name") : undefined;
  if (name === undefined) return has;
  const address = names(name.value);
  if (address === null) return has;
  // THE ADDRESS SAYS THE WIKI, so the line's leading `recipe/` token leaves. A wiki no word reaches keeps its token above.
  const params = readSigilAttrs(has).find((a) => a.name === "params");
  const rest = params === undefined ? has.slice(name.end)
    : `${has.slice(name.end, params.start)}params=${quoted(params.value.replace(/^recipe\/(?:\[\[[^\]]*\]\]|\S+)\s*/, ""))}${has.slice(params.end)}`;
  return `${has.slice(0, name.start)}name=${quoted(address)}${rest}`;
}

/**
 * The answer with every record it names spelled as an address. `reach` null: the reader stands inside the one wiki that answers, so
 * each title already reads as its address.
 */
export function addressedAnswer({ built, ...answer }: Fields, plan: Pick<CallPlan, "address" | "params">, reach: AddressReach | null): Fields {
  if (answer["handler"] !== undefined) return answer;
  // ONE ASK OF MANY WIKIS spells each record's address where it read it (`visited`), since its records rest in no one wiki.
  if (isFields(answer["visited"])) return answer;
  const space = spaceOf(answer, plan);
  // ANOTHER LIT FACE ANSWERED (`visit: true`, its ordinal in `face`): its realm stands in front, and a face no pet name reaches leaves the title bare.
  const visited = reach !== null && answer["visit"] === true ? faceOfVisit(answer["face"], reach) : undefined;
  const elsewhere = reach !== null && (visited !== undefined || space !== (reach.here ?? "default"));
  // AN ADDRESS A FILTER BUILT (`built`) names no record of this wiki, so it already reads as it stands.
  const spell = (title: string): string | null => (reach === null || (Array.isArray(built) && built.includes(title)) ? title : visited === null ? null : addressOf(title, space, reach, visited));
  const titled = (record: Fields): Fields => {
    const title = typeof record["title"] === "string" ? record["title"] : typeof record["uri"] === "string" ? record["uri"] : null;
    const address = title === null || title === "" ? null : spell(title);
    if (address === null) return record;
    const has = typeof record["has"] === "string" ? hasNamed(record["has"], (name) => (name === title ? address : null)) : null;
    // A FORWARDER SAYS FIRST WHERE ITS RECORD WENT, at the address this reader asks next.
    const moved = isFields(record["movedTo"]) ? record["movedTo"] as unknown as MovedTo : null;
    const to = moved === null ? null : spell(moved.title);
    const words = to === null ? null : movedWords(to);
    return {
      ...record, ...(record["address"] === undefined ? { address } : {}),
      ...(has !== null ? { has: words === null ? has : has.replace(moved!.words, () => words) } : {}),
      ...(words !== null ? { movedTo: { title: moved!.title, address: to, words } } : {}),
    };
  };
  const out: Fields = titled(answer);
  const placed = (title: unknown): string | null => (reach === null || typeof title !== "string" || title === "" || visited === null ? null : placeOf(title, space, reach, visited));
  const stands = typeof out["decision"] === "string" || isFields(out["miss"]) ? placed(out["title"]) : null;
  if (stands !== null) out["stands"] = stands;
  if (isFields(out["miss"])) {
    const { near, ...miss } = out["miss"] as unknown as Miss;
    const said = { ...miss, ...(near === undefined ? {} : { near: near.map((title) => spell(title) ?? title) }) };
    out["miss"] = { ...said, words: missWords(String(stands ?? out["address"] ?? out["title"]), said) };
  }
  if (isFields(out["mentions"])) {
    const { count, named, herm } = out["mentions"] as unknown as Mentions;
    out["mentions"] = mentionsOf(count, named.map((title) => spell(title) ?? title), herm);
  }
  // A has line may name a record the answer carries under no `title` (a stream's root over its inbox); the door's own address stays.
  if (typeof out["has"] === "string" && elsewhere) {
    out["has"] = hasNamed(out["has"], (name) => (name !== plan.address && /^lar:\/\/\/[^/]+\/./.test(name) ? spell(name) : null));
  }
  if (typeof out["title"] === "string" && typeof out["to"] === "string" && typeof out["decision"] === "string" && plan.address === "lar:///engine.record.renames") {
    const to = spell(out["to"]);
    if (to !== null) out["toAddress"] = to;
    const toStands = placed(out["to"]);
    if (toStands !== null) out["toStands"] = toStands;
  }
  for (const [list, beside] of Object.entries(TITLE_LISTS)) {
    const titles = out[list];
    if (!elsewhere || !Array.isArray(titles) || !titles.every((t): t is string => typeof t === "string")) continue;
    const addresses = titles.map(spell);
    if (addresses.every((a) => a !== null)) out[beside] = addresses;
  }
  for (const list of RECORD_LISTS) if (Array.isArray(out[list])) out[list] = (out[list] as unknown[]).map((r) => (isFields(r) ? titled(r) : r));
  // A delete's consequence names the records it moves and the ones it leaves.
  const read = out["consequence"];
  if (isFields(read)) {
    out["consequence"] = Object.fromEntries(Object.entries(read).map(([key, value]) =>
      [key, Array.isArray(value) ? value.map((r) => (isFields(r) ? titled(r) : r)) : value]));
  }
  return out;
}
