/**
 * AN INGEST FROM A HOLDING DIRECTORY LEAVES THE MIRROR'S BASE STANDING.
 *
 * A person keeps a copy of a mirrored carrier in a holding directory beside the mirror, changes a line there
 * and ingests that file. The gesture pins a base at the holding file; the projector's base at the mirror
 * file stands beside it, since a carrier holds one record per path. The mirror file stood unmoved since its
 * own base and only the records moved, so the projector writes the records' render there and hands
 * nothing to capture. The holding file keeps its bytes and its own record, so its next scan reads `unchanged`.
 *
 * The gesture and the projector each hold their own tree instance over one directory, as a CLI process
 * and an island do.
 *
 * Control: where a hand ALSO edited the mirror file, both sides moved past the mirror's base, and the
 * file goes to the capture door as both-moved; the rig's door refuses, so the hand's bytes stay.
 */
import { describe, test, expect, beforeAll, afterAll } from "vitest";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ShoreRig, RIG_BAG, coreBlobSkip } from "./shore-rig.js";
import { canonicalizeCarrierText } from "@lararium/tw5/carrier-canonical";
import { SyncedTree, syncedTreeKey } from "../src/synced-tree.js";
import { scanSource } from "../../lares-cli/src/ingest-core.js";

import { cliTree } from "./fixtures/cli-tree.js";

const HOLDING_LINE = "A LINE ADDED IN THE HOLDING COPY.";
const HAND_LINE = "A HAND WROTE THIS LINE IN THE MIRROR FILE.";
const addLine = (text: string, line: string): string => text.replace(/\n! ([^\n]*)\n/, (m) => `${m}\n${line}\n`);

