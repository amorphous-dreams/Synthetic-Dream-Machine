/**
 * canon-layer — the daemon island's read of ONE canon layer, as the engine mounts it. The floor cut and the
 * offer's retire ask it, so each weighs the canon layer itself: a title a higher layer overrides still reads with canon's bytes,
 * and a bag the island mounts no layer for reads absent.
 */
import { describe, expect, test } from "vitest";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { bagUri } from "@lararium/mesh/lar-uris";
import type { CanonLayerAnswer } from "@lararium/mesh/canon-offer";
import { CANON_LAYER_PAGE, makeCanonLayerReactor } from "@lararium/tw5/canon-offer-verbs";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const CANON = bagUri("lararium");
const WORKING = "lar:///ha.ka.ba/wikis/lararium/working";
const T = "lar:///ha.ka.ba/lares/docs/pono/overridden";
const origin = { kind: "lares-verb", requestId: "seed" } as const;

async function rig(extra = 0) {
  const repo = openRepo({ backend: new MemoryBackend() });
  const canon = new AutomergeDocStore(await repo.create<LarDoc>(emptyLarDoc()), CANON);
  const working = new AutomergeDocStore(await repo.create<LarDoc>(emptyLarDoc()), WORKING);
  await canon.put({ tiddler: { title: T, text: "canon says" } }, origin);
  for (let i = 0; i < extra; i++) await canon.put({ tiddler: { title: `${T}-${String(i).padStart(4, "0")}`, text: "x" } }, origin);
  await working.put({ tiddler: { title: T, text: "the working layer says" } }, origin);
  const composite = new CompositeStore();
  composite.addLayer({ bagId: CANON, store: canon, writable: false });
  composite.addLayer({ bagId: WORKING, store: working, writable: true, defaultWritable: true });
  const read = makeCanonLayerReactor(composite);
  const ask = (args: Record<string, unknown>) => read(args, {} as never) as unknown as Promise<CanonLayerAnswer>;
  return { repo, canon, composite, ask };
}

describe("canon-layer", () => {
  test("a title a higher layer overrides still counts, with canon's own bytes", async () => {
    const r = await rig();
    try {
      expect((await r.composite.get(T))?.tiddler.text).toBe("the working layer says");   // the merged wiki hides canon's
      expect((await r.ask({ bag: CANON })).tiddlers?.find((h) => h.tiddler.title === T)?.tiddler.text).toBe("canon says");
      expect((await r.ask({ bag: CANON, titles: [T, `${T}-absent`] })).tiddlers).toMatchObject([{ tiddler: { title: T, text: "canon says" } }]);
    } finally { await r.repo.shutdown(); }
  });

  test("a whole layer arrives in pages, every title once", async () => {
    const r = await rig(CANON_LAYER_PAGE + 5);
    try {
      const first = await r.ask({ bag: CANON });
      expect(first.tiddlers).toHaveLength(CANON_LAYER_PAGE);
      const rest = await r.ask({ bag: CANON, after: first.next });
      expect(rest.next).toBeNull();
      expect(new Set([...first.tiddlers!, ...rest.tiddlers!].map((h) => h.tiddler.title)).size).toBe(CANON_LAYER_PAGE + 6);
    } finally { await r.repo.shutdown(); }
  });

  test("named heads read held or not; an unmounted bag reads absent; a bag outside house canon reads absent", async () => {
    const r = await rig();
    try {
      expect((await r.ask({ bag: CANON, titles: [], heads: r.canon.headsNow() })).holds).toBe(true);
      expect((await r.ask({ bag: CANON, titles: [], heads: ["f".repeat(64)] })).holds).toBe(false);
      const bare = makeCanonLayerReactor(new CompositeStore());   // house canon, and this island mounts no layer for it
      expect(((await bare({ bag: CANON }, {} as never)) as unknown as CanonLayerAnswer).tiddlers).toBeNull();
      expect((await r.ask({ bag: WORKING })).tiddlers).toBeNull();   // mounted, and still no canon
    } finally { await r.repo.shutdown(); }
  });
});
