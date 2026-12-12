import { afterEach, describe, expect, test } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { TW5Engine } from "@lararium/tw5";
import { MemoryTiddlerStore } from "../../lararium-tw5/src/memory-store.js";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { carrierHash } from "@lararium/mesh/crypto";
import { LarDiskProjector } from "../src/disk-projector.js";
import { SyncedTree, syncedTreeKey } from "../src/synced-tree.js";
import { answerShore, shoreHandCode } from "../src/shore-verb.js";
import { guardedRemoveInOwnLayer, UNREAD_LAYER } from "../src/shore-remove-door.js";
import type { LarDiskProjectorOptions } from "../src/disk-projector/options.js";

const BAG = "work", URI = "lar:///ha.ka.ba/probe/settlement";
let root = "", projector: LarDiskProjector | undefined;
afterEach(async () => {
  await projector?.stop();
  projector = undefined;
  if (root) rmSync(root, { recursive: true, force: true });
});

async function stand(count = 1, removeCarrierGuarded?: LarDiskProjectorOptions["removeCarrierGuarded"]) {
  root = mkdtempSync(join(tmpdir(), "shore-evidence-"));
  const dir = join(root, "tree"), tree = new SyncedTree(dir);
  const uris = Array.from({ length: count }, (_, n) => count === 1 ? URI : `${URI}-${n.toString().padStart(2, "0")}`);
  let lower: readonly string[] | null = [];
  let onLower = () => {};
  const engine = { $tw: { wiki: {
    getTiddler: (title: string) => uris.includes(title) ? { fields: { title, "$origin-bag": BAG } } : undefined,
    allTitles: () => uris, addEventListener: () => {}, removeEventListener: () => {},
  } } } as unknown as TW5Engine;
  const boot = (state: SyncedTree) => {
    projector = new LarDiskProjector({
      mirrors: [{ bagId: BAG, mirrorRoot: join(root, "mirror") }], syncedTree: state,
      carrierFileFn: async () => ({ ext: ".md", body: "agreed", encoding: "utf8" }),
      capture: async () => ({ kind: "refused", why: "keep the hand's words" }),
      layersBeneath: async () => { onLower(); return lower; },
      ...(removeCarrierGuarded ? { removeCarrierGuarded } : {}),
    });
    projector.start(engine);
    return projector;
  };
  const p = boot(tree);
  await p.idle();
  const file = (uri = uris[0]!) => join(root, "mirror", `${uri.slice("lar:///".length)}.md`);
  return { p, tree, dir, uris, boot, file, key: (uri = uris[0]!) => syncedTreeKey(BAG, uri),
    lower: (value: readonly string[] | null) => { lower = value; },
    onLower: (fn: () => void) => { onLower = fn; },
  };
}

const first = (a: Record<string, unknown>) => (a["pending"] as Array<Record<string, unknown>>)[0]!;

