/**
 * a-save-beside-the-house-stays — a hand saves a file in the very moment the house writes it. The house reads the file once more before its
 * rename, and a save can still fall between that reading and the rename, or between the body and its `.meta`. Either way the hand's
 * words stand on the disk afterwards, and the house owes the page another look.
 */
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { durableSyncIo } from "../src/fs-atomic.js";
import { SyncedTree } from "../src/synced-tree.js";
import { LarDiskProjector } from "./view-projector.js";

const BAG = "a-bag", URI = "lar:///a.b.c/shore", HOUSE = "# The shore\n\nthe house's words\n", HAND = "# The shore\n\na hand's words\n";
const rename = durableSyncIo.renameSync;
let root = "", folder = "", file = "";
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "lar-beside-"));
  folder = join(root, BAG, "a.b.c");
  file = join(folder, "shore.md");
  mkdirSync(folder, { recursive: true });
});
afterEach(() => { durableSyncIo.renameSync = rename; rmSync(root, { recursive: true, force: true }); });

/** Draw the page once in its first words, then in newer ones while `at` runs inside the renames; answers what the house owes another look. */
async function draw(at: (target: string, swap: () => void) => void): Promise<string[]> {
  const owed: string[] = [];
  let words = "# The shore\n\nthe first words\n", caption = "first";
  const projector = new LarDiskProjector({
    mirrors: [{ bagId: BAG, mirrorRoot: join(root, BAG) }], syncedTree: new SyncedTree(join(root, "tree.json")),
    carrierFileFn: async () => ({ ext: ".md", body: words, metaBody: `title: shore\ncaption: ${caption}\ntype: text/x-markdown` }),
  } as never);
  const own = projector as unknown as { flush(bag: string, uri: string): Promise<void>; gate: unknown };
  own.gate = { mark: (uri: string) => { owed.push(uri); } };
  await own.flush(BAG, URI);
  expect(readFileSync(file, "utf8")).toBe(words);
  [words, caption] = [HOUSE, "second"];
  owed.length = 0;
  durableSyncIo.renameSync = ((from: string, to: string) => { at(to, () => { rename(from, to); }); }) as typeof rename;
  await own.flush(BAG, URI);
  durableSyncIo.renameSync = rename;
  return owed;
}
const strays = (): string[] => readdirSync(folder).filter((name) => name !== "shore.md" && name !== "shore.md.meta");

test("a save that falls between the last reading and the rename stands afterwards", async () => {
  let saved = false;
  const owed = await draw((target, swap) => {
    if (target === file && !saved) { saved = true; writeFileSync(file, HAND); }
    swap();
  });
  expect(saved).toBe(true);
  expect(readFileSync(file, "utf8")).toBe(HAND);
  expect(owed).toEqual([URI]);
  expect(strays()).toEqual([]);
});

test("a save that falls between the body and its .meta asks for another look", async () => {
  const owed = await draw((target, swap) => { if (target === `${file}.meta`) writeFileSync(file, HAND); swap(); });
  expect(readFileSync(file, "utf8")).toBe(HAND);
  expect(owed).toEqual([URI]);
});

test("a .meta saved in that same moment stands afterwards", async () => {
  let saved = false;
  const owed = await draw((target, swap) => {
    if (target === `${file}.meta` && !saved) { saved = true; writeFileSync(target, "title: shore\ncaption: by hand"); }
    swap();
  });
  expect(saved).toBe(true);
  expect(readFileSync(`${file}.meta`, "utf8")).toContain("by hand");
  expect(owed).toEqual([URI]);
});

test("CONTROL: with nobody saving, the house's words stand and nothing is owed", async () => {
  expect(await draw((_target, swap) => { swap(); })).toEqual([]);
  expect(readFileSync(file, "utf8")).toBe(HOUSE);
  expect(readFileSync(`${file}.meta`, "utf8")).toContain("second");
  expect(strays()).toEqual([]);
});
