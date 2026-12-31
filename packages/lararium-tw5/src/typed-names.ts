/**
 * typed-names — A NAME A PERSON TYPES AT A DOOR BECOMES ITS KEY BEFORE THE CALL PICKS A WIKI
 * (lar:///ha.ka.ba/memory/rulings/zookos-triangle-wherever-tw5-wants-a-username).
 *
 * Records keep keys, and the speaking face's book gives each key a name. The book rests in that face's daemon wiki and never travels, so
 * the turn happens beside it, once, for every door: a call that leaves for another wiki carries the key, and no private name with it.
 *
 * WHERE A NAME READS AS A HAND: `modifier` and `creator`, asked in a filter or written as a field, and the hand a draft's title names.
 * Every other word stays as typed. A name the book lacks stays too, so a page's plain old word still answers to itself.
 *
 * ONE NAME OVER SEVERAL IDS. A person signs by another id in each wiki, and the book gives them all one name. A filter reads any of them: an id
 * from elsewhere stands on no page here, so it finds nothing. A write names one hand, so there the name refuses and says each id.
 */
import { drafterOf } from "@lararium/mesh/draft-title";
import { CallRefusal } from "./modules/call.js";

export type KeysOf = (name: string) => readonly string[];

const HAND_FIELDS = ["modifier", "creator"] as const;
/** A filter step that asks a hand field for one written word: `modifier[…]`, `!creator[…]`, `field:modifier[…]`. */
const HAND_STEP = /(?<![\w.:-])([a-z-]+:)?(modifier|creator)\[([^\]]+)(?=\])/g;
const HAND_END = /^(Draft of '.*' by )(.+?)( #[0-9a-f]+| \d+)?$/s;

/** The call's params with each typed name turned; the same object where none turned. */
export function namesTurned(params: Readonly<Record<string, unknown>>, keysOf: KeysOf): Record<string, unknown> {
  const turn = (word: string): string => {
    const keys = keysOf(word);
    if (keys.length > 1) throw new CallRefusal("name-shared", `your book gives the name ${word} to ${keys.length} ids: ${keys.join(", ")}; say the one you mean`);
    return keys[0] ?? word;
  };
  // TiddlyWiki's own `regexp` step reads one field for any of several words, and takes the `!` ahead of it as the field step does.
  const step = (whole: string, by: string | undefined, hand: string, word: string): string => {
    const keys = keysOf(word);
    if (keys.length > 1 && (by === undefined || by === "field:")) return `regexp:${hand}[^(?:${keys.join("|")})$`;
    return whole.slice(0, whole.length - word.length) + turn(word);
  };
  const turned: Record<string, unknown> = {}, { filter, title, fields } = params;
  if (typeof filter === "string") turned["filter"] = filter.replace(HAND_STEP, step);
  if (typeof title === "string" && drafterOf(title) === null) turned["title"] = title.replace(HAND_END, (_whole, head: string, word: string, behind = "") => head + turn(word) + behind);
  const patch = fieldsSaid(fields);
  if (patch !== null) {
    const hands = HAND_FIELDS.filter((name) => typeof patch[name] === "string").map((name) => [name, turn(patch[name] as string)] as const);
    if (hands.some(([name, key]) => key !== patch[name])) turned["fields"] = typeof fields === "string" ? JSON.stringify({ ...patch, ...Object.fromEntries(hands) }) : { ...patch, ...Object.fromEntries(hands) };
  }
  return Object.keys(turned).some((name) => turned[name] !== params[name]) ? { ...params, ...turned } : params as Record<string, unknown>;
}

/** The fields a write says: an object, or its JSON as a terminal spells it. A read's list of field names says none. */
export function fieldsSaid(fields: unknown): Record<string, unknown> | null {
  let said = fields;
  if (typeof said === "string") { if (!said.trimStart().startsWith("{")) return null; try { said = JSON.parse(said); } catch { return null; } }
  return typeof said === "object" && said !== null && !Array.isArray(said) ? said as Record<string, unknown> : null;
}