describe.skipIf(coreBlobSkip)("an ingest from a holding directory beside the mirror", () => {
  let rig: ShoreRig;
  let projectorTree: SyncedTree;
  const holdingOf = (uri: string): string => path.join(rig.scratch, "wikis", "inbox", `${uri.slice("lar:///".length)}.mem`);
  /** The ingest gesture as its own process runs it: a tree instance opened fresh over the vessel's directory. */
  const gesture = async (source: string): Promise<Awaited<ReturnType<ShoreRig["ingest"]>>> => {
    rig.tree = new SyncedTree(path.join(rig.scratch, "state", "synced-tree-1.json"));
    try { return await rig.ingest(source); } finally { rig.tree = projectorTree; }
  };

  beforeAll(async () => {
    rig = await ShoreRig.stand(4);
    await rig.ingest();
    await rig.boot();
    projectorTree = rig.tree;
  });
  afterAll(async () => { await rig?.close(); });

  test("CONTROL: the seed pinned a base at each mirror file and handed nothing to capture", () => {
    expect(rig.captures).toEqual([]);
    for (const uri of rig.uris) expect(projectorTree.baseAt(syncedTreeKey(RIG_BAG, uri), rig.fileOf(uri))).not.toBeNull();
  });

  test("the mirror takes the change, nothing goes to capture, and the holding file keeps its bytes and its own record", async () => {
    const [uri] = rig.uris;
    const key = syncedTreeKey(RIG_BAG, uri!);
    const holding = holdingOf(uri!);
    const held = canonicalizeCarrierText(uri!, addLine(rig.read(uri!), HOLDING_LINE))!;   // in the house's own layout: that alone pins
    expect(held).toContain(HOLDING_LINE);
    mkdirSync(path.dirname(holding), { recursive: true });
    writeFileSync(holding, held, "utf8");

    const settled = await gesture(holding);
    expect(settled.scanned.map((r) => [r.uri, r.status])).toEqual([[uri, "new"]]);

    expect(rig.captures).toEqual([]);
    expect(rig.read(uri!)).toContain(HOLDING_LINE);              // the projector wrote the records' render
    expect(readFileSync(holding, "utf8")).toBe(held);            // the source stays as the hand left it
    const fresh = new SyncedTree(path.join(rig.scratch, "state", "synced-tree-1.json"));
    expect(fresh.baseAt(key, holding)).not.toBeNull();
    expect(fresh.baseAt(key, rig.fileOf(uri!))).not.toBeNull();
    expect(fresh.bases(key)).toHaveLength(2);
    // The holding file's next scan reads its own record; the mirror's next scan reads the mirror's.
    expect(scanSource(rig.scratch, holding, RIG_BAG, cliTree(fresh))!.entries.map((r) => r.status)).toEqual(["unchanged"]);
    expect(scanSource(rig.scratch, rig.fileOf(uri!), RIG_BAG, cliTree(fresh))!.entries.map((r) => r.status)).toEqual(["unchanged"]);
    expect(rig.captures).toEqual([]);
  });

  test("a base leaves with its own file: the wiki drops the carrier, the mirror's file and base leave, and the holding copy keeps its base", async () => {
    const uri = rig.uris[2]!;
    const key = syncedTreeKey(RIG_BAG, uri);
    const holding = holdingOf(uri);
    const held = canonicalizeCarrierText(uri, addLine(rig.read(uri), HOLDING_LINE))!;
    mkdirSync(path.dirname(holding), { recursive: true });
    writeFileSync(holding, held, "utf8");
    await gesture(holding);
    await rig.idle();
    expect(rig.read(uri)).toContain(HOLDING_LINE);
    // The directory holds both records. The projector weighs the mirror's path alone (a reread reads its own entry by
    // name), so the holding base reaches it at a carrier-wide reread, the one the drop below takes.
    expect(new SyncedTree(path.join(rig.scratch, "state", "synced-tree-1.json")).bases(key)).toHaveLength(2);
    projectorTree.reread(key);
    expect(projectorTree.bases(key)).toHaveLength(2);

    await rig.wikiDelete(uri);
    await rig.idle();

    expect(rig.stands(uri)).toBe(false);                         // the mirror's file agreed with its base, so it left
    expect(readFileSync(holding, "utf8")).toBe(held);            // the holding copy stays its person's
    const fresh = new SyncedTree(path.join(rig.scratch, "state", "synced-tree-1.json"));
    expect(fresh.baseAt(key, rig.fileOf(uri))).toBeNull();
    expect(fresh.baseAt(key, holding)).not.toBeNull();
    // The copy still reads against the agreement it reached: no later ingest of that directory re-lands a
    // carrier the wiki dropped.
    expect(scanSource(rig.scratch, holding, RIG_BAG, cliTree(fresh))!.entries.map((r) => r.status)).toEqual(["unchanged"]);
    // CONTROL: a base with no file of its own would read the same copy as new.
    fresh.deleteAt(key, holding);
    expect(scanSource(rig.scratch, holding, RIG_BAG, cliTree(fresh))!.entries.map((r) => r.status)).toEqual(["new"]);
  });

  test("CONTROL: a mirror file a hand already removed gives up its base when the wiki drops the carrier", async () => {
    const uri = rig.uris[3]!;
    const key = syncedTreeKey(RIG_BAG, uri);
    expect(projectorTree.baseAt(key, rig.fileOf(uri))).not.toBeNull();
    rig.remove(uri);
    await rig.wikiDelete(uri);
    await rig.idle();
    expect(new SyncedTree(path.join(rig.scratch, "state", "synced-tree-1.json")).bases(key)).toEqual([]);
  });

  test("CONTROL: a hand's edit in the mirror plus a holding ingest goes to capture as both-moved, and the hand's bytes stay", async () => {
    const uri = rig.uris[1]!;
    const holding = holdingOf(uri);
    const before = rig.read(uri);
    const hand = addLine(before, HAND_LINE);
    rig.write(uri, hand);
    mkdirSync(path.dirname(holding), { recursive: true });
    writeFileSync(holding, addLine(before, HOLDING_LINE), "utf8");

    await gesture(holding);

    expect(rig.read(uri)).toBe(hand);
    expect(rig.captures.map((c) => c.uri)).toEqual([uri]);
    // Both sides moved past the mirror's base: the disk and the records each.
    const [moved] = rig.captures;
    expect(moved!.base).not.toBeNull();
    expect(moved!.disk).not.toBe(moved!.base!.disk);
    expect(moved!.records).not.toBe(moved!.base!.disk);
    expect(rig.refusals.some((r) => r.startsWith(`${uri}:`))).toBe(true);
  });
});
