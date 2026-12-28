/**
 * capture-floor-twin — kīnā capture-unlinks-floor-twins, at the capture door: a file whose words equal, field for field, what
 * the house already holds for its titles reads as a no-op (floor-equal) and stands no draft.
 *
 * The floor hands an island its canon records whole, so the door compares the file against the very words the house holds.
 * (An island once held canon as bodiless headers, and 132 byte-equal oracle carriers stood 267 `Draft of '…' by disk` records.)
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it, test } from "vitest";
import { carrierHash } from "@lararium/mesh/crypto";
import { FLOOR_BAG } from "@lararium/mesh/wiki-recipe";
import type { TW5Engine } from "@lararium/tw5";
import { diskCapture, captureWikiOf, captureDraftTitle, type Tw5WikiLike } from "../src/disk-capture.js";
import { LarDiskProjector } from "./view-projector.js";
import { SyncedTree, syncedTreeKey } from "../src/synced-tree.js";
import { carrierBaseRelPath } from "../src/bag-paths.js";

type Fields = Record<string, unknown>;
const URI = "lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-01";
const READING = `${URI}#/reading`;
const BAG = "lar:///ha.ka.ba/bags/library";
const BODY = "<<~ kahea ahu slot=`#/reading`>>\n";
const FILE = "the file's bytes, as the checkout floor holds them\n";

let dir = "";
afterEach(() => { if (dir) rmSync(dir, { recursive: true, force: true }); dir = ""; });

/** The records the floor holds, as an island's wiki carries them: whole, stamped with the floor bag. */
const WHOLE: Record<string, Fields> = {
  [URI]: { title: URI, type: "text/memetic-wikitext+tiddlywiki", tags: "oracle/reading oracle/doa", text: BODY },
  [READING]: { title: READING, type: "text/vnd.tiddlywiki", text: "the reading's words" },
};
const floored = (f: Fields): Fields => ({ ...f });

/** A booted TW5's surface as the door reads it. */
function islandWiki(): { tw: Tw5WikiLike; writes: Fields[] } {
  const tiddlers = new Map<string, Fields>(Object.entries(WHOLE).map(([t, f]) => [t, floored(f)]));
  const writes: Fields[] = [];
  const listeners = new Set<(c: Record<string, unknown>) => void>();
  const wiki = {
    getTiddler: (t: string) => { const f = tiddlers.get(t); return f ? { fields: f } : undefined; },
    allTitles: () => [...tiddlers.keys()],
    addTiddler: (t: { fields: Fields }) => { writes.push(t.fields); tiddlers.set(String(t.fields["title"]), t.fields); setTimeout(() => { for (const l of listeners) l({}); }, 0); },
    deleteTiddler: (t: string) => { tiddlers.delete(t); },
    addEventListener: (_: string, l: (c: Record<string, unknown>) => void) => { listeners.add(l); },
    removeEventListener: (_: string, l: (c: Record<string, unknown>) => void) => { listeners.delete(l); },
  };
  class Tiddler { readonly fields: Fields; constructor(...f: Fields[]) { this.fields = Object.assign({}, ...f); } }
  return { tw: { Tiddler, wiki } as unknown as Tw5WikiLike, writes };
}

describe("a file whose words the floor already holds reads as a no-op at the capture door", () => {
  it("RED: the file compares against the floor's whole records, so no draft stands and no record writes", async () => {
    dir = mkdtempSync(join(tmpdir(), "lar-floor-twin-"));
    const path = join(dir, "hexagram-01.mem");
    writeFileSync(path, FILE, "utf8");
    const { tw, writes } = islandWiki();
    const notices: string[] = [];
    const capture = diskCapture({
      wiki: captureWikiOf(tw),
      land: () => ({ records: Object.values(WHOLE).map((f) => ({ ...f })) }),
      landNative: () => ({ why: "no native carrier here" }),
      saveBag: () => BAG,
      grants: () => true,
      notice: (line) => notices.push(line),
    });
    const outcome = await capture({ bagId: BAG, uri: URI, path, disk: carrierHash(FILE), records: null, base: null });
    expect(outcome).toEqual({ kind: "landed" });
    expect(writes).toEqual([]);
    expect(notices.join("\n")).not.toContain("Draft of");
  });

  it("CONTROL: a file whose words differ from the floor's lands them over it, and the floor's stand beneath with no draft", async () => {
    dir = mkdtempSync(join(tmpdir(), "lar-floor-twin-"));
    const path = join(dir, "hexagram-01.mem");
    writeFileSync(path, FILE, "utf8");
    const { tw, writes } = islandWiki();
    const capture = diskCapture({
      wiki: captureWikiOf(tw),
      land: () => ({ records: [{ ...WHOLE[URI], text: "a hand's own words" }, { ...WHOLE[READING] }] }),
      landNative: () => ({ why: "no native carrier here" }),
      saveBag: () => BAG,
      grants: () => true,
      restsIn: () => "lar:///the/floor",
    });
    const outcome = await capture({ bagId: BAG, uri: URI, path, disk: carrierHash(FILE), records: null, base: null });
    expect(outcome).toEqual({ kind: "landed" });
    expect(writes.map((w) => [w["title"], w["text"]])).toEqual([[URI, "a hand's own words"]]);
  });
});

