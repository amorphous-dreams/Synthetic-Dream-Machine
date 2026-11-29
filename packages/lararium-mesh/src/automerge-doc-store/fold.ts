/**
 * automerge-doc-store/fold — THE CONTAINER FOLD (landing 3b of research/tw5-field-forms-crdt-bindings; a shard of
 * `automerge-doc-store.ts`).
 *
 * Two vessels that each create a members field (a first tag) or a structure text (a first history) at once leave two
 * container objects on one key: Automerge keeps the winner live and the other as a conflict op. The form names the intent
 * (both vessels meant "add these members"), so this is no conflict to surface: the losing container's items fold into the
 * winner by a splice, and no draft stands. Any island may fold; the winner reads alike everywhere, every island splices the
 * same missing items in, and a doubled member collapses on the read (`parse(stringify(x))`), so every island converges.
 *
 * IDEMPOTENT BY INTENT: `foldsOwed` names a key only where a loser holds an item (a list) or a key (a map) the winner lacks,
 * so a fold already made owes nothing and a re-delivered change moves no head. A losing container stays standing as a
 * conflict op; the next write of the key at a base that saw it assigns the key whole (`stored-record.ts` `writeField`),
 * which supersedes the loser, so a member the writer removed never returns from it.
 *
 * DAM: no clock, no state; reads conflicts through the engine, writes through `foldInto` inside the store's own change.
 * Meme: lar:///ha.ka.ba/lararium/mesh/automerge-doc-store-fold
 */

import { decodeChange, getAllChanges, getConflicts, getObjectId, view } from "@automerge/automerge";
import { formOf, spliceItems, type MemberList } from "../field-form.js";
import { canonicalJson, isContainer } from "../field-form-structure.js";
import { hasOwnEntry, ownEntry, plainValue } from "../stored-value.js";
import { storedValue } from "../stored-record.js";

type Fields = Record<string, unknown>;

/** Every container value standing on `key` (the winner and each loser), or undefined where the key holds none in conflict. */
function containersOn(fields: Fields, key: string): unknown[] | undefined {
  const conflicts = getConflicts(fields as never, key as never) as Record<string, unknown> | undefined;
  if (conflicts === undefined || Object.keys(conflicts).length < 2) return undefined;
  const values = Object.values(conflicts);
  const lists = values.filter((v) => Array.isArray(v)).length;
  return values.every(isContainer) && (lists === 0 || lists === values.length) ? values : undefined;
}

/**
 * Did `key` stand absent from the record at the base the change that made container `opId` was written on? The fold takes in a
 * CONCURRENT FIRST CREATE only: where the field stood before both writes, two whole assignments are the gradient's register
 * conflict (a parallel draft), never a fold. The change is found by its op id and its dependencies name its base.
 */
function absentAtBase(doc: unknown, title: string, key: string, opId: string): boolean {
  const m = /^(\d+)@(.+)$/.exec(opId);
  if (!m) return false;
  const counter = Number(m[1]);
  for (const binary of getAllChanges(doc as never)) {
    const change = decodeChange(binary);
    if (change.actor !== m[2] || counter < change.startOp || counter >= change.startOp + change.ops.length) continue;
    const base = view(doc as never, change.deps) as { tiddlers?: Record<string, { tiddler?: Fields }> };
    const fields = ownEntry(ownEntry(base.tiddlers, title), "tiddler");
    return !(fields && hasOwnEntry(fields, key));
  }
  return false;
}

/**
 * Does `key`'s conflict fold by intent: every concurrent op wrote a container on a base where the field stood absent (a
 * concurrent first create)? Read by `parallel-drafts` too, so a fold and a draft never both claim one conflict.
 */
export function foldsByIntent(doc: unknown, title: string, fields: Fields, key: string): boolean {
  const opIds = Object.keys((getConflicts(fields as never, key as never) as Record<string, unknown> | undefined) ?? {});
  return opIds.length > 1 && opIds.every((opId) => absentAtBase(doc, title, key, opId));
}

/** The items a container offers a fold: a list's items by their canonical JSON, a map's keys. */
function itemsOf(container: unknown): Array<[string, unknown]> {
  const plain = plainValue(container);
  if (Array.isArray(plain)) return plain.map((item) => [canonicalJson(item), item]);
  return Object.entries(plain as Fields).map(([k, v]) => [k, v]);
}

/**
 * The keys of `fields` (a record's field map as a doc hands it, or a change proxy) whose losing containers hold items the
 * winner lacks, where the field stood absent before every container's write (a concurrent first create). `only` narrows to the keys a change touched.
 */
export function foldsOwed(doc: unknown, title: string, fields: Fields, only?: ReadonlySet<string>): string[] {
  const owed: string[] = [];
  for (const key of Object.keys(fields)) {
    if (only !== undefined && !only.has(key)) continue;
    const form = formOf(fields, key);
    if (form !== "members" && form !== "structure") continue;
    const containers = containersOn(fields, key);
    if (containers === undefined) continue;
    if (!foldsByIntent(doc, title, fields, key)) continue;
    const winner = new Set(itemsOf(fields[key]).map(([id]) => id));
    if (containers.some((c) => itemsOf(c).some(([id]) => !winner.has(id)))) owed.push(key);
  }
  return owed;
}

/** Fold every losing container of each `keys` field into its winner, inside a change (`fields` stands as the change proxy). */
export function foldInto(fields: Fields, keys: readonly string[]): void {
  for (const key of keys) {
    const containers = containersOn(fields, key);
    if (containers === undefined) continue;
    const winner = fields[key] as unknown;
    const winnerId = getObjectId(winner as never);
    const seen = new Set(itemsOf(winner).map(([id]) => id));
    const owedItems: Array<[string, unknown]> = [];
    for (const loser of containers) {
      if (getObjectId(loser as never) === winnerId) continue;
      for (const [id, item] of itemsOf(loser)) if (!seen.has(id)) { seen.add(id); owedItems.push([id, item]); }
    }
    if (owedItems.length === 0) continue;
    if (Array.isArray(winner)) {
      const next = [...itemsOf(winner).map(([, item]) => item), ...owedItems.map(([, item]) => item)];
      spliceItems(winner as unknown as MemberList, next, (item) => canonicalJson(item), plainValue, storedValue);
    } else {
      for (const [id, item] of owedItems) (winner as Fields)[id] = storedValue(item);
    }
  }
}
