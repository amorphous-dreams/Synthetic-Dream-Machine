/** A field of several lines rests as its lines: what one save keeps, and what two hands apart leave behind. */
import { describe, expect, test } from "vitest";
import { change, clone, from, init, merge, save, type Doc } from "@automerge/automerge";
import type { LarDoc } from "../src/base-doc.js";
import type { StoredLarRecord } from "../src/stored-value.js";
import { plainRecord } from "../src/stored-value.js";
import { storedRecord } from "../src/stored-record.js";
import { mergeRecord } from "../src/automerge-doc-store/merge.js";
import { draftsOffLive, readParallelDrafts } from "../src/parallel-drafts.js";

const T = "bread";
type Fields = Record<string, string>;
const stand = (fields: Fields): Doc<LarDoc> => change(init<LarDoc>("00"), (d) => { (d as { tiddlers: unknown }).tiddlers = { [T]: storedRecord({ tiddler: { title: T, ...fields } }) }; });
const put = (doc: Doc<LarDoc>, fields: Fields): Doc<LarDoc> => change(clone(doc), (d) => { mergeRecord(d.tiddlers[T] as never, { tiddler: { title: T, ...fields } }, true); });
const read = (doc: Doc<LarDoc>): Record<string, unknown> => { const { title: _, ...fields } = plainRecord(doc.tiddlers[T] as StoredLarRecord).tiddler as Record<string, unknown>; return fields; };
const drafts = (doc: Doc<LarDoc>): unknown[] => draftsOffLive(readParallelDrafts(doc.tiddlers, T, doc)).map((d) => d.tiddler);
/** Two devices part from one version, each saves, and each hears the other. */
function apart(base: Fields, one: Fields, two: Fields) {
  const start = stand(base), a = put(clone(start, { actor: "aa" }), one), b = put(clone(start, { actor: "bb" }), two);
  const left = merge(clone(a), b), right = merge(clone(b), a);
  expect(read(left), "both devices read one version").toEqual(read(right));
  expect(drafts(left)).toEqual(drafts(right));
  return { doc: left, live: read(left), drafts: drafts(left) as Fields[] };
}
const POEM = "one\ntwo\nhouse\nfour\n";

describe("a field rests as its lines", () => {
  test("every text reads back as it came, first and after each edit", () => {
    const texts = ["", "x", "a\nb", "a\nb\n", "\n\n", "b\n", "a\r\nb\r\n", POEM, `${"long line\n".repeat(900)}end`, "end", "", POEM];
    let doc = stand({ text: POEM });
    for (const text of texts) { expect(read(stand({ text }))).toEqual({ text }); doc = put(doc, { text }); expect(read(doc)).toEqual({ text }); }
  });
  test("twenty small edits of a long page keep no second copy", () => {
    const lines = Array.from({ length: 2_000 }, (_, n) => `line ${n} ${Math.sin(n)} ${Math.cos(n)} of a long page the house keeps\n`);
    let doc = stand({ text: lines.join("") }); const first = save(doc).length;
    for (let n = 0; n < 20; n++) { lines[n * 91] = `edit ${n}\n`; doc = put(doc, { text: lines.join("") }); }
    expect(read(doc)["text"] === lines.join("")).toBe(true);
    expect(save(doc).length - first).toBeLessThan(8_000);
  });
  test("a page that only grows at its end stays whole and shallow", () => {
    let text = "start\nof it\n", doc = stand({ text });
    for (let n = 0; n < 200; n++) { text += `a day ${n} of news, some eighty letters long as such lines tend to run on\n`; doc = put(doc, { text }); }
    expect(read(doc)["text"] === text).toBe(true);
    const depth = (v: unknown): number => Array.isArray(v) ? 1 + v.reduce((most: number, item) => Math.max(most, depth(item)), 0) : 0;
    expect(depth((doc.tiddlers[T] as unknown as { tiddler: Fields }).tiddler["text"])).toBeLessThan(12);
  });
});

