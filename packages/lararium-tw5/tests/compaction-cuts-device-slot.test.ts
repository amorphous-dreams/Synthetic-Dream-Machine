/**
 * compaction-cuts-device-slot — A DAEMON DEVICE SLOT COMPACTS THROUGH ITS OWN NAMING IN THE VESSEL STATE.
 *
 * The daemon wiki's device slots (`wikis/daemon/<kind>`) take their document's name in the vessel state, under the face that
 * owns the slot, never in the catalog. `bag-compact` cuts such a slot the way the slot resolver mints one, named before its
 * first byte: a one-change base of the live records (`cutCompactBase`: every body a scalar, tombstones kept), its id minted,
 * the vessel's map told, the vessel state renamed, and only then the bytes imported.
 *
 *   D1  a working slot compacts: the state names the cut, the vessel heard its id before the state named it and before any byte
 *       stood, every record reads the same, a tombstone survives, the cut holds one change at a scalar's ops, and the daemon
 *       wiki hears the reboot alert
 *   D2  no slot port (no seated face's vessel state) refuses `bag-compact-slot-unnamed`, and nothing is announced
 *   D3  a slot the state names no document for refuses `bag-compact-slot-unnamed`
 *   D4  a repo that mints no id named ahead refuses `bag-compact-mint-unnamed` before anything moves
 *   D5  an import that fails names the earlier document again
 */
import { describe, expect, test } from "vitest";
import { createRequire } from "node:module";
import type { AutomergeUrl, Repo as RepoType } from "@lararium/mesh/automerge";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { plainRecordOrNull, ownEntry } from "@lararium/mesh/stored-value";
import { readsAsFreshBase } from "@lararium/mesh/sealed-doc-store";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { mintVesselDocumentId } from "@lararium/mesh/secret-home";
import { isVerbRefusal } from "@lararium/mesh/verb-refusal";
import { makeCompactBagReactor, type CompactSlotPort } from "../src/compaction-handlers.js";
import { COMPACT_MINT_UNNAMED, COMPACT_SLOT_UNNAMED } from "../src/compact-pass.js";
import type { CatalogAccessor } from "../src/catalog-accessor.js";

const meshRequire = createRequire(import.meta.resolve("@lararium/mesh"));
// The engine reaches through the mesh's own dependency, so its shape rides here narrow: only the calls this test makes.
const A = meshRequire("@automerge/automerge") as {
  ImmutableString: new (value: string) => unknown;
  splice(doc: never, path: (string | number)[], index: number, del: number, insert: string): void;
  save(doc: unknown): Uint8Array;
  load(bytes: Uint8Array): unknown;
  stats(doc: unknown): { numOps: number };
  getAllChanges(doc: unknown): unknown[];
};
const Repo = meshRequire("@automerge/automerge-repo").Repo as new (options: { network: unknown[] }) => RepoType;
const SLOT = wikiSlotUri("daemon", "working");

const MINTED = mintVesselDocumentId();
/** The repo with one member replaced, every other method bound to the repo itself. */
const withMember = (r: RepoType, key: string, value: unknown): RepoType => new Proxy(r, {
  get: (t, k) => { if (k === key) return value; const v = Reflect.get(t, k, t); return typeof v === "function" ? v.bind(t) : v; },
});
const noCatalog = {
  handle: async () => { throw new Error("the slot road never reads the catalog"); },
  urlOf: async () => null,
  recordOf: async () => null,
} as unknown as CatalogAccessor;

async function rig(opts: { named?: boolean; port?: boolean; repo?: (r: RepoType) => RepoType } = {}) {
  const base = new Repo({ network: [] });
  const repo = opts.repo ? opts.repo(base) : base;
  const slotDoc = base.create<LarDoc>(emptyLarDoc());
  // A stream grown by appends: its history holds one op per character ever written. A second record stands deleted.
  slotDoc.change((d) => {
    (d.tiddlers as Record<string, unknown>)["stream"] = { tiddler: { title: new A.ImmutableString("stream"), text: "" } };
    (d.tiddlers as Record<string, unknown>)["gone"] = { tiddler: { title: new A.ImmutableString("gone") }, meta: { deleted: true } };
  });
  for (let i = 0; i < 40; i++) slotDoc.change((d) => {
    const t = (d.tiddlers as unknown as Record<string, { tiddler: Record<string, unknown> }>)["stream"]!.tiddler;
    A.splice(d as never, ["tiddlers", "stream", "tiddler", "text"], (t["text"] as string).length, 0, "line ".padEnd(200, "w"));
  });
  const state = new Map<string, Record<string, string>>();
  if (opts.named !== false) state.set("working", { text: slotDoc.url });
  const told: string[] = [];
  const has = (id: string): boolean => (base.handles as Record<string, unknown>)[id] !== undefined;
  const port: CompactSlotPort = {
    slotOf: (bagUrl) => bagUrl !== SLOT ? null : {
      wikiSlug: "daemon",
      named: async () => state.get("working")?.text ?? null,
      mintId: () => MINTED,
      announce: (id) => { told.push(`announce ${id} bytes=${has(id)}`); },
      rename: async (url, prev) => { told.push(`rename ${url} bytes=${has(url.replace(/^automerge:/, ""))}`); state.set("working", { text: url, "cut-from": prev }); },
    },
  };
  const posts: { wikiSlug?: string }[] = [];
  const compact = makeCompactBagReactor({ repo, catalog: noCatalog, post: (m) => { posts.push(m as { wikiSlug?: string }); }, ...(opts.port === false ? {} : { slots: port }) });
  return { base, slotDoc, compact, state, told, posts };
}

