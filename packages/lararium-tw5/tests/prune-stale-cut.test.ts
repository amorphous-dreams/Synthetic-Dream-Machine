import { describe, expect, test } from "vitest";
import { emptyLarDoc } from "@lararium/mesh/base-doc";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { makePruneStaleReactor } from "../src/wiki-draft-handlers.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const hand = { kind: "tw-local", instanceId: "test" } as const;
const rec = (title: string, text: string, stamp: string) => ({ tiddler: { title, text, "updated-at": stamp }, meta: {} });

async function rig() {
  const repo = openRepo({ backend: new MemoryBackend() });
  const handle = await repo.create(emptyLarDoc());
  const store = new AutomergeDocStore(handle);
  const run = makePruneStaleReactor({ repo, resolveDraftDoc: async () => ({ url: handle.url, reach: "device" }) } as never);
  const ask = async (args: Record<string, unknown>) => await run({ slug: "works", ...args } as never, {} as never) as any;
  return { store, ask };
}

describe("prune-stale compares draft progress against named heads", () => {
  test("only drafts present and untouched since the named heads qualify, regardless of stamps", async () => {
    const { store, ask } = await rig();
    await store.put(rec("unchanged", "a", "2099-01-01"), hand);
    await store.put(rec("changed", "b", "1900-01-01"), hand);
    const first = await ask({});
    expect(first.stale).toEqual([]);
    expect(first.heads.length).toBeGreaterThan(0);
    await store.put(rec("changed", "c", "1900-01-01"), hand);
    await store.put(rec("changed", "b", "1900-01-01"), hand); // restoring text does not erase progress
    await store.put(rec("new", "d", "1800-01-01"), hand);
    const out = await ask({ heads: first.heads.join(",") });
    expect(out.stale.map((s: { title: string }) => s.title)).toEqual(["unchanged"]);
    expect(out.scanned).toBe(3);
  });
  test("a timestamp cut refuses rather than silently selecting by a clock", async () => {
    const { ask } = await rig();
    await expect(ask({ before: "2026-11-01T00:00:00Z" })).rejects.toThrow(/before/);
  });
  test("unknown heads cannot certify a stale draft", async () => {
    const { ask } = await rig();
    await expect(ask({ heads: "f".repeat(64) })).rejects.toThrow(/heads/);
  });
});
