/**
 * a-landed-file-stays-quiet — the gesture records the agreement of a file it landed, so an unchanged file reads
 * `unchanged` at the next scan instead of landing again at every settle.
 */

import { describe, test, expect, afterEach } from "vitest";
import { mkdtempSync, rmSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SyncedTree, syncedTreeKey, bagsFileToUri } from "@lararium/node";
import { scanFiles, candidatesOf, recordLandedCarriers, listCarriers } from "../src/ingest-core.js";

let root = "";
afterEach(() => { if (root) { rmSync(root, { recursive: true, force: true }); root = ""; } });

const BAG = "lar:///ha.ka.ba/bags/x";

function seedPage(): { root: string; treePath: string } {
  root = mkdtempSync(join(tmpdir(), "landed-file-"));
  const dir = join(root, "bags", "@x", "ha.ka.ba", "lares", "api");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "page.json"), JSON.stringify([{ title: "Alpha", text: "a" }]));
  return { root, treePath: join(root, "synced.json") };
}

describe("a landed file's agreement rides the gesture", () => {
  test("a landed carrier records its observation → next scan reads unchanged", () => {
    const { root: r, treePath } = seedPage();
    const tree = new SyncedTree(treePath);
    const files = listCarriers(join(r, "bags", "@x"))!;
    const { entries: entries } = scanFiles(r, files, BAG, tree, bagsFileToUri);
    const candidates = candidatesOf(entries);
    const uri = candidates[0]!.uri;
    const resultCarriers = [{ uri, decision: "ingest", canonicalHash: candidates[0]!.diskHash }];
    expect(recordLandedCarriers(tree, BAG, candidates, resultCarriers)).toBe(1);
    expect(tree.get(syncedTreeKey(BAG, uri))).toBe(candidates[0]!.diskHash);
    const { entries: entries2 } = scanFiles(r, files, BAG, tree, bagsFileToUri);
    expect(entries2[0]!.status).toBe("unchanged");
  });
});
