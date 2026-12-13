import { describe, expect, test } from "vitest";
import { makePruneStaleReactor } from "../src/wiki-draft-handlers.js";

const rec = (stamp?: string) => ({ tiddler: stamp ? { "updated-at": stamp } : {}, meta: {} });

const reactor = () => makePruneStaleReactor({
  repo: { find: async () => ({ whenReady: async () => undefined, doc: () => ({ tiddlers: {
    "lar:///t/new": rec("2026-12-01T00:00:00Z"),
    "lar:///t/old": rec("2026-10-01T00:00:00Z"),
    "lar:///t/none": rec(),
  } }) }) },
  resolveDraftDoc: async () => ({ url: "automerge:x", reach: "device" }),
} as never);

describe("prune-stale names its cut by the person, never by a clock", () => {
  test("with no cut every draft rides the list, unstamped first then oldest to newest", async () => {
    const out = await reactor()({ slug: "works" } as never, {} as never) as { stale: Array<{ title: string }>; before: string | null };
    expect(out.before).toBeNull();
    expect(out.stale.map((s) => s.title)).toEqual(["lar:///t/none", "lar:///t/old", "lar:///t/new"]);
  });
  test("a cut the person names keeps only the drafts stamped before it", async () => {
    const out = await reactor()({ slug: "works", before: "2026-11-01T00:00:00Z" } as never, {} as never) as { stale: Array<{ title: string }> };
    expect(out.stale.map((s) => s.title)).toEqual(["lar:///t/none", "lar:///t/old"]);
  });
  test("a cut that reads as no time refuses", async () => {
    await expect(reactor()({ slug: "works", before: "soon" } as never, {} as never)).rejects.toThrow(/ISO time/);
  });
});
