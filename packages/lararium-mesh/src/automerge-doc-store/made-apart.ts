/**
 * made-apart — ONE TITLE TWO DEVICES EACH MADE, before either had heard of the other. The document holds two whole records there and
 * shows one, alike on every device. What the other one alone says joins it: a field, a tag. Equal words want nothing. A field both
 * say two ways waits in a draft (`parallel-drafts`).
 *
 * WHAT A HAND LET GO STAYS GONE. The two records rest side by side for good, so a field the shown one lacks may have stood there and
 * left. Its own history answers that (`onceHeld`): only what it never held joins.
 *
 * DAM: no clock, no state beyond what one record once held, which never turns untrue. History gets decoded only where the other record
 * says something the shown one does not hold.
 */
import { decodeChange, getAllChanges, getChangesMetaSince, getConflicts, getObjectId } from "@automerge/automerge";
import type { LarDoc } from "../base-doc.js";
import { STAMP_FIELDS, compareValue, formOf } from "../field-form.js";
import { canonicalJson } from "../field-form-structure.js";
import { ownEntry, plainValue } from "../stored-value.js";
import type { Owed } from "./fold.js";
import { recordAt } from "./unseen.js";

type Fields = Record<string, unknown>;
type Held = { readonly tiddler?: Fields; readonly meta?: { readonly deleted?: unknown } };

/** What one record's field map held at any time: `field`, or `field` and a member of its list. */
const ONCE = new Map<string, Set<string>>();
const spelled = (field: string, member?: unknown): string => canonicalJson(member === undefined ? [field] : [field, String(member)]);

function onceHeld(doc: unknown, record: string, said: string): boolean {
  if (ONCE.get(record)?.has(said)) return true;
  const held = new Set<string>(), lists = new Map<string, string>();
  for (const binary of getAllChanges(doc as never)) {
    const { ops, startOp, actor } = decodeChange(binary);
    ops.forEach((op, at) => {
      const field = op.obj === record && typeof op.key === "string" ? op.key : lists.get(op.obj);
      if (field === undefined || op.action === "del") return;
      if (op.obj === record) { held.add(spelled(field)); if (op.action === "makeList") lists.set(`${startOp + at}@${actor}`, field); }
      else held.add(spelled(field, op.value));
    });
  }
  if (ONCE.size >= 512) ONCE.delete(ONCE.keys().next().value as string);
  ONCE.set(record, held);
  return held.has(said);
}

/** The records at `title` beside the shown one, a page under a delete mark aside; none where one record stands alone. */
function besides(tiddlers: LarDoc["tiddlers"], title: string): { readonly shown: Held; readonly others: ReadonlyArray<readonly [string, Held]> } | undefined {
  const ops = getConflicts(tiddlers as never, title as never) as Record<string, Held> | undefined, shown = ownEntry(tiddlers, title) as Held | undefined;
  if (ops === undefined || shown?.tiddler === undefined || shown.meta?.deleted === true || Object.keys(ops).length < 2) return undefined;
  // A map goes by the op that made it.
  const id = getObjectId(shown as never);
  return { shown, others: Object.entries(ops).filter(([op, record]) => record?.tiddler !== undefined && record.meta?.deleted !== true && op !== id) };
}

const words = (record: Held): Fields => plainValue(record.tiddler) as Fields;
const counts = (field: string): boolean => field !== "title" && !STAMP_FIELDS.has(field);

/** The fields the shown record takes from the others: each it never held, whole, and each list's members it never held. */
export function joinsOwed(doc: unknown, title: string): Owed[] {
  const at = besides((doc as LarDoc).tiddlers, title);
  if (at === undefined) return [];
  const shown = words(at.shown), record = getObjectId(at.shown.tiddler as never) as string, owed = new Map<string, unknown>();
  for (const [, other] of at.others) for (const [field, value] of Object.entries(words(other))) {
    if (!counts(field)) continue;
    const stands = owed.has(field) ? owed.get(field) : shown[field];
    if (stands === undefined) { if (!onceHeld(doc, record, spelled(field))) owed.set(field, value); continue; }
    if (formOf(shown, field) !== "members" || !Array.isArray(stands) || !Array.isArray(value)) continue;
    const more = value.filter((member) => !stands.includes(member) && !onceHeld(doc, record, spelled(field, member)));
    if (more.length > 0) owed.set(field, [...stands, ...more]);
  }
  return [...owed].map(([key, value]) => ({ key, whole: value }));
}

/** The words a record was made with, read at the change that made it. */
function madeWith(doc: LarDoc, record: string): Fields {
  const cut = record.indexOf("@"), counter = Number(record.slice(0, cut)), actor = record.slice(cut + 1);
  const made = getChangesMetaSince(doc as never, []).filter((change) => change.actor === actor && change.startOp <= counter).sort((a, b) => b.startOp - a.startOp)[0];
  return made === undefined ? {} : plainValue(recordAt(doc, record, [made.hash]).tiddler) as Fields;
}

/**
 * The ops of the records beside the shown one that say a field another way than it does. Words the shown record began with carry no
 * news: its own hands have moved on from them since.
 */
export function apartFrom(tiddlers: LarDoc["tiddlers"], title: string, doc?: unknown): ReadonlySet<string> {
  const at = besides(tiddlers, title);
  if (at === undefined) return new Set();
  let began: Fields | undefined;
  const first = (): Fields => began ??= doc === undefined ? {} : madeWith(doc as LarDoc, getObjectId(at.shown as never) as string);
  const shown = words(at.shown), said = (fields: Fields, field: string): string => canonicalJson(compareValue(field, fields[field], fields));
  return new Set(at.others.filter(([, other]) => {
    const theirs = words(other);
    return Object.keys(theirs).some((field) => counts(field) && Object.hasOwn(shown, field) && formOf(shown, field) !== "members" && said(theirs, field) !== said(shown, field)
      && !(Object.hasOwn(first(), field) && said(first(), field) === said(theirs, field)));
  }).map(([op]) => op));
}
