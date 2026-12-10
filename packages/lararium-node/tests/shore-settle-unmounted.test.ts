/**
 * THE SETTLE WORD ENDS WHERE ITS BAG HAS NO LAYER (the fresh-founding lay that hung): a house canon bag whose live document
 * this island never mounted reads through the floor alone, so the view's origin names the floor (ranked below, or unranked)
 * and no record the gesture landed can ever reach it. The word ends naming each carrier, `bag-unmounted`, never a wait no
 * change can wake.
 */
import { afterEach, describe, expect, test } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { carrierHash } from "@lararium/mesh/crypto";
import { MEME_EXT } from "@lararium/mesh/mirror-paths";
import { LarDiskProjector } from "../src/disk-projector.js";
import { SyncedTree } from "../src/synced-tree.js";
import { answerShore } from "../src/shore-verb.js";
import type { TW5Engine } from "@lararium/tw5";

const BAG = "lar:///ha.ka.ba/bags/lararium", FLOOR = "@floor", URI = "lar:///ha.ka.ba/probe/unmounted";
const body = (words: string): string => `title: ${URI}\n\n${words}\n`;
const roots: string[] = [];
afterEach(() => { for (const r of roots.splice(0)) rmSync(r, { recursive: true, force: true }); });
const flushJobs = async (): Promise<void> => { for (let i = 0; i < 5; i++) await new Promise<void>((r) => setImmediate(r)); };

async function stand(ranks: Record<string, number>) {
  const root = mkdtempSync(join(tmpdir(), "lar-settle-unmounted-"));
  roots.push(root);
  const projector = new LarDiskProjector({
    mirrors: [{ bagId: BAG, mirrorRoot: root }],
    carrierFileFn: async () => ({ ext: MEME_EXT, body: body("THE FLOOR'S OLDER WORDS"), encoding: "utf8" }),
    layerIndexOf: (bag) => ranks[bag] ?? -1,
    syncedTree: new SyncedTree(join(root, ".projection", "synced-tree")),
  });
  projector.start({ $tw: { wiki: {
    getTiddler: (title: string) => (title === URI ? { fields: { title, "$origin-bag": FLOOR } } : undefined),
    allTitles: () => [URI],
    addEventListener: () => {},
    removeEventListener: () => {},
  } } } as unknown as TW5Engine);
  await projector.idle();
  return projector;
}

describe("the settle word over a bag the composition never mounted", () => {
  test("RED: the word answers bag-unmounted, naming the carrier, with no change event to wake it", async () => {
    const projector = await stand({ [FLOOR]: 0 });
    let answered: Record<string, unknown> | null = null;
    void answerShore(projector, { op: "settle", bag: BAG, carriers: [{ uri: URI, records: carrierHash(body("THE LAID WORDS")) }] }).then((a) => { answered = a; });
    await flushJobs();
    expect(answered).toMatchObject({ ok: false, op: "settle", bag: BAG, refusal: "bag-unmounted", unmounted: [URI], unmountedCount: 1 });
    await projector.stop();
  });
  test("a mounted bag whose view reads a lower layer still waits (the records have not arrived)", async () => {
    const projector = await stand({ [FLOOR]: 0, [BAG]: 1 });
    let answered: Record<string, unknown> | null = null;
    void answerShore(projector, { op: "settle", bag: BAG, carriers: [{ uri: URI, records: carrierHash(body("THE LAID WORDS")) }] }).then((a) => { answered = a; });
    await flushJobs();
    expect(answered).toBeNull();
    await projector.stop();
  });
});
