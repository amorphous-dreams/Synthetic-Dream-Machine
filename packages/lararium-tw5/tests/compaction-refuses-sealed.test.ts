/**
 * compaction-refuses-sealed — THE COMPACTION ROAD CARRIES A CLEAR BAG AND REFUSES A SEALED ONE BY NAME.
 *
 * `bag-compact` mints a history-free document under no session and repoints the catalog's oracle at it. A sealed bag's rest
 * signs each save under the session that booked its change, so a minted document of a sealed bag could never rest: the road
 * refuses it (`bag-compact-sealed`) before anything moves, and refuses a bag no catalog entry names (`bag-compact-uncatalogued`).
 *
 *   C1  a public bag compacts: the oracle points at the minted document, every record reads the same, and the minted document
 *       loads at a scalar's ops where the old one paid one op per text character its history held
 *   C2  a bag on a face's half refuses `bag-compact-sealed`, and the oracle stands where it stood
 *   C3  a veil entry (`face-reach: vessel-only`) refuses `bag-compact-sealed`
 *   C4  a bag no catalog entry names refuses `bag-compact-uncatalogued`
 */
import { describe, expect, test } from "vitest";
import { createRequire } from "node:module";
import type { AutomergeUrl, Repo as RepoType } from "@lararium/mesh/automerge";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { storedRecord } from "@lararium/mesh/stored-record";
import { plainRecordOrNull, ownEntry } from "@lararium/mesh/stored-value";
import { isVerbRefusal } from "@lararium/mesh/verb-refusal";
import { makeCompactBagReactor, COMPACT_SEALED, COMPACT_UNCATALOGUED } from "../src/compaction-handlers.js";
import type { CatalogAccessor } from "../src/catalog-accessor.js";

const meshRequire = createRequire(import.meta.resolve("@lararium/mesh"));
// The engine reaches through the mesh's own dependency, so its shape rides here narrow: only the calls this test makes.
const A = meshRequire("@automerge/automerge") as {
  ImmutableString: new (value: string) => unknown;
  splice(doc: never, path: (string | number)[], index: number, del: number, insert: string): void;
  save(doc: unknown): Uint8Array;
  load(bytes: Uint8Array): unknown;
  stats(doc: unknown): { numOps: number };
};
const Repo = meshRequire("@automerge/automerge-repo").Repo as new (options: { network: unknown[] }) => RepoType;
const BAG = "lar:///ha.ka.ba/bags/probe-compact";

async function rig(entry: Record<string, string> | null) {
  const repo = new Repo({ network: [] });
  const bag = repo.create<LarDoc>(emptyLarDoc());
  // A body grown by character edits: its history holds one op per character ever written.
  bag.change((d) => { (d.tiddlers as Record<string, unknown>)["t"] = { tiddler: { title: new A.ImmutableString("t"), text: "" } }; });
  for (let i = 0; i < 40; i++) bag.change((d) => {
    const t = (d.tiddlers as unknown as Record<string, { tiddler: Record<string, unknown> }>)["t"]!.tiddler;
    A.splice(d as never, ["tiddlers", "t", "tiddler", "text"], (t["text"] as string).length, 0, "line ".padEnd(200, "w"));
  });
  const catalog = repo.create<LarDoc>(emptyLarDoc());
  if (entry !== null) catalog.change((d) => { d.tiddlers[BAG] = storedRecord({ tiddler: { title: BAG, text: bag.url, ...entry } }); });
  const accessor = {
    handle: async () => catalog,
    urlOf: async (uri: string) => (entry === null || uri !== BAG ? null : bag.url),
    recordOf: async (uri: string) => plainRecordOrNull(ownEntry(catalog.doc()!.tiddlers, uri)),
  } as unknown as CatalogAccessor;
  const posts: unknown[] = [];
  const compact = makeCompactBagReactor({ repo, catalog: accessor, post: (m) => { posts.push(m); } });
  const oracle = () => plainRecordOrNull(ownEntry(catalog.doc()!.tiddlers, BAG))?.tiddler["text"];
  return { repo, bag, compact, oracle };
}

const refusalOf = async (run: () => Promise<unknown>): Promise<string> => {
  try { await run(); } catch (e) { return isVerbRefusal(e) ? (e as { reason: string }).reason : `not a refusal: ${String(e)}`; }
  return "no refusal";
};

describe("the compaction road carries a clear bag and refuses a sealed one by name", () => {
  test("C1 — a public bag compacts, and the minted document loads at a scalar's ops", async () => {
    const { repo, bag, compact, oracle } = await rig({ "cap-tier": "public" });
    const before = A.stats(A.load(A.save(bag.doc()!))).numOps;
    const out = await compact({ bagUrl: BAG }, {} as never) as { newDocUrl: string; tiddlerCount: number };
    expect(oracle()).toBe(out.newDocUrl);
    expect(out.tiddlerCount).toBe(1);
    const minted = await repo.find<LarDoc>(out.newDocUrl as AutomergeUrl);
    await minted.whenReady();
    expect(plainRecordOrNull(ownEntry(minted.doc()!.tiddlers, "t"))?.tiddler["text"]).toBe(plainRecordOrNull(ownEntry(bag.doc()!.tiddlers, "t"))?.tiddler["text"]);
    const after = A.stats(A.load(A.save(minted.doc()!))).numOps;
    expect(before).toBeGreaterThan(40 * 200);
    expect(after).toBeLessThan(50);
  });

  test("C2 — a bag on a face's half refuses bag-compact-sealed, and the oracle stands", async () => {
    const { bag, compact, oracle } = await rig({});
    expect(await refusalOf(() => compact({ bagUrl: BAG }, {} as never))).toBe(COMPACT_SEALED);
    expect(oracle()).toBe(bag.url);
  });

  test("C3 — a veil entry refuses bag-compact-sealed", async () => {
    const { compact } = await rig({ "face-reach": "vessel-only" });
    expect(await refusalOf(() => compact({ bagUrl: BAG }, {} as never))).toBe(COMPACT_SEALED);
  });

  test("C4 — a bag no catalog entry names refuses bag-compact-uncatalogued", async () => {
    const { compact } = await rig(null);
    expect(await refusalOf(() => compact({ bagUrl: BAG }, {} as never))).toBe(COMPACT_UNCATALOGUED);
  });
});