describe("two devices edit apart", () => {
  test("different lines both stand, with no draft", () => {
    expect(apart({ text: POEM }, { text: "ONE\ntwo\nhouse\nfour\n" }, { text: "one\ntwo\nhouse\nFOUR\nfive\n" })).toMatchObject({ live: { text: "ONE\ntwo\nhouse\nFOUR\nfive\n" }, drafts: [] });
  });
  test("one line changed twice stands whole, and the other version waits as a draft beside everything both kept", () => {
    const met = apart({ text: POEM }, { text: "one\ntwo\nhearth\nfour\n" }, { text: "ONE\ntwo\nhouses\nfour\n" });
    expect(new Set([met.live["text"], ...met.drafts.map((d) => d["text"])])).toEqual(new Set(["ONE\ntwo\nhearth\nfour\n", "ONE\ntwo\nhouses\nfour\n"]));
    expect(met.drafts).toHaveLength(1);
    // The next save saw both, so it settles them.
    expect(drafts(put(met.doc, { text: "ONE\ntwo\nhome\nfour\n" }))).toEqual([]);
    expect(drafts(put(met.doc, { text: `${String(met.live["text"])}five\n` }))).toEqual([]);
  });
  // A line taken away rests as an empty leaf, so the engine keeps it against the other hand's words, whichever wins.
  test.each([["the line itself", "one\nTWO, WARM\nhouse\nfour\n"], ["a line added beneath it", "one\ntwo\nmilk\nhouse\nfour\n"]])("one hand takes a line away while another edits %s: one version shows and the other waits", (_what, theirs) => {
    const cut = "one\nhouse\nfour\n";
    for (const met of [apart({ text: POEM }, { text: cut }, { text: theirs }), apart({ text: POEM }, { text: theirs }, { text: cut })])
      expect([met.live["text"], ...met.drafts.map((d) => d["text"])].sort()).toEqual([cut, theirs].sort());
  });
  test("two lines added after one line meet as one line changed twice: one hand's stands, the other's waits as a draft", () => {
    const met = apart({ text: POEM }, { text: "one\nmine\ntwo\nhouse\nfour\n" }, { text: "one\nyours\ntwo\nhouse\nfour\n" });
    expect([met.live["text"], ...met.drafts.map((d) => d["text"])].sort()).toEqual(["one\nmine\ntwo\nhouse\nfour\n", "one\nyours\ntwo\nhouse\nfour\n"]);
  });
  test("one commit both devices read lands once", () => {
    const text = `one\ntwo\n${"new line\n".repeat(400)}house\nfour\n`, met = apart({ text: POEM }, { text }, { text });
    expect(met).toMatchObject({ live: { text }, drafts: [] });
    expect(drafts(put(met.doc, { text: text.replace("new line\n", "newer line\n") }))).toEqual([]);
  });
  test("a page written afresh and a word mended in it: neither goes unseen", () => {
    const met = apart({ text: POEM }, { text: "a whole new page\nof two lines\n" }, { text: "one\ntwo\nhouse\nfourth\n" });
    expect(JSON.stringify([met.live, met.drafts])).toContain("fourth");
    expect(JSON.stringify([met.live, met.drafts])).toContain("a whole new page");
  });
  test("any field of several lines does the same, and a plugin's text stands whole", () => {
    expect(apart({ text: "x", caption: POEM }, { text: "x", caption: "ONE\ntwo\nhouse\nfour\n" }, { text: "x", caption: "one\ntwo\nhouse\nFOUR\n" })).toMatchObject({ live: { caption: "ONE\ntwo\nhouse\nFOUR\n" }, drafts: [] });
    const plugin = { "plugin-type": "plugin", type: "application/json", text: "{\n\"a\":1\n}\n" };
    expect(read(stand(plugin))).toEqual(plugin);
    expect(typeof (from({ t: storedRecord({ tiddler: { title: T, ...plugin } }) }) as unknown as { t: { tiddler: Fields } }).t.tiddler["text"]).not.toBe("undefined");
  });
});
