/**
 * history-census — THE CENSUS BILLS EACH RECORD FOR THE HISTORY A LOAD PAYS, AND RANKS THE WRITERS BY IT.
 *
 * The op meter (`heavy load …: N ops`) bills a whole-scalar version as one op, so a body grown by scalar rewrites never shows
 * in it (lar:///ha.ka.ba/memory/finding/oom-root-2026-12-17). The census reads the change graph and bills every version whole.
 *
 *   H1  a long append-only body ranks first by load, every line it ever wrote counted, and far from a whole copy a save,
 *       though a text body beside it holds more ops
 *   H2  a body left as characters bills every character its history inserted, its deleted ones included
 *   H3  per title: changes, ops, body versions, the fields that carried the scalar characters, the last actor and writer
 *   H4  saved bytes read the same census as the loaded document; `top` cuts the ranking and keeps the totals
 *   H5  the actors rank by the load their writes cost
 *   H6  `valuesEverHeld` answers each value a field ever held: written over, deleted with its record, or left as characters
 */
import { describe, expect, test } from "vitest";
import * as A from "@automerge/automerge";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import { censusRecordHistory, valuesEverHeld, SCALAR_LOAD_BYTES_PER_CHAR, TEXT_LOAD_BYTES_PER_CHAR, ROOT_TITLE } from "../src/history-census.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const BAG = "lar:///ha.ka.ba/bags/probe";
const hand = { kind: "tw-local", instanceId: "test" } as const;
const STREAM = "lar:///ha.ka.ba/shrine/spirit/probe/stream";
const NOTE = "lar:///ha.ka.ba/memory/probe/note";

async function rig() {
  const repo = openRepo({ backend: new MemoryBackend() });
  const handle = await repo.create<LarDoc>(emptyLarDoc());
  return { handle, store: new AutomergeDocStore(handle, BAG) };
}

/** A long stream, grown by `n` appends of `size` characters; answers every version's length, in order. */
async function growStream(store: AutomergeDocStore, n: number, size: number): Promise<number[]> {
  let body = "s".repeat(16_385);
  const versions: number[] = [];
  await store.put({ tiddler: { title: STREAM, text: body, modifier: "spirit-ah" } }, hand);
  versions.push(body.length);
  for (let i = 0; i < n; i++) {
    body += `\nah ${i} `.padEnd(size, "a");
    await store.put({ tiddler: { title: STREAM, text: body, modifier: "spirit-ah" } }, hand);
    versions.push(body.length);
  }
  return versions;
}

/** A small body an older house left as characters, edited in place many times. */
async function editNote(handle: Awaited<ReturnType<typeof rig>>["handle"], edits: number): Promise<void> {
  let body = "a note a hand keeps editing in place, one word at a time.";
  await handle.change((d) => { (d.tiddlers as unknown as Record<string, unknown>)[NOTE] = { tiddler: { title: new A.ImmutableString(NOTE), text: body } }; });
  for (let i = 0; i < edits; i++) {
    body = body.replace(/one word|two words/, i % 2 === 0 ? "two words" : "one word");
    await handle.change((d) => A.updateText((d.tiddlers as unknown as Record<string, { tiddler: object }>)[NOTE]!.tiddler as never, ["text"], body));
  }
}

