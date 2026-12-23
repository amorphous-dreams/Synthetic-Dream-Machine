/**
 * THE INCIDENT OF 2026-11-28 (22:41 and 22:44Z), read as red tests on a scratch tree: the house vessel booted with `LAR_BAGS`
 * on the operator's checkout, and two things wrote into the tracked `bags/`.
 *
 *   THE DELETE. Every recipe designates `lares` and `lararium` as mirror bags, and the Kahu's vessel grants both, so the
 *   `elyncia` island mounted a `bags/lararium` mirror though its composition reads `lares` through its oracle floor alone (no
 *   live `lares` layer). Each `lares` carrier its view held answered from the oracle bag, so the reconcile read it as a
 *   carrier `lares` dropped (`_scheduleUnlinkByTitle`), asked the house's one Synced tree, found the `lares` island's own
 *   agreement at each path, and `unlinkHome` took 481 tracked files. The cure: a mirror over a bag the composition never
 *   mounted proves nothing by the records' silence (`mountsBag`), a base naming a document this composition never names
 *   vouches for nothing here (`otherDocument`), and household canon at its source never leaves because the records lack it
 *   (`canonSource`): the authored file stays, and only the checkout floor's hints carry it (floor-design §18 G9).
 *
 *   THE OVERWRITE. The house's canon records lagged the checkout, so 59 carriers read both-moved, and the capture door stood
 *   their words as parallel drafts and moved the base to the file's bytes; the next reading read the file as unmoved
 *   (`disk-unmoved`) and wrote the older records over the newer checkout. The cure under the floor (§18 G9): a moved canon
 *   file never comes inside; it stands off, no base moves, and nothing writes over it until its cut adopts it beneath.
 *
 * Every tree here stands under a scratch dir; nothing reads or writes the real checkout.
 */
import { afterEach, describe, expect, test } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { carrierHash } from "@lararium/mesh/crypto";
import type { CarrierFile, TW5Engine } from "@lararium/tw5";
import { LarDiskProjector } from "../src/disk-projector.js";
import { SyncedTree, syncedTreeKey } from "../src/synced-tree.js";
import { underCanonSource } from "../src/bag-paths.js";
import { daemonBagsDir } from "../src/lares-config.js";
import type { MovedFile } from "../src/disk-projector/entries.js";

const CANON = "lar:///ha.ka.ba/bags/lararium";
const ELYNCIA = "lar:///ha.ka.ba/bags/elyncia";
const FLOOR = "lar:///ha.ka.ba/bags/floor";
const URI = "lar:///ha.ka.ba/lares/README";
const OLD = "identity frame, as the house last agreed it\n";
const NEW = "identity frame, as the checkout's newest commit says it\n";
const OTHER = "identity frame, as the lagging records still say it\n";

let root = "";
afterEach(() => { if (root) { rmSync(root, { recursive: true, force: true }); root = ""; } });

/** A scratch house: `bags/` stands in for `LAR_BAGS` (a temp copy, never the checkout), and one Synced tree serves every island. */
function scratch(): { bags: string; lares: string; elyncia: string; treeDir: string; file: string } {
  root = mkdtempSync(join(tmpdir(), "lar-canon-sweep-"));
  const bags = join(root, "bags");
  const lares = join(bags, "lararium");
  const elyncia = join(bags, "elyncia");
  mkdirSync(lares, { recursive: true });
  mkdirSync(elyncia, { recursive: true });
  return { bags, lares, elyncia, treeDir: join(root, "hearth", "checkpoints", "projection", "synced-tree"), file: join(lares, "ha.ka.ba", "lares", "README.mem") };
}

/** A view of one carrier: the bag its `$origin-bag` names (null: the view holds none). */
function view(owner: { bag: string | null }): TW5Engine {
  return { $tw: { wiki: {
    getTiddler: (title: string) => (title === URI && owner.bag !== null ? { fields: { title, "$origin-bag": owner.bag } } : undefined),
    allTitles: () => (owner.bag !== null ? [URI] : []),
    addTiddler: () => {}, deleteTiddler: () => {},
    addEventListener: () => {}, removeEventListener: () => {},
  } } } as unknown as TW5Engine;
}

const memOf = (body: string): CarrierFile => ({ ext: ".mem", body, defaultRelPath: "x.mem" });
const read = (p: string): string => readFileSync(p, "utf-8");

