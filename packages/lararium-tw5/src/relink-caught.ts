/**
 * relink-caught: A RENAME RUNS IN THE WIKI THAT HOLDS THE PAGE, and a caller lands what changed. TiddlyWiki's own `relinkTiddler`
 * finds every record that names a moved title and rewrites it; here the wiki lends itself for the length of that call, so each write
 * gets caught and none lands. The rename a hand types and the rename a file makes on disk both read their links this way, and each
 * lands the caught records as one change of its own layer.
 *
 * DAM: no store, no clock of its own; synchronous from the lending to the return, and the wiki takes no write.
 */
import { stringifyList } from "@lararium/mesh/field-form";

type Fields = Record<string, unknown>;
export interface CaughtTiddler { readonly fields: Fields; getFieldStrings(): Record<string, string> }
/** The part of a `$tw.Wiki` a rename asks. */
export interface RelinkingWiki<T extends CaughtTiddler = CaughtTiddler> {
  getTiddler(title: string): T | undefined;
  addTiddler(record: unknown): void;
  each(visit: (record: T, title: string) => void): void;
  relinkTiddler(from: string, to: string, options?: unknown): void;
}

/** The forwarder's text: a transclusion of the new title, so an old road renders what the new one holds. */
export const forwarderText = (to: string): string => `<$transclude $tiddler=\`\`\`${to}\`\`\` mode="block"/>`;
/** The forwarder a rename leaves at `title`: the door and the page's own check mark lay this one record. */
export const forwarderAt = (title: string, to: string) => ({ title, type: "text/vnd.tiddlywiki", text: forwarderText(to), "forward-to": to });

/** Whether a record's own fields say `title` anywhere: the count a worker takes where no wiki of its own knows the page. */
export const says = (fields: Fields, title: string): boolean =>
  Object.values(fields).some((value) => typeof value === "string" ? value.includes(title) : Array.isArray(value) && value.some((item) => String(item).includes(title)));

/** Whether a record names `title`, by Relink's index; true where the wiki carries no Relink, whose own relinker then looks for itself. */
export function namedByAny(wiki: object, title: string): boolean {
  const index = wiki as { getTiddlerRelinkBackreferences?: (title: string) => Record<string, unknown> };
  return typeof index.getTiddlerRelinkBackreferences !== "function" || Object.keys(index.getTiddlerRelinkBackreferences(title)).length > 0;
}

/**
 * LEND THE ENGINE A DRY PLANE: writes land in `captured` (a record handed back as it stood lands none), and a read answers the captured record over the standing one, so relink passes
 * run one after another and land nothing. The answer gives the wiki its own methods back exactly as it held them.
 */
function lendEngine<T extends CaughtTiddler>(wiki: RelinkingWiki<T>, captured: Map<string, T>): () => void {
  const whole = wiki as unknown as Record<string, (...args: never[]) => unknown>;
  const names = ["addTiddler", "getTiddler", "each"] as const;
  const own = names.map((name) => Object.getOwnPropertyDescriptor(whole, name));
  const get = wiki.getTiddler.bind(wiki), each = wiki.each.bind(wiki);
  const lent = {
    addTiddler: (record: unknown) => { const next = record as T, name = String(next.fields["title"]); if (next !== lent.getTiddler(name)) captured.set(name, next); },
    getTiddler: (name: string) => captured.get(name) ?? get(name),
    each: (visit: (record: T, name: string) => void) => each((record, name) => visit(captured.get(name) ?? record, name)),
  };
  for (const name of names) Object.defineProperty(whole, name, { value: lent[name], configurable: true, writable: true, enumerable: true });
  return () => names.forEach((name, at) => { const held = own[at]; if (held) Object.defineProperty(whole, name, held); else delete whole[name]; });
}

/**
 * RELINK KEEPS THE LAST ANSWER IT GAVE FOR A TITLE, so a preview costs one look. A caught pass reads words that may never land, and a page
 * that names itself moves without telling that answer it changed, so each caught run asks afresh and leaves no answer behind.
 */
function forgetsLastAnswers(wiki: object): void {
  const index = (wiki as { getIndexer?: (name: string) => { lastRelinks?: object } | null }).getIndexer?.("RelinkIndexer");
  if (index?.lastRelinks) index.lastRelinks = Object.create(null) as object;
}

/**
 * Run one relink pass per moved title, each reading what the passes before it wrote, so a record naming two of them keeps both changes.
 * `captured` holds every record the engine rewrote, under the title it stands at now; a caller hands the same map on to add more passes.
 */
export function relinkCaught<T extends CaughtTiddler>(wiki: RelinkingWiki<T>, moves: Iterable<readonly [from: string, to: string]>, captured = new Map<string, T>()): Map<string, T> {
  forgetsLastAnswers(wiki);
  const lent = lendEngine(wiki, captured);
  try { for (const [from, to] of moves) wiki.relinkTiddler(from, to); } finally { lent(); forgetsLastAnswers(wiki); }
  return captured;
}

/** One rename: a title, the title it takes, and every title of its family the caller holds. */
export interface Move { readonly from: string; readonly to: string; readonly family: readonly string[] }
/** One record the engine rewrote: as the wiki holds it, as it reads after every pass, and the moves that touched it. */
export interface Caught { readonly was: CaughtTiddler; readonly now: CaughtTiddler; readonly by: readonly Move[] }

/** Every record a wave's moves would rewrite in this wiki, by title. A root always asks; a section asks where something names it. */
export function caughtByMoves(wiki: RelinkingWiki, moves: readonly Move[]): Map<string, Caught> {
  const captured = new Map<string, CaughtTiddler>(), by = new Map<string, Move[]>();
  for (const move of moves) {
    const before = new Map(captured);
    const moving = [move.from, ...move.family.filter((title) => title !== move.from && namedByAny(wiki, title))];
    relinkCaught(wiki, moving.map((title) => [title, move.to + title.slice(move.from.length)] as const), captured);
    for (const [title, now] of captured) if (before.get(title) !== now) by.set(title, [...by.get(title) ?? [], move]);
  }
  const caught = new Map<string, Caught>();
  for (const [title, now] of captured) { const was = wiki.getTiddler(title); if (was) caught.set(title, { was, now, by: by.get(title)! }); }
  return caught;
}

/** A held record with the engine's changes laid on it, each field in the form the store held it; `keep` names fields the rename leaves alone. */
export function withCaught(held: Fields, { was, now }: Caught, keep: readonly string[]): Fields {
  const before = was.getFieldStrings(), after = now.getFieldStrings(), out: Fields = { ...held };
  for (const name of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (before[name] === after[name] || keep.includes(name)) continue;
    const value = now.fields[name];
    if (after[name] === undefined) delete out[name];
    else out[name] = Array.isArray(value) ? (typeof held[name] === "string" ? stringifyList(value as string[]) : [...value as string[]]) : after[name];
  }
  return out;
}
