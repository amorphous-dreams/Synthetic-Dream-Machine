/**
 * unseen — WHAT A DOCUMENT'S OWN HISTORY SAYS WAS LOST: the words no delete of their page ever saw, and the pages two hands moved apart.
 *
 * A plain delete takes a page's key and every word beneath it, and a drop leaves the page under a delete mark. An edit made beside either
 * leaves no conflict to read. The history still
 * holds both. So for each page a delete took, the words the page would hold had no delete of it happened stand against the words each
 * delete saw: where one of them read the same, that hand let these very words go; where none did, those words went unseen. A removed page's
 * come back as a draft; a marked page's rest beneath the mark, and a line says so (`marked`).
 *
 * A FIELD WRITTEN ANEW takes its container the same way. A tiddler may turn to any type, and a JSON text to any shape, at any save: the
 * new value then stands whole in the old one's place, and an edit made beside it inside the old lines, list or keys leaves no conflict.
 * Those words come back as a draft too, in the type they were written under (`Drop.field`).
 *
 * NOTHING BUT THE HISTORY ANSWERS: no saved heads, no clock, no earlier reading. Two devices that hold one history read one answer.
 *
 * ONLY A FORK GETS DECODED. A change that everything else came before or after (`forks`) crossed nothing, so a delete there saw every word.
 * The change metadata tells those apart with no op read; a history one hand wrote alone decodes nothing.
 */
import { decodeChange, getBackend, getChangesMetaSince, getChangesSince, getHeads, getObjectId, inspectChange } from "@automerge/automerge";
import type { LarDoc } from "../base-doc.js";
import type { LarTiddlerRecord } from "../tiddler-store.js";

type Meta = Pick<ReturnType<typeof getChangesMetaSince>[number], "hash" | "deps">;
type Decoded = Pick<ReturnType<typeof decodeChange>, "ops" | "deps" | "actor" | "startOp"> & { readonly hash: string };
/** One delete, or one overwrite, of a page: the page's own object, and the change that let it go. */
interface Drop { /** The page rests under a mark, words and all. */ readonly marked?: true; /** The one field a hand wrote anew, where the page itself stayed. */ readonly field?: string; readonly title: string; readonly page: string; readonly hash: string; readonly deps: readonly string[] }

/** A page's words no delete saw: the record as it would stand, the page's object, and the hand that wrote last beside the deletes. */
export interface UnseenWords { /** The words still rest, beneath a mark. */ readonly marked: boolean; readonly title: string; readonly page: string; readonly record: LarTiddlerRecord; readonly actor: string }

/** One page's record at `heads`, asked by its own object: a mark any hand left there reads deleted. Costs what the record weighs. */
export function recordAt(doc: LarDoc, page: string, heads: readonly string[]): LarTiddlerRecord {
  const backend = getBackend(doc), at = heads as string[];
  const record = backend.materialize(page, at) as LarTiddlerRecord;
  const marked = backend.getAll(page, "meta", at).some(([kind, meta]) => kind === "map" && backend.getAll(meta as string, "deleted", at).some(([, value]) => value === true));
  return marked ? { ...record, meta: { ...(record.meta ?? {}), deleted: true } } : record;
}

/** The stretches of `history` (in causal order) where changes stand beside each other, each from the last change before it to the first after. */
export function forks(history: readonly Meta[]): Meta[][] {
  const place = new Map(history.map((change, at) => [change.hash, at]));
  const last = history.map(({ deps }) => Math.max(-1, ...deps.map((dep) => place.get(dep) ?? -1)));
  const firstChild = history.map(() => Infinity);
  history.forEach(({ deps }, at) => { for (const dep of deps) { const parent = place.get(dep); if (parent !== undefined) firstChild[parent] = Math.min(firstChild[parent]!, at); } });
  // Every later change stands on this one, and this one on every earlier.
  const after: boolean[] = [];
  for (let at = history.length - 1, low = Infinity; at >= 0; at--) { after[at] = low >= at; low = Math.min(low, last[at]!); }
  const out: Meta[][] = [];
  for (let at = 0, high = -1, open = -1, joint = 0; at < history.length; at++) {
    if (after[at] && high <= at) {
      if (open >= 0) out.push(history.slice(open, at + 1));
      open = -1; joint = at;
    } else if (open < 0) open = joint;
    high = Math.max(high, firstChild[at]!);
    if (at === history.length - 1 && open >= 0) out.push(history.slice(open));
  }
  return out;
}

