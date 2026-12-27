/**
 * A read at any heads costs what its own records weigh, and builds no view.
 *
 * `DocHandle.view(heads)` materialises the whole document at those heads, a cost that grows with the document, and every reader of
 * the house waits while it runs. The wiki shore reads one record per landed wave at the layer's current heads, and a hand's write
 * names the base it builds on, at times a past one. The standing document answers the first; the named records alone, read at the
 * past heads, answer the second.
 */
import { describe, expect, test, vi } from "vitest";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import type { ChangeOrigin } from "../src/tiddler-store.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const BAG = "lar:///ha.ka.ba/bags/reads-standing";
const origin: ChangeOrigin = { kind: "crdt-remote", edgeIsland: "reads-standing" };

async function rig() {
  const repo = openRepo({ backend: new MemoryBackend() });
  const handle = await repo.create<LarDoc>(emptyLarDoc());
  const store = new AutomergeDocStore(handle, BAG);
  const views = vi.spyOn(handle, "view");
  return { repo, handle, store, views };
}

describe("AutomergeDocStore reads the standing document at its own heads", () => {
  test("a bulk landing reads each record at the current heads and builds no view", async () => {
    const r = await rig();
    const read: Array<string | undefined> = [];
    for (let i = 0; i < 60; i++) {
      const title = `lar:///t/reads-standing/${i}`;
      await r.store.put({ tiddler: { title, text: `body ${i}` } }, origin);
      read.push(r.store.getAt(title, r.store.headsNow()!)?.tiddler.text as string | undefined);
    }
    expect(read).toEqual(Array.from({ length: 60 }, (_, i) => `body ${i}`));
    expect(r.views).toHaveBeenCalledTimes(0);
    await r.repo.shutdown();
  });

  test("a write whose base names the current heads builds no view and lands as a plain change", async () => {
    const r = await rig();
    const title = "lar:///t/reads-standing/based";
    await r.store.put({ tiddler: { title, text: "one" } }, origin);
    const base = r.store.headsNow()!;
    await r.store.put({ tiddler: { title, text: "two" } }, origin, { base });
    expect(r.views).toHaveBeenCalledTimes(0);
    expect((await r.store.get(title))?.tiddler.text).toBe("two");
    await r.repo.shutdown();
  });

  test("RED: heads in the document's past answer the record as it stood there, and build no view", async () => {
    const r = await rig();
    const title = "lar:///t/reads-standing/past";
    await r.store.put({ tiddler: { title, text: "then" } }, origin);
    const past = r.store.headsNow()!;
    await r.store.put({ tiddler: { title, text: "now" } }, origin);
    expect(r.store.getAt(title, past)?.tiddler.text).toBe("then");
    expect(r.views).not.toHaveBeenCalled();
    expect(r.store.getAt(title, r.store.headsNow()!)?.tiddler.text).toBe("now");
    expect(r.views).not.toHaveBeenCalled();
    await r.repo.shutdown();
  });

  test("RED: a write based on past heads builds no view and keeps both values as a conflict", async () => {
    const r = await rig();
    const title = "lar:///t/reads-standing/stale-base";
    await r.store.put({ tiddler: { title, text: "base" } }, origin);
    const past = r.store.headsNow()!;
    await r.store.put({ tiddler: { title, text: "theirs" } }, origin);
    await r.store.put({ tiddler: { title, text: "mine" } }, origin, { base: past });
    expect(r.views).not.toHaveBeenCalled();
    const heads = r.store.headsNow()!;
    expect(heads.length).toBe(2);
    await r.repo.shutdown();
  });

  test("RED: a kāpae raised after the heads a read names, beside a newer edit, leaves the meme/tiddler live at those heads", async () => {
    const r = await rig();
    const title = "lar:///t/reads-standing/marked-later";
    await r.store.put({ tiddler: { title, text: "read" } }, origin);
    const read = r.store.headsNow()!;
    await r.store.put({ tiddler: { title, text: "newer words" } }, origin);
    const newer = r.store.headsNow()!;
    await r.store.tombstone(title, origin, { base: read });
    expect((await r.store.get(title))?.meta?.deleted, "the mark stands now").toBe(true);
    const then = r.store.getAt(title, newer);
    expect(then?.meta?.deleted, "the mark rose after those heads").not.toBe(true);
    expect(then?.tiddler.text).toBe("newer words");
    const marked = r.store.headsNow()!;
    await r.store.put({ tiddler: { title: `${title}/beside`, text: "later" } }, origin);
    expect(r.store.getAt(title, marked)?.meta?.deleted, "the mark stood at these").toBe(true);
    expect(() => r.store.getAt(title, ["0".repeat(64)]), "heads this document never held").toThrow(/history/);
    await r.repo.shutdown();
  });
});
