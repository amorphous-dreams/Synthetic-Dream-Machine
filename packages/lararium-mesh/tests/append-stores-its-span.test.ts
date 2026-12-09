/**
 * append-stores-its-span — AN APPEND STORES ONLY WHAT IT APPENDS (island-hunt#19, ruled B at #22).
 *
 * A BODY EARNS TEXT BY CHANGING. A record's `text` body written once rests as an immutable scalar; the first write that
 * extends or edits it moves it to Automerge text, and every later write lands through `A.updateText` (a diff against the
 * stored body), so a history keeps each write's moved span, never the whole body again.
 *
 *   S1  50 appends of 1 KiB onto a 20 KiB body grow the saved document by under 2x the appended bytes
 *   S2  two writers, each from one base, edit different spans of a body already in text: both land
 *   S3  an immutable-scalar body reads as its string, and a write that extends it moves it to text
 *   S4  a structure's text (`application/json`) keeps its container; every other field stays an immutable scalar
 *   S5  a once-written body loads at its scalar cost: it rests a scalar, holds the ops a scalar holds, and a whole rewrite keeps it so
 *   S6  two writers from one base each rewrite a text body whole: both stand as parallel drafts, never one interleaved body
 *   S7  an empty birth's first body rests a scalar
 */
import { describe, expect, test } from "vitest";
import * as A from "@automerge/automerge";
import { Repo } from "@automerge/automerge-repo";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";

const BAG = "lar:///ha.ka.ba/bags/probe";
const hand = { kind: "tw-local", instanceId: "test" } as const;
const TITLE = "lar:///ha.ka.ba/probe/append";

function rig() {
  const repo = new Repo({ network: [] });
  const handle = repo.create<LarDoc>(emptyLarDoc());
  return { handle, store: new AutomergeDocStore(handle, BAG) };
}

const rawOf = (doc: LarDoc) => (doc.tiddlers as unknown as Record<string, { tiddler: Record<string, unknown> }>)[TITLE]!.tiddler;