/** The `lares` island: it mounts the live `lares` layer, names its document, and projects the carrier into `bags/lararium`. */
async function laresIsland(s: ReturnType<typeof scratch>, body: string, canonSource: boolean): Promise<LarDiskProjector> {
  const projector = new LarDiskProjector({
    mirrors: [{ bagId: CANON, mirrorRoot: s.lares, ...(canonSource ? { canonSource: true } : {}) }],
    carrierFileFn: async () => memOf(body),
    bagsHolding: async () => [CANON],
    documentOf: (bagId) => (bagId === CANON ? "doc-lares" : null),
    layerIndexOf: (bagId) => (bagId === CANON ? 0 : -1),
    syncedTree: new SyncedTree(s.treeDir),
  });
  projector.start(view({ bag: CANON }));
  await projector.idle();
  return projector;
}

describe("THE DELETE — a mirror over a bag the composition never mounted unlinks nothing", () => {
  test("RED: the elyncia island (lares read through its oracle floor) leaves the lares island's agreed file standing (mountsBag)", async () => {
    const s = scratch();
    const lares = await laresIsland(s, OLD, false);
    expect(read(s.file)).toBe(OLD);
    expect(new SyncedTree(s.treeDir).baseAt(syncedTreeKey(CANON, URI), s.file)?.doc).toBe("doc-lares");
    await lares.stop();

    // The elyncia island: its grant names a `bags/lararium` mirror, but its composition lays oracle and its own bags alone.
    const elyncia = new LarDiskProjector({
      mirrors: [{ bagId: CANON, mirrorRoot: s.lares }, { bagId: ELYNCIA, mirrorRoot: s.elyncia }],
      carrierFileFn: async () => memOf(OLD),
      bagsHolding: async () => [FLOOR],
      layerIndexOf: (bagId) => (bagId === CANON ? -1 : 0),
      syncedTree: new SyncedTree(s.treeDir),
    });
    elyncia.start(view({ bag: FLOOR }));
    await elyncia.sense([URI]);
    await elyncia.idle();
    expect(existsSync(s.file)).toBe(true);
    expect(read(s.file)).toBe(OLD);
    expect(new SyncedTree(s.treeDir).baseAt(syncedTreeKey(CANON, URI), s.file)).not.toBeNull();
    await elyncia.stop();
  });

  test("RED: a base the lares island pinned vouches for nothing in a composition that names no lares document (otherDocument)", async () => {
    const s = scratch();
    await (await laresIsland(s, OLD, false)).stop();
    const elyncia = new LarDiskProjector({
      mirrors: [{ bagId: CANON, mirrorRoot: s.lares }, { bagId: ELYNCIA, mirrorRoot: s.elyncia }],
      carrierFileFn: async () => memOf(OLD),
      bagsHolding: async () => [FLOOR],
      documentOf: (bagId) => (bagId === ELYNCIA ? "doc-elyncia" : null),
      syncedTree: new SyncedTree(s.treeDir),
    });
    elyncia.start(view({ bag: FLOOR }));
    await elyncia.sense([URI]);
    await elyncia.idle();
    expect(read(s.file)).toBe(OLD);
    await elyncia.stop();
  });

  test("RED: household canon at its source stays where the records lack its carrier, and nothing lands it back into the records", async () => {
    const s = scratch();
    const owner = { bag: CANON as string | null };
    const holding = new Set<string>([CANON]);
    const captures: MovedFile[] = [];
    const projector = new LarDiskProjector({
      mirrors: [{ bagId: CANON, mirrorRoot: s.lares, canonSource: true }],
      carrierFileFn: async () => memOf(OLD),
      bagsHolding: async () => [...holding],
      documentOf: (bagId) => (bagId === CANON ? "doc-lares" : null),
      layerIndexOf: (bagId) => (bagId === CANON ? 0 : -1),
      syncedTree: new SyncedTree(s.treeDir),
      capture: async (moved) => { captures.push(moved); return { kind: "landed", wrote: 1 }; },
    });
    projector.start(view(owner));
    await projector.idle();
    expect(read(s.file)).toBe(OLD);

    owner.bag = null; holding.clear();                 // the overlay entry retracted: the records hold the carrier no more
    await projector.sense([URI]);
    await projector.idle();
    expect(read(s.file)).toBe(OLD);
    expect(captures).toEqual([]);
    await projector.stop();
  });

  test("CONTROL: outside a canon source, a carrier the mounted bag dropped still takes its agreed file with it", async () => {
    const s = scratch();
    const owner = { bag: CANON as string | null };
    const holding = new Set<string>([CANON]);
    const projector = new LarDiskProjector({
      mirrors: [{ bagId: CANON, mirrorRoot: s.lares }],
      carrierFileFn: async () => memOf(OLD),
      bagsHolding: async () => [...holding],
      documentOf: (bagId) => (bagId === CANON ? "doc-lares" : null),
      layerIndexOf: (bagId) => (bagId === CANON ? 0 : -1),
      syncedTree: new SyncedTree(s.treeDir),
    });
    projector.start(view(owner));
    await projector.idle();
    owner.bag = null; holding.clear();
    await projector.sense([URI]);
    await projector.idle();
    expect(existsSync(s.file)).toBe(false);
    await projector.stop();
  });
});

