/**
 * a-body-rests-whole — A STANDING TIDDLER'S TEXT RESTS WHOLE; A DRAFT'S TEXT ALONE RESTS AS CHARACTERS (merge-grain).
 *
 * An engine pays for every character a text body's history ever held, at every opening. TiddlyWiki replaces a tiddler whole, so
 * its text rests as one scalar a version, and only a draft pays for characters (`one-draft-takes-both-saves` holds that merge).
 *
 *   W1  a birth, an append, an in-place edit and a rewrite each leave a standing body whole, at a scalar's few operations
 *   W2  a body an older house left as characters reads as ever, and its next edit rests it whole
 *   W3  two hands edit one standing tiddler side by side: neither edit goes missing, and both surface as parallel drafts
 *   W4  a structure's text keeps its container
 *   W5  a draft past the line rests whole; two whole rewrites of one draft stand as parallel drafts, never interleaved
 */
import { describe, expect, test } from "vitest";
import * as A from "@automerge/automerge";
import { Repo } from "@automerge/automerge-repo";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import { DRAFT_TEXT_LINE } from "../src/stored-record.js";

const hand = { kind: "tw-local", instanceId: "test" } as const;
const TITLE = "lar:///ha.ka.ba/probe/body";
const DRAFT = { title: `Draft of '${TITLE}'`, "draft.of": TITLE, "draft.title": TITLE };

function rig() {
  const handle = new Repo({ network: [] }).create<LarDoc>(emptyLarDoc());
  const store = new AutomergeDocStore(handle, "lar:///ha.ka.ba/bags/probe");
  const raw = (title: string) => (handle.doc()!.tiddlers as unknown as Record<string, { tiddler: Record<string, unknown> }>)[title]!.tiddler["text"];
  const put = (text: string, base?: readonly string[], fields: { title: string; [field: string]: string } = { title: TITLE }) =>
    store.put({ tiddler: { ...fields, text } }, hand, base ? { base } : undefined);
  return { handle, store, raw, put, text: async (title = TITLE) => (await store.get(title))!.tiddler.text, ops: () => A.stats(handle.doc()!).numOps };
}

describe("a standing tiddler's text rests whole; a draft's alone rests as characters", () => {
  test("W1 — a birth, an append, an in-place edit and a rewrite each leave the body whole", async () => {
    const { raw, put, text, ops } = rig();
    const body = "the house reads a record. ".repeat(160);
    for (const next of ["", body, `${body}and one line more.`, `THE${body.slice(3)}`, "a different body, whole"]) {
      await put(next);
      expect(await text()).toBe(next);
      expect(A.isImmutableString(raw(TITLE))).toBe(true);
    }
    expect(ops()).toBeLessThan(40);
  });

  test("W2 — a body left as characters reads as ever, and its next edit rests it whole", async () => {
    const { handle, raw, put, text } = rig();
    handle.change((d) => { (d.tiddlers as unknown as Record<string, unknown>)[TITLE] = { tiddler: { title: new A.ImmutableString(TITLE), text: "alpha beta gamma" } }; });
    expect(typeof raw(TITLE)).toBe("string");
    expect(await text()).toBe("alpha beta gamma");
    await put("alpha BETA gamma");
    expect(A.isImmutableString(raw(TITLE))).toBe(true);
    expect(await text()).toBe("alpha BETA gamma");
  });

  test("W3 — two hands edit one standing tiddler side by side: both edits surface as parallel drafts", async () => {
    const { store, put, text } = rig();
    await put("alpha\nbeta\ngamma\n");
    const base = store.headsNow()!;
    const edits = ["ALPHA\nbeta\ngamma\n", "alpha\nbeta\ngamma\ndelta\n"];
    for (const edit of edits) await put(edit, base);
    const held = new Set([await text(), ...store.parallelDrafts(TITLE).map((d) => d.tiddler.text)]);
    for (const edit of edits) expect(held).toContain(edit);
  });

  test("W4 — a structure's text keeps its container", async () => {
    const { raw, put } = rig();
    await put("{\"a\":1}", undefined, { title: TITLE, type: "application/json" });
    expect(typeof raw(TITLE)).toBe("object");
    expect(A.isImmutableString(raw(TITLE))).toBe(false);
  });

  test("W5 — a draft past the line rests whole; two whole rewrites of one draft never interleave", async () => {
    const { store, raw, put, text } = rig();
    await put("alpha beta", undefined, DRAFT);
    expect(typeof raw(DRAFT.title)).toBe("string");
    const base = store.headsNow()!, rewrites = ["a completely different body", "ONE UNRELATED REWRITE"];
    for (const next of rewrites) await put(next, base, DRAFT);
    expect(rewrites).toContain(await text(DRAFT.title));
    expect(store.parallelDrafts(DRAFT.title).length).toBeGreaterThan(0);
    await put("q".repeat(DRAFT_TEXT_LINE + 1), undefined, DRAFT);
    expect(A.isImmutableString(raw(DRAFT.title))).toBe(true);
  });
});
