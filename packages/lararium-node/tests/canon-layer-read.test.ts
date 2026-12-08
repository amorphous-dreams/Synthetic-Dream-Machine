/**
 * canon-layer — the daemon island's read of ONE canon layer, as the engine mounts it. The floor drift, the floor cut and the
 * offer's retire ask it, so each weighs the canon layer itself: a title a higher layer overrides still reads with canon's bytes,
 * and a bag the island mounts no layer for reads absent.
 */
import { describe, expect, test } from "vitest";
import { Repo } from "@automerge/automerge-repo";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { bagUri } from "@lararium/mesh/lar-uris";
import { CANON_LAYER_PAGE, makeCanonLayerReactor } from "@lararium/tw5/canon-offer-verbs";

const LARES = bagUri("lares");
const WORKING = "lar:///ha.ka.ba/wikis/lares/working";
const T = "lar:///ha.ka.ba/lares/docs/pono/overridden";
const origin = { kind: "lares-verb", requestId: "seed" } as const;

async function rig(extra = 0) {
  const repo = new Repo({ network: [] });
  const canon = new AutomergeDocStore(repo.create<LarDoc>(emptyLarDoc()), LARES);
  const working = new AutomergeDocStore(repo.create<LarDoc>(emptyLarDoc()), WORKING);
  await canon.put({ tiddler: { title: T, text: "canon says" } }, origin);
  for (let i = 0; i < extra; i++) await canon.put({ tiddler: { title: `${T}-${String(i).padStart(4, "0")}`, text: "x" } }, origin);
  await working.put({ tiddler: { title: T, text: "the working layer says" } }, origin);
  const composite = new CompositeStore();
  composite.addLayer({ bagId: LARES, store: canon, writable: false });
  composite.addLayer({ bagId: WORKING, store: working, writable: true, defaultWritable: true });
  const read = makeCanonLayerReactor(composite);
  const ask = (args: Record<string, unknown>) => read(args, {} as never) as Promise<{ tiddlers: Record<string, { tiddler: { text?: string } }> | null; next: string | null; holds?: boolean }>;
  return { repo, canon, composite, ask };
}

describe("canon-layer", () => {
  test("a title a higher layer overrides still counts, with canon's own bytes", async () => {
    const r = await rig();
    try {
      expect((await r.composite.get(T))?.tiddler.text).toBe("the working layer says");   // the merged wiki hides canon's
      expect((await r.ask({ bag: LARES })).tiddlers?.[T]?.tiddler.text).toBe("canon says");
      expect((await r.ask({ bag: LARES, titles: [T, `${T}-absent`] })).tiddlers).toMatchObject({ [T]: { tiddler: { text: "canon says" } } });
    } finally { await r.repo.shutdown(); }
  });

  test("a canon bag the island mounts no layer for reads off the realm document it names", async () => {
    const r = await rig();
    try {
      const handle = r.repo.create<LarDoc>(emptyLarDoc());
      await new AutomergeDocStore(handle, bagUri("lararium")).put({ tiddler: { title: T, text: "the realm says" } }, origin);
      const read = makeCanonLayerReactor(r.composite, { repo: r.repo, systemCanonUrl: async () => handle.url });
      expect(await read({ bag: bagUri("lararium") }, {} as never)).toMatchObject({ tiddlers: { [T]: { tiddler: { text: "the realm says" } } } });
      expect(await read({ bag: LARES }, {} as never)).toMatchObject({ tiddlers: { [T]: { tiddler: { text: "canon says" } } } });   // a mounted layer answers first
    } finally { await r.repo.shutdown(); }
  });

  test("a whole layer arrives in pages, every title once", async () => {
    const r = await rig(CANON_LAYER_PAGE + 5);
    try {
      const first = await r.ask({ bag: LARES });
      expect(Object.keys(first.tiddlers!)).toHaveLength(CANON_LAYER_PAGE);
      const rest = await r.ask({ bag: LARES, after: first.next });
      expect(rest.next).toBeNull();
      expect(new Set([...Object.keys(first.tiddlers!), ...Object.keys(rest.tiddlers!)]).size).toBe(CANON_LAYER_PAGE + 6);
    } finally { await r.repo.shutdown(); }
  });

  test("named heads read held or not; an unmounted bag reads absent; a bag outside house canon reads absent", async () => {
    const r = await rig();
    try {
      expect((await r.ask({ bag: LARES, titles: [], heads: r.canon.headsNow() })).holds).toBe(true);
      expect((await r.ask({ bag: LARES, titles: [], heads: ["f".repeat(64)] })).holds).toBe(false);
      expect((await r.ask({ bag: bagUri("lararium") })).tiddlers).toBeNull();
      expect((await r.ask({ bag: WORKING })).tiddlers).toBeNull();   // mounted, and still no canon
    } finally { await r.repo.shutdown(); }
  });
});
