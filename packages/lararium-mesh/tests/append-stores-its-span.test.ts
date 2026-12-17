/**
 * append-stores-its-span — AN APPEND-ONLY BODY RESTS AS SCALAR WRITES; AN IN-PLACE EDIT EARNS TEXT BELOW THE LINE (island-hunt#19).
 *
 * An engine pays ~124 bytes of wasm at every load for every character a text body's history ever held, so a body grown by
 * appends (a stream, a ledger, a msg log) rests as scalar writes and holds no per-character history; a body a hand edits in
 * place earns Automerge text below `EARNED_TEXT_LINE`, so two writers' span edits both land.
 *
 *   S1  50 appends of 1 KiB onto a 20 KiB body rest as a scalar: the ops stay a scalar's, and the body reads whole
 *   S2  two writers, each from one base, edit different spans of a body already in text: both land
 *   S3  an immutable-scalar body reads, an append keeps it a scalar, and an in-place edit moves it to text
 *   S4  a structure's text (`application/json`) keeps its container; every other field stays an immutable scalar
 *   S5  a once-written body loads at its scalar cost: it rests a scalar, holds the ops a scalar holds, and a whole rewrite keeps it so
 *   S6  two writers from one base each rewrite a text body whole: both stand as parallel drafts, never one interleaved body
 *   S7  an empty birth's first body rests a scalar
 *   S8  a body past the earned-text line rests a scalar under an in-place edit, and a text body grown past it returns to a scalar
 */
import { describe, expect, test } from "vitest";
import * as A from "@automerge/automerge";
import { Repo } from "@automerge/automerge-repo";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import { EARNED_TEXT_LINE } from "../src/stored-record.js";

const BAG = "lar:///ha.ka.ba/bags/probe";
const hand = { kind: "tw-local", instanceId: "test" } as const;
const TITLE = "lar:///ha.ka.ba/probe/append";

function rig() {
  const repo = new Repo({ network: [] });
  const handle = repo.create<LarDoc>(emptyLarDoc());
  return { handle, store: new AutomergeDocStore(handle, BAG) };
}

const ops = (doc: LarDoc) => A.stats(doc).numOps;
const rawOf = (doc: LarDoc) => (doc.tiddlers as unknown as Record<string, { tiddler: Record<string, unknown> }>)[TITLE]!.tiddler;

