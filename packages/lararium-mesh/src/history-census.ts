/**
 * history-census — WHICH RECORDS A DOCUMENT'S HISTORY HOLDS, RANKED BY WHAT A LOAD PAYS FOR THEM.
 *
 * A document's load pays for its history, never only its present state: a SCALAR body pays about `SCALAR_LOAD_BYTES_PER_CHAR` for each character of EVERY version it ever
 * held, and a TEXT body about `TEXT_LOAD_BYTES_PER_CHAR` for each character its history ever inserted, deleted ones too. The op
 * count bills a scalar version as one op whatever its size, so an op meter never sees a body grown by whole-scalar rewrites.
 * This census reads the change graph op by op and bills each op to the record it lands in.
 *
 * PER TITLE it answers: the changes that touched it, its ops, its body versions (each whole-scalar assignment of `text`, and
 * each conversion of `text` into Automerge text), the characters its scalar versions held (`scalarChars`, every version
 * counted whole), the characters its text history inserted (`textChars`), their sum (`historyChars`), the load those cost
 * (`loadBytes`, an estimate off the two measured rates), which fields carried the scalar characters, and its last writer:
 * the actor and time of the last change that touched it, and the writer fields its present record names.
 *
 * WHAT IT CANNOT SAY. A change carries no writer tag in this house: the store's `ChangeOrigin` (`tiddler-store.ts`) rides its
 * own change event and never reaches the change's bytes, so the census names the door only through the actor (a face's
 * actor, or an engine's) and the record's own fields. Read-only; it never writes the document it reads.
 */
import * as A from "@automerge/automerge";
import type { LarDoc } from "./base-doc.js";
import { plainEntries } from "./stored-value.js";

/** Load bytes per character of each scalar version (bench probe, stage.loads.under-its-peak: ~5 B/char of every version). */
export const SCALAR_LOAD_BYTES_PER_CHAR = 5;
/** Load bytes per character a text body's history inserted (stored-record.ts's estimate, ~124 B of wasm per character). */
export const TEXT_LOAD_BYTES_PER_CHAR = 124;

/** The fields a present record may name its writer by. */
const WRITER_FIELDS = ["modifier", "creator", "caused-by", "msg-from", "offerer", "finder", "authority"] as const;

/** The title the census bills an op to when it lands outside every record (the document's root keys). */
export const ROOT_TITLE = "(root)";

export interface TitleHistory {
  readonly title: string;
  readonly changes: number;
  readonly ops: number;
  /** Whole versions of the body: each scalar assignment of `text`, and each conversion of `text` into Automerge text. */
  readonly textVersions: number;
  /** Characters every scalar version held, each version counted whole. */
  readonly scalarChars: number;
  /** Characters the text history inserted (deleted ones stay in the history and count). */
  readonly textChars: number;
  readonly historyChars: number;
  /** Estimated load bytes: `scalarChars * SCALAR_LOAD_BYTES_PER_CHAR + textChars * TEXT_LOAD_BYTES_PER_CHAR`. */
  readonly loadBytes: number;
  /** The fields that carried scalar characters, heaviest first. */
  readonly byField: ReadonlyArray<{ readonly field: string; readonly chars: number; readonly versions: number }>;
  /** The body's present length, where the record stands with a string body. */
  readonly bodyChars?: number;
  readonly lastActor: string;
  /** Seconds since the epoch, as the change states it (0 where the writer stated none). */
  readonly lastTime: number;
  /** The writer fields the present record names (`modifier`, `caused-by`, `meta.authority`, …). */
  readonly lastWriter: Readonly<Record<string, string>>;
}

export interface ActorHistory {
  readonly actor: string;
  readonly changes: number;
  readonly ops: number;
  readonly loadBytes: number;
}

export interface HistoryCensus {
  readonly changes: number;
  /** Every op the changes carry, deletions included (the engine's `numOps` meter counts only the ops it keeps standing). */
  readonly ops: number;
  readonly titles: number;
  readonly scalarChars: number;
  readonly textChars: number;
  readonly loadBytes: number;
  /** Every titled record, ranked by `loadBytes` (then ops), heaviest first; cut to `top` where asked. */
  readonly ranked: readonly TitleHistory[];
  /** The writers by actor, heaviest first. */
  readonly actors: readonly ActorHistory[];
}

