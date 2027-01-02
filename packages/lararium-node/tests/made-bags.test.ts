/** A bag that cannot open says so at once, so no wiki waits behind it (`made-bags.ts`). */
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { writeFaceLabel } from "../src/face-labels.js";
import { bagMarksForPour, dropFormerBagMarks, madeBagOpens, standMadeBags } from "../src/made-bags.js";

const NOW = "1b1b1b1b-0000-4000-8000-000000000001", BEFORE = "2c2c2c2c-0000-4000-8000-000000000002", BEN = "3d3d3d3d-0000-4000-8000-000000000003";
const A = `id-${"a".repeat(26)}`, B = `id-${"b".repeat(26)}`, W = `id-${"c".repeat(26)}`, bag = (id: string): string => `lar:///ha.ka.ba/bags/${id}`;
let root: string, stop: (() => Promise<void>) | undefined;
const marks = (relation: string, held: unknown): void => { const at = join(root, "config", "bag-marks", `${relation}.json`); mkdirSync(dirname(at), { recursive: true }); writeFileSync(at, typeof held === "string" ? held : JSON.stringify({ schema: "lar-bag-marks", relation, ...held as object })); };

/** One document a test holds by hand: its tiddlers, and the change it tells. */
const held = (tiddlers: Record<string, unknown>) => { const listeners = new Set<() => void>(); return { doc: () => ({ tiddlers }), on: (_: string, f: () => void) => { listeners.add(f); }, off: (_: string, f: () => void) => { listeners.delete(f); }, change: () => { for (const f of [...listeners]) f(); } }; };
const entry = (title: string, url: string) => ({ tiddler: { title, text: url }, meta: {} });
const stand = (catalog: ReturnType<typeof held> | null, documents: Record<string, unknown> = {}) => {
  const beside = vi.fn(), personal = held({});
  const made = standMadeBags({
    recipe: { wikiSlug: "daemon" }, handles: new Map([["lar:///ha.ka.ba/wikis/daemon/personal", personal]]), faceCatalogUrl: "automerge:catalog", composite: { standBeside: beside },
    repo: { find: async (url: string) => { const one = url === "automerge:catalog" ? catalog : documents[url]; if (!one) throw new Error("nobody holds it"); return one; } },
  } as never, [{ bagId: `lar:///ha.ka.ba/bags/daemon-${NOW}`, mirrorRoot: join(root, "faces", "ana", "bags", "daemon"), scope: "daemon-canon" }], () => () => {});
  stop = made?.close;
  return beside;
};
beforeEach(() => { root = mkdtempSync(join(tmpdir(), "made-bags-")); });
afterEach(async () => { await stop?.(); stop = undefined; rmSync(root, { recursive: true, force: true }); });

test("a bag whose document nobody holds answers false, and the bag beside it opens", async () => {
  const beside = stand(held({ [bag(A)]: entry(bag(A), "automerge:lost"), [bag(B)]: entry(bag(B), "automerge:here") }), { "automerge:here": held({}) });
  expect(await Promise.all([madeBagOpens(bag(A), "pantry"), madeBagOpens(bag(B), "larder")])).toEqual([false, true]);
  expect(beside.mock.calls.map(([id]) => id)).toEqual([bag(B)]);
});

test("torn marks, a bag some wiki took for its canon, and a catalog that never opens each answer false", async () => {
  marks(NOW, "{ torn"); stand(held({ [bag(A)]: entry(bag(A), "automerge:here") }), { "automerge:here": held({}) });
  expect(await madeBagOpens(bag(A), "pantry")).toBe(false);
  await stop?.(); rmSync(join(root, "config"), { recursive: true });
  const recipe = `lar:///ha.ka.ba/bags/catalog/recipes/${A}`;
  stand(held({ [bag(A)]: entry(bag(A), "automerge:here"), [recipe]: entry(recipe, "") }), { "automerge:here": held({}) });
  expect(await madeBagOpens(bag(A), "pantry")).toBe(false);
  await stop?.();
  stand(null);
  expect(await madeBagOpens(bag(A), "pantry")).toBe(false);
});

test("a bag the catalog does not name yet waits for its entry, and a closing island ends the wait", async () => {
  const tiddlers: Record<string, unknown> = {}, catalog = held(tiddlers);
  stand(catalog, { "automerge:here": held({}) });
  const comes = madeBagOpens(bag(A), "pantry"), never = madeBagOpens(bag(B), "larder");
  tiddlers[bag(A)] = entry(bag(A), "automerge:here"); catalog.change();
  expect(await comes).toBe(true);
  await stop?.();
  expect(await never).toBe(false);
  expect(await madeBagOpens(bag(A), "pantry"), "nobody answers after the close").toBe(false);
});

test("a new card takes up what the former card of the same pet name marked, and nobody else's", () => {
  for (const [handleIndex, relation, petname] of [[0, NOW, "ana"], [1, BEFORE, "ana"], [2, BEN, "ben"]] as const) writeFaceLabel({ relation, petname, handleIndex }, root);
  marks(BEFORE, { bags: [{ id: A, word: "pantry" }], reads: { [W]: [A] } }); marks(BEN, { bags: [{ id: B, word: "larder" }], reads: {} });
  const ana = { folder: "ana", petname: "ana", relation: NOW }, back = bagMarksForPour(root, ana);
  expect(back).toEqual({ bags: [{ id: A, word: "pantry" }], reads: { [W]: [A] }, former: [BEFORE] });
  dropFormerBagMarks(root, back!.former);
  expect(existsSync(join(root, "config", "bag-marks", `${BEFORE}.json`))).toBe(false);
  expect(readFileSync(join(root, "config", "bag-marks", `${BEN}.json`), "utf8")).toContain(B);
  marks(BEFORE, "{ torn");
  expect(bagMarksForPour(root, ana), "a torn mark begins nothing").toBeNull();
});

test("where two devices made one bag apart, the island leaves its own document for the one the catalog settles on", async () => {
  const tiddlers: Record<string, unknown> = { [bag(A)]: entry(bag(A), "automerge:mine") }, catalog = held(tiddlers);
  const beside = stand(catalog, { "automerge:mine": held({}), "automerge:both": held({}) });
  expect(await madeBagOpens(bag(A), "pantry")).toBe(true);
  tiddlers[bag(A)] = entry(bag(A), "automerge:both"); catalog.change();
  expect(await madeBagOpens(bag(A), "pantry")).toBe(true);
  expect(beside.mock.calls.map(([id, store]) => [id, store !== null])).toEqual([[bag(A), true], [bag(A), false], [bag(A), true]]);
  expect(beside.mock.calls[2]![1]).not.toBe(beside.mock.calls[0]![1]);
});

test("a bag beside the view that a wiki takes as a layer answers as that layer, and stands beside no more", async () => {
  const handle = await openRepo({ backend: new MemoryBackend() }).create<LarDoc>(emptyLarDoc()), view = new CompositeStore(), store = new AutomergeDocStore(handle, bag(A));
  view.standBeside(bag(A), store);
  expect([view.isBeside(bag(A)), view.hasBag(bag(A)), view.writableStoreForBag(bag(A)) === store]).toEqual([true, false, true]);
  view.addLayer({ bagId: bag(A), store, writable: true });
  expect([view.isBeside(bag(A)), view.hasBag(bag(A)), view.writableStoreForBag(bag(A)) === store]).toEqual([false, true, true]);
});
