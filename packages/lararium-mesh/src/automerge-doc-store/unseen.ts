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
 * new value then stands whole where those stood, and an edit made beside it inside the lines, list or keys leaves no conflict.
 * Those words come back as a draft too, in the type they were written under (`Drop.field`).
 *
 * NOTHING BUT THE HISTORY ANSWERS: no saved heads, no clock, no earlier reading. Two devices that hold one history read one answer.
 *
 * TWO HANDS ON ONE LINE leave a clash, and the document shows one side of it. A delete that saw the shown side saw nothing of the other: each
 * side no delete saw comes back in its own hand's reading of the page (`Stretch.unseenSides`).
 *
 * ONLY A FORK GETS DECODED. A change that everything else came before or after (`forks`) crossed nothing, so a delete there saw every word.
 * The change metadata tells those apart with no op read; a history one hand wrote alone decodes nothing.
 */
import { decodeChange, getBackend, getChangesMetaSince, getChangesSince, getHeads, getObjectId, inspectChange } from "@automerge/automerge";
import type { LarDoc } from "../base-doc.js";
import { STAMP_FIELDS } from "../field-form.js";
import { ownEntry } from "../stored-value.js";
import type { LarTiddlerRecord } from "../tiddler-store.js";

type Meta = Pick<ReturnType<typeof getChangesMetaSince>[number], "hash" | "deps">;
type Decoded = Pick<ReturnType<typeof decodeChange>, "ops" | "deps" | "actor" | "startOp"> & { readonly hash: string };
/** One delete, or one overwrite, of a page: the page's own object, and the change that let it go. */
interface Drop { /** The page rests under a mark, words and all. */ readonly marked?: true; /** The one field a hand wrote anew, where the page itself stayed. */ readonly field?: string; readonly title: string; readonly page: string; readonly hash: string; readonly deps: readonly string[] }

/** A page's words no delete saw: the record as it would stand, the page's object, and the hand that wrote last beside the deletes. */
export interface UnseenWords { /** The words still rest, beneath a mark. */ readonly marked: boolean; readonly title: string; readonly page: string; readonly record: LarTiddlerRecord; readonly actor: string;
  /** The page as each edit beside the deletes left it, the newest reading aside: what a device that heard fewer of them read. */ readonly earlier: () => readonly LarTiddlerRecord[] }

/** Whether any hand left a mark on `page` at `heads`: two hands may each open the page's `meta`, and the document shows only one of them. */
function markedAt(doc: LarDoc, page: string, heads: readonly string[]): boolean {
  const backend = getBackend(doc), at = heads as string[];
  return backend.getAll(page, "meta", at).some(([kind, meta]) => kind === "map" && backend.getAll(meta as string, "deleted", at).some(([, value]) => value === true));
}