function dropsIn(changes: readonly Decoded[], tiddlers: string): Drop[] {
  return changes.flatMap(({ hash, deps, ops }) => ops.flatMap((op) => op.obj === tiddlers ? (op.pred ?? []).map((page) => ({ title: String(op.key), page, hash, deps })) : []));
}

/**
 * The deletes that only MARK their page: the page rests with its fields, and an edit made beside the mark rests beneath it, unread. A mark
 * somebody has lifted since took nothing: those words read live on their page.
 * The path reads at the mark's own change: where two hands each opened the page's `meta`, the later reading names only one of them.
 */
function marksIn(doc: LarDoc, changes: readonly Decoded[], tiddlers: string): Drop[] {
  const backend = getBackend(doc), now = getHeads(doc) as string[];
  return changes.flatMap(({ hash, deps, ops }) => ops.flatMap((op) => {
    if (op.key !== "deleted" || op.value !== true) return [];
    let path: readonly unknown[] | undefined;
    try { path = backend.objInfo(op.obj, [hash]).path; } catch { return []; }
    if (path?.length !== 3 || path[0] !== "tiddlers" || path[2] !== "meta") return [];
    const title = String(path[1]);
    const page = backend.getAll(tiddlers, title, now).map(([, held]) => held as string)
      .find((held) => backend.getAll(held, "meta", now).some(([, meta]) => meta === op.obj));
    return page !== undefined && recordAt(doc, page, now).meta?.deleted === true ? [{ title, page, hash, deps, marked: true as const }] : [];
  }));
}

/** The containers a page's fields let go when a hand wrote the field anew: its lines, its list, its keys. */
function fieldsIn(doc: LarDoc, changes: readonly Decoded[], tiddlers: string): Drop[] {
  const backend = getBackend(doc), places = new Map<string, readonly unknown[] | undefined>();
  return changes.flatMap(({ hash, deps, ops }) => ops.flatMap((op) => {
    if (typeof op.key !== "string" || op.obj === "_root" || (op.pred ?? []).length === 0) return [];
    if (!places.has(op.obj)) { try { places.set(op.obj, backend.objInfo(op.obj, [hash]).path); } catch { places.set(op.obj, undefined); } }
    const path = places.get(op.obj);
    if (path?.length !== 3 || path[0] !== "tiddlers" || path[2] !== "tiddler") return [];
    const title = String(path[1]), field = op.key;
    const held = backend.getAll(op.obj, field, deps as string[]).some(([kind]) => kind === "map" || kind === "list");
    const page = held ? backend.getAll(tiddlers, title, [hash]).map(([, record]) => record as string).find((record) => backend.getAll(record, "tiddler", [hash]).some(([, fields]) => fields === op.obj)) : undefined;
    return page === undefined ? [] : [{ title, page, field, hash, deps }];
  }));
}

/** Every delete `changes` made, by either form, and every field written anew over its container. */
const lettingGo = (doc: LarDoc, changes: readonly Decoded[], tiddlers: string): Drop[] => [...dropsIn(changes, tiddlers), ...marksIn(doc, changes, tiddlers), ...fieldsIn(doc, changes, tiddlers)];

/** One stretch as the judge walks it: who follows whom, and each change's ops, read once and only where some page's words come back. */
class Stretch {
  private readonly children = new Map<string, string[]>();
  private readonly parents: ReadonlyMap<string, readonly string[]>;
  private touched: Map<string, Decoded[]> | null = null;

