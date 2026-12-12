import { afterEach, describe, expect, test, vi } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { TW5Engine, CarrierFile } from "@lararium/tw5";
import { carrierHash } from "@lararium/mesh/crypto";
import { LarDiskProjector } from "../src/disk-projector.js";
import { SyncedTree, syncedTreeKey } from "../src/synced-tree.js";

const fault = vi.hoisted(() => ({ read: "", write: "" }));
vi.mock("fs", async (original) => {
  const fs = await original<typeof import("fs")>();
  return { ...fs, readFileSync: ((path: unknown, ...args: unknown[]) => {
    if (path === fault.read) throw new Error("unread bytes");
    return (fs.readFileSync as (...args: unknown[]) => unknown)(path, ...args);
  }) as typeof fs.readFileSync };
});
vi.mock("../src/fs-atomic.js", async (original) => {
  const fs = await original<typeof import("../src/fs-atomic.js")>();
  return { ...fs, atomicWriteFileSync: (...args: Parameters<typeof fs.atomicWriteFileSync>) => {
    if (args[0] === fault.write) throw new Error("write refused");
    return fs.atomicWriteFileSync(...args);
  } };
});

const URI = "lar:///ha.ka.ba/probe/observation", BAG = "work";
let root = "";
let projector: LarDiskProjector | undefined;
afterEach(async () => {
  fault.read = fault.write = "";
  await projector?.stop();
  projector = undefined;
  if (root) rmSync(root, { recursive: true, force: true });
});

async function stand() {
  root = mkdtempSync(join(tmpdir(), "projector-observed-"));
  const dir = join(root, "tree"), file = join(root, "mirror/ha.ka.ba/probe/observation.md");
  const tree = new SyncedTree(dir), key = syncedTreeKey(BAG, URI);
  let render: CarrierFile = { ext: ".md", body: "agreed body", metaBody: "title: observation\n", encoding: "utf8" };
  const engine = { $tw: { wiki: {
    getTiddler: (title: string) => title === URI ? { fields: { title, "$origin-bag": BAG } } : undefined,
    allTitles: () => [URI], addEventListener: () => {}, removeEventListener: () => {},
  } } } as unknown as TW5Engine;
  const boot = (state: SyncedTree) => {
    projector = new LarDiskProjector({
      mirrors: [{ bagId: BAG, mirrorRoot: join(root, "mirror") }], syncedTree: state,
      documentOf: () => "doc-one",
      carrierFileFn: async () => render,
      capture: async () => ({ kind: "refused", why: "keep the hand's words" }),
    });
    projector.start(engine);
    return projector;
  };
  const p = boot(tree);
  await p.idle();
  return { p, tree, key, file, dir, boot, setRender: (r: CarrierFile) => { render = r; }, hash: () => carrierHash(render.body, render.metaBody) };
}

describe("projector records the last whole carrier it read or wrote", () => {
  test("a write and byte skip record observation; refused body/sidecar capture changes only observation, across remount", async () => {
    const s = await stand();
    const agreed = s.hash();
    expect(s.tree.baseAt(s.key, s.file)?.observed).toBe(agreed);
    await s.p.sense([URI]);
    expect(new SyncedTree(s.dir).baseAt(s.key, s.file)?.observed).toBe(agreed);
    writeFileSync(s.file, "a hand's body");
    writeFileSync(s.file + ".meta", "title: a hand's metadata\n");
    await s.p.sense([URI]);
    const observed = carrierHash("a hand's body", "title: a hand's metadata\n");
    expect(s.tree.baseAt(s.key, s.file)).toMatchObject({ disk: agreed, records: agreed, observed });
    await s.p.stop();
    rmSync(s.file);
    const again = new SyncedTree(s.dir), p = s.boot(again);
    await p.idle();
    expect(p.pendingRemovals()).toHaveLength(1);
    expect(again.baseAt(s.key, s.file)).toMatchObject({ disk: agreed, observed });
    expect(p.pendingRemovals()[0]).toMatchObject({ bagId: BAG, uri: URI, path: s.file, base: { disk: agreed, records: agreed, observed } });
  });

  test("a pending entry reads a sibling's live evidence and names a retired or legacy base without inventing observation", async () => {
    const s = await stand(), agreed = s.hash();
    rmSync(s.file);
    await s.p.sense([URI]);
    expect(s.p.pendingRemovals()[0]).toMatchObject({ base: { disk: agreed, observed: agreed } });

    const sibling = new SyncedTree(s.dir), edited = carrierHash("last bytes a sibling read");
    sibling.observe(s.key, s.file, edited);
    expect(s.p.pendingRemovals()[0]).toMatchObject({ base: { disk: agreed, observed: edited } });
    sibling.set(s.key, s.file, agreed);
    expect(s.p.pendingRemovals()[0]).toHaveProperty("base", { path: s.file, disk: agreed, records: agreed });
    sibling.deleteAt(s.key, s.file);
    expect(s.p.pendingRemovals()[0]).toHaveProperty("base", null);
    sibling.set(s.key, s.file, agreed, agreed, "another-document", undefined, edited);
    expect(s.p.pendingRemovals()[0]).toHaveProperty("base", null);
  });

  test("a failed read never records the unread bytes; a failed write never records the proposed render", async () => {
    const s = await stand(), agreed = s.hash();
    writeFileSync(s.file, "unread hand's body");
    fault.read = s.file;
    await s.p.sense([URI]);
    expect(s.tree.baseAt(s.key, s.file)).toMatchObject({ disk: agreed, observed: agreed });
    fault.read = "";
    writeFileSync(s.file, "agreed body");
    s.setRender({ ext: ".md", body: "a new render", metaBody: "title: observation\n", encoding: "utf8" });
    fault.write = s.file;
    await s.p.sense([URI]);
    expect(s.tree.baseAt(s.key, s.file)).toMatchObject({ disk: agreed, records: agreed, observed: agreed });
    expect(new SyncedTree(s.dir).baseAt(s.key, s.file)?.observed).not.toBe(s.hash());
  });
});