/** One page's record at `heads`, asked by its own object: a mark any hand left there reads deleted. Costs what the record weighs. */
export function recordAt(doc: LarDoc, page: string, heads: readonly string[]): LarTiddlerRecord {
  const record = getBackend(doc).materialize(page, heads as string[]) as LarTiddlerRecord;
  return markedAt(doc, page, heads) ? { ...record, meta: { ...(record.meta ?? {}), deleted: true } } : record;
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
  return changes.flatMap(({ hash, deps, actor, startOp, ops }) => ops.flatMap((op, n) => {
    if (op.key !== "deleted" || op.value !== true) return [];
    // Another hand's mark may hold the page down while this one stands lifted, and what its hand wrote after lifting it saw no delete.
    if (!backend.getAll(op.obj, "deleted", now).some((value) => value[2] === `${startOp + n}@${actor}`)) return [];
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

  /** The edits of `objects` (a page's own object and each one beneath it) that stand beside the deletes, the last by op order first. */
  private edits(objects: readonly string[], out: ReadonlySet<string>): Decoded[] {
    if (!this.touched) {
      this.touched = new Map();
      for (const change of this.decoded()) for (const obj of new Set(change.ops.map((op) => op.obj))) { const held = this.touched.get(obj); if (held) held.push(change); else this.touched.set(obj, [change]); }
    }
    return [...new Set(objects.flatMap((obj) => this.touched!.get(obj) ?? []))].filter(({ hash }) => !out.has(hash))
      .sort((a, b) => b.startOp - a.startOp || (a.actor < b.actor ? 1 : a.actor > b.actor ? -1 : 0));
  }

  /** The hand whose edit of a page stands last beside the deletes, by op order and then by name: no clock reads here. */
  lastHand(objects: readonly string[], took: readonly Drop[], out: ReadonlySet<string>): string | undefined {
    const edits = this.edits(objects, out);
    if (edits.length < 2) return edits[0]?.actor;
    const saw = took.map(({ deps }) => Stretch.walk(deps, (hash) => this.parents.get(hash) ?? []));
    return edits.find(({ hash }) => saw.some((past) => !past.has(hash)))?.actor;
  }

  /**
   * The hands no delete saw whose words stand in a clash (`clashing`, op ids), each at its last edit of the page, with that hand's edits before it.
   * Automerge shows one side of a clash; where the shown side is the one a delete let go, these words show nowhere.
   */
  unseenSides(objects: readonly string[], took: readonly Drop[], out: ReadonlySet<string>, clashing: readonly string[]): { readonly hash: string; readonly actor: string; readonly before: readonly string[] }[] {
    const past = (hashes: readonly string[]): Set<string> => Stretch.walk(hashes, (hash) => this.parents.get(hash) ?? []);
    const saw = past(took.flatMap(({ deps }) => deps)), unseen = this.edits(objects, out).filter(({ hash }) => !saw.has(hash));
    const wrote = ({ actor, startOp, ops }: Decoded): boolean => clashing.some((id) => { const at = id.indexOf("@"), n = Number(id.slice(0, at)); return id.slice(at + 1) === actor && n >= startOp && n < startOp + ops.length; });
    const loud = new Set(unseen.filter(wrote).map(({ hash }) => hash));
    if (loud.size === 0) return [];
    const pasts = new Map(unseen.map(({ hash }) => [hash, past([hash])]));
    return unseen.filter(({ hash }) => !unseen.some((other) => other.hash !== hash && pasts.get(other.hash)!.has(hash)) && [...loud].some((one) => pasts.get(hash)!.has(one)))
      .map(({ hash, actor }) => ({ hash, actor, before: unseen.flatMap((edit) => edit.hash !== hash && pasts.get(hash)!.has(edit.hash) ? [edit.hash] : []) }));
  }

  /** The change of each edit of a page beside the deletes. */
  editsOf(objects: readonly string[], out: ReadonlySet<string>): readonly string[] { return this.edits(objects, out).map(({ hash }) => hash); }
}

/** `obj` and every object beneath it at `heads`. */
function objectsOf(doc: LarDoc, obj: string, heads: string[]): string[] {
  const backend = getBackend(doc), keys = backend.keys(obj, heads);
  return [obj, ...keys.flatMap((key) => backend.getAll(obj, key, heads).flatMap(([kind, value]) =>
    kind === "map" || kind === "table" ? objectsOf(doc, value as string, heads) : kind === "list" || kind === "text" ? [value as string] : []))];
}

/** The ops standing beside each other at one place of a page's fields at `heads`, the stamps aside: `counter@actor`, each side alike. */
function clashingOps(doc: LarDoc, page: string, heads: string[]): string[] {
  const backend = getBackend(doc), out: string[] = [];
  const read = (obj: string, at: string | number): void => {
    const values = backend.getAll(obj, at, heads);
    if (values.length > 1) out.push(...values.map((value) => String(value[2] ?? value[1])));
    for (const [kind, value] of values) if (kind === "map" || kind === "list") walk(value as string, kind);
  };
  const walk = (obj: string, kind: "map" | "list"): void => {
    if (kind === "map") for (const key of backend.keys(obj, heads)) read(obj, key);
    else for (let at = 0, length = backend.length(obj, heads); at < length; at++) read(obj, at);
  };
  for (const [kind, fields] of backend.getAll(page, "tiddler", heads)) if (kind === "map") for (const key of backend.keys(fields as string, heads)) if (!STAMP_FIELDS.has(key)) read(fields as string, key);
  return out;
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
    const words = said(record), seen = new Set(took.map(({ deps }) => said(recordAt(doc, page, deps))));
    const now = field === undefined ? undefined : recordAt(doc, page, getHeads(doc));
    if (field !== undefined && (now?.tiddler === undefined || now.meta?.deleted === true)) continue;
    /** Words somebody let go, or words the page still says, came to nobody's loss. */
    const lost = (read: LarTiddlerRecord, says: string): boolean => !seen.has(says) && (field === undefined || (read.tiddler[field] !== undefined && said(now, read.tiddler["type"]) !== says));
    const marked = took.some((drop) => drop.marked === true), title = took[0]!.title, objects = objectsOf(doc, page, left.heads), told = new Set([words]);
    const readings = (hashes: readonly string[], but: ReadonlySet<string>): readonly LarTiddlerRecord[] => hashes.map((hash) => recordAt(doc, page, [hash])).filter((read) => read?.tiddler !== undefined && !but.has(wordsOf(read)));
    const sides: UnseenWords[] = [], clashing = clashingOps(doc, page, left.heads);
    if (clashing.length > 0) for (const { hash, actor, before } of stretch.unseenSides(objects, took, left.out, clashing)) {
      const side = recordAt(doc, page, [hash]);
      if (side?.tiddler === undefined || side.meta?.deleted === true) continue;
      const says = said(side);
      if (told.has(says) || !lost(side, says)) continue;
      told.add(says);
      sides.push({ marked, title, page, record: side, actor, earlier: () => readings(before, new Set([wordsOf(side)])) });
    }
    if (lost(record, words)) out.push({ marked, title, page, record, actor: stretch.lastHand(objects, took, left.out) ?? page.slice(page.indexOf("@") + 1),
      earlier: () => readings(stretch.editsOf(objects, left.out), new Set([wordsOf(record), ...sides.map((side) => wordsOf(side.record))])) });
    out.push(...sides);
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

/**
 * AN EDIT THAT ARRIVES AFTER ITS PAGE LEFT raises no patch: it lands inside an object the document reads no more. What the changes since
 * `heads` lost that way: an edit of a page, or of one field's container, that stood at the edit's own change, and stood neither at `heads`
 * nor stands now. Where it stood at `heads`, the delete itself arrived, and `lostSince` answers.
 *
 * A PAGE WHOSE WHOLE LIFE ARRIVED AT ONCE, made, edited and deleted, lost nothing where one delete stands on every edit of it. A device
 * back after a day meets one such page for each draft saved meanwhile, so a look along that short life answers, and no history gets walked.
 */
export function lostLate(doc: LarDoc, heads: readonly string[], wordsOf: (record: LarTiddlerRecord) => string): readonly UnseenWords[] {
  const tiddlers = getObjectId(doc.tiddlers);
  if (!tiddlers || heads.length === 0) return [];
  const backend = getBackend(doc), now = getHeads(doc), changes = getChangesMetaSince(doc, heads as string[]);
  const found: { readonly title: string; readonly page: string; readonly hash: string; readonly deps: readonly string[] }[] = [];
  const lives = new Map<string, { readonly from: number; readonly deletes: string[] }>();
  const heldAt = (obj: string, key: string, at: readonly string[]): readonly string[] => backend.getAll(obj, key, at as string[]).map(([, value]) => String(value));
  const reads = (title: string, page: string, field: string | undefined, container: string | undefined, at: readonly string[]): boolean =>
    heldAt(tiddlers, title, at).includes(page) && recordAt(doc, page, at).meta?.deleted !== true
    && (field === undefined || heldAt(page, "tiddler", at).some((fields) => heldAt(fields, field, at).includes(container!)));
  const known = new Map<string, boolean>();
  const stands = (obj: string): boolean => {
    let held = known.get(obj);
    if (held === undefined) {
      let path: readonly unknown[] | undefined;
      try { path = backend.objInfo(obj).path; } catch { /* gone */ }
      held = path !== undefined && !heldAt(tiddlers, String(path[1]), now).some((page) => markedAt(doc, page, now));
      known.set(obj, held);
    }
    return held;
  };
  for (const [at, { hash, deps }] of changes.entries()) {
    const change = inspectChange(doc, hash) as Decoded | null, seen = new Set<string>();
    if (!change) continue;
    for (const [n, op] of change.ops.entries()) if (op.obj === tiddlers) {
      if (op.action === "makeMap") lives.set(`${change.startOp + n}@${change.actor}`, { from: at, deletes: [] });
      for (const page of op.pred ?? []) lives.get(page)?.deletes.push(hash);
    }
    // A change that stands on all this document held crossed no delete of it.
    if (heads.every((head) => deps.includes(head))) continue;
    for (const { obj } of change.ops) {
      if (obj === "_root" || obj === tiddlers || seen.has(obj)) continue;
      seen.add(obj);
      // Nearly every edit lands on a page that stands: one lookup says so.
      if (stands(obj)) continue;
      let path: readonly unknown[] | undefined;
      try { path = backend.objInfo(obj, [hash]).path; } catch { continue; }
      if (path?.[0] !== "tiddlers" || path[2] !== "tiddler") continue;
      const title = String(path[1]), field = path.length > 3 ? String(path[3]) : undefined, place = `${title}\u0000${field ?? ""}`;
      if (seen.has(place)) continue;
      seen.add(place);
      const page = heldAt(tiddlers, title, [hash])[0]!, container = field === undefined ? undefined : heldAt(heldAt(page, "tiddler", [hash])[0]!, field, [hash])[0];
      if (reads(title, page, field, container, now) || reads(title, page, field, container, heads)) continue;
      found.push({ title, page, hash, deps });
    }
  }
  const place = new Map(changes.map(({ hash }, at) => [hash, at])), editsOf = new Map<string, string[]>();
  for (const { page, hash } of found) { const held = editsOf.get(page); if (held) held.push(hash); else editsOf.set(page, [hash]); }
  /** Whether one delete of `page` stands on every edit of it. The look goes back from the delete no further than the page's making. */
  const wholeLife = (page: string): boolean => {
    const life = lives.get(page);
    return life !== undefined && life.deletes.some((gone) => {
      const past = new Set<string>(), walk = [gone];
      for (let hash = walk.pop(); hash !== undefined; hash = walk.pop()) if (!past.has(hash) && (place.get(hash) ?? -1) >= life.from) { past.add(hash); walk.push(...changes[place.get(hash)!]!.deps); }
      return editsOf.get(page)!.every((edit) => past.has(edit));
    });
  };
  const ended = new Set([...editsOf.keys()].filter(wholeLife)), beside = found.filter(({ page }) => !ended.has(page));
  if (beside.length === 0) return [];
  const titles = new Set(beside.map(({ title }) => title)), late = new Map(beside.map(({ hash, deps }) => [hash, deps]));
  // The deletes an edit never saw stand beside the version it was made on. One hand's run of edits asks once, from its first.
  const bases = new Map([...late.values()].filter((deps) => !deps.some((dep) => late.has(dep))).map((deps) => [deps.join(" "), deps]));
  const out = new Map<string, UnseenWords>();
  for (const base of bases.values()) for (const lost of lostSince(doc, base, titles, wordsOf)) out.set(`${lost.page} ${wordsOf(lost.record)}`, lost);
  return [...out.values()];
}

/**
 * THE PAGES WHERE WORDS ARRIVED BESIDE THE SHOWN ONES since `heads`. Automerge marks a patch as a conflict where a second value lands, or a
 * new one wins; a third hand's value that wins nothing moves no patch at all, and neither does an edit inside a copy that shows nowhere.
 * So the changes themselves answer: a value one of them wrote stands beside another now, or lies in a copy the page does not show.
 * An arrival that stands on all this document held, one change on the next, crossed nothing and gets no reading.
 */
export function besideSince(doc: LarDoc, heads: readonly string[]): ReadonlySet<string> {
  const out = new Set<string>(), tiddlers = getObjectId(doc.tiddlers), backend = getBackend(doc);
  if (!tiddlers || heads.length === 0) return out;
  const crowded = (obj: string, at: string | number): boolean => backend.getAll(obj, at).length > 1;
  const pathOf = (obj: string, at?: string[]): readonly (string | number)[] | undefined => { try { return backend.objInfo(obj, at).path as (string | number)[] | undefined; } catch { return undefined; } };
  /** The page an object lies in, and whether the page shows it; null outside every page. A copy beside the shown one answers a path only at the change that wrote it. */
  const placeOf = (obj: string, hash: string): { readonly title: string; readonly shown: boolean } | null => {
    const now = pathOf(obj), path = now ?? pathOf(obj, [hash]);
    if (path?.[0] !== "tiddlers" || path.length < 2) return null;
    if (now === undefined) return ownEntry(doc.tiddlers, String(path[1])) === undefined ? null : { title: String(path[1]), shown: false };
    let at: unknown = tiddlers;
    for (const key of path.slice(1)) at = backend.getWithType(at as string, key)?.[1];
    return { title: String(path[1]), shown: at === obj };
  };
  const places = new Map<string, ReturnType<typeof placeOf>>(), asked = new Set<string>();
  const held = new Set(heads), stood = heads.map((hash, at): Meta => ({ hash, deps: heads.slice(0, at) as string[] }));
  // One that stands on some of those heads alone crossed what the others hold.
  const arrived = getChangesMetaSince(doc, heads as string[]).map(({ hash, deps }): Meta => { const on = deps.filter((dep) => held.has(dep)).length; return { hash, deps: on > 0 && on < held.size ? [] : deps }; });
  const crossed = forks([...stood, ...arrived]).flat().filter(({ hash }) => !held.has(hash));
  for (const { hash } of crossed) for (const { obj, key, insert } of (inspectChange(doc, hash) as Decoded | null)?.ops as readonly { obj: string; key?: string; insert?: boolean }[] ?? []) {
    const added = key === undefined && insert === true, word = `${obj} ${key ?? added}`;
    if (obj === "_root" || asked.has(word)) continue;
    asked.add(word);
    if (obj === tiddlers) { if (key !== undefined && crowded(obj, key)) out.add(key); continue; }
    let place = places.get(obj);
    if (place === undefined) places.set(obj, place = placeOf(obj, hash));
    if (place === null || out.has(place.title)) continue;
    // A member new to its list stands beside nothing. A changed one names no index, so each place gets asked; a page's lines rest in short lists.
    const spots = key !== undefined ? [key] : added ? [] : Array.from({ length: backend.length(obj) }, (_, at) => at);
    if (!place.shown || spots.some((at) => crowded(obj, at))) out.add(place.title);
  }
  return out;
}

/** Every value `key` ever held in the changes since `heads`, and the heads that reading stands at. */
export function valuesEver(doc: LarDoc, key: string, heads: readonly string[]): { readonly values: readonly string[]; readonly heads: readonly string[] } {
  const values = getChangesSince(doc, heads as string[]).flatMap((bytes) => decodeChange(bytes).ops.flatMap((op) => op.key === key && typeof op.value === "string" ? [op.value] : []));
  return { values, heads: getHeads(doc) };
}
