/**
 * A FIELD VALUE RESTS AS AN IMMUTABLE SCALAR, counted where it costs: a peer receiving the document.
 *
 * A plain string rests in Automerge as a Text object, one operation per character, and a reader that receives the document
 * pays for each. The store rests each field value as one immutable scalar. So the budget counts OPERATIONS, the same on every
 * machine: the store's document holds under a twentieth of the operations the same records hold as plain strings.
 *
 * Control: the plain-string arm holds at least one operation for each character, so a store that falls back to plain strings
 * reads red; and each raw field of the store's document reads as an immutable scalar.
 */
import { describe, test, expect } from "vitest";
import { plainRecord } from "../src/stored-value.js";
import * as A from "@automerge/automerge";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import type { ChangeOrigin, LarTiddlerRecord } from "../src/tiddler-store.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const origin: ChangeOrigin = { kind: "lares-verb", requestId: "bench" };
const N = 240;
const FAMILY = 8;

/** Deterministic prose-shaped bodies, about 1.5 kB each: the corpus's own order of size per record. */
function corpus(): LarTiddlerRecord[] {
  const words = ["tide", "shore", "wave", "ledger", "hand", "carrier", "meme", "island", "hearth", "nexus", "draft", "field"];
  const out: LarTiddlerRecord[] = [];
  for (let i = 0; i < N; i++) {
    let text = "";
    for (let w = 0; w < 240; w++) text += words[(i * 7 + w * 13) % words.length] + (w % 17 === 0 ? ".\n" : " ");
    out.push({
      tiddler: { title: `lar:///bench/carrier-${Math.floor(i / FAMILY)}#${i % FAMILY}`, text, type: "text/x-memetic-wikitext", tags: "bench shore" },
      meta: { changeId: `change-${i}` },
    });
  }
  return out;
}

/** Sync `source` into a fresh reader, and answer the document the reader ends with. */
function received(source: A.Doc<unknown>): A.Doc<unknown> {
  let writer = A.clone(source), reader: A.Doc<unknown> = A.init(), ws = A.initSyncState(), rs = A.initSyncState();
  for (;;) {
    const [ws2, toReader] = A.generateSyncMessage(writer, ws);
    ws = ws2;
    if (toReader) [reader, rs] = A.receiveSyncMessage(reader, rs, toReader);
    const [rs2, toWriter] = A.generateSyncMessage(reader, rs);
    rs = rs2;
    if (toWriter) [writer, ws] = A.receiveSyncMessage(writer, ws, toWriter);
    if (!toReader && !toWriter) return reader;
  }
}

describe("a reader receives immutable field values at a fraction of the plain-string cost", () => {
  test(`${N} store-written records bring a reader under a twentieth of the operations plain strings bring`, async () => {
    const records = corpus();

    // The plain-string arm: the same records, each field a plain string, one change per record.
    let plain = A.from<{ tiddlers: Record<string, unknown> }>({ tiddlers: {} });
    for (const r of records) plain = A.change(plain, (d) => { d.tiddlers[r.tiddler.title] = { tiddler: { ...r.tiddler }, meta: { ...r.meta } }; });

    // The store arm: the same records through the one store, a family per change.
    const repo = openRepo({ backend: new MemoryBackend() });
    const handle = await repo.create<LarDoc>(emptyLarDoc());
    const store = new AutomergeDocStore(handle, "bench-bag");
    for (let i = 0; i < records.length; i += FAMILY) await store.writeFamily(records.slice(i, i + FAMILY), [], origin);

    const reader = received(handle.doc()!);
    const plainOps = A.stats(received(plain)).numOps, storeOps = A.stats(reader).numOps;

    // The reader holds every record, whole.
    const held = reader as { tiddlers: Record<string, { tiddler: Record<string, unknown> }> };
    expect(Object.keys(held.tiddlers)).toHaveLength(N);
    const sample = records[N - 1]!;
    expect(String(plainRecord(held.tiddlers[sample.tiddler.title]! as never).tiddler["text"])).toBe(sample.tiddler.text);

    const letters = records.reduce((n, r) => n + String(r.tiddler.text).length, 0);
    expect(plainOps, "control: a plain string brings an operation for each character").toBeGreaterThan(letters);
    expect(storeOps / plainOps, `the store's ${storeOps} operations against plain ${plainOps}`).toBeLessThan(0.05);

    // Control: every string of the store's document rests as an immutable scalar.
    const raw = handle.doc()!.tiddlers as unknown as Record<string, { tiddler: Record<string, unknown>; meta: Record<string, unknown> }>;
    for (const r of [records[0]!, sample]) {
      const rested = raw[r.tiddler.title]!;
      for (const field of ["title", "type"]) expect(A.isImmutableString(rested.tiddler[field]), `${field} rests immutable`).toBe(true);
      const lines = (rested.tiddler["text"] as unknown[][])[0]!;
      expect(lines.length > 1 && lines.every((line) => A.isImmutableString(line)), "each line of text rests immutable").toBe(true);
      // A members field (L3) rests as a list, each member an immutable scalar.
      const tags = rested.tiddler["tags"] as unknown[];
      expect(Array.isArray(tags), "tags rests as a members list").toBe(true);
      for (const member of tags) expect(A.isImmutableString(member), "each tag rests immutable").toBe(true);
      expect(A.isImmutableString(rested.meta["changeId"]), "meta.changeId rests immutable").toBe(true);
    }
  });
});
