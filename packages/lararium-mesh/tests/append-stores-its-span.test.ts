/**
 * append-stores-its-span — AN APPEND STORES ONLY WHAT IT APPENDS (island-hunt#19).
 *
 * A record's `text` body rests as Automerge text, and a write lands through `A.updateText` (a diff against the stored body),
 * so a history keeps each write's moved span, never the whole body again. A body an older document rests as an immutable
 * scalar still reads, and its next write moves it to text.
 *
 *   S1  50 appends of 1 KiB onto a 20 KiB body grow the saved document by under 2x the appended bytes
 *   S2  two writers, each from one base, edit different spans of one body: both land
 *   S3  an older document's immutable-scalar body reads as its string, and a write moves it to text
 *   S4  a structure's text (`application/json`) keeps its container; every other field stays an immutable scalar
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

  test("S2 — two writers from one base edit different spans of one body: both land", async () => {
    const { store } = rig();
    await store.put({ tiddler: { title: TITLE, text: "alpha\nbeta\ngamma\n" } }, hand);
    const base = store.headsNow()!;
    await store.put({ tiddler: { title: TITLE, text: "ALPHA\nbeta\ngamma\n" } }, hand, { base });
    await store.put({ tiddler: { title: TITLE, text: "alpha\nbeta\ngamma\ndelta\n" } }, hand, { base });
    expect((await store.get(TITLE))!.tiddler.text).toBe("ALPHA\nbeta\ngamma\ndelta\n");
  });

  test("S3 — an older document's immutable-scalar body reads, and its next write moves it to text", async () => {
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
    const raw = rawOf(handle.doc()!);
    expect(typeof raw["text"]).toBe("string");
    expect(A.isImmutableString(raw["caption"])).toBe(true);
    expect(A.isImmutableString(raw["title"])).toBe(true);
    await store.put({ tiddler: { title: TITLE, type: "application/json", text: "{\"a\":1}" } }, hand);
    expect(typeof rawOf(handle.doc()!)["text"]).toBe("object");
  });
});
