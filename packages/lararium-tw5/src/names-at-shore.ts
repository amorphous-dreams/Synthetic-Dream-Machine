/**
 * names-at-shore — NAMES INSIDE THE ENGINE, KEYS IN THE DOCUMENTS
 * (lar:///ha.ka.ba/memory/rulings/zookos-triangle-wherever-tw5-wants-a-username).
 *
 * A document names a hand by its key (`trailKeyOf`). The wiki reads and writes the name its own face's book gives that key
 * (`$:/lares/names/<key>`), so TiddlyWiki's own author stamps, draft titles and subtitles speak names with no code of ours. The
 * translation stands where a document's store joins the wiki (`layIslandComposition`): every reader above it meets names, and
 * every write leaves it holding keys.
 *
 * EVERY WORD TURNS BACK TO THE WORD IT CAME FROM. A key the book leaves unnamed stands as itself. Two keys under one name show the name and
 * the start of each key. A stored word that only looks like a name in the book (an old page's plain "ana") shows as `ana (no key)`, so
 * nobody's name lands on a page they never signed.
 *
 * WHAT TRANSLATES: `modifier`, `creator`, and the hand a draft's title names, wherever that title stands (the title itself, `draft.of`,
 * `list`, `tags`, the fork point). A title inside a body stays as written.
 */
import type { LarTiddlerChange, LarTiddlerRecord, LarTiddlerStore, LarWriteOptions, MemeProjection } from "@lararium/mesh/tiddler-store";
import { BEHIND_HAND, titleThrough } from "@lararium/mesh/draft-title";
import { parseTitleList, stringifyList } from "@lararium/mesh/field-form";

export const NAMES_PREFIX = "$:/lares/names/";
const KEY = /^[0-9a-f]{12}$/, NO_KEY = " (no key)";
const HAND_FIELDS = ["modifier", "creator"] as const, LIST_FIELDS = ["list", "tags"] as const;