interface Tally {
  changes: Set<number>;
  ops: number;
  textVersions: number;
  scalarChars: number;
  textChars: number;
  byField: Map<string, { chars: number; versions: number }>;
  lastActor: string;
  lastTime: number;
}

interface DecodedOp {
  readonly action: string;
  readonly obj: string;
  readonly key?: string;
  readonly insert?: boolean;
  readonly value?: unknown;
}

const MAKES = new Set(["makeMap", "makeList", "makeText", "makeTable"]);

/** A string's length, or 0 for any other value. */
function charsOf(value: unknown): number {
  return typeof value === "string" ? value.length : 0;
}

/** One op of a document's history, with the record and the field it lands in. */
interface PlacedOp { readonly index: number; readonly actor: string; readonly time: number; readonly op: DecodedOp; readonly opId: string; readonly title: string; readonly field: string | undefined }

/** Walk every op a document ever held, in its own causal order, so an object always gets made before an op lands in it. `begins` hears each change's writer. */
function* placedOps(doc: A.Doc<unknown>, begins?: (actor: string) => void): Generator<PlacedOp> {
  const owner = new Map<string, string>();      // object id -> the title it rests under
  const tiddlerMaps = new Set<string>();        // the object ids of the root's `tiddlers` map (a conflict may hold two)
  const nested = new Map<string, string>();     // a list's or a text's object id -> the field whose items, lines or letters it holds, its inner lists alike
  let index = 0;
  for (const bytes of A.getAllChanges(doc)) {
    const change = A.decodeChange(bytes), { actor, time } = change;
    begins?.(actor);
    for (const [i, op] of (change.ops as unknown as DecodedOp[]).entries()) {
      const opId = `${change.startOp + i}@${actor}`;
      if (op.obj === "_root" && op.key === "tiddlers" && op.action === "makeMap") tiddlerMaps.add(opId);
      const title = op.obj === "_root" ? ROOT_TITLE : (tiddlerMaps.has(op.obj) ? op.key : owner.get(op.obj)) ?? ROOT_TITLE;
      if (MAKES.has(op.action)) owner.set(opId, title);
      const field = nested.get(op.obj) ?? op.key;
      if ((op.action === "makeList" || op.action === "makeText") && field !== undefined) nested.set(opId, field);
      yield { index, actor, time, op, opId, title, field };
    }
    index++;
  }
}

/** Every value these fields ever held in any record, deleted records and older values too. */
export function valuesEverHeld(doc: A.Doc<unknown>, fields: readonly string[]): ReadonlySet<string> {
  const out = new Set<string>(), typed = new Map<string, string>();   // a text's object id -> the letters its history inserted
  for (const { op, opId, field } of placedOps(doc)) {
    if (field === undefined || !fields.includes(field)) continue;
    if (op.action === "makeText") typed.set(opId, "");
    else if (op.action === "set" && typeof op.value === "string") { const letters = typed.get(op.obj); if (letters === undefined) out.add(op.value); else typed.set(op.obj, letters + op.value); }
  }
  for (const word of typed.values()) if (word !== "") out.add(word);
  return out;
}

/**
 * The census of one document (a loaded doc, or its saved bytes). `top` cuts the ranking; every total still counts the whole.
 */