/**
 * THE WHOLE ROAD IN A SCRATCH HOUSE: the library realm's bag leaf (`realms/library/bags/library/`) mirrors the realm's canon
 * bag, and a hand commits there a carrier whose title the floor answers. The view answers that title from the floor, which no
 * mirror holds, so the island's reconcile settles the realm leaf's file as a dropped carrier's. The house never wrote that
 * file and never ingested it: it stays on disk, no capture reads it, and no draft stands, reading after reading.
 */
describe("a floor twin dropped into a realm bag leaf of a scratch house", () => {
  test("RED: the file stays on disk, no draft stands, and no base pins at its path", async () => {
    dir = mkdtempSync(join(tmpdir(), "lar-floor-twin-house-"));
    const leaf = join(dir, "realms", "library", "bags", "library");
    const twin = join(leaf, `${carrierBaseRelPath(URI)}.mem`);
    mkdirSync(dirname(twin), { recursive: true });
    writeFileSync(twin, FILE, "utf8");
    const { tw, writes } = islandWiki();
    const captured: string[] = [];
    const door = diskCapture({
      wiki: captureWikiOf(tw),
      land: () => ({ records: Object.values(WHOLE).map((f) => ({ ...f })) }),
      landNative: () => ({ why: "no native carrier here" }),
      saveBag: () => BAG,
      grants: () => true,
    });
    const tree = (): SyncedTree => new SyncedTree(join(dir, "hearth", "synced-tree"));
    const projector = new LarDiskProjector({
      mirrors: [{ bagId: BAG, mirrorRoot: leaf }],
      carrierFileFn: async () => ({ ext: ".mem", body: FILE, encoding: "utf8" }),
      bagsHolding: async () => [FLOOR_BAG],
      syncedTree: tree(),
      capture: async (moved) => { captured.push(moved.path); return door(moved); },
    });
    projector.start({ $tw: tw } as unknown as TW5Engine);
    await projector.idle();
    for (let i = 0; i < 2; i++) { await projector.sense([URI, READING]); await projector.idle(); }
    await projector.stop();
    expect(existsSync(twin)).toBe(true);
    expect(readFileSync(twin, "utf8")).toBe(FILE);
    expect(captured).toEqual([]);
    expect(writes.filter((w) => String(w["title"]).startsWith("Draft of "))).toEqual([]);
    expect(writes.map((w) => w["title"])).not.toContain(captureDraftTitle(URI, undefined));
    expect(tree().bases(syncedTreeKey(BAG, URI))).toEqual([]);
  });
});

describe("a rendered page takes no words from its file", () => {
  const SOURCE = "lar:///ha.ka.ba/lares/docs/road";
  const old = { title: "road.html", type: "text/html", "rendered-from": SOURCE, text: "<p>the page as an older house drew it</p>" };
  const captured = async (standing: Fields | null): Promise<{ outcome: unknown; writes: Fields[]; notices: string[] }> => {
    dir = mkdtempSync(join(tmpdir(), "lar-render-"));
    const path = join(dir, "road.html");
    writeFileSync(path, old.text, "utf8");
    const { tw, writes } = islandWiki();
    if (standing !== null) tw.wiki.addTiddler({ fields: standing });
    writes.length = 0;
    const notices: string[] = [];
    const capture = diskCapture({
      wiki: captureWikiOf(tw), land: () => ({ why: "no memetic carrier here" }), landNative: () => ({ records: [{ ...old }] }),
      saveBag: () => BAG, grants: () => true, notice: (line) => notices.push(line),
    });
    return { outcome: await capture({ bagId: BAG, uri: "road.html", path, disk: carrierHash(old.text), records: null, base: null }), writes, notices };
  };

  it("where the render stands: nothing writes, no draft stands, and the answer names the source to edit", async () => {
    const { outcome, writes, notices } = await captured({ ...old, text: "<p>the page as this house draws it</p>" });
    expect(outcome).toEqual({ kind: "landed" });
    expect(writes).toEqual([]);
    expect(notices.join("\n")).toContain(`edit "${SOURCE}"`);
  });

  it("where no render stands: the file waits as it lies", async () => {
    const { outcome, writes } = await captured(null);
    expect(outcome).toMatchObject({ kind: "refused" });
    expect(writes).toEqual([]);
  });
});
