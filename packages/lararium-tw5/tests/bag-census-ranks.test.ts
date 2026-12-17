/**
 * bag-census-ranks — `bag-census` RANKS THE RECORDS ONE BAG'S HISTORY HOLDS, BY THE LOAD A BOOT PAYS FOR THEM.
 *
 * The verb resolves a bag as `bag-compact` does (a device slot through the vessel state under the face that owns it, every
 * other bag through the catalog), reads its document's change graph and answers the census, read-only
 * (lar:///ha.ka.ba/memory/finding/oom-root-2026-12-17).
 *
 *   B1  a daemon working slot: a stream grown by whole-scalar appends ranks first though a busier record holds more ops; its
 *       versions count whole and its last writer names the stream's modifier; the document moves no head
 *   B2  a catalogued bag resolves through the catalog; `top` cuts the ranking and the totals still count the whole
 *   B3  a slot no seated face names refuses `bag-census-unresolved`; an uncatalogued bag refuses the same
 *   B4  `top` reads: absent the default cut, `all` every title, a positive count that count
 */
import { describe, expect, test } from "vitest";
import { createRequire } from "node:module";
import type { Repo as RepoType } from "@lararium/mesh/automerge";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { isVerbRefusal } from "@lararium/mesh/verb-refusal";
import { makeBagCensusReactor, censusTop, CENSUS_TOP, CENSUS_UNRESOLVED, type BagCensusAnswer } from "../src/bag-census-handler.js";
import type { CompactSlotPort } from "../src/compaction-handlers.js";
import type { CatalogAccessor } from "../src/catalog-accessor.js";

const meshRequire = createRequire(import.meta.resolve("@lararium/mesh"));
const A = meshRequire("@automerge/automerge") as {
  ImmutableString: new (value: string) => unknown;
  getHeads(doc: unknown): string[];
};
const Repo = meshRequire("@automerge/automerge-repo").Repo as new (options: { network: unknown[] }) => RepoType;
const SLOT = wikiSlotUri("daemon", "working");
const BAG = "lar:///ha.ka.ba/bags/probe";
const STREAM = "lar:///ha.ka.ba/shrine/spirit/probe/stream";
const BUSY = "lar:///ha.ka.ba/memory/probe/busy";
const ctx = {} as never;

/** A slot document: a stream appended 30 times as whole scalars past 16k, and a small record set 200 times. */
function seed(repo: RepoType) {
  const handle = repo.create<LarDoc>(emptyLarDoc());
  let body = "s".repeat(16_385);
  const tiddlers = (d: LarDoc) => d.tiddlers as unknown as Record<string, unknown>;
  for (let i = 0; i <= 30; i++) {
    if (i > 0) body += `\nah ${i} `.padEnd(300, "a");
    const text = body;
    handle.change((d) => { tiddlers(d)[STREAM] = { tiddler: { title: new A.ImmutableString(STREAM), text: new A.ImmutableString(text), modifier: new A.ImmutableString("spirit-ah") } }; });
  }
  for (let i = 0; i < 200; i++) handle.change((d) => { tiddlers(d)[BUSY] = { tiddler: { title: new A.ImmutableString(BUSY), count: new A.ImmutableString(String(i)) } }; });
  return handle;
}

function slotPort(url: string | null): CompactSlotPort {
  return {
    slotOf: (bagUrl) => bagUrl !== SLOT ? null : {
      wikiSlug: "daemon", named: async () => url, mintId: () => "never", announce: () => undefined, rename: async () => undefined,
    },
  };
}
const catalogOf = (map: Record<string, string>) => ({ urlOf: async (bag: string) => map[bag] ?? null }) as unknown as CatalogAccessor;

describe("bag-census ranks the records one bag's history holds", () => {
  test("B1 — a working slot: the scalar-appended stream ranks first, versions whole, last writer named; nothing moves", async () => {
    const repo = new Repo({ network: [] });
    const handle = seed(repo);
    const heads = A.getHeads(handle.doc());
    const census = makeBagCensusReactor({ repo, catalog: catalogOf({}), slots: slotPort(handle.url) });
    const answer = await census({ bagUrl: SLOT }, ctx) as unknown as BagCensusAnswer;
    expect(answer.docUrl).toBe(handle.url);
    const [first] = answer.ranked;
    expect(first!.title).toBe(STREAM);
    expect(first!.textVersions).toBe(31);
    expect(first!.lastWriter["modifier"]).toBe("spirit-ah");
    const busy = answer.ranked.find((r) => r.title === BUSY)!;
    expect(busy.ops).toBeGreaterThan(first!.ops);
    expect(first!.loadBytes).toBeGreaterThan(50 * busy.loadBytes);
    expect(answer.rates.scalarBytesPerChar).toBeGreaterThan(0);
    expect(A.getHeads(handle.doc())).toEqual(heads);
  });

  test("B2 — a catalogued bag resolves through the catalog; `top` cuts the ranking, the totals count the whole", async () => {
    const repo = new Repo({ network: [] });
    const handle = seed(repo);
    const census = makeBagCensusReactor({ repo, catalog: catalogOf({ [BAG]: handle.url }) });
    const whole = await census({ bagUrl: BAG, top: "all" }, ctx) as unknown as BagCensusAnswer;
    const cut = await census({ bagUrl: BAG, top: "1" }, ctx) as unknown as BagCensusAnswer;
    expect(whole.ranked.length).toBeGreaterThan(1);
    expect(cut.ranked).toHaveLength(1);
    expect(cut.loadBytes).toBe(whole.loadBytes);
    expect(cut.ranked[0]!.title).toBe(STREAM);
  });

  test("B3 — an unnamed slot and an uncatalogued bag refuse bag-census-unresolved", async () => {
    const repo = new Repo({ network: [] });
    for (const [opts, bagUrl] of [[{ slots: slotPort(null) }, SLOT], [{}, SLOT], [{}, BAG]] as const) {
      const census = makeBagCensusReactor({ repo, catalog: catalogOf({}), ...opts });
      const err = await census({ bagUrl }, ctx).catch((e: unknown) => e);
      expect(isVerbRefusal(err) && (err as { reason: string }).reason, `${bagUrl}`).toBe(CENSUS_UNRESOLVED);
    }
  });

  test("B4 — top reads its cut", () => {
    expect(censusTop(undefined)).toBe(CENSUS_TOP);
    expect(censusTop("all")).toBeUndefined();
    expect(censusTop("0")).toBeUndefined();
    expect(censusTop("7")).toBe(7);
    expect(censusTop("nonsense")).toBe(CENSUS_TOP);
  });
});