describe("an append-only body rests as scalar writes; an in-place edit earns text below the line", () => {
  test("S1 — 50 appends of 1 KiB onto a 20 KiB body rest as a scalar: the ops stay a scalar's, and the body reads whole", async () => {
    const { handle, store } = rig();
    let body = "x".repeat(20 * 1024);
    await store.put({ tiddler: { title: TITLE, text: body } }, hand);
    const before = ops(handle.doc()!);
    let appended = 0;
    for (let i = 0; i < 50; i++) {
      const add = `line ${i} `.padEnd(1024, "y");
      body += add;
      appended += add.length;
      await store.put({ tiddler: { title: TITLE, text: body } }, hand);
    }
    expect((await store.get(TITLE))!.tiddler.text).toBe(body);
    expect(A.isImmutableString(rawOf(handle.doc()!)["text"])).toBe(true);
    // A load pays per op: 50 scalar writes add a handful of ops each, never one per appended character.
    expect(ops(handle.doc()!) - before).toBeLessThan(appended / 100);
    const reloaded = A.load<LarDoc>(A.save(handle.doc()!));
    expect(ops(reloaded)).toBe(ops(handle.doc()!));
    A.free(reloaded);
  });

  test("S2 — two writers from one base edit different spans of a body already in text: both land", async () => {
    const { handle, store } = rig();
    await store.put({ tiddler: { title: TITLE, text: "alpha\nbeta\ngamma\n" } }, hand);
    await store.put({ tiddler: { title: TITLE, text: "alpha\nbeta!\ngamma\n" } }, hand);   // the in-place edit moves it to text
    expect(typeof rawOf(handle.doc()!)["text"]).toBe("string");
    const base = store.headsNow()!;
    await store.put({ tiddler: { title: TITLE, text: "ALPHA\nbeta!\ngamma\n" } }, hand, { base });
    await store.put({ tiddler: { title: TITLE, text: "alpha\nbeta!\ngamma\ndelta\n" } }, hand, { base });
    expect((await store.get(TITLE))!.tiddler.text).toBe("ALPHA\nbeta!\ngamma\ndelta\n");
  });

  test("S3 — an immutable-scalar body reads, an append keeps it a scalar, and an in-place edit moves it to text", async () => {
    const { handle, store } = rig();
    handle.change((d) => {
      (d.tiddlers as unknown as Record<string, unknown>)[TITLE] = { tiddler: { title: new A.ImmutableString(TITLE), text: new A.ImmutableString("old body") } };
    });
    expect((await store.get(TITLE))!.tiddler.text).toBe("old body");
    await store.put({ tiddler: { title: TITLE, text: "old body, grown" } }, hand);
    expect((await store.get(TITLE))!.tiddler.text).toBe("old body, grown");
    expect(A.isImmutableString(rawOf(handle.doc()!)["text"])).toBe(true);
    await store.put({ tiddler: { title: TITLE, text: "old BODY, grown" } }, hand);
    expect((await store.get(TITLE))!.tiddler.text).toBe("old BODY, grown");
    expect(A.isImmutableString(rawOf(handle.doc()!)["text"])).toBe(false);
    expect(typeof rawOf(handle.doc()!)["text"]).toBe("string");
  });

  test("S4 — a structure's text keeps its container; every other field stays an immutable scalar", async () => {
    const { handle, store } = rig();
    await store.put({ tiddler: { title: TITLE, text: "words", caption: "a caption" } }, hand);
    await store.put({ tiddler: { title: TITLE, text: "wordS", caption: "a caption, and more" } }, hand);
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

    // The probe reads true: an in-place edit moves the body to text, and the ops follow the characters.
    await store.put({ tiddler: { title: TITLE, text: "THE" + rewrite.slice(3) } }, hand);
    expect(typeof rawOf(handle.doc()!)["text"]).toBe("string");
    expect(ops(handle.doc()!)).toBeGreaterThan(rewrite.length);
  });
  test("S6 — two whole rewrites of a text body from one base stand as parallel drafts, never interleaved", async () => {
    const { store } = rig();
    await store.put({ tiddler: { title: TITLE, text: "alpha\nbeta\ngamma\n" } }, hand);
    await store.put({ tiddler: { title: TITLE, text: "alpha\nBETA\ngamma\n" } }, hand);   // the in-place edit moves it to text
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

  test("S8 — a body past the earned-text line rests a scalar under an in-place edit; a text body grown past it returns to a scalar", async () => {
    const { handle, store } = rig();
    const long = "z".repeat(EARNED_TEXT_LINE + 1);
    await store.put({ tiddler: { title: TITLE, text: long } }, hand);
    await store.put({ tiddler: { title: TITLE, text: "Z" + long.slice(1) } }, hand);
    expect(A.isImmutableString(rawOf(handle.doc()!)["text"])).toBe(true);

    const other = `${TITLE}/edited`;
    const rawOther = () => (handle.doc()!.tiddlers as unknown as Record<string, { tiddler: Record<string, unknown> }>)[other]!.tiddler;
    await store.put({ tiddler: { title: other, text: "alpha beta gamma" } }, hand);
    await store.put({ tiddler: { title: other, text: "alpha BETA gamma" } }, hand);
    expect(typeof rawOther()["text"]).toBe("string");
    await store.put({ tiddler: { title: other, text: "alpha BETA gamma" + "q".repeat(EARNED_TEXT_LINE) } }, hand);
    expect(A.isImmutableString(rawOther()["text"])).toBe(true);
    expect((await store.get(other))!.tiddler.text).toBe("alpha BETA gamma" + "q".repeat(EARNED_TEXT_LINE));
  });
});
