/**
 * A CARRIER'S REREAD READS ITS OWN ENTRIES, never the whole tree. The vessel's projection tree holds every bag's entries in
 * one directory, and a flush rereads one carrier at a time (an observation, a capture's second weighing, a dropped
 * carrier's homes): a whole listing per carrier scales carriers x entries, and spun a core for an hour at boot.
 *
 *   C1  a reread at one path lists nothing, and still answers a sibling's newer word there
 *   C2  observations across many carriers list nothing
 *   C3  a carrier-wide reread over an unchanged directory lists nothing, and finds a sibling's entry at a new path once
 *       the directory moved
 *   C4  this instance's own landings and removals keep the index true without a listing
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SyncedTree, contentHash, syncedTreeKey } from "../src/synced-tree.js";

const listings = vi.hoisted(() => ({ dir: "", count: 0 }));
vi.mock("fs", async (original) => {
  const fs = await original<typeof import("fs")>();
  return { ...fs, readdirSync: ((path: unknown, ...args: unknown[]) => {
    if (listings.dir !== "" && path === listings.dir) listings.count++;
    return (fs.readdirSync as (...args: unknown[]) => unknown)(path, ...args);
  }) as typeof fs.readdirSync };
});

const N = 200;
let root = "";
afterEach(() => { listings.dir = ""; listings.count = 0; if (root) rmSync(root, { recursive: true, force: true }); });

function stand() {
  root = mkdtempSync(join(tmpdir(), "synced-own-carrier-"));
  const dir = join(root, "tree");
  const seed = new SyncedTree(dir);
  const keys = Array.from({ length: N }, (_, i) => syncedTreeKey("bag", `lar:///ha.ka.ba/probe/c${i}`));
  const file = (i: number) => join(root, `mirror/c${i}.md`);
  keys.forEach((k, i) => seed.set(k, file(i), contentHash(`body ${i}`)));
  return { dir, keys, file };
}

describe("a carrier's reread reads its own entries", () => {
  test("C1 a reread at one path lists nothing, and still answers a sibling's newer word there", () => {
    const { dir, keys, file } = stand();
    const mine = new SyncedTree(dir), sibling = new SyncedTree(dir);
    sibling.set(keys[7]!, file(7), contentHash("sibling's word"));
    listings.dir = dir;
    for (let i = 0; i < N; i++) mine.reread(keys[i]!, file(i));
    expect(listings.count).toBe(0);
    expect(mine.baseAt(keys[7]!, file(7))?.disk).toBe(contentHash("sibling's word"));
    sibling.deleteAt(keys[8]!, file(8));
    mine.reread(keys[8]!, file(8));
    expect(mine.baseAt(keys[8]!, file(8))).toBeNull();
  });

  test("C2 observations across many carriers list nothing", () => {
    const { dir, keys, file } = stand();
    const mine = new SyncedTree(dir);
    listings.dir = dir;
    for (let i = 0; i < N; i++) mine.observe(keys[i]!, file(i), contentHash(`body ${i}`));
    for (let i = 0; i < N; i++) mine.observe(keys[i]!, file(i), contentHash(`moved ${i}`));
    expect(listings.count).toBe(0);
    expect(new SyncedTree(dir).baseAt(keys[3]!, file(3))?.observed).toBe(contentHash("moved 3"));
  });

  test("C3 a carrier-wide reread over an unchanged directory lists nothing, and finds a sibling's new path once it moved", () => {
    const { dir, keys, file } = stand();
    const mine = new SyncedTree(dir), sibling = new SyncedTree(dir);
    listings.dir = dir;
    for (let i = 0; i < N; i++) mine.reread(keys[i]!);
    expect(listings.count).toBe(0);
    const holding = join(root, "holding/c5.md");
    sibling.set(keys[5]!, holding, contentHash("held"));
    for (let i = 0; i < N; i++) mine.reread(keys[i]!);
    // ONE listing answers the directory's move for every carrier after it.
    expect(listings.count).toBe(1);
    expect(mine.bases(keys[5]!).map((b) => b.path).sort()).toEqual([file(5), holding].sort());
  });

  test("C4 this instance's own landings and removals keep the index true without a listing", () => {
    const { dir, keys, file } = stand();
    const mine = new SyncedTree(dir);
    listings.dir = dir;
    const holding = join(root, "holding/c9.md");
    mine.set(keys[9]!, holding, contentHash("held"));
    mine.deleteAt(keys[10]!, file(10));
    for (let i = 0; i < N; i++) mine.reread(keys[i]!);
    expect(listings.count).toBe(0);
    expect(mine.bases(keys[9]!)).toHaveLength(2);
    expect(mine.bases(keys[10]!)).toHaveLength(0);
  });
});
