/**
 * one-merge — TWO SIDES OF A PAGE THAT HOLD NO SHARED HISTORY STILL MEET BY AUTOMERGE.
 *
 * Documents carry their own history, and Automerge merges them. Some sides carry none: a draft and the page it left
 * rest in two layers' documents, and canon moves in git. This lays the beginning and both sides into a scratch document, so the same engine weaves them by the same
 * rules, and answers what the page holds with the one clash Automerge itself keeps: two hands on one line, or on one short field.
 *
 * A side may put any fields under the title, whatever stood there. A field one side drops and the other edits stays, as in any document.
 *
 * AT A CLASH `theirs` STANDS, on every device alike. Automerge lets the longer count of ops stand, so their side counts past ours first.
 *
 * DAM: no clock, no state. The actors and the time stay fixed, so two devices reading the same three records answer the same.
 */
import { change, clone, decodeChange, from, getLastLocalChange, merge, type Doc } from "@automerge/automerge";
import type { LarDoc } from "./base-doc.js";
import type { LarTiddlerRecord } from "./tiddler-store.js";
import { mergeRecord, type MutableLarTiddlerRecord } from "./automerge-doc-store/merge.js";
import { foldInto, foldsOwed } from "./automerge-doc-store/fold.js";
import { STAMP_FIELDS } from "./field-form.js";
import { readParallelDrafts } from "./parallel-drafts.js";
import { storedRecord } from "./stored-record.js";
import { ownEntry, plainRecord, type StoredLarRecord } from "./stored-value.js";

type Fields = Readonly<Record<string, unknown>>;
/** What the page holds, the fields both sides claimed, and our side's words where they did. */
export interface OneMerge { readonly merged: Record<string, unknown>; readonly conflicts: readonly string[]; readonly ours: Record<string, unknown> }

const OURS = "01", THEIRS = "02";
const written = { time: 0 };

export function oneMerge(title: string, base: Fields, ours: Fields, theirs: Fields): OneMerge {
  const record = (fields: Fields): LarTiddlerRecord => ({ tiddler: { ...fields, title } as LarTiddlerRecord["tiddler"] });
  const side = (at: Doc<LarDoc>, fields: Fields): Doc<LarDoc> =>
    change(at, written, (doc) => { mergeRecord(ownEntry(doc.tiddlers, title) as unknown as MutableLarTiddlerRecord, record(fields), true); });
  const began = from({ tiddlers: { [title]: storedRecord(record(base)) } } as unknown as Record<string, unknown>, "00") as unknown as Doc<LarDoc>;
  const mine = side(clone(began, OURS), ours), last = mine === began ? undefined : getLastLocalChange(mine);
  const count = last === undefined ? 0 : decodeChange(last).ops.length;
  const further = change(clone(began, THEIRS), written, (doc) => { (doc as unknown as { counts: null[] }).counts = Array.from({ length: count + 1 }, () => null); });
  let met = merge(side(further, theirs), mine);
  const draft = readParallelDrafts(met.tiddlers, title, met).find(({ tiddler }) => tiddler["lar-conflict-actor"] === OURS)?.tiddler;
  const fields = (doc: Doc<LarDoc>): Fields => (ownEntry(doc.tiddlers, title) as unknown as { tiddler: Fields }).tiddler;
  const owed = foldsOwed(met, title, fields(met));
  if (owed.length > 0) met = change(met, written, (doc) => foldInto(fields(doc), owed));
  const merged = { ...plainRecord(ownEntry(met.tiddlers, title) as StoredLarRecord).tiddler } as Record<string, unknown>;
  const conflicts = String(draft?.["lar-conflict-fields"] ?? "").split(" ").filter((field) => field !== "" && !STAMP_FIELDS.has(field)).sort();
  const words = { ...merged };
  for (const field of conflicts) words[field] = draft![field];
  return { merged, conflicts, ours: words };
}
