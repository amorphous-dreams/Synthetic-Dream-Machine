/**
 * THE INCIDENT OF 2026-11-28 (22:41 and 22:44Z), read as red tests on a scratch tree: the house vessel booted with `LAR_BAGS`
 * on the operator's checkout, and two things wrote into the tracked `bags/`.
 *
 *   THE DELETE. Every recipe designates `lares` and `lararium` as mirror bags, and the Kahu's vessel grants both, so the
 *   `elyncia` island mounted a `bags/lares` mirror though its composition reads `lares` through its oracle floor alone (no
 *   live `lares` layer). Each `lares` carrier its view held answered from the oracle bag, so the reconcile read it as a
 *   carrier `lares` dropped (`_scheduleUnlinkByTitle`), asked the house's one Synced tree, found the `lares` island's own
 *   agreement at each path, and `unlinkHome` took 481 tracked files. The cure: a mirror over a bag the composition never
 *   mounted proves nothing by the records' silence (`mountsBag`), a base naming a document this composition never names
 *   vouches for nothing here (`otherDocument`), and household canon at its source never leaves because the records lack it:
 *   the file lands into the records instead (`canonSource`, disk as one more replica).
 *
 *   THE OVERWRITE. The house's canon records lagged the checkout, so 59 carriers read both-moved, and the capture door stood
 *   their words as parallel drafts and moved the base to the file's bytes; the next reading read the file as unmoved
 *   (`disk-unmoved`) and wrote the older records over the newer checkout. The cure: a canon file's words land as the bag's own
 *   save (the household reads live canon), and a canon capture that drafts moves no base, so nothing writes over the file.
 *
 * Every tree here stands under a scratch dir; nothing reads or writes the real checkout.
 */
import { afterEach, describe, expect, test } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { carrierHash } from "@lararium/mesh/crypto";
import type { CarrierFile, TW5Engine } from "@lararium/tw5";
import { LarDiskProjector } from "../src/disk-projector.js";
import { SyncedTree, syncedTreeKey } from "../src/synced-tree.js";
import { underCanonSource } from "../src/bag-paths.js";
import { daemonBagsDir } from "../src/lares-config.js";
import { diskCapture } from "../src/disk-capture.js";
import type { CaptureOutcome, MovedFile } from "../src/disk-projector/entries.js";

const LARES = "lar:///ha.ka.ba/bags/lares";
const ELYNCIA = "lar:///ha.ka.ba/bags/elyncia";
const ORACLE = "lar:///ha.ka.ba/bags/oracle";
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
  const lares = join(bags, "lares");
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

/** The `lares` island: it mounts the live `lares` layer, names its document, and projects the carrier into `bags/lares`. */
async function laresIsland(s: ReturnType<typeof scratch>, body: string, canonSource: boolean): Promise<LarDiskProjector> {
  const projector = new LarDiskProjector({
    mirrors: [{ bagId: LARES, mirrorRoot: s.lares, ...(canonSource ? { canonSource: true } : {}) }],
    carrierFileFn: async () => memOf(body),
    bagsHolding: async () => [LARES],
    documentOf: (bagId) => (bagId === LARES ? "doc-lares" : null),
    layerIndexOf: (bagId) => (bagId === LARES ? 0 : -1),
    syncedTree: new SyncedTree(s.treeDir),
  });
  projector.start(view({ bag: LARES }));
  await projector.idle();
  return projector;
}