const refusalOf = async (run: () => Promise<unknown>): Promise<string> => {
  try { await run(); } catch (e) { return isVerbRefusal(e) ? (e as { reason: string }).reason : `not a refusal: ${String(e)}`; }
  return "no refusal";
};

describe("a daemon device slot compacts through its own naming in the vessel state", () => {
  test("D1 — the working slot cuts, named before its first byte, at a scalar's ops", async () => {
    const { base, slotDoc, compact, state, told, posts } = await rig();
    const before = A.stats(A.load(A.save(slotDoc.doc()!))).numOps;
    const out = await compact({ bagUrl: SLOT }, {} as never) as { newDocUrl: string; oldDocUrl: string; tiddlerCount: number; tombstoneCount: number; road: string };
    expect(out.road).toBe("device-slot");
    expect(out.oldDocUrl).toBe(slotDoc.url);
    expect(state.get("working")).toEqual({ text: out.newDocUrl, "cut-from": slotDoc.url });
    // The vessel heard the id first, then the state named it, and no byte stood at either moment.
    expect(told).toEqual([`announce ${MINTED} bytes=false`, `rename ${out.newDocUrl} bytes=false`]);
    expect([out.tiddlerCount, out.tombstoneCount]).toEqual([1, 1]);
    const cut = await base.find<LarDoc>(out.newDocUrl as AutomergeUrl);
    await cut.whenReady();
    const text = (doc: LarDoc, t: string) => plainRecordOrNull(ownEntry(doc.tiddlers, t))?.tiddler["text"];
    expect(text(cut.doc()!, "stream")).toBe(text(slotDoc.doc()!, "stream"));
    expect(plainRecordOrNull(ownEntry(cut.doc()!.tiddlers, "gone"))?.meta?.["deleted"]).toBe(true);
    const bytes = A.save(cut.doc()!);
    expect(readsAsFreshBase(bytes)).toBe(true);
    expect(before).toBeGreaterThan(40 * 200);
    expect(A.stats(A.load(bytes)).numOps).toBeLessThan(50);
    expect(posts.map((p) => p.wikiSlug)).toEqual(["daemon"]);
  });

  test("D2 — no seated face's vessel state refuses bag-compact-slot-unnamed", async () => {
    const { compact, told } = await rig({ port: false });
    expect(await refusalOf(() => compact({ bagUrl: SLOT }, {} as never))).toBe(COMPACT_SLOT_UNNAMED);
    expect(told).toEqual([]);
  });

  test("D3 — a slot the state names no document for refuses bag-compact-slot-unnamed", async () => {
    const { compact, told } = await rig({ named: false });
    expect(await refusalOf(() => compact({ bagUrl: SLOT }, {} as never))).toBe(COMPACT_SLOT_UNNAMED);
    expect(told).toEqual([]);
  });

  test("D4 — a repo that mints no id named ahead refuses bag-compact-mint-unnamed, and nothing moves", async () => {
    const { compact, told, state, slotDoc } = await rig({ repo: (r) => withMember(r, "import", undefined) });
    expect(await refusalOf(() => compact({ bagUrl: SLOT }, {} as never))).toBe(COMPACT_MINT_UNNAMED);
    expect(told).toEqual([]);
    expect(state.get("working")?.text).toBe(slotDoc.url);
  });

  test("D5 — an import that fails names the earlier document again", async () => {
    const { compact, state, slotDoc } = await rig({ repo: (r) => withMember(r, "import", () => { throw new Error("import-broke"); }) });
    await expect(compact({ bagUrl: SLOT }, {} as never)).rejects.toThrow("import-broke");
    expect(state.get("working")?.text).toBe(slotDoc.url);
  });
});