describe("the census carries evidence without guessing a vanished file's intent", () => {
  test("the real island path requires testimony and guards the preview before plain family removal", async () => {
    const origin = { kind: "lares-verb" as const, requestId: "island-settlement" };
    const own = new MemoryTiddlerStore(BAG), composite = new CompositeStore();
    composite.addLayer({ bagId: BAG, store: own, writable: true });
    await own.put({ tiddler: { title: URI, text: "agreed" } }, origin);
    const s = await stand(1, guardedRemoveInOwnLayer(composite, origin));
    rmSync(s.file());
    const entry = first(await answerShore(s.p, { op: "list" }));
    expect(await answerShore(s.p, { op: "settle-removal", bag: BAG, entry })).toMatchObject({ ok: false, refusal: "deletion-unobserved" });
    expect(await own.get(URI)).not.toBeNull();
    s.tree.observe(s.key(), s.file(), carrierHash("changed after preview"));
    expect(await answerShore(s.p, { op: "settle-removal", bag: BAG, entry, unobserved: true })).toMatchObject({ ok: false, refusal: "settlement-evidence-moved" });
    expect(await own.get(URI)).not.toBeNull();
    s.tree.observe(s.key(), s.file(), carrierHash("agreed"));
    expect(await answerShore(s.p, { op: "settle-removal", bag: BAG, entry, unobserved: true })).toMatchObject({ ok: true, status: "applied" });
    expect(await own.get(URI)).toBeNull();
    expect(own.listTombstoned()).toEqual([]);
    expect(s.p.pendingRemovals()).toEqual([]);
  });
  test("settlement applies only through a guarded door and the hand gate", async () => {
    const s = await stand();
    rmSync(s.file());
    const entry = first(await answerShore(s.p, { op: "list" }));
    expect(shoreHandCode("shore", { op: "settle-removal" })).not.toBeNull();
    expect(await answerShore(s.p, { op: "settle-removal", bag: BAG, entry, unobserved: true }, "seat")).toMatchObject({ ok: false, refusal: "hand-act-only" });
    expect(await answerShore(s.p, { op: "settle-removal", bag: BAG, entry, unobserved: true })).toMatchObject({ ok: false, refusal: "settlement-guard-unavailable" });
    expect(s.p.pendingRemovals()).toHaveLength(1);
  });
  test("base and refused observation survive recovery; only explicit restore brings the file back", async () => {
    const s = await stand(), agreed = carrierHash("agreed"), edited = carrierHash("edited");
    writeFileSync(s.file(), "edited");
    await s.p.sense([URI]);
    rmSync(s.file());
    await s.p.stop();
    const p = s.boot(new SyncedTree(s.dir));
    await p.idle();
    expect(p.pendingRemovals()[0]).toMatchObject({ bagId: BAG, uri: URI, path: s.file(), base: { disk: agreed, observed: edited } });
    const listed = await answerShore(p, { op: "list" });
    expect(first(listed)).toMatchObject({ settlement: { action: "pending", reason: "disk-changed" } });
    expect(await answerShore(p, { op: "restore", uris: [URI] })).toMatchObject({ ok: true, done: [URI] });
    expect(p.pendingRemovals()).toEqual([]);
  });

  test("a matching last observation cannot prove an unwatched interval; legacy and absent bases stay unknown", async () => {
    const s = await stand();
    rmSync(s.file());
    let listed = await answerShore(s.p, { op: "list" });
    expect(first(listed)).toMatchObject({ settlement: { action: "pending", reason: "deletion-unobserved" } });
    s.tree.set(s.key(), s.file(), carrierHash("agreed"));
    listed = await answerShore(s.p, { op: "list" });
    expect(first(listed)).toMatchObject({ settlement: { action: "pending", reason: "observation-unread" } });
    s.tree.deleteAt(s.key(), s.file());
    // A later page performs no reconcile that could create a fresh base at this path.
    listed = await answerShore(s.p, { op: "list", after: JSON.stringify(["a", ""]) });
    expect(first(listed)).toMatchObject({ base: null, settlement: { action: "pending", reason: "base-unread" } });
  });

  test("lower holders, unmounted bags, and failed lower reads all stay pending by name", async () => {
    const s = await stand();
    rmSync(s.file());
    s.lower(["canon"]);
    expect(first(await answerShore(s.p, { op: "list" }))).toMatchObject({ beneath: ["canon"], settlement: { action: "pending", reason: "lower-holder" } });
    s.lower([UNREAD_LAYER]);
    expect(first(await answerShore(s.p, { op: "list" }))).toMatchObject({ settlement: { action: "pending", reason: "lower-unread" } });
    s.lower(null);
    expect(first(await answerShore(s.p, { op: "list" }))).toMatchObject({ settlement: { action: "pending", reason: "lower-unread" } });
    s.onLower(() => { throw new Error("lower read refused"); });
    expect(first(await answerShore(s.p, { op: "list" }))).toMatchObject({ settlement: { action: "pending", reason: "lower-unread" } });
  });

  test("all pages bind base, observation, and lower facts, even when membership and counts hold", async () => {
    const s = await stand(35);
    for (const uri of s.uris) rmSync(s.file(uri));
    const a = await answerShore(s.p, { op: "list" });
    const b = await answerShore(s.p, { op: "list", after: a["next"] });
    expect(a["mark"]).toBe(b["mark"]);
    expect((b["pending"] as unknown[])).toHaveLength(3);
    // Change a tiddler on the first page while asking for the last page.
    const sibling = new SyncedTree(s.dir);
    sibling.observe(s.key(s.uris[0]), s.file(s.uris[0]), carrierHash("changed"));
    const moved = await answerShore(s.p, { op: "list", after: a["next"] });
    expect(moved["pendingCount"]).toBe(35);
    expect(moved["mark"]).not.toBe(a["mark"]);
    s.lower(["canon"]);
    const lowerMoved = await answerShore(s.p, { op: "list", after: a["next"] });
    expect(lowerMoved["mark"]).not.toBe(moved["mark"]);
  });

  test("evidence moved during the async lower read refuses the census", async () => {
    const s = await stand();
    rmSync(s.file());
    s.onLower(() => { s.tree.observe(s.key(), s.file(), carrierHash("new observation")); });
    expect(await answerShore(s.p, { op: "list" })).toMatchObject({ ok: false, refusal: "shore-list-moved" });
    s.onLower(() => { s.tree.deleteAt(s.key(), s.file()); });
    expect(await answerShore(s.p, { op: "list" })).toMatchObject({ ok: false, refusal: "shore-list-moved" });
  });
});
