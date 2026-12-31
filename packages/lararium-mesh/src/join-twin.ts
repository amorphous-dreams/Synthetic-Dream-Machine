/**
 * join-twin: one wiki a person made on two devices apart goes on as one.
 *
 * Each device gave its "camp" an id by chance, so a meeting brings two. The book picks which goes on (`settleTwins`); this act takes the
 * other's words into it, layer by layer, and folds the other's catalog entries into the one that stands. Nothing asks who made it first.
 *
 * THE LAYERS JOIN BEFORE THE CATALOG LETS GO, so an act cut short leaves two entries and no lost word, and its next run ends it. Run again
 * it changes nothing; a word that reaches the other's layers late, or an entry a slow device writes back, joins by the same act.
 *
 * A canon the other left beneath a rotation keeps its own document and its place under the canon that stands, as it had there: pouring an
 * earlier page over a later one would let either win.
 *
 * A JOIN STAYS INSIDE ONE HOLDER'S CIRCLE (`begin-layer`). `shared` says whether the wiki going out has other readers; one that does stays
 * as it stands, for their words would open to people they never gave them to, and theirs would stop here.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/begin-layer
 */
import type { DocHandle } from "@automerge/automerge-repo";
import { bagStackFromRec } from "./bag-stack-from-rec.js";
import type { LarDoc } from "./base-doc.js";
import { joinLayer } from "./begin-layer.js";
import { bagUri, recipeUri } from "./lar-uris.js";
import { landRecords, movedFields } from "./stored-record.js";
import { ownEntry, plainRecordOrNull, storedDeleted, type StoredLarRecord } from "./stored-value.js";

export type TwinLayer = "canon" | "working" | "personal";
export interface TwinPorts {
  readonly catalog: DocHandle<LarDoc>;
  /** A wiki's layer as this device holds it: null where none rests here. With `begin`, one that never stood begins. */
  layer(id: string, kind: TwinLayer, begin?: true): Promise<DocHandle<LarDoc> | null>;
  /** Whether anybody beside its holder reads that wiki. */
  shared(id: string): boolean | Promise<boolean>;
}

/** Join the wiki `from` into `into`. Answers what it did; `shared` where other readers keep the two apart. */
export async function joinTwin({ catalog, layer, shared }: TwinPorts, { into, from }: { readonly into: string; readonly from: string }): Promise<"joined" | "stood" | "shared"> {
  if (into === from) return "stood";
  if (await shared(from) || await shared(into)) return "shared";
  let moved = false;
  for (const kind of ["canon", "working", "personal"] as const) {
    const out = await layer(from, kind);
    if (out) moved = await joinLayer((await layer(into, kind, true))!, out) || moved;
  }
  const at = (title: string): StoredLarRecord | undefined => { const held = ownEntry(catalog.doc()?.tiddlers, title) as StoredLarRecord | undefined; return held === undefined || storedDeleted(held) ? undefined : held; };
  const titles = [bagUri(from), recipeUri("catalog", from)], left = titles.filter((title) => at(title) !== undefined);
  if (left.length === 0) return moved ? "joined" : "stood";
  const theirs = at(recipeUri("catalog", from)), title = recipeUri("catalog", into), ours = at(title);
  const moves: Record<string, ReturnType<typeof movedFields>> = {};
  if (theirs && ours) {
    const standing = plainRecordOrNull(ours)!, stack = bagStackFromRec(standing), more = bagStackFromRec(plainRecordOrNull(theirs)!).filter((bag) => bag !== bagUri(from) && !stack.includes(bag));
    if (more.length) {
      stack.splice(Math.max(stack.indexOf(bagUri(into)), 0), 0, ...more);
      moves[title] = movedFields(ours, { ...standing, tiddler: { ...standing.tiddler, "bag-stack": stack.join(" ") } });
    }
  }
  if (!ours || !at(bagUri(into))) return "joined";   // the standing wiki's own entries have not come: theirs wait, so no wiki leaves the list
  await landRecords(catalog, {}, left, moves);
  return "joined";
}