describe("THE OVERWRITE — the boot never writes lagging records over a newer checkout", () => {
  function canonIsland(s: ReturnType<typeof scratch>, render: { body: string }, captures: MovedFile[]): LarDiskProjector {
    const projector = new LarDiskProjector({
      mirrors: [{ bagId: CANON, mirrorRoot: s.lares, canonSource: true }],
      carrierFileFn: async () => memOf(render.body),
      bagsHolding: async () => [CANON],
      documentOf: (bagId) => (bagId === CANON ? "doc-lares" : null),
      layerIndexOf: (bagId) => (bagId === CANON ? 0 : -1),
      syncedTree: new SyncedTree(s.treeDir),
      capture: async (moved) => { captures.push(moved); return { kind: "landed", wrote: 1 }; },
    });
    projector.start(view({ bag: CANON }));
    return projector;
  }

  test("RED: a both-moved canon file stands off for the floor: no capture, no base moves, and nothing writes over it", async () => {
    const s = scratch();
    const render = { body: OLD };
    const captures: MovedFile[] = [];
    const projector = canonIsland(s, render, captures);
    await projector.idle();
    expect(read(s.file)).toBe(OLD);

    writeFileSync(s.file, NEW, "utf-8");                // `git pull` moved the checkout
    render.body = OTHER;                                 // and the house's records say something else again
    await projector.sense([URI]);
    await projector.idle();
    await projector.sense([URI]);
    await projector.idle();
    expect(read(s.file)).toBe(NEW);
    expect(captures).toEqual([]);
    expect(new SyncedTree(s.treeDir).baseAt(syncedTreeKey(CANON, URI), s.file)?.disk).toBe(carrierHash(OLD));
    await projector.stop();
  });

  test("CONTROL: a wiki edit to canon (records moved, the checkout unmoved) still writes back into the checkout", async () => {
    const s = scratch();
    const render = { body: OLD };
    const captures: MovedFile[] = [];
    const projector = canonIsland(s, render, captures);
    await projector.idle();
    render.body = OTHER;
    await projector.sense([URI]);
    await projector.idle();
    expect(read(s.file)).toBe(OTHER);
    expect(captures).toEqual([]);
    await projector.stop();
  });
});

describe("a mirror under the canon source reads as household canon", () => {
  test("a root under LAR_BAGS reads canon; a projections root and an unnamed source read none", () => {
    const s = scratch();
    expect(underCanonSource(s.lares, s.bags)).toBe(true);
    expect(underCanonSource(s.bags, s.bags)).toBe(true);
    expect(underCanonSource(join(root, "realms", "r", "bags", "notes"), s.bags)).toBe(false);
    expect(underCanonSource(join(root, "bagsier", "lararium"), s.bags)).toBe(false);
    expect(underCanonSource(s.lares, null)).toBe(false);
  });

  test("LAR_BAGS names the canon source the island reads (a temp copy here)", () => {
    const s = scratch();
    const before = process.env["LAR_BAGS"];
    process.env["LAR_BAGS"] = s.bags;
    try {
      expect(daemonBagsDir({} as never)).toBe(s.bags);
      expect(underCanonSource(s.lares, daemonBagsDir({} as never))).toBe(true);
    } finally {
      if (before === undefined) delete process.env["LAR_BAGS"]; else process.env["LAR_BAGS"] = before;
    }
  });
});