/** A name as it can stand in a title and a list: one line, no quote mark or bracket that either one reads as its own. */
const clean = (name: string): string => name.replace(/\s+/g, " ").trim().replace(/'/g, "’").replace(/\[/g, "(").replace(/\]/g, ")");

type Word = (word: string) => string;

/** One face's book, read both ways. */
export class NamesBook {
  private _nameOf = new Map<string, string>();
  private _keyOf = new Map<string, string>();
  private readonly _hears = new Set<(before: Word) => void>();

  /** Seat what the book holds now, key to name, and tell each store's face what a word read as before. */
  hold(entries: Iterable<readonly [key: string, name: string]>): void {
    const before = this._nameOf, was = this._keyOf, named = [...entries].filter(([key, name]) => KEY.test(key) && clean(name) !== "").map(([key, name]) => [key, clean(name)] as const);
    const times = new Map<string, number>();
    for (const [, name] of named) times.set(name, (times.get(name) ?? 0) + 1);
    // A name shows bare where it can only mean one key: none shares it, and it reads as no key, count, digest or key mark of ours.
    const bare = (name: string): boolean => times.get(name) === 1 && !KEY.test(name) && !BEHIND_HAND.test(name) && !/ \((?:[0-9a-f]{4}|[0-9a-f]{12}|no key)\)$/.test(name);
    const short = named.map(([key, name]) => bare(name) ? name : `${name} (${key.slice(0, 4)})`);
    this._nameOf = new Map(named.map(([key, name], i) => [key, short.indexOf(short[i]!) === short.lastIndexOf(short[i]!) ? short[i]! : `${name} (${key})`]));
    this._keyOf = new Map([...this._nameOf].map(([key, name]) => [name, key]));
    if (before.size === this._nameOf.size && [...before].every(([key, name]) => this._nameOf.get(key) === name)) return;
    for (const hear of this._hears) hear((word) => readWith(before, was, word));
  }

  hear(fn: (before: Word) => void): () => void { this._hears.add(fn); return () => { this._hears.delete(fn); }; }

  /** The word a document holds, as this wiki reads it. */
  readonly named: Word = (word) => readWith(this._nameOf, this._keyOf, word);
  /** The word this wiki holds, as a document keeps it. */
  readonly keyed: Word = (word) => this._keyOf.get(word) ?? (word.endsWith(NO_KEY) ? word.slice(0, -NO_KEY.length) : word);
}

function readWith(nameOf: ReadonlyMap<string, string>, keyOf: ReadonlyMap<string, string>, word: string): string {
  return nameOf.get(word) ?? (keyOf.has(word) || word.endsWith(NO_KEY) ? word + NO_KEY : word);
}

/** Fields through `word`; the same object where nothing turned. */
function fieldsThrough<F extends Readonly<Record<string, unknown>>>(fields: F, word: Word): F {
  const turned: Record<string, unknown> = {};
  for (const name of HAND_FIELDS) if (typeof fields[name] === "string" && fields[name] !== "") turned[name] = word(fields[name] as string);
  for (const name of ["title", "draft.of"]) if (typeof fields[name] === "string") turned[name] = titleThrough(fields[name] as string, word);
  for (const name of LIST_FIELDS) {
    const value = fields[name];
    if (typeof value === "string" ? !value.includes("Draft of '") : !Array.isArray(value)) continue;
    const members = parseTitleList(value) ?? [], next = members.map((member) => titleThrough(member, word));
    if (next.some((member, i) => member !== members[i])) turned[name] = typeof value === "string" ? stringifyList(next) : next;
  }
  return Object.keys(turned).some((name) => turned[name] !== fields[name]) ? { ...fields, ...turned } : fields;
}

export function recordThrough(record: LarTiddlerRecord, word: Word): LarTiddlerRecord {
  const tiddler = fieldsThrough(record.tiddler, word), fork = record.meta?.fork;
  const title = fork && titleThrough(fork.title, word), page = fork?.page && fieldsThrough(fork.page, word);
  const forked = fork && (title !== fork.title || page !== fork.page) ? { ...fork, title: title!, ...(page ? { page } : {}) } : fork;
  if (tiddler === record.tiddler && forked === fork) return record;
  return { ...record, tiddler, ...(forked !== fork ? { meta: { ...record.meta, fork: forked } } : {}) } as LarTiddlerRecord;
}

type Any = (...args: any[]) => unknown;

/**
 * A document's store as this wiki meets it. Each method that carries a title or a record turns both; every other one (heads, history,
 * completion) answers as the store does. When the book changes, each record whose words read anew is told again under its new name, and a
 * title that turned leaves its old one; the document holds still.
 */
export function namedStore<S extends LarTiddlerStore>(store: S, book: NamesBook): S {
  const { named, keyed } = book, inn = (title: string): string => titleThrough(title, named), out = (title: string): string => titleThrough(title, keyed);
  const read = <R extends LarTiddlerRecord | null>(record: R): R => (record ? recordThrough(record, named) : record) as R;
  const rest = (record: LarTiddlerRecord): LarTiddlerRecord => recordThrough(record, keyed);
  const told = (change: LarTiddlerChange): LarTiddlerChange => ({ ...change, title: inn(change.title), record: read(change.record) });
  const surfaced = <C extends { readonly title: string; readonly drafts?: readonly LarTiddlerRecord[] }>(change: C): C =>
    ({ ...change, title: inn(change.title), ...(change.drafts ? { drafts: change.drafts.map(read) } : {}) });
  const hearers = new Set<(changes: readonly LarTiddlerChange[]) => void>();
  const s = store as unknown as Record<string, Any>;
  const list = (titles: readonly string[] | null): readonly string[] | null => titles && titles.map(inn);

  const turns: Record<string, Any> = {
    listVisible: async (under = "") => (await store.listVisible(under.startsWith("Draft of '") ? "Draft of '" : under)).map(inn),
    get: async (title: string) => read(await store.get(out(title))),
    put: (record: LarTiddlerRecord, ...more: unknown[]) => s["put"]!(...([rest(record), ...more] as never[])),
    tombstone: (title: string, ...more: unknown[]) => s["tombstone"]!(...([out(title), ...more] as never[])),
    remove: (title: string, origin: unknown, options?: { only?: LarTiddlerRecord }) =>
      s["remove"]!(...([out(title), origin, options?.only ? { ...options, only: rest(options.only) } : options] as never[])),
    writeFamily: (puts: readonly LarTiddlerRecord[], tombstones: readonly string[], origin: unknown, options?: LarWriteOptions) =>
      s["writeFamily"]!(...([puts.map(rest), tombstones.map(out), origin, options?.retracts ? { ...options, retracts: options.retracts.map(out) } : options] as never[])),
    readNow: (title: string) => { const now = s["readNow"]!(out(title) as never) as { record: LarTiddlerRecord | null }; return now.record ? { ...now, record: read(now.record) } : now; },
    getAt: (title: string, heads: never) => read(s["getAt"]!(out(title) as never, heads) as LarTiddlerRecord | null),
    parallelDrafts: (title: string) => (s["parallelDrafts"]!(out(title) as never) as LarTiddlerRecord[]).map(read),
    editedSince: (title: string, heads: never) => { const by = s["editedSince"]!(out(title) as never, heads) as string | null; return by === null ? null : named(by); },
    listTombstoned: () => list(s["listTombstoned"]!() as string[]),
    titlesMovedSince: (heads: never) => list(s["titlesMovedSince"]!(heads) as readonly string[] | null),
    onParallelDrafts: (fn: (change: never) => unknown) => s["onParallelDrafts"]!(((change: never) => fn(surfaced(change) as never)) as never),
    onRestsBeneath: (fn: (change: never) => unknown) => s["onRestsBeneath"]!(((change: never) => fn(surfaced(change) as never)) as never),
    subscribe: (fn: (change: LarTiddlerChange) => void) => {
      const again = (changes: readonly LarTiddlerChange[]): void => { for (const change of changes) fn(change); };
      const leave = store.subscribe((change) => fn(told(change)));
      hearers.add(again);
      return () => { hearers.delete(again); leave(); };
    },
    addProjection: (p: MemeProjection) => {
      const again = (changes: readonly LarTiddlerChange[]): void => { if (p.onChangeset) p.onChangeset(changes); else for (const change of changes) p.onUriChanged(change); };
      const face = new Proxy(p, {
        get(target, prop) {
          const value = Reflect.get(target, prop, target) as unknown;
          if (typeof value !== "function") return value;
          const call = (value as Any).bind(target) as Any;
          if (prop === "onUriChanged") return (change: LarTiddlerChange) => call(told(change) as never);
          if (prop === "onChangeset") return (changes: readonly LarTiddlerChange[]) => call(changes.map(told) as never);
          if (prop === "onParallelDrafts" || prop === "onRestsBeneath") return (change: never) => call(surfaced(change) as never);
          return call;
        },
      });
      const leave = store.addProjection!(face);
      hearers.add(again);
      return () => { hearers.delete(again); leave(); };
    },
  };

  book.hear((before) => {
    void store.listVisible().then(async (titles) => {
      const changes: LarTiddlerChange[] = [];
      for (const title of titles) {
        const record = await store.get(title);
        if (!record) continue;
        const was = recordThrough(record, before), now = read(record), old = titleThrough(title, before), fresh = inn(title);
        if (was === now || JSON.stringify(was) === JSON.stringify(now)) continue;
        const heads = (s["headsNow"]?.() ?? undefined) as readonly string[] | undefined, origin = { kind: "crdt-remote", edgeIsland: "names-book" } as const;
        if (old !== fresh) changes.push({ title: old, record: null, origin });
        changes.push({ title: fresh, record: now, origin, ...(heads ? { heads } : {}) });
      }
      if (changes.length > 0) for (const hearer of hearers) hearer(changes);
    });
  });

  return new Proxy(store, {
    get(target, prop) {
      const value = Reflect.get(target, prop, target) as unknown;
      if (typeof value !== "function") return value;
      return (typeof prop === "string" && Object.hasOwn(turns, prop) ? turns[prop] : (value as Any).bind(target));
    },
  });
}

/** Seat `book` from the layer that holds it, now and at each change of an entry; answers once the first read stands. */
export async function readBook(book: NamesBook, layer: LarTiddlerStore): Promise<void> {
  const read = async (): Promise<void> => {
    const titles = (await layer.listVisible(NAMES_PREFIX)).filter((title) => title.startsWith(NAMES_PREFIX));
    book.hold(await Promise.all(titles.map(async (title) => [title.slice(NAMES_PREFIX.length), String((await layer.get(title))?.tiddler["text"] ?? "")] as const)));
  };
  layer.subscribe((change) => { if (change.title.startsWith(NAMES_PREFIX)) void read(); });
  await read();
}
