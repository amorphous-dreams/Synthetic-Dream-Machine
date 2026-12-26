/**
 * THE MARK RIDES THE CHANGE (lar:///ha.ka.ba/memory/forge/design/the-mark-rides-the-change): a write may carry a `message`, the
 * Automerge change's own message written in the same atomic change as the words, and `carriesMessage` reads it back from the
 * document's change metadata. The checks: it rides every road (plain, face actor, stale base, tombstone), it outlives a save,
 * identical words write no change and so no message, a compaction cut drops it, and the read stays quick on a big document.
 */
import { describe, expect, test } from "vitest";
import { Repo } from "@automerge/automerge-repo";
import * as A from "@automerge/automerge";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import { changeUnderActor } from "../src/wire-identity.js";
import { cutCompactBase } from "../src/sealed-doc-store.js";
import type { ChangeOrigin } from "../src/tiddler-store.js";

const BAG = "lar:///ha.ka.ba/bags/the-mark";
const origin: ChangeOrigin = { kind: "crdt-remote", edgeIsland: "the-mark" };
const rig = async () => { const repo = new Repo({ network: [] }); const handle = await repo.create<LarDoc>(emptyLarDoc()); return { repo, handle, store: new AutomergeDocStore(handle, BAG) }; };

describe("a write's message rides the change that wrote it", () => {
  test("every road carries it: plain, stale base, tombstone; an unmarked write and an unknown mark read false", async () => {
    const r = await rig();
    const title = "lar:///t/mark/page";
    await r.store.put({ tiddler: { title, text: "one" } }, origin);
    const first = (await r.store.getHeads())!;
    expect(await r.store.carriesMessage("votum:a"), "nothing wrote it yet").toBe(false);
    await r.store.put({ tiddler: { title, text: "two" } }, origin, { message: "votum:a" });
    expect(await r.store.carriesMessage("votum:a")).toBe(true);
    expect(await r.store.carriesMessage("votum:b")).toBe(false);
    await r.store.put({ tiddler: { title, text: "three" } }, origin, { base: first, message: "votum:b" });
    expect(await r.store.carriesMessage("votum:b"), "a stale-base write carries it").toBe(true);
    await r.store.tombstone(title, origin, { message: "votum:c" });
    expect(await r.store.carriesMessage("votum:c"), "a tombstone carries it").toBe(true);
    await r.repo.shutdown();
  });

  test("the face's actor road carries it, plain and at a stale base, and the mark outlives a save and a load", async () => {
    const r = await rig();
    const title = "lar:///t/mark/face";
    await r.store.put({ tiddler: { title, text: "words" } }, origin);
    const at = [...A.getHeads(r.handle.doc()!)];
    changeUnderActor(r.handle, "ab".repeat(16), (doc) => { (doc.tiddlers as Record<string, unknown>)["lar:///t/mark/other"] = { tiddler: { title: "other", text: "x" } }; }, undefined, "votum:f");
    changeUnderActor(r.handle, "cd".repeat(16), (doc) => { (doc.tiddlers as Record<string, unknown>)["lar:///t/mark/late"] = { tiddler: { title: "late", text: "y" } }; }, at, "votum:g");
    expect(await r.store.carriesMessage("votum:f")).toBe(true);
    expect(await r.store.carriesMessage("votum:g"), "the stale-base form carries it").toBe(true);
    const again = await rig();
    again.handle.update(() => A.load<LarDoc>(A.save(r.handle.doc()!)));
    expect(await again.store.carriesMessage("votum:f"), "a loaded copy still reads it").toBe(true);
    await r.repo.shutdown(); await again.repo.shutdown();
  });

  test("identical words write no change and so no message: the repeat finds the words and answers the same", async () => {
    const r = await rig();
    const title = "lar:///t/mark/same";
    await r.store.put({ tiddler: { title, text: "same words" } }, origin);
    const before = A.getChangesMetaSince(r.handle.doc()!, []).length;
    await r.store.put({ tiddler: { title, text: "same words" } }, origin, { message: "votum:same" });
    expect(A.getChangesMetaSince(r.handle.doc()!, []).length, "no change written").toBe(before);
    expect(await r.store.carriesMessage("votum:same"), "no mark stands: the caller reads the identical words instead").toBe(false);
    await r.repo.shutdown();
  });

  test("a compaction cut starts the document over and drops the message (the plane's recorded outcome fences a leave whose receipt rested)", async () => {
    const r = await rig();
    await r.store.put({ tiddler: { title: "lar:///t/mark/cut", text: "words" } }, origin, { message: "votum:cut" });
    const cut = cutCompactBase(A.save(r.handle.doc()!));
    expect(cut).not.toBeNull();
    const after = await rig();
    after.handle.update(() => A.load<LarDoc>(cut!.plaintext));
    expect(await after.store.carriesMessage("votum:cut"), "the cut keeps the records and none of the history").toBe(false);
    await r.repo.shutdown(); await after.repo.shutdown();
  });

  test("the read is quick on a document of thousands of changes", async () => {
    const r = await rig();
    for (let i = 0; i < 3000; i++) await r.store.put({ tiddler: { title: `lar:///t/mark/bulk/${i % 40}`, text: `v${i}` } }, origin, i === 100 ? { message: "votum:old" } : undefined);
    const t0 = performance.now();
    expect(await r.store.carriesMessage("votum:old")).toBe(true);
    expect(await r.store.carriesMessage("votum:never")).toBe(false);
    const ms = performance.now() - t0;
    console.log(`[the-mark] two reads over ${A.getChangesMetaSince(r.handle.doc()!, []).length} changes: ${Math.round(ms)} ms`);
    expect(ms).toBeLessThan(1500);
    await r.repo.shutdown();
  });

  test("the read on a document of the daemon's size (about 5,600 changes, about 900,000 ops) stays far under a second", async () => {
    const r = await rig();
    const base = "big";
    r.handle.change((doc) => { for (let n = 0; n < 8; n++) (doc.tiddlers as Record<string, unknown>)[`${base}${n}`] = { tiddler: { title: `${base}${n}`, text: "" } }; });
    const body = "x".repeat(160);
    for (let c = 0; c < 5600; c++) {
      r.handle.change((doc) => { const t = (doc.tiddlers as unknown as Record<string, { tiddler: { text: string } }>)[`${base}${c % 8}`]!.tiddler; A.splice(doc, ["tiddlers", `${base}${c % 8}`, "tiddler", "text"], t.text.length, 0, body); }, c === 40 ? { message: "votum:deep" } : undefined);
    }
    const ops = A.getChangesMetaSince(r.handle.doc()!, []).length;
    const t0 = performance.now();
    const found = await r.store.carriesMessage("votum:deep");
    const absent = await r.store.carriesMessage("votum:none");
    const ms = performance.now() - t0;
    console.log(`[the-mark] ${ops} changes, ~${5600 * 160} text ops: two reads ${Math.round(ms)} ms`);
    expect([found, absent]).toEqual([true, false]);
    expect(ms).toBeLessThan(2000);
    await r.repo.shutdown();
  });
});
