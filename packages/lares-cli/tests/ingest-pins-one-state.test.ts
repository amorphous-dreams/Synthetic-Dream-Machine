/**
 * ingest-pins-one-state — the gesture's bases: a file holds its tiddler's own drawing, so one hash names what both sides last agreed on.
 *
 * A wave pins a base only where the file already stands as the records' drawing (`canonicalHash`). Any other file waits for the
 * house to draw it, and pins then.
 */

import { describe, test, expect, afterEach } from "vitest";
import { mkdtempSync, rmSync, mkdirSync, writeFileSync, renameSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { carrierHash } from "@lararium/mesh/crypto";
import { SyncedTree, syncedTreeKey, bagsFileToUri } from "@lararium/node";
import { scanFiles, scanSource, candidatesOf, listCarriers, recordLandedCarriers, applyConfirmedRenames } from "../src/ingest-core.js";

let root = "";
afterEach(() => { if (root) { rmSync(root, { recursive: true, force: true }); root = ""; } });

const BAG = "lar:///ha.ka.ba/bags/x";
const URI = "lar:///ha.ka.ba/lares/api/note";
const DISK = "! a note in a hand's own framing\n\n\n\nbody\n";
const RENDER = carrierHash("the render the records hold for that note");

function stand(text = DISK): { tree: SyncedTree; file: string; dir: string } {
  root = mkdtempSync(join(tmpdir(), "base-two-sides-"));
  const dir = join(root, "bags", "@x", "ha.ka.ba", "lares", "api");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, "note.mem");
  writeFileSync(file, text);
  return { tree: new SyncedTree(join(root, "synced.json")), file, dir };
}
/** The one file every vector here scans: a base stands at a path. */
const FILE = (): string => join(root, "bags", "@x", "ha.ka.ba", "lares", "api", "note.mem");
const scan = (tree: SyncedTree) => scanFiles(root, listCarriers(join(root, "bags", "@x"))!, BAG, tree, bagsFileToUri).entries;

describe("the gesture pins one agreed state", () => {
  test("a file that already stands as the drawing pins; one in another layout waits for the house to draw it", () => {
    const { tree } = stand();
    const candidates = candidatesOf(scan(tree));
    expect(candidates.map((c) => c.uri)).toEqual([URI]);
    expect(recordLandedCarriers(tree, BAG, candidates, [{ uri: URI, decision: "ingest", canonicalHash: RENDER }])).toBe(0);
    expect(recordLandedCarriers(tree, BAG, candidates, [{ uri: URI, decision: "ingest" }])).toBe(0);
    expect(tree.base(syncedTreeKey(BAG, URI))).toBeNull();
    for (const decision of ["ingest", "noop"]) recordLandedCarriers(tree, BAG, candidates, [{ uri: URI, decision, canonicalHash: carrierHash(DISK) }]);
    expect(tree.base(syncedTreeKey(BAG, URI))).toEqual({ path: FILE(), disk: carrierHash(DISK) });
  });

  test("CONTROL: a refuse entry and a conflict entry pin nothing", () => {
    const { tree } = stand();
    const candidates = candidatesOf(scan(tree));
    expect(recordLandedCarriers(tree, BAG, candidates, [{ uri: URI, decision: "refuse", canonicalHash: RENDER }])).toBe(0);
    expect(recordLandedCarriers(tree, BAG, candidates, [{ uri: URI, decision: "conflict", canonicalHash: RENDER }])).toBe(0);
    expect(tree.base(syncedTreeKey(BAG, URI))).toBeNull();
  });
});

describe("the scan reads the agreed state", () => {
  test("no base reads new; the agreed bytes read unchanged; a hand's edit reads changed and carries the base", () => {
    const { tree, file } = stand();
    expect(scan(tree)[0]).toMatchObject({ status: "new", syncedHash: null });
    tree.set(syncedTreeKey(BAG, URI), FILE(), carrierHash(DISK));
    expect([scan(tree)[0]!.status, candidatesOf(scan(tree))]).toEqual(["unchanged", []]);
    writeFileSync(file, "! a note a hand edited\n");
    expect(scan(tree)[0]).toMatchObject({ status: "changed", syncedHash: carrierHash(DISK) });
  });
});

describe("a confirmed rename moves the whole base", () => {
  test("the agreement travels with the records: the moved file holds the bytes the source's base named", () => {
    const { tree, file, dir } = stand();
    tree.set(syncedTreeKey(BAG, URI), FILE(), carrierHash(DISK));
    renameSync(file, join(dir, "moved.mem"));
    const moved = "lar:///ha.ka.ba/lares/api/moved";
    const full = scanSource(root, join(root, "bags", "@x"), BAG, tree, bagsFileToUri)!;
    const renamed = full.entries.find((r) => r.uri === moved)!;
    expect(renamed.status).toBe("renamed");
    expect(renamed.renameFrom).toBe(URI);
    expect(full.renameDeletions).toEqual([{ uri: URI, syncedHash: carrierHash(DISK) }]);
    const count = applyConfirmedRenames(tree, BAG, candidatesOf(full.entries), { renames: [{ fromUri: URI, toUri: moved }] });
    expect(count).toBe(1);
    expect(tree.base(syncedTreeKey(BAG, URI))).toBeNull();
    expect(tree.base(syncedTreeKey(BAG, moved))).toEqual({ path: join(dir, "moved.mem"), disk: carrierHash(DISK) });
  });
});

describe("a base stands at one path", () => {
  test("a file at another path than its carrier's base reads as new, and a gone path with no base there skips", () => {
    const { tree } = stand();
    // The agreement stood at a path a siting rule once named; the file the scan meets sits elsewhere.
    tree.set(syncedTreeKey(BAG, URI), join(root, "bags", "@x", "ruled", "note.mem"), carrierHash(DISK));
    const [entry] = scan(tree);
    expect(entry!.status).toBe("new");
    expect(entry!.syncedHash).toBeNull();
    // A vanished path reads as a deletion only where the base stands AT that path.
    const gone = join(root, "bags", "@x", "ha.ka.ba", "lares", "api", "gone.mem");
    const goneUri = "lar:///ha.ka.ba/lares/api/gone";
    tree.set(syncedTreeKey(BAG, goneUri), join(root, "bags", "@x", "ruled", "gone.mem"), carrierHash("gone"));
    expect(scanFiles(root, [gone], BAG, tree, bagsFileToUri)).toMatchObject({ entries: [], skipped: [{ file: gone, why: expect.any(String) }] });
    tree.set(syncedTreeKey(BAG, goneUri), gone, carrierHash("gone"));
    expect(scanFiles(root, [gone], BAG, tree, bagsFileToUri).entries.map((r) => r.status)).toEqual(["deleted"]);
  });
});
