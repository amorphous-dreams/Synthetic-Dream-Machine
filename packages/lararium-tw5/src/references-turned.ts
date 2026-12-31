/**
 * references-turned: THE ONE RULE FOR A PRIVATE NAME IN A PAGE'S WORDS. A name a person typed where a reference goes turns into the id or
 * the running word it means, at the pen (`modules/pen-names.ts`) and at the put door (`verb-dispatcher.ts`) alike
 * (lar:///ha.ka.ba/memory/rulings/zookos-triangle-wherever-tw5-wants-a-username).
 *
 * It reads only what the wikitext parser itself marks: a link's target, a transclusion's, the page a widget names, and a hand step of a
 * filter attribute. Prose and code stand as typed. Each asker answers by its own book, so the rule holds none.
 *
 * DAM: no clock, no state, no write.
 */
import { addressesLeaving, type SpaceOf } from "@lararium/mesh/crossing/papalohe";
import { CARRIER_TYPE } from "@lararium/mesh/carrier-type";
import { namesPlace } from "./beside-scope.js";
import { namesTurned } from "./typed-names.js";

interface Attribute { type?: string; value?: string; rawValue?: string; filter?: string; start?: number; end?: number }
interface Node { type?: string; start?: number; end?: number; text?: string; attributes?: Record<string, Attribute>; children?: Node[] }
/** The types whose words the wikitext parser reads; none said reads as wikitext. */
export const WIKITEXT: readonly string[] = ["", "text/vnd.tiddlywiki", CARRIER_TYPE];

/** What the hand that saves knows of a typed word. */
export interface ReferenceAsks {
  readonly parse: (type: string, text: string) => { readonly tree: Node[] };
  /** An address with its private names turned; one nobody here knows comes back as typed. */
  readonly address: (address: string) => string;
  /** The ids a person's name means. */
  readonly ids: (name: string) => readonly string[];
  /** Whether a page of that very title stands, so the word names the page. */
  readonly stands: (title: string) => boolean;
}

/** A page's words with each reference turned: what moved, and each name several ids wear, which stays as typed. */
export interface Turned { readonly text: string; readonly moved: ReadonlyArray<{ readonly from: string; readonly to: string }>; readonly two: ReadonlyMap<string, readonly string[]> }

/**
 * An address with the asker's own names turned into the word its wiki runs by; one the book reaches nowhere stands as typed.
 * A realm reads whole (`placeOf`), since a realm with a blank wiki opens its starting place, and one may wear its wiki's own name.
 * An address that names a speaker keeps its realm, or the speaker would leave with it.
 */
export function addressBy(address: string, spaceOf: SpaceOf, placeOf: (place: string) => string | null): string {
  const place = /^[A-Za-z][A-Za-z0-9-]*:lar:\/\/[^/@]*\//.exec(address)?.[0], space = place === undefined ? null : placeOf(place);
  return space === null || space === "default" ? addressesLeaving(address, spaceOf) : `lar://${space}/${address.slice(place!.length)}`;
}

/** The attributes that name a page, by widget. */
const NAMES: Readonly<Record<string, readonly string[]>> = { link: ["to"], transclude: ["$tiddler", "tiddler"], tiddler: ["tiddler"] };
/** The attributes that hold an address, by widget. */
const PLACES: Readonly<Record<string, readonly string[]>> = { ...NAMES, "lar-wiki": ["address"] };
interface Edit { readonly start: number; readonly end: number; readonly text: string }

/** A filter with each hand step's name turned; a name several keys wear stands, and `two` gathers it. */
function filterTurned(asks: ReferenceAsks, filter: string, names: ReadonlySet<string>, two: Map<string, string[]>): string {
  return String(namesTurned({ filter }, (word) => {
    const keys = names.has(word) ? [...asks.ids(word)] : [];
    if (keys.length > 1) two.set(word, [...keys]);
    return keys.length === 1 ? keys : [];
  })["filter"]);
}