  constructor(private readonly changes: readonly Meta[], private readonly decoded: () => readonly Decoded[]) {
    this.parents = new Map(changes.map(({ hash, deps }) => [hash, deps]));
    for (const { hash, deps } of changes) for (const dep of deps) { const held = this.children.get(dep); if (held) held.push(hash); else this.children.set(dep, [hash]); }
  }

  /** `from` and every change of the stretch `next` leads to. */
  private static walk(from: Iterable<string>, next: (hash: string) => readonly string[]): Set<string> {
    const out = new Set<string>(), walk = [...from];
    for (let hash = walk.pop(); hash !== undefined; hash = walk.pop()) if (!out.has(hash)) { out.add(hash); walk.push(...next(hash)); }
    return out;
  }

  /** The stretch with `gone` and everything after them left out: its heads, and what went. */
  without(gone: Iterable<string>): { readonly heads: string[]; readonly out: ReadonlySet<string> } {
    const out = Stretch.walk(gone, (hash) => this.children.get(hash) ?? []), kept = new Set<string>();
    for (const { hash, deps } of this.changes) { if (!out.has(hash)) kept.add(hash); for (const dep of deps) if (!out.has(dep)) kept.add(dep); }
    return { heads: [...kept].filter((hash) => (this.children.get(hash) ?? []).every((child) => out.has(child))).sort(), out };
  }

  /**
   * The hand whose edit of `page` stands last beside the deletes, by op order and then by name: no clock reads here. `objects` names
   * the page's own object and each one beneath it.
   */
  lastHand(objects: readonly string[], took: readonly Drop[], out: ReadonlySet<string>): string | undefined {
    if (!this.touched) {
      this.touched = new Map();
      for (const change of this.decoded()) for (const obj of new Set(change.ops.map((op) => op.obj))) { const held = this.touched.get(obj); if (held) held.push(change); else this.touched.set(obj, [change]); }
    }
    const edits = [...new Set(objects.flatMap((obj) => this.touched!.get(obj) ?? []))].filter(({ hash }) => !out.has(hash))
      .sort((a, b) => b.startOp - a.startOp || (a.actor < b.actor ? 1 : a.actor > b.actor ? -1 : 0));
    if (edits.length < 2) return edits[0]?.actor;
    const saw = took.map(({ deps }) => Stretch.walk(deps, (hash) => this.parents.get(hash) ?? []));
    return edits.find(({ hash }) => saw.some((past) => !past.has(hash)))?.actor;
  }
}

/** `obj` and every object beneath it at `heads`. */
function objectsOf(doc: LarDoc, obj: string, heads: string[]): string[] {
  const backend = getBackend(doc), keys = backend.keys(obj, heads);
  return [obj, ...keys.flatMap((key) => backend.getAll(obj, key, heads).flatMap(([kind, value]) =>
    kind === "map" || kind === "table" ? objectsOf(doc, value as string, heads) : kind === "list" || kind === "text" ? [value as string] : []))];
}

/** Judge each page `drops` took, over the stretch of history that holds everything beside them. */
function judge(doc: LarDoc, drops: readonly Drop[], stretch: Stretch, wordsOf: (record: LarTiddlerRecord) => string): UnseenWords[] {
  const pages = new Map<string, Drop[]>();
  for (const drop of drops) { const at = drop.field === undefined ? drop.page : `${drop.page} ${drop.field}`, held = pages.get(at); if (held) held.push(drop); else pages.set(at, [drop]); }
  const out: UnseenWords[] = [];
  for (const took of pages.values()) {
    const { page, field } = took[0]!;
    const left = stretch.without(took.map(({ hash }) => hash)), record = recordAt(doc, page, left.heads);
    if (record?.tiddler === undefined || record.meta?.deleted === true) continue;
    // A field's words stand beside the type that reads them; the rest of its page lost nothing.
    const said = (at: LarTiddlerRecord | undefined, type: unknown = at?.tiddler?.["type"]): string => field === undefined ? wordsOf(at!) : wordsOf({ ...at, tiddler: { ...(type === undefined ? {} : { type }), [field]: at?.tiddler?.[field] ?? "" } } as never);
    const words = said(record);
    if (took.some(({ deps }) => said(recordAt(doc, page, deps)) === words)) continue;
    if (field !== undefined) {
      const now = recordAt(doc, page, getHeads(doc));
      if (now?.tiddler === undefined || now.meta?.deleted === true || record.tiddler[field] === undefined || said(now, record.tiddler["type"]) === words) continue;
    }
    out.push({ marked: took.some((drop) => drop.marked === true), title: took[0]!.title, page, record, actor: stretch.lastHand(objectsOf(doc, page, left.heads), took, left.out) ?? page.slice(page.indexOf("@") + 1) });
  }
  return out;
}

