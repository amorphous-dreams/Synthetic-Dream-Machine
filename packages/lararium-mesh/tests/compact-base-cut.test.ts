/**
 * compact-base-cut — THE COMPACTION CUT FOUNDS ONE CHANGE OF PRESENT RECORDS, EACH BODY A SCALAR.
 *
 *   K1  the cut opens as a fresh base (one founding change), its records read as the live ones, a tombstone survives, the
 *       document's other keys carry, and it loads at a scalar's ops where the live document paid one op per character
 *   K2  bytes that open to no document cut nothing
 */
import { describe, expect, test } from "vitest";
import * as A from "@automerge/automerge";
import { cutCompactBase, readsAsFreshBase } from "../src/sealed-doc-store.js";
import { plainRecordOrNull, ownEntry } from "../src/stored-value.js";
import type { LarDoc } from "../src/base-doc.js";

function grown(): Uint8Array {
  let doc = A.from<Record<string, unknown>>({ tiddlers: {}, blobs: { kernel: new Uint8Array([1, 2, 3]) } });
  doc = A.change(doc, (d) => {
    const t = d["tiddlers"] as Record<string, unknown>;
    t["stream"] = { tiddler: { title: new A.ImmutableString("stream"), text: "" } };
    t["gone"] = { tiddler: { title: new A.ImmutableString("gone") }, meta: { deleted: true } };
  });
  for (let i = 0; i < 40; i++) doc = A.change(doc, (d) => {
    const text = ((d["tiddlers"] as Record<string, { tiddler: Record<string, string> }>)["stream"]!.tiddler["text"]) ?? "";
    A.splice(d, ["tiddlers", "stream", "tiddler", "text"], text.length, 0, "line ".padEnd(200, "w"));
  });
  return A.save(doc);
}

describe("the compaction cut founds one change of present records", () => {
  test("K1 — a fresh base of scalars, records and tombstones kept", () => {
    const live = grown();
    const cut = cutCompactBase(live)!;
    expect(cut).not.toBeNull();
    expect(readsAsFreshBase(cut.plaintext)).toBe(true);
    expect([cut.records, cut.tombstones]).toEqual([1, 1]);
    const was = A.load<LarDoc & { blobs: Record<string, Uint8Array> }>(live), now = A.load<LarDoc & { blobs: Record<string, Uint8Array> }>(cut.plaintext);
    const text = (d: LarDoc) => plainRecordOrNull(ownEntry(d.tiddlers, "stream"))?.tiddler["text"];
    expect(text(now)).toBe(text(was));
    expect((text(now) as string).length).toBe(40 * 200);
    expect(plainRecordOrNull(ownEntry(now.tiddlers, "gone"))?.meta?.["deleted"]).toBe(true);
    expect([...now.blobs["kernel"]!]).toEqual([1, 2, 3]);
    expect(A.stats(was).numOps).toBeGreaterThan(40 * 200);
    expect(A.stats(now).numOps).toBeLessThan(50);
  });

  test("K2 — bytes that open to no document cut nothing", () => {
    expect(cutCompactBase(new Uint8Array([9, 9, 9]))).toBeNull();
  });
});
