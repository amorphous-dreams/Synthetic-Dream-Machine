/**
 * THE OVERLAY OWNS ITS CARRIER, AND THE STORES SAY SO. Canon rests in the floor, and an edit of one slot rests in a layer above it.
 * The projector draws the carrier off the composition's records and reads its owner from that same read, so no mark on the wiki's
 * copy (`$origin-bag`) decides where a file goes, and no words of one state get filed under another state's bag.
 */
import { afterEach, beforeAll, describe, expect, test } from "vitest";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { FLOOR_BAG } from "@lararium/mesh/wiki-recipe";
import { houseSkins, vendoredCore } from "../../lararium-tw5/tests/test-wiki.js";
import { MemoryTiddlerStore } from "../../lararium-tw5/src/memory-store.js";
import { composedCarrierFile } from "../../lararium-tw5/src/meme-write.js";
import { TW5Engine } from "../../lararium-tw5/src/tw5-vm.js";
import { LarDiskProjector } from "../src/disk-projector.js";
import { coreBlobSkip } from "./shore-rig.js";

const WORKING = "lar:///ha.ka.ba/wikis/herm/working", ELSEWHERE = "lar:///ha.ka.ba/bags/elsewhere";
const ROOT = "lar:///ha.ka.ba/lares/api/seed", TYPE = "text/memetic-wikitext+tiddlywiki";
const slot = (name: string, text: string) => ({ title: `${ROOT}#/${name}`, type: TYPE, text, "$slot": `#/${name}`, "$fragment-parent": ROOT });
const CANON = [{ title: ROOT, type: TYPE, "uri-path": "ha.ka.ba/lares/api/seed", text: "<<~ kahea ahu slot=`#/a`>>\n\n<<~ kahea ahu slot=`#/b`>>" }, slot("a", "a in canon"), slot("b", "b in canon")];

describe.skipIf(coreBlobSkip !== false)("the overlay owns its carrier", () => {
  const engine = new TW5Engine();
  const made: Array<() => void | Promise<void>> = [];
  beforeAll(async () => { await engine.boot(vendoredCore(), houseSkins()); });
  afterEach(async () => { for (const undo of made.splice(0).reverse()) await undo(); });
  const wiki = () => engine.$tw.wiki as unknown as { addTiddler(t: unknown): void; deleteTiddler(t: string): void };

  /** A composition of canon under one edit layer, its wiki holding each title with no bag named. */
  async function stand(layer: string, edits: ReadonlyArray<Record<string, string>>) {
    const root = mkdtempSync(path.join(tmpdir(), "lar-overlay-owner-")), composite = new CompositeStore();
    const floor = new MemoryTiddlerStore(FLOOR_BAG), over = new MemoryTiddlerStore(layer);
    for (const t of CANON) { await floor.put({ tiddler: t } as never, { kind: "test" } as never); wiki().addTiddler(t); }
    for (const t of edits) { await over.put({ tiddler: t } as never, { kind: "test" } as never); wiki().addTiddler(t); }
    composite.addLayer({ bagId: FLOOR_BAG, store: floor, writable: false, defaultWritable: false });
    composite.addLayer({ bagId: layer, store: over, writable: true, defaultWritable: true });
    const projector = new LarDiskProjector({
      mirrors: [{ bagId: WORKING, mirrorRoot: root, scope: "herm" }], carrierFileFn: async () => { throw new Error("the wiki's view got asked"); },
      composition: { resolve: (t) => composite.resolveLayered(t), draw: (t) => composedCarrierFile(engine, t, (title) => composite.resolveLayered(title)) },
    });
    const stop = projector.start(engine);
    made.push(() => rmSync(root, { recursive: true, force: true }), () => { for (const t of CANON) wiki().deleteTiddler(t.title); }, stop);
    await projector.sense([ROOT]);
    return { file: path.join(root, "ha.ka.ba/lares/api/seed.mem"), over, projector };
  }

  test("an edited slot over canon reaches disk as one whole file, though no tiddler in the wiki names a bag", async () => {
    const { file } = await stand(WORKING, [slot("a", "a, edited")]);
    const words = readFileSync(file, "utf8");
    expect(words).toContain("a, edited");
    expect(words).toContain("b in canon");
    expect(words).not.toContain("a in canon");
  });

  test("a store a step ahead of the wiki files its own words", async () => {
    const { file, over, projector } = await stand(WORKING, [slot("a", "a, edited")]);
    await over.put({ tiddler: slot("a", "a, edited twice") } as never, { kind: "test" } as never);
    await projector.sense([ROOT]);
    expect(readFileSync(file, "utf8")).toContain("a, edited twice");
  });

  test("canon alone, and an edit in a bag no mirror holds, reach no mirror", async () => {
    expect(existsSync((await stand(WORKING, [])).file)).toBe(false);
    expect(existsSync((await stand(ELSEWHERE, [slot("a", "a, edited")])).file)).toBe(false);
  });
});
