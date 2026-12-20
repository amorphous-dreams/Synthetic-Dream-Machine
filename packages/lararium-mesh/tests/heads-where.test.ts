/**
 * A reader that holds only a digest of the version it read finds that version in the document's own history (`headsWhere`), and a write
 * at those heads (`base`) stands concurrent with whatever landed after: the store's `changeAt` road keeps both values and
 * `parallel-drafts` answers the rest as `Draft of '<title>' by <who>`.
 */
import { describe, expect, test } from "vitest";
import { Repo } from "@automerge/automerge-repo";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import { readParallelDrafts } from "../src/parallel-drafts.js";
import type { ChangeOrigin } from "../src/tiddler-store.js";

const BAG = "lar:///ha.ka.ba/bags/heads-where";
const origin: ChangeOrigin = { kind: "crdt-remote", edgeIsland: "heads-where" };
const rig = () => { const repo = new Repo({ network: [] }); const handle = repo.create<LarDoc>(emptyLarDoc()); return { repo, handle, store: new AutomergeDocStore(handle, BAG) }; };

describe("headsWhere finds the version a reader held", () => {
  test("a write at the found heads sits beside a newer edit: both values stand, a parallel draft names the writer, an unnamed version answers null", async () => {
    const r = rig();
    const title = "lar:///t/heads-where/page";
    await r.store.put({ tiddler: { title, text: "read" } }, origin);
    await r.store.put({ tiddler: { title, text: "moved" } }, origin);
    const found = await r.store.headsWhere(title, (f) => f["text"] === "read");
    expect(found).not.toBeNull();
    expect(found!.fields["text"]).toBe("read");
    expect(await r.store.headsWhere(title, (f) => f["text"] === "never stood"), "no change names it").toBeNull();
    await r.store.put({ tiddler: { title, text: "left", modifier: "steward" } }, origin, { base: found!.heads });
    const drafts = readParallelDrafts(r.handle.doc()!.tiddlers, title, r.handle.doc());
    expect(drafts.length, "both values stand as drafts").toBeGreaterThan(0);
    expect(drafts.map((d) => String(d.tiddler["draft.of"]))).toContain(title);
    expect(drafts.some((d) => d.tiddler["text"] === "left")).toBe(true);
    await r.repo.shutdown();
  });

  test("a draft names the writer of its own side: the engineer moved no modifier, so the draft holding the engineer's words reads the modifier at the engineer's own heads", async () => {
    const r = rig();
    const title = "lar:///t/heads-where/named";
    await r.store.put({ tiddler: { title, text: "read", modifier: "engineer" } }, origin);
    await r.store.put({ tiddler: { title, text: "moved", modifier: "engineer" } }, origin);
    const found = await r.store.headsWhere(title, (f) => f["text"] === "read");
    await r.store.put({ tiddler: { title, text: "left", modifier: "steward" } }, origin, { base: found!.heads });
    const drafts = readParallelDrafts(r.handle.doc()!.tiddlers, title, r.handle.doc());
    const holding = (words: string) => drafts.find((d) => d.tiddler["text"] === words);
    expect(holding("left")?.tiddler["title"], "the leaver's draft names the leaver").toContain("by steward");
    expect(holding("moved")?.tiddler["title"], "the engineer's draft names the engineer").toContain("by engineer");
    await r.repo.shutdown();
  });

  test("a side that never stamped a modifier does not borrow the leaver's: its draft names its actor", async () => {
    const r = rig();
    const title = "lar:///t/heads-where/unstamped";
    await r.store.put({ tiddler: { title, text: "read" } }, origin);
    await r.store.put({ tiddler: { title, text: "moved" } }, origin);
    const found = await r.store.headsWhere(title, (f) => f["text"] === "read");
    await r.store.put({ tiddler: { title, text: "left", modifier: "steward" } }, origin, { base: found!.heads });
    const drafts = readParallelDrafts(r.handle.doc()!.tiddlers, title, r.handle.doc());
    const moved = drafts.find((d) => d.tiddler["text"] === "moved");
    expect(moved, "the engineer's words stand as a draft").toBeDefined();
    expect(String(moved!.tiddler["title"]), "no false name").not.toContain("steward");
    expect(moved!.tiddler["modifier"]).toBeUndefined();
    await r.repo.shutdown();
  });

  test("a document near the daemon's size answers within the work limit: timing and memory print", async () => {
    const r = rig();
    const pages = 600;
    for (let i = 0; i < pages; i++) await r.store.put({ tiddler: { title: `lar:///t/hw/${i}`, text: `p${i}` } }, origin);
    for (let round = 0; round < 8; round++) for (let i = 0; i < pages; i += 1) { if ((i + round) % 2 === 0) await r.store.put({ tiddler: { title: `lar:///t/hw/${i}`, text: `p${i} edit ${round}` } }, origin); }
    const title = "lar:///t/hw/7";
    const rss0 = process.memoryUsage().rss;
    const t0 = performance.now();
    const found = await r.store.headsWhere(title, (f) => f["text"] === "p7");
    const ms = performance.now() - t0;
    const changes = (await import("@automerge/automerge")).getChangesMetaSince(r.handle.doc()!, []).length;
    console.log(`[heads-where] ${changes} changes, found=${found !== null}, ${Math.round(ms)} ms, rss +${Math.round((process.memoryUsage().rss - rss0) / 1048576)} MiB`);
    expect(found, "a first version past the work limit answers null, the caller keeps its refusal").toBeNull();
    const t1 = performance.now();
    const near = await r.store.headsWhere(title, (f) => f["text"] === "p7 edit 5");
    console.log(`[heads-where] a version five rounds back: found=${near !== null}, ${Math.round(performance.now() - t1)} ms`);
    expect(near).not.toBeNull();
    expect(ms).toBeLessThan(5000);
    await r.repo.shutdown();
  }, 120_000);
});