export function censusRecordHistory(source: A.Doc<unknown> | Uint8Array, opts: { readonly top?: number } = {}): HistoryCensus {
  const doc = source instanceof Uint8Array ? A.load<unknown>(source) : source;
  const textObjs = new Set<string>();
  const lastSave = new Map<string, number>();   // title and field -> the last change that moved it, so one save counts one version
  const tallies = new Map<string, Tally>();
  const actors = new Map<string, { changes: number; ops: number; loadBytes: number }>();
  let opCount = 0;

  const tallyOf = (title: string): Tally => {
    let t = tallies.get(title);
    if (!t) {
      t = { changes: new Set(), ops: 0, textVersions: 0, scalarChars: 0, textChars: 0, byField: new Map(), lastActor: "", lastTime: 0 };
      tallies.set(title, t);
    }
    return t;
  };

  let changeCount = 0;
  const begins = (actor: string): void => { const who = actors.get(actor) ?? { changes: 0, ops: 0, loadBytes: 0 }; who.changes++; changeCount++; actors.set(actor, who); };
  for (const { index, actor, time, op, opId, title, field } of placedOps(doc, begins)) {
    const who = actors.get(actor)!;
    opCount++;
    who.ops++;
    const t = tallyOf(title);
    t.ops++;
    t.changes.add(index);
    t.lastActor = actor;
    t.lastTime = time;
    if (op.action === "makeText") {
      textObjs.add(opId);
      if (op.key === "text") t.textVersions++;
      continue;
    }
    if (op.action !== "set") continue;
    if (textObjs.has(op.obj)) {
      const n = charsOf(op.value);
      t.textChars += n;
      who.loadBytes += n * TEXT_LOAD_BYTES_PER_CHAR;
      continue;
    }
    if (field === undefined) continue;
    const n = charsOf(op.value), slot = `${title}\u0000${field}`, fresh = lastSave.get(slot) !== index;
    lastSave.set(slot, index);
    if (field === "text" && fresh) t.textVersions++;
    if (n === 0) continue;
    t.scalarChars += n;
    who.loadBytes += n * SCALAR_LOAD_BYTES_PER_CHAR;
    const f = t.byField.get(field) ?? { chars: 0, versions: 0 };
    f.chars += n;
    if (fresh || f.versions === 0) f.versions++;
    t.byField.set(field, f);
  }

  const present = new Map(plainEntries((A.toJS(doc) as Partial<LarDoc> | null)?.tiddlers));
  const out: TitleHistory[] = [];
  let scalarChars = 0;
  let textChars = 0;
  for (const [title, t] of tallies) {
    const loadBytes = t.scalarChars * SCALAR_LOAD_BYTES_PER_CHAR + t.textChars * TEXT_LOAD_BYTES_PER_CHAR;
    scalarChars += t.scalarChars;
    textChars += t.textChars;
    const record = present.get(title);
    const { bodyChars, lastWriter } = presentOf(record);
    out.push({
      title,
      changes: t.changes.size,
      ops: t.ops,
      textVersions: t.textVersions,
      scalarChars: t.scalarChars,
      textChars: t.textChars,
      historyChars: t.scalarChars + t.textChars,
      loadBytes,
      byField: [...t.byField].map(([field, v]) => ({ field, ...v })).sort((a, b) => b.chars - a.chars),
      ...(bodyChars !== undefined ? { bodyChars } : {}),
      lastActor: t.lastActor,
      lastTime: t.lastTime,
      lastWriter,
    });
  }
  out.sort((a, b) => b.loadBytes - a.loadBytes || b.ops - a.ops || (a.title < b.title ? -1 : 1));
  const ranked = opts.top !== undefined && opts.top >= 0 ? out.slice(0, opts.top) : out;
  return {
    changes: changeCount,
    ops: opCount,
    titles: out.filter((r) => r.title !== ROOT_TITLE).length,
    scalarChars,
    textChars,
    loadBytes: scalarChars * SCALAR_LOAD_BYTES_PER_CHAR + textChars * TEXT_LOAD_BYTES_PER_CHAR,
    ranked,
    actors: [...actors].map(([actor, v]) => ({ actor, ...v })).sort((a, b) => b.loadBytes - a.loadBytes || b.ops - a.ops),
  };
}

/** The present record's body length and writer fields (a record rests `{ tiddler, meta }`; a body may be text or a scalar). */
function presentOf(record: unknown): { bodyChars?: number; lastWriter: Record<string, string> } {
  const lastWriter: Record<string, string> = {};
  if (record === null || typeof record !== "object") return { lastWriter };
  const r = record as { tiddler?: Record<string, unknown>; meta?: Record<string, unknown> };
  const fields = r.tiddler ?? {};
  for (const key of WRITER_FIELDS) {
    const v = plain(fields[key]);
    if (v !== undefined) lastWriter[key] = v;
  }
  const authority = plain(r.meta?.["authority"]);
  if (authority !== undefined) lastWriter["meta.authority"] = authority;
  const body = plain(fields["text"]);
  return { ...(body !== undefined ? { bodyChars: body.length } : {}), lastWriter };
}

function plain(v: unknown): string | undefined {
  if (typeof v === "string") return v;
  if (v !== null && typeof v === "object" && typeof (v as { val?: unknown }).val === "string") return (v as { val: string }).val;
  if (v !== null && typeof v === "object" && typeof (v as { toString?: unknown }).toString === "function" && v.constructor?.name === "ImmutableString") return String(v);
  return undefined;
}