describe("the history census bills each record for the history a load pays", () => {
  test("H1 — a long append-only body ranks first by load, every line it wrote counted, though another holds more ops", async () => {
    const { handle, store } = await rig();
    const versions = await growStream(store, 40, 400);
    await editNote(handle, 200);
    const census = censusRecordHistory(handle.doc()!);
    const stream = census.ranked.find((r) => r.title === STREAM)!;
    const note = census.ranked.find((r) => r.title === NOTE)!;
    expect(census.ranked[0]!.title).toBe(STREAM);
    // NO TRIANGLE: a save writes the lines it moved, so forty appends cost under an eighth of forty whole copies.
    const textField = stream.byField.find((f) => f.field === "text")!;
    expect(textField.chars).toBeGreaterThanOrEqual(versions.at(-1)!);
    expect(textField.chars * 8).toBeLessThan(versions.reduce((s, v) => s + v, 0));
    expect(textField.versions).toBe(versions.length);
    expect(stream.textVersions).toBe(versions.length);
    expect(stream.textChars).toBe(0);
    // THE METER'S BLIND SPOT: the note holds more ops, the stream costs the load.
    expect(note.ops).toBeGreaterThan(stream.ops);
    expect(stream.loadBytes).toBeGreaterThan(note.loadBytes);
    expect(stream.loadBytes).toBe(stream.scalarChars * SCALAR_LOAD_BYTES_PER_CHAR);
  });

  test("H2 — a body left as characters bills the characters its history inserted, its deleted ones included", async () => {
    const { handle, store } = await rig();
    await editNote(handle, 20);
    const note = censusRecordHistory(handle.doc()!).ranked.find((r) => r.title === NOTE)!;
    const present = (await store.get(NOTE))!.tiddler.text as string;
    // each swap inserts its span
    expect(note.textChars).toBeGreaterThan(present.length);
    expect(note.textVersions).toBe(1);
    expect(note.bodyChars).toBe(present.length);
    expect(note.loadBytes).toBe(note.scalarChars * SCALAR_LOAD_BYTES_PER_CHAR + note.textChars * TEXT_LOAD_BYTES_PER_CHAR);
  });

  test("H3 — per title: changes, ops, body versions, the heavy fields, the last actor and writer", async () => {
    const { handle, store } = await rig();
    await growStream(store, 5, 100);
    const doc = handle.doc()!;
    const stream = censusRecordHistory(doc).ranked.find((r) => r.title === STREAM)!;
    expect(stream.changes).toBe(6);
    expect(stream.ops).toBeGreaterThanOrEqual(6);
    expect(stream.byField[0]!.field).toBe("text");
    expect(stream.lastWriter["modifier"]).toBe("spirit-ah");
    expect(stream.lastActor).toBe(A.getActorId(doc));
    expect(stream.lastTime).toBeGreaterThan(0);
  });

  test("H4 — saved bytes read the same census; `top` cuts the ranking and keeps the totals", async () => {
    const { handle, store } = await rig();
    await growStream(store, 10, 200);
    await editNote(handle, 10);
    const live = censusRecordHistory(handle.doc()!);
    const saved = censusRecordHistory(A.save(handle.doc()!));
    expect(saved.ranked.map((r) => [r.title, r.loadBytes, r.ops, r.changes])).toEqual(live.ranked.map((r) => [r.title, r.loadBytes, r.ops, r.changes]));
    // the census counts every op a change carries, deletions too; the engine's meter counts the ops it keeps standing
    expect(saved.ops).toBe(live.ops);
    expect(saved.ops).toBeGreaterThanOrEqual(A.stats(handle.doc()!).numOps);
    expect(saved.changes).toBe(A.getAllChanges(handle.doc()!).length);
    const cut = censusRecordHistory(handle.doc()!, { top: 1 });
    expect(cut.ranked).toHaveLength(1);
    expect(cut.loadBytes).toBe(live.loadBytes);
    expect(live.titles).toBe(live.ranked.filter((r) => r.title !== ROOT_TITLE).length);
  });

  test("H5 — the actors rank by the load their writes cost", () => {
    let doc = A.from(emptyLarDoc() as unknown as Record<string, unknown>, { actor: "aa".repeat(16) });
    let other = A.clone(doc, { actor: "bb".repeat(16) });
    doc = A.change(doc, (d) => { (d.tiddlers as Record<string, unknown>)["light"] = { tiddler: { title: "light", text: new A.ImmutableString("x") } }; });
    let body = "";
    for (let i = 0; i < 20; i++) {
      body += "y".repeat(500);
      const next = body;
      other = A.change(other, (d) => { (d.tiddlers as Record<string, unknown>)["heavy"] = { tiddler: { title: "heavy", text: new A.ImmutableString(next) } }; });
    }
    const merged = A.merge(doc, other);
    const census = censusRecordHistory(merged);
    expect(census.actors[0]!.actor).toBe("bb".repeat(16));
    expect(census.ranked[0]!.title).toBe("heavy");
    expect(census.ranked[0]!.lastActor).toBe("bb".repeat(16));
  });

  test("H6 every value a field ever held answers, a deleted record's and a typed one's too", async () => {
    const { handle, store } = await rig();
    for (const modifier of ["first", "second"]) await store.put({ tiddler: { title: NOTE, text: "x", modifier } }, hand);
    handle.change((d) => { d.tiddlers["typed"] = { tiddler: { title: "typed", creator: "letters" } } as never; delete d.tiddlers[NOTE]; });
    expect(valuesEverHeld(handle.doc() as never, ["modifier", "creator"])).toEqual(new Set(["first", "second", "letters"]));
  });
});
