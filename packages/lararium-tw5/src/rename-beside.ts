/**
 * rename-beside: THE ENGINE RENAMES IN A SMALL WIKI OF ITS OWN, and a caller lands what changed. A file that moved on disk holds no
 * page to press a button on, and the live wiki may trail a wave still landing, so the caller hands over the records it read from the
 * stores: the meme, its sections, and each record that names it. TiddlyWiki's own rename then runs whole: Relink carries the links,
 * `sections-follow` the sections, and `said-words` leaves words once said as said.
 *
 * DAM: no store, no clock of its own; the face's wiki lends its shadows and takes no write.
 */
import { stringifyList } from "@lararium/mesh/field-form";
import { makeBesideStore, type BesideTw, type StockWiki } from "./beside-store.js";
import { retitled } from "./ingest-gate.js";

type Fields = Record<string, unknown>;
interface Told { readonly fields: Fields; getFieldStrings(): Record<string, string> }
interface RenamingWiki extends StockWiki { addTiddler(record: unknown): void; renameTiddler(from: string, to: string): void }
interface RenamingTw extends BesideTw<RenamingWiki> { Tiddler: new (...parts: unknown[]) => Told }

/** The forwarder's text: a transclusion of the new title, so an old road renders what the new one holds. */
export const forwarderText = (to: string): string => `<$transclude $tiddler=\`\`\`${to}\`\`\` mode="block"/>`;

/** Whether a record's own fields say `title` anywhere: the cheap look that decides which records the small wiki takes. */
export const says = (fields: Fields, title: string): boolean =>
  Object.values(fields).some((value) => typeof value === "string" ? value.includes(title) : Array.isArray(value) && value.some((item) => String(item).includes(title)));

/** A field as a store holds it: the held value where the words stand unchanged, a list in the held value's own form. */
function landedFields(held: Fields, before: Told, after: Told, keep: readonly string[]): Fields {
  const was = before.getFieldStrings(), now = after.getFieldStrings(), out: Fields = {};
  for (const [name, words] of Object.entries(now)) {
    const value = after.fields[name];
    if (was[name] === words || keep.includes(name)) { if (held[name] !== undefined) out[name] = held[name]; }
    else out[name] = Array.isArray(value) ? (typeof held[name] === "string" ? stringifyList(value as string[]) : [...value as string[]]) : words;
  }
  return out;
}

/** One rename: a title, the title it takes, and every title of its family the caller holds. */
export interface Move { readonly from: string; readonly to: string; readonly family: readonly string[] }

/**
 * Run every move among `records` in one small wiki, since Relink reads the whole wiki anew each time one stands. `moved` maps each family
 * title to its new title and fields, its dates its own; `relinked` holds each other record the engine rewrote, dated by the engine.
 */
export function renameBeside(tw: unknown, records: readonly Fields[], moves: readonly Move[]): { moved: Map<string, Fields>; relinked: Map<string, Fields> } {
  const engine = tw as RenamingTw, { wiki, close } = makeBesideStore(engine);
  try {
    const held = new Map(records.map((fields) => [String(fields["title"]), fields]));
    const before = new Map([...held].map(([title, fields]) => [title, new engine.Tiddler(fields)]));
    for (const record of before.values()) wiki.addTiddler(record);
    const targets = new Map<string, string>(), roots = new Set(moves.map((move) => move.from));
    for (const { from, to, family } of moves) {
      // A root carries its sections; a section no call of the root names, or one whose root rests elsewhere, moves by its own name.
      for (const title of [from, ...family]) if (held.has(title)) {
        targets.set(title, to + title.slice(from.length));
        if (wiki.tiddlerExists(title)) wiki.renameTiddler(title, targets.get(title)!);
      }
    }
    const read = (title: string): Told => wiki.getTiddler(title) as unknown as Told;
    const moved = new Map<string, Fields>(), relinked = new Map<string, Fields>();
    for (const [title, fields] of held) {
      const target = targets.get(title), was = before.get(title)!;
      if (target !== undefined) {
        const next = { ...landedFields(fields, was, read(target), ["modified", "modifier"]), title: target };
        moved.set(title, roots.has(title) ? next : retitled(next, target));
      } else if (read(title) !== was) relinked.set(title, landedFields(fields, was, read(title), []));
    }
    return { moved, relinked };
  } finally { close(); }
}