describe("THE DELETE — a mirror over a bag the composition never mounted unlinks nothing", () => {
  test("RED: the elyncia island (lares read through its oracle floor) leaves the lares island's agreed file standing (mountsBag)", async () => {
    const s = scratch();
    const lares = await laresIsland(s, OLD, false);
    expect(read(s.file)).toBe(OLD);
    expect(new SyncedTree(s.treeDir).baseAt(syncedTreeKey(LARES, URI), s.file)?.doc).toBe("doc-lares");
    await lares.stop();

    // The elyncia island: its grant names a `bags/lares` mirror, but its composition lays oracle and its own bags alone.
    const elyncia = new LarDiskProjector({
      mirrors: [{ bagId: LARES, mirrorRoot: s.lares }, { bagId: ELYNCIA, mirrorRoot: s.elyncia }],
      carrierFileFn: async () => memOf(OLD),
      bagsHolding: async () => [ORACLE],
      layerIndexOf: (bagId) => (bagId === LARES ? -1 : 0),
      syncedTree: new SyncedTree(s.treeDir),
    });
    elyncia.start(view({ bag: ORACLE }));
    await elyncia.sense([URI]);
    await elyncia.idle();
    expect(existsSync(s.file)).toBe(true);
    expect(read(s.file)).toBe(OLD);
    expect(new SyncedTree(s.treeDir).baseAt(syncedTreeKey(LARES, URI), s.file)).not.toBeNull();
    await elyncia.stop();
  });

  test("RED: a base the lares island pinned vouches for nothing in a composition that names no lares document (otherDocument)", async () => {
    const s = scratch();
    await (await laresIsland(s, OLD, false)).stop();
    const elyncia = new LarDiskProjector({
      mirrors: [{ bagId: LARES, mirrorRoot: s.lares }, { bagId: ELYNCIA, mirrorRoot: s.elyncia }],
      carrierFileFn: async () => memOf(OLD),
      bagsHolding: async () => [ORACLE],
      documentOf: (bagId) => (bagId === ELYNCIA ? "doc-elyncia" : null),
      syncedTree: new SyncedTree(s.treeDir),
    });
    elyncia.start(view({ bag: ORACLE }));
    await elyncia.sense([URI]);
    await elyncia.idle();
    expect(read(s.file)).toBe(OLD);
    await elyncia.stop();
  });

  test("RED: household canon at its source stays where the records lack its carrier, and its words go to the capture door as canon", async () => {
    const s = scratch();
    const owner = { bag: LARES as string | null };
    const holding = new Set<string>([LARES]);
    const captures: MovedFile[] = [];
    let landings = 0;
    const projector = new LarDiskProjector({
      mirrors: [{ bagId: LARES, mirrorRoot: s.lares, canonSource: true }],
      carrierFileFn: async () => memOf(OLD),
      bagsHolding: async () => [...holding],
      documentOf: (bagId) => (bagId === LARES ? "doc-lares" : null),
      layerIndexOf: (bagId) => (bagId === LARES ? 0 : -1),
      syncedTree: new SyncedTree(s.treeDir),
      // The first landing writes the record; any later one finds the bag already holding the words.
      capture: async (moved): Promise<CaptureOutcome> => { captures.push(moved); return { kind: "landed", wrote: landings++ === 0 ? 1 : 0 }; },
    });
    projector.start(view(owner));
    await projector.idle();
    expect(read(s.file)).toBe(OLD);

    owner.bag = null; holding.clear();                 // the records lack the carrier (canon lags the checkout)
    await projector.sense([URI]);
    await projector.idle();
    expect(existsSync(s.file)).toBe(true);
    expect(read(s.file)).toBe(OLD);
    expect(captures.length).toBeGreaterThan(0);
    expect(captures[0]).toMatchObject({ bagId: LARES, uri: URI, path: s.file, records: null, canon: true, disk: carrierHash(OLD) });
    await projector.stop();
  });

  test("CONTROL: outside a canon source, a carrier the mounted bag dropped still takes its agreed file with it", async () => {
    const s = scratch();
    const owner = { bag: LARES as string | null };
    const holding = new Set<string>([LARES]);
    const projector = new LarDiskProjector({
      mirrors: [{ bagId: LARES, mirrorRoot: s.lares }],
      carrierFileFn: async () => memOf(OLD),
      bagsHolding: async () => [...holding],
      documentOf: (bagId) => (bagId === LARES ? "doc-lares" : null),
      layerIndexOf: (bagId) => (bagId === LARES ? 0 : -1),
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
  function canonIsland(s: ReturnType<typeof scratch>, render: { body: string }, answer: (moved: MovedFile) => CaptureOutcome, captures: MovedFile[]): LarDiskProjector {
    const projector = new LarDiskProjector({
      mirrors: [{ bagId: LARES, mirrorRoot: s.lares, canonSource: true }],
      carrierFileFn: async () => memOf(render.body),
      bagsHolding: async () => [LARES],
      documentOf: (bagId) => (bagId === LARES ? "doc-lares" : null),
      layerIndexOf: (bagId) => (bagId === LARES ? 0 : -1),
      syncedTree: new SyncedTree(s.treeDir),
      capture: async (moved) => { captures.push(moved); return answer(moved); },
    });
    projector.start(view({ bag: LARES }));
    return projector;
  }

  test("RED: a both-moved canon file the door could only draft keeps the checkout's words, and no base moves to them", async () => {
    const s = scratch();
    const render = { body: OLD };
    const captures: MovedFile[] = [];
    const projector = canonIsland(s, render, () => ({ kind: "drafted", drafts: [`Draft of '${URI}' by disk`] }), captures);
    await projector.idle();
    expect(read(s.file)).toBe(OLD);

    writeFileSync(s.file, NEW, "utf-8");                // `git pull` moved the checkout
    render.body = OTHER;                                 // and the house's records say something else again
    await projector.sense([URI]);
    await projector.idle();
    await projector.sense([URI]);
    await projector.idle();
    expect(read(s.file)).toBe(NEW);
    expect(captures.length).toBeGreaterThan(0);
    expect(captures.every((c) => c.canon === true)).toBe(true);
    expect(new SyncedTree(s.treeDir).baseAt(syncedTreeKey(LARES, URI), s.file)?.disk).toBe(carrierHash(OLD));
    await projector.stop();
  });

  test("the canon door lands the checkout's words: the records come to say them and the agreement pins at the file", async () => {
    const s = scratch();
    const render = { body: OLD };
    const captures: MovedFile[] = [];
    const projector = canonIsland(s, render, () => { const wrote = render.body === NEW ? 0 : 1; render.body = NEW; return { kind: "landed", wrote }; }, captures);
    await projector.idle();
    writeFileSync(s.file, NEW, "utf-8");
    render.body = OTHER;
    await projector.sense([URI]);
    await projector.idle();
    expect(read(s.file)).toBe(NEW);
    expect(captures).toHaveLength(1);
    expect(new SyncedTree(s.treeDir).baseAt(syncedTreeKey(LARES, URI), s.file)?.disk).toBe(carrierHash(NEW));
    await projector.stop();
  });

  test("CONTROL: a wiki edit to canon (records moved, the checkout unmoved) still writes back into the checkout", async () => {
    const s = scratch();
    const render = { body: OLD };
    const captures: MovedFile[] = [];
    const projector = canonIsland(s, render, () => ({ kind: "refused", why: "unused" }), captures);
    await projector.idle();
    render.body = OTHER;
    await projector.sense([URI]);
    await projector.idle();
    expect(read(s.file)).toBe(OTHER);
    expect(captures).toEqual([]);
    await projector.stop();
  });
});

describe("the capture door lands household canon in its own bag", () => {
  type Fields = Record<string, unknown>;
  function door(s: ReturnType<typeof scratch>, bagHolds: Map<string, Fields>, wiki: Map<string, Fields>, landed: Array<{ puts: readonly Fields[]; removes: readonly string[] }>, parse: (text: string) => { records: Fields[] } | { why: string } = (text) => ({ records: [{ title: URI, text }] })) {
    void s;
    return diskCapture({
      wiki: {
        get: (t) => wiki.get(t),
        titles: () => [...wiki.keys()],
        act: async (write) => { write((f) => { wiki.set(String(f["title"]), { ...f }); }, (t) => { wiki.delete(t); }); },
      },
      land: (_uri, text) => parse(text),
      landNative: () => ({ why: "unused" }),
      saveBag: () => "lar:///ha.ka.ba/wikis/lares/working",     // a save would take the working layer above canon
      grants: () => true,
      bag: {
        get: async (_bagId, title) => bagHolds.get(title) ?? null,
        land: async (_bagId, puts, removes) => { landed.push({ puts, removes }); for (const p of puts) bagHolds.set(String(p["title"]), { ...p }); for (const t of removes) bagHolds.delete(t); },
      },
    });
  }
  const movedAt = (path: string, canon: boolean): MovedFile => ({
    bagId: LARES, uri: URI, path, disk: carrierHash(NEW),
    base: { disk: carrierHash(OLD), records: carrierHash(OLD) }, records: carrierHash(OTHER),
    ...(canon ? { canon: true as const } : {}),
  });

  test("RED: both moved, the checkout's words land in the bag's own records and no draft stands", async () => {
    const s = scratch();
    mkdirSync(dirname(s.file), { recursive: true });
    writeFileSync(s.file, NEW, "utf-8");
    const bagHolds = new Map<string, Fields>([[URI, { title: URI, text: OTHER }], [`${URI}#/gone`, { title: `${URI}#/gone`, text: "a slot the checkout dropped" }]]);
    const wiki = new Map<string, Fields>([[URI, { title: URI, text: OTHER }], [`${URI}#/gone`, { title: `${URI}#/gone`, text: "a slot the checkout dropped" }]]);
    const landed: Array<{ puts: readonly Fields[]; removes: readonly string[] }> = [];
    const outcome = await door(s, bagHolds, wiki, landed)(movedAt(s.file, true));
    expect(outcome).toEqual({ kind: "landed", wrote: 2 });
    expect(landed).toHaveLength(1);
    expect(landed[0]!.puts).toEqual([{ title: URI, text: NEW }]);
    expect(landed[0]!.removes).toEqual([`${URI}#/gone`]);
    expect([...wiki.keys()].some((t) => t.startsWith("Draft of "))).toBe(false);
    // A second reading of the same file finds the bag holding its words: nothing more writes.
    expect(await door(s, bagHolds, wiki, landed)(movedAt(s.file, true))).toEqual({ kind: "landed", wrote: 0 });
    expect(landed).toHaveLength(1);
  });

  test("a canon file the grade refuses stays as the checkout holds it: refused, no raw draft", async () => {
    const s = scratch();
    mkdirSync(dirname(s.file), { recursive: true });
    writeFileSync(s.file, NEW, "utf-8");
    const wiki = new Map<string, Fields>();
    const outcome = await door(s, new Map(), wiki, [], () => ({ why: "a lossy round trip" }))(movedAt(s.file, true));
    expect(outcome.kind).toBe("refused");
    expect(wiki.size).toBe(0);
  });

  test("CONTROL: outside a canon source, both moved still stands the file's words as a parallel draft", async () => {
    const s = scratch();
    mkdirSync(dirname(s.file), { recursive: true });
    writeFileSync(s.file, NEW, "utf-8");
    const wiki = new Map<string, Fields>([[URI, { title: URI, text: OTHER }]]);
    const landed: Array<{ puts: readonly Fields[]; removes: readonly string[] }> = [];
    const outcome = await door(s, new Map([[URI, { title: URI, text: OTHER }]]), wiki, landed)(movedAt(s.file, false));
    expect(outcome.kind).toBe("drafted");
    expect(landed).toEqual([]);
    expect(wiki.has(`Draft of '${URI}' by disk`)).toBe(true);
  });
});

describe("a mirror under the canon source reads as household canon", () => {
  test("a root under LAR_BAGS reads canon; a projections root and an unnamed source read none", () => {
    const s = scratch();
    expect(underCanonSource(s.lares, s.bags)).toBe(true);
    expect(underCanonSource(s.bags, s.bags)).toBe(true);
    expect(underCanonSource(join(root, "projections", "realms", "r", "bags", "notes"), s.bags)).toBe(false);
    expect(underCanonSource(join(root, "bagsier", "lares"), s.bags)).toBe(false);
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