/** What the whole history lost: the words no delete saw, and each title two hands moved apart in some stretch. */
export function lostInHistory(doc: LarDoc, wordsOf: (record: LarTiddlerRecord) => string): { readonly unseen: readonly UnseenWords[]; readonly apart: readonly string[] } {
  const tiddlers = getObjectId(doc.tiddlers);
  if (!tiddlers) return { unseen: [], apart: [] };
  const backend = getBackend(doc), unseen: UnseenWords[] = [], apart = new Set<string>(), titleOf = new Map<string, string | null>();
  for (const stretch of forks(getChangesMetaSince(doc, []))) {
    const changes = stretch.flatMap(({ hash }) => { const change = inspectChange(doc, hash) as Decoded | null; return change ? [change] : []; });
    unseen.push(...judge(doc, lettingGo(doc, changes, tiddlers), new Stretch(stretch, () => changes), wordsOf));
    // Two hands crossed only where both wrote in one object; one hand's own changes follow each other.
    const hands = new Map<string, Set<string>>();
    for (const { ops, actor } of changes) for (const { obj, key } of ops) {
      if (obj === tiddlers) { apart.add(String(key)); continue; }
      const held = hands.get(obj);
      if (held) held.add(actor); else hands.set(obj, new Set([actor]));
    }
    for (const [obj, actors] of hands) if (actors.size > 1) {
      let title = titleOf.get(obj);
      if (title === undefined) {
        try { const path = backend.objInfo(obj).path; title = path?.[0] === "tiddlers" && path.length > 1 ? String(path[1]) : null; } catch { title = null; }
        titleOf.set(obj, title);
      }
      if (title !== null) apart.add(title);
    }
  }
  return { unseen, apart: [...apart] };
}

/** What the changes since `heads` lost of `titles`, read as they arrive: only what stands beside each delete gets walked. */
export function lostSince(doc: LarDoc, heads: readonly string[], titles: ReadonlySet<string>, wordsOf: (record: LarTiddlerRecord) => string): readonly UnseenWords[] {
  const tiddlers = getObjectId(doc.tiddlers);
  if (!tiddlers || titles.size === 0) return [];
  const drops = lettingGo(doc, getChangesSince(doc, heads as string[]).map((bytes) => decodeChange(bytes) as Decoded), tiddlers).filter(({ title }) => titles.has(title));
  const beside = new Map<string, Meta>();
  for (const key of new Set(drops.map(({ deps }) => deps.join(" ")))) for (const change of getChangesMetaSince(doc, key === "" ? [] : key.split(" "))) beside.set(change.hash, change);
  const changes = [...beside.values()];
  return judge(doc, drops, new Stretch(changes, () => changes.flatMap(({ hash }) => { const change = inspectChange(doc, hash) as Decoded | null; return change ? [change] : []; })), wordsOf);
}

/** Every value `key` ever held in the changes since `heads`, and the heads that reading stands at. */
export function valuesEver(doc: LarDoc, key: string, heads: readonly string[]): { readonly values: readonly string[]; readonly heads: readonly string[] } {
  const values = getChangesSince(doc, heads as string[]).flatMap((bytes) => decodeChange(bytes).ops.flatMap((op) => op.key === key && typeof op.value === "string" ? [op.value] : []));
  return { values, heads: getHeads(doc) };
}