describe("an append stores only what it appends", () => {
  test("S1 — 50 appends of 1 KiB onto a 20 KiB body grow the saved document under 2x the appended bytes", async () => {
    const { handle, store } = rig();
    // Seeded noise: a body the save's deflate cannot fold away, so the measure reads what history holds.
    let seed = 19;
    const noise = (n: number) => {
      let s = "";
      for (let i = 0; i < n; i++) { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; s += String.fromCharCode(33 + (seed >>> 16) % 94); }
      return s;
    };
    let body = noise(20 * 1024);
    await store.put({ tiddler: { title: TITLE, text: body } }, hand);
    const before = A.save(handle.doc()!).byteLength;
    let appended = 0;
    for (let i = 0; i < 50; i++) {
      const add = noise(1024);
      body += add;
      appended += add.length;
      await store.put({ tiddler: { title: TITLE, text: body } }, hand);
    }
    expect((await store.get(TITLE))!.tiddler.text).toBe(body);
    const growth = A.save(handle.doc()!).byteLength - before;
    // Measured 2026-12-09: the immutable-scalar form grew 1,676,562 bytes (32.7x); the text form 42,516 (0.83x).
    expect(growth).toBeLessThan(2 * appended);
  });

  test("S2 — two writers from one base edit different spans of a body already in text: both land", async () => {
    const { handle, store } = rig();
    await store.put({ tiddler: { title: TITLE, text: "alpha\nbeta\n" } }, hand);
    await store.put({ tiddler: { title: TITLE, text: "alpha\nbeta\ngamma\n" } }, hand);   // the append moves it to text
    expect(typeof rawOf(handle.doc()!)["text"]).toBe("string");
    const base = store.headsNow()!;
    await store.put({ tiddler: { title: TITLE, text: "ALPHA\nbeta\ngamma\n" } }, hand, { base });
    await store.put({ tiddler: { title: TITLE, text: "alpha\nbeta\ngamma\ndelta\n" } }, hand, { base });
    expect((await store.get(TITLE))!.tiddler.text).toBe("ALPHA\nbeta\ngamma\ndelta\n");
  });

  test("S3 — an immutable-scalar body reads, and a write that extends it moves it to text", async () => {
    const { handle, store } = rig();
    handle.change((d) => {
      (d.tiddlers as unknown as Record<string, unknown>)[TITLE] = { tiddler: { title: new A.ImmutableString(TITLE), text: new A.ImmutableString("old body") } };
    });
    expect((await store.get(TITLE))!.tiddler.text).toBe("old body");
    await store.put({ tiddler: { title: TITLE, text: "old body, grown" } }, hand);
    expect((await store.get(TITLE))!.tiddler.text).toBe("old body, grown");
    expect(A.isImmutableString(rawOf(handle.doc()!)["text"])).toBe(false);
    expect(typeof rawOf(handle.doc()!)["text"]).toBe("string");
  });

  test("S4 — a structure's text keeps its container; every other field stays an immutable scalar", async () => {
    const { handle, store } = rig();
    await store.put({ tiddler: { title: TITLE, text: "words", caption: "a caption" } }, hand);
    await store.put({ tiddler: { title: TITLE, text: "words, and more", caption: "a caption, and more" } }, hand);
    const raw = rawOf(handle.doc()!);
    expect(typeof raw["text"]).toBe("string");
    expect(A.isImmutableString(raw["caption"])).toBe(true);
    expect(A.isImmutableString(raw["title"])).toBe(true);
    await store.put({ tiddler: { title: TITLE, type: "application/json", text: "{\"a\":1}" } }, hand);
    expect(typeof rawOf(handle.doc()!)["text"]).toBe("object");
  });

  test("S5 — a once-written body loads at its scalar cost; a whole rewrite keeps it a scalar", async () => {
    const { handle, store } = rig();
    const words = ["the", "house", "reads", "a", "record", "and", "lands", "its", "span"];
    const prose = (n: number, k: number) => { let s = ""; for (let i = 0; s.length < n; i++) s += words[(i * k) % words.length] + " "; return s.slice(0, n); };
    const body = prose(4096, 5);
    await store.put({ tiddler: { title: TITLE, text: body } }, hand);
    expect(A.isImmutableString(rawOf(handle.doc()!)["text"])).toBe(true);
    // Load cost rides the op count: a scalar body holds one op, a text body one per character.
    const ops = (doc: LarDoc) => A.stats(doc).numOps;
    const onceOps = ops(handle.doc()!);
    expect(onceOps).toBeLessThan(body.length / 16);
    const reloaded = A.load<LarDoc>(A.save(handle.doc()!));
    expect(ops(reloaded)).toBe(onceOps);
    A.free(reloaded);

    // A rewrite that keeps little of the body replaces it: still a scalar, still a scalar's ops.
    const rewrite = prose(4096, 7);
    await store.put({ tiddler: { title: TITLE, text: rewrite } }, hand);
    expect(A.isImmutableString(rawOf(handle.doc()!)["text"])).toBe(true);
    expect(ops(handle.doc()!)).toBeLessThan(body.length / 16);

    // The probe reads true: the first append moves the body to text, and the ops follow the characters.
    await store.put({ tiddler: { title: TITLE, text: rewrite + "an appended line" } }, hand);
    expect(typeof rawOf(handle.doc()!)["text"]).toBe("string");
    expect(ops(handle.doc()!)).toBeGreaterThan(rewrite.length);
  });
  test("S6 — two whole rewrites of a text body from one base stand as parallel drafts, never interleaved", async () => {
    const { store } = rig();
    await store.put({ tiddler: { title: TITLE, text: "alpha\nbeta\n" } }, hand);
    await store.put({ tiddler: { title: TITLE, text: "alpha\nbeta\ngamma\n" } }, hand);   // the append moves it to text
    const base = store.headsNow()!;
    await store.put({ tiddler: { title: TITLE, text: "a completely different body A" } }, hand, { base });
    await store.put({ tiddler: { title: TITLE, text: "another unrelated rewrite B" } }, hand, { base });
    const read = (await store.get(TITLE))!.tiddler.text;
    expect(["a completely different body A", "another unrelated rewrite B"]).toContain(read);
    expect(store.parallelDrafts(TITLE).length).toBeGreaterThan(0);
  });

  test("S7 — an empty birth's first body rests a scalar", async () => {
    const { handle, store } = rig();
    await store.put({ tiddler: { title: TITLE, text: "" } }, hand);
    await store.put({ tiddler: { title: TITLE, text: "hello world" } }, hand);
    expect(A.isImmutableString(rawOf(handle.doc()!)["text"])).toBe(true);
  });
});