/** The edits that turn each marked target and hand step naming one key into that key; `two` gathers the names several keys wear. */
function editsOf(asks: ReferenceAsks, source: string, tree: Node[], names: ReadonlySet<string>, two: Map<string, string[]>): Edit[] {
  const edits = new Map<number, Edit>();
  const walk = (node: Node): void => {
    for (const [attribute, held] of Object.entries(node.attributes ?? {})) {
      if (held.type !== "filtered" && attribute !== "filter" && attribute !== "$filter") continue;
      if (!["string", "substituted", "filtered"].includes(held.type ?? "")) continue;
      const filter = held.filter ?? held.value ?? held.rawValue ?? "", turned = filterTurned(asks, filter, names, two);
      // An attribute with no place of its own (a `<%if %>`) stands within its node's.
      const from = held.start ?? node.start, to = held.end ?? node.end;
      if (turned === filter || from === undefined || to === undefined) continue;
      const at = source.slice(from, to).indexOf(filter);
      if (at >= 0) edits.set(from + at, { start: from + at, end: from + at + filter.length, text: turned });
    }
    for (const attribute of PLACES[node.type ?? ""] ?? []) {
      const held = node.attributes?.[attribute], address = held?.type === "string" ? held.value ?? "" : "";
      const turned = address.includes("lar://") && namesPlace(address) ? asks.address(address) : address;
      const marked = held?.start !== undefined, from = marked ? held.start : node.start, to = marked ? held!.end : node.end;
      if (turned === address || from === undefined || to === undefined) continue;
      const span = source.slice(from, to), at = marked ? span.lastIndexOf(address) : span.indexOf(address);
      if (at < 0) continue;
      const label = node.type === "link" && source.slice(node.start!, node.start! + 2) === "[[" ? node.children?.[0]?.text : undefined;
      if (label === address && from !== node.start! + 2) edits.set(node.start!, { start: node.start!, end: node.end!, text: `[[${turned}]]` });
      else edits.set(from + at, { start: from + at, end: from + at + address.length, text: turned });
    }
    for (const attribute of NAMES[node.type ?? ""] ?? []) {
      const held = node.attributes?.[attribute], name = held?.type === "string" ? held.value ?? "" : "";
      if (!names.has(name) || asks.stands(name)) continue;
      // A widget marks its attribute; `{{…}}` marks the whole call, whose first words name the target.
      const marked = held!.start !== undefined, from = marked ? held!.start : node.start, to = marked ? held!.end : node.end;
      if (from === undefined || to === undefined) continue;
      const span = source.slice(from, to), at = marked ? span.lastIndexOf(name) : span.indexOf(name);
      if (at < 0) continue;
      const keys = [...asks.ids(name)];
      if (keys.length !== 1) { if (keys.length > 1) two.set(name, keys); continue; }
      const label = node.type === "link" && source.slice(node.start!, node.start! + 2) === "[[" ? node.children?.[0]?.text : undefined;
      // `[[Tita|Tita]]` says the name beside its target: the key stands alone.
      if (label === name && from !== node.start! + 2) edits.set(node.start!, { start: node.start!, end: node.end!, text: `[[${keys[0]}]]` });
      else edits.set(from + at, { start: from + at, end: from + at + name.length, text: keys[0]! });
    }
    node.children?.forEach(walk);
  };
  tree.forEach(walk);
  return [...edits.values()].sort((a, b) => b.start - a.start);
}

/** `text` with every reference turned by the one rule. `names` holds the people's names worth asking about. */
export function referencesTurned(text: string, type: string, names: Iterable<string>, asks: ReferenceAsks): Turned {
  const known = new Set([...names].filter((word) => text.includes(word))), two = new Map<string, string[]>();
  if (!WIKITEXT.includes(type) || (known.size === 0 && !text.includes("lar://"))) return { text, moved: [], two };
  const edits = editsOf(asks, text, asks.parse(type || "text/vnd.tiddlywiki", text).tree, known, two);
  return {
    text: edits.reduce((words, edit) => words.slice(0, edit.start) + edit.text + words.slice(edit.end), text),
    moved: edits.map((edit) => ({ from: text.slice(edit.start, edit.end), to: edit.text })).reverse(), two,
  };
}
