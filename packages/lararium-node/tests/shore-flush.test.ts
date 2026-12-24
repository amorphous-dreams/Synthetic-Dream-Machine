/**
 * THE SHORE'S FLUSH — write what an island holds in memory to its mirrors now, and answer what reached disk, what did
 * not, and why.
 *
 *   S1  one projector: a carrier whose reconcile threw retries and lands (`written`); one that throws again reads
 *       `failed` with why; one the queue still owes when the drain's breath stills (or the caller ends the wait) reads `pending` with why.
 *   S2  the flush rides the shore verb as its own op, beside census.
 *   S3  every island at once (`flushEveryShore`): each island answers for itself; an island that mounts no projection
 *       drops out; one that refuses or throws reads unanswered, by name, and never as written.
 *   S4  the op joins the shore verb under its old name, and the MCP seat reaches the shore through its one `act`, by the
 *       shore carriers' addresses (lar:///carriage.disk.reads, lar:///carriage.disk.flushes).
 *   S5  a lit sibling's shore answers by its face (`answerShoreSeats`): an act naming `face` reaches that face's projector (the
 *       worn one's or a sibling's) and names the face; a face with no projector refuses `face-unprojected`; a flush naming no
 *       face reaches the worn projector and every lit sibling's, each sibling tiddler naming its face.
 *   S7  the `base` act pins only an agreement the island reads itself (one owner of pending state): a caller names a carrier
 *       and a file, and no hash, heads or document it sends lands; a file the island cannot read and a file whose words differ
 *       pin nothing; a bag the projector holds no mirror of refuses `bag-unprojected`; a seat lands none (the socket's gate and
 *       the door's booked asker). Every flush counts the pins that wait, those on an unread rest, and the wave bases with them.
 */
import { afterEach, describe, expect, test } from "vitest";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { MEME_EXT } from "@lararium/mesh/mirror-paths";
import { LarDiskProjector } from "../src/disk-projector.js";
import { SyncedTree } from "../src/synced-tree.js";
import { answerShore, answerShoreSeats, flushEveryShore, shoreFlush, shoreFlushLines, shoreHandCode, shoreStuckFaces, SHORE_HAND_CODE, SHORE_OPS, SHORE_VERB } from "../src/shore-verb.js";
import type { TW5Engine } from "@lararium/tw5";

let root = "";
const roots: string[] = [];
afterEach(() => { for (const r of [root, ...roots.splice(0)]) if (r) rmSync(r, { recursive: true, force: true }); root = ""; });

const BAG = "lararium";
const LANDS = "lar:///ha.ka.ba/probe/flush-lands";
const RETRIES = "lar:///ha.ka.ba/probe/flush-retries";
const FAILS = "lar:///ha.ka.ba/probe/flush-throws";
const HANGS = "lar:///ha.ka.ba/probe/flush-waits";

function stand(uris: string[], fileOf: (uri: string) => Promise<{ ext: string; body: string; encoding: "utf8" }>,
  hear: (listener: (changes: Record<string, unknown>) => void) => void = () => {}): LarDiskProjector {
  if (root) roots.push(root);
  root = mkdtempSync(join(tmpdir(), "lar-shore-flush-"));
  const projector = new LarDiskProjector({
    mirrors: [{ bagId: BAG, mirrorRoot: root }],
    carrierFileFn: fileOf,
    syncedTree: new SyncedTree(join(root, ".projection", "synced-tree")),
  });
  const engine = { $tw: { wiki: {
    getTiddler: (title: string) => (uris.includes(title) ? { fields: { title, "$origin-bag": BAG } } : undefined),
    allTitles: () => uris,
    addEventListener: (_type: string, listener: (changes: Record<string, unknown>) => void) => hear(listener), removeEventListener: () => {},
  } } } as unknown as TW5Engine;
  projector.start(engine);
  return projector;
}
const renders = async (uri: string) => ({ ext: MEME_EXT, body: `title: ${uri}\n\nbody\n`, encoding: "utf8" as const });

describe("the shore's flush", () => {
  test("S1 — a retried carrier lands, a failing one names why, a waiting one names why", async () => {
    let retryThrows = true;
    const projector = stand([LANDS, RETRIES, FAILS], async (uri) => {
      if (uri === FAILS) throw new Error("the render fell over");
      if (uri === RETRIES && retryThrows) throw new Error("not yet");
      return renders(uri);
    });
    await projector.idle();
    expect(projector.unsettled().failed.map((f) => f.uri).sort()).toEqual([FAILS, RETRIES].sort());
    retryThrows = false;
    const flushed = await shoreFlush(projector);
    expect(flushed.written).toEqual([{ uri: RETRIES, bagId: BAG }]);
    expect(flushed.writtenCount).toBe(1);
    expect(flushed.fileWrites).toBeGreaterThan(0);
    expect(flushed.unwritten).toEqual([{ state: "failed", uri: FAILS, bagId: BAG, why: expect.stringMatching(/threw again/) }]);
    expect(flushed.unwrittenCount).toBe(1);
    expect(flushed.drained).toBe(true);
    await projector.stop();
  });

  test("S1b — a queue that keeps advancing ends the wait on drained", async () => {
    const uris = [LANDS, RETRIES, FAILS].map((u) => `${u}-adv`);
    const projector = stand(uris, async (uri) => { await new Promise((r) => setTimeout(r, 80)); return renders(uri); });
    const flushed = await shoreFlush(projector);
    expect(flushed.drained).toBe(true);
    expect(flushed.unwrittenCount).toBe(0);
    await projector.stop();
  });

  test("S1c — a hanging carrier holds the wait until the caller's signal", async () => {
    let release!: () => void;
    const held = new Promise<void>((r) => { release = r; });
    const projector = stand([HANGS], async (uri) => { await held; return renders(uri); });
    const told = new AbortController();
    const flushing = shoreFlush(projector, { signal: told.signal });
    await new Promise((r) => setTimeout(r, 30));
    told.abort();
    const owed = await flushing;
    expect(owed.drained).toBe(false);
    expect(owed.unwritten).toEqual([{ state: "pending", uri: HANGS, bagId: BAG, why: expect.stringMatching(/^the caller ended the wait before the queue drained; the file still stands owed$/) }]);
    release();
    await projector.idle();
    await projector.stop();
  });

  test("S1d — a stop writes what this life changed and leaves the start's own looks for the next start", async () => {
    const looks = Array.from({ length: 40 }, (_, i) => `${LANDS}-look-${i}`), uris = [...looks, LANDS];
    const looked: string[] = [];
    let hear: (changes: Record<string, unknown>) => void = () => {};
    const projector = stand(uris, async (uri) => { looked.push(uri); return renders(uri); }, (listener) => { hear = listener; });
    hear({ [LANDS]: { modified: true } });
    const flushed = await answerShore(projector, { op: "flush", leaving: true });
    expect(flushed).toMatchObject({ ok: true, drained: true, unwrittenCount: 0 });
    expect(looked).toContain(LANDS);
    expect(looked.length).toBeLessThan(5);
    await projector.stop();
  });

  test("S2 — the flush rides the shore verb as its own op", async () => {
    const projector = stand([LANDS], renders);
    await projector.idle();
    expect(await answerShore(projector, { op: "flush" })).toMatchObject({ ok: true, op: "flush", written: [], writtenCount: 0, unwritten: [], unwrittenCount: 0, drained: true });
    await projector.stop();
  });

  test("S3 — every island answers for itself; none that fails reads as written", async () => {
    const answered = { ok: true, op: "flush", written: [{ uri: LANDS, bagId: BAG }], writtenCount: 1, unwritten: [], unwrittenCount: 0, fileWrites: 1, drained: true };
    const reading = await flushEveryShore([
      { island: "daemon", ask: async () => answered },
      { island: "wiki:home", ask: async () => ({ ok: false, refusal: "no-disk-shore", why: "this island mounts no disk projection" }) },
      { island: "wiki:notes", ask: async () => ({ ok: false, refusal: "engine-terminated", why: "the engine stopped" }) },
      { island: "wiki:thrown", ask: async () => { throw Object.assign(new Error("the island went away"), { reason: "island-gone" }); } },
    ]);
    expect(reading.islands).toEqual([
      { island: "daemon", answered: true, written: [{ uri: LANDS, bagId: BAG }], writtenCount: 1, unwritten: [], unwrittenCount: 0, fileWrites: 1, drained: true },
      { island: "wiki:notes", answered: false, why: "the engine stopped", refusal: "engine-terminated" },
      { island: "wiki:thrown", answered: false, why: "the island went away", refusal: "island-gone" },
    ]);
    expect(reading.whole).toBe(false);
    expect((await flushEveryShore([{ island: "daemon", ask: async () => answered }])).whole).toBe(true);
  });

  test("S3b — every island names the heads it holds before any drains, and each flush carries them all", async () => {
    const carried: Array<Readonly<Record<string, string[][]>>> = [];
    const said: string[] = [];
    const answered = { ok: true, op: "flush", written: [], writtenCount: 0, unwritten: [], unwrittenCount: 0, fileWrites: 0, drained: true };
    const reading = await flushEveryShore([
      { island: "daemon", heads: async () => ({ ok: true, op: "heads", documents: { docA: ["a1"], docB: ["b1", "b2"] } }), ask: async (holds) => { carried.push(holds); return answered; } },
      { island: "wiki:notes", heads: async () => ({ ok: true, op: "heads", documents: { docA: ["a0"] } }), ask: async (holds) => { carried.push(holds); return answered; } },
      { island: "wiki:gone", heads: async () => { throw new Error("the island went away"); }, ask: async (holds) => { carried.push(holds); return answered; } },
    ], (line) => said.push(line.replace(/\d+ms/, "_")));
    expect(reading.whole).toBe(true);
    // A stop some supervisor kills leaves the island it still waited on as the one name missing here.
    expect(said).toEqual(["[shore] flush: every island named its heads by _", ...["daemon", "wiki:notes", "wiki:gone"].map((i) => `[shore] flush: ${i} answered by _, 0 file(s) written`)]);
    expect(carried).toEqual(Array.from({ length: 3 }, () => ({ docA: [["a1"], ["a0"]], docB: [["b1", "b2"]] })));
  });

  test("S3c — a flush that names heads its replica already holds drains as before; a malformed holds refuses by name", async () => {
    const projector = stand([LANDS], renders);
    await projector.idle();
    expect(await answerShore(projector, { op: "flush", holds: { someDoc: [["h1"]] } })).toMatchObject({ ok: true, op: "flush", drained: true });
    expect(await answerShore(projector, { op: "flush", holds: { someDoc: ["h1"] } })).toMatchObject({ ok: false, op: "flush", refusal: "shore-answer-incomplete" });
    expect(await answerShore(projector, { op: "heads" })).toEqual({ ok: true, op: "heads", documents: {} });
    await projector.stop();
  });

  test("RED S4 — the op keeps its verb, and the MCP seat reaches the shore through act", () => {
    expect(SHORE_VERB).toBe("shore");
    expect(SHORE_OPS).toEqual(["list", "sense", "settle", "settle-removal", "restore", "remove", "tombstone", "census", "flush", "base", "heads"]);
    const here = dirname(fileURLToPath(import.meta.url));
    const fixture = JSON.parse(readFileSync(join(here, "../../lararium-sensorium/scripts/fixtures/cli-verbs.json"), "utf8")) as { mirrored: string[]; cli_forms: Record<string, string> };
    expect(fixture.mirrored).toContain("act");
    expect(fixture.cli_forms["act"]).toBe("lar:///<address>");
  });

  test("RED S5 — a lit sibling's shore answers by its face; a flush naming no face reaches every face's projector", async () => {
    let siblingThrows = true;
    const worn = stand([LANDS], renders);
    const sibling = stand([RETRIES], async (uri) => { if (siblingThrows) throw new Error("not yet"); return renders(uri); });
    await Promise.all([worn.idle(), sibling.idle()]);
    const seats = { own: worn, worn: 0, lit: (face: number) => (face === 2 ? sibling : null), litFaces: () => [2] };
    expect(await answerShoreSeats(seats, { op: "list", face: 2 })).toMatchObject({ ok: true, op: "list", face: 2 });
    expect(await answerShoreSeats(seats, { op: "list", face: 0 })).toMatchObject({ ok: true, op: "list", face: 0 });
    const unprojected = await answerShoreSeats(seats, { op: "list", face: 1 });
    expect(unprojected).toMatchObject({ ok: false, refusal: "face-unprojected", face: 1 });
    expect(String(unprojected["why"])).toMatch(/lares vessel census.*lares pulama light 1/);
    expect(await answerShoreSeats(seats, { op: "list", face: "h2" })).toMatchObject({ ok: false, refusal: "face-malformed" });
    // The sibling's failed carrier reads through its face, and a flush naming no face reaches it beside the worn one.
    expect((await answerShoreSeats(seats, { op: "census", face: 2 }))["carriers"]).toEqual([{ state: "failed", uri: RETRIES, bagId: BAG }]);
    siblingThrows = false;
    const flushed = await answerShoreSeats(seats, { op: "flush" });
    expect(flushed).toMatchObject({ ok: true, op: "flush", written: [{ uri: RETRIES, bagId: BAG, face: 2 }], writtenCount: 1, unwrittenCount: 0, faces: [0, 2] });
    // CONTROL: an island with no projector of any face holds no shore; a list naming no face reads the worn one.
    expect(await answerShoreSeats({ own: null, worn: null, lit: () => null, litFaces: () => [] }, { op: "flush" })).toMatchObject({ ok: false, refusal: "no-disk-shore" });
    expect(await answerShoreSeats(seats, { op: "list" })).toMatchObject({ ok: true, op: "list" });
    expect((await answerShoreSeats(seats, { op: "list" }))["face"]).toBeUndefined();
    await worn.stop(); await sibling.stop();
  });

  test("RED S7 — the `base` act pins only what the island reads itself, a seat lands none, and a flush counts each pin that waits", async () => {
    if (root) roots.push(root);
    root = mkdtempSync(join(tmpdir(), "lar-shore-flush-"));
    // The asides lie inside the mirror root: the island reads a file there and refuses one beyond it (`outside-mirror`).
    const aside = join(root, "hand-asides");
    mkdirSync(aside);
    const beyond = mkdtempSync(join(tmpdir(), "lar-shore-flush-beyond-"));
    roots.push(beyond);
    const dir = join(root, ".projection", "synced-tree");
    const rest = { reading: "unread" as "rested" | "waiting" | "unread" };
    const projector = new LarDiskProjector({
      mirrors: [{ bagId: BAG, mirrorRoot: root }],
      carrierFileFn: renders,
      documentOf: () => "doc-lares",
      lineageOf: () => ({ heads: ["h1"], holds: () => true }),
      syncedTree: new SyncedTree(dir, { rests: async () => rest.reading }),
    });
    projector.start({ $tw: { wiki: {
      getTiddler: (title: string) => (title === LANDS ? { fields: { title, "$origin-bag": BAG } } : undefined),
      allTitles: () => [LANDS], addEventListener: () => {}, removeEventListener: () => {},
    } } } as unknown as TW5Engine);
    await projector.idle();
    // The projector wrote its carrier and pinned it under its own document and heads; the rest answers nothing readable, so
    // the pin waits in this island's memory and nothing reaches the directory.
    const [own] = projector.pendingPins();
    expect(own).toMatchObject({ uri: LANDS, bagId: BAG, why: "pending: rest unread" });
    const file = own!.path;
    expect(new SyncedTree(dir).size).toBe(0);
    const made = { disk: "sha256:" + "a".repeat(64), records: "sha256:" + "b".repeat(64), heads: ["evil"], doc: "doc-evil" };

    // A SEAT SETTLES ITS BASES (operator ruling 2026-12-03): the socket reads the op open, and the door answers the asker it booked
    // as it answers a person's gesture; the island still hashes and pins every agreement itself.
    expect(shoreHandCode("shore", { op: "base" })).toBeNull();
    expect(shoreHandCode("wiki-act", { verb: "shore", args: { op: "base" } })).toBeNull();
    expect(shoreHandCode("shore", { op: "settle-removal" })).toBe(SHORE_HAND_CODE);
    expect(await answerShore(projector, { op: "base", bag: BAG, bases: [{ uri: LANDS, file: join(aside, "never-written.mem") }] }, "seat")).toMatchObject({ ok: true, op: "base", unread: 1, recorded: 0 });

    // THE ECHO: the wave names the carrier and its file; the island reads the agreement itself, meets its own pin, and the
    // ask waits with it. Every hash, head and document a caller sends beside the path gets read by no one.
    expect(await answerShore(projector, { op: "base", bag: BAG, bases: [{ uri: LANDS, file, ...made }] })).toMatchObject({ ok: true, op: "base", bag: BAG, recorded: 0, kept: 0, waiting: 1, unread: 0, differs: 0, pendingPinCount: 1, pendingPinUnreadCount: 1, waitingBaseCount: 1 });
    // A FILE BEYOND THE MIRROR ROOT PINS NOTHING, whatever stands in it, and counts apart from an unread one.
    const beyondFile = join(beyond, "copy.mem");
    writeFileSync(beyondFile, readFileSync(file));
    expect(await answerShore(projector, { op: "base", bag: BAG, bases: [{ uri: LANDS, file: beyondFile }] })).toMatchObject({ ok: true, recorded: 0, waiting: 0, unread: 0, differs: 0, outsideMirror: 1, pendingPinCount: 1 });
    // A FILE THE ISLAND CANNOT READ LANDS NOTHING, whatever disk hash the caller sent with it.
    expect(await answerShore(projector, { op: "base", bag: BAG, bases: [{ uri: LANDS, file: join(aside, "never-written.mem"), ...made }] })).toMatchObject({ ok: true, recorded: 0, waiting: 0, unread: 1, differs: 0, pendingPinCount: 1 });
    // A FILE WHOSE WORDS DIFFER FROM THIS ISLAND'S RECORDS LANDS NOTHING: a hand's edit no wave landed stays an edit, and the
    // gate weighs it. No base names it agreed.
    const edited = join(aside, "edited.mem");
    writeFileSync(edited, "title: " + LANDS + "\n\na hand's edit no wave landed\n");
    expect(await answerShore(projector, { op: "base", bag: BAG, bases: [{ uri: LANDS, file: edited, ...made, disk: made.disk }] })).toMatchObject({ ok: true, recorded: 0, unread: 0, differs: 1, pendingPinCount: 1 });
    // A copy that holds the records' own render agrees: the island pins it, under ITS document and heads, on its seal.
    const copy = join(aside, "copy.mem");
    writeFileSync(copy, readFileSync(file));
    expect(await answerShore(projector, { op: "base", bag: BAG, bases: [{ uri: LANDS, file: copy, ...made }] })).toMatchObject({ ok: true, recorded: 1, differs: 0, pendingPinCount: 2 });
    expect(new SyncedTree(dir).size, "nothing rests before its seal").toBe(0);
    // A bag this projector holds no mirror of refuses by name, so the door asks the island that projects it.
    expect(await answerShore(projector, { op: "base", bag: "another-bag", bases: [{ uri: LANDS, file }] })).toMatchObject({ ok: false, refusal: "bag-unprojected" });
    const seats = { own: projector, worn: 0, lit: () => null, litFaces: () => [] };
    expect(await answerShoreSeats(seats, { op: "base", bag: "another-bag", bases: [{ uri: LANDS, file }] })).toMatchObject({ ok: false, refusal: "bag-unprojected" });
    // A base act that names no bag, or a base in another shape, refuses by name.
    expect(await answerShore(projector, { op: "base", bases: [{ uri: LANDS, file }] })).toMatchObject({ ok: false, refusal: "shore-answer-incomplete" });
    expect(await answerShore(projector, { op: "base", bag: BAG, bases: [{ uri: LANDS }] })).toMatchObject({ ok: false, refusal: "shore-answer-incomplete" });

    // NO BASE WAITS SILENT: the flush names every pin that waits, on one projector and across a daemon island's faces alike.
    const flushed = await shoreFlush(projector);
    expect(flushed).toMatchObject({ pendingPinCount: 2, pendingPinUnreadCount: 2, waitingBaseCount: 1 });
    expect(flushed.pendingPins?.map((p) => p.path).sort()).toEqual([copy, file].sort());
    expect(await answerShoreSeats(seats, { op: "flush" })).toMatchObject({ ok: true, pendingPinCount: 2, pendingPinUnreadCount: 2, waitingBaseCount: 1 });
    const reading = await flushEveryShore([{ island: "daemon", ask: () => answerShoreSeats(seats, { op: "flush" }) }]);
    expect(shoreFlushLines(reading).join("\n")).toMatch(/2 base pin\(s\) wait on their seal, 2 on a rest that answered nothing readable, and 1 wave base\(s\) wait with them/);
    // The rest answers: each pin lands with the island's document and heads, never the caller's, and the counts read zero.
    rest.reading = "rested";
    expect(await shoreFlush(projector)).toMatchObject({ pendingPinCount: 0, pendingPinUnreadCount: 0, waitingBaseCount: 0 });
    const tiddlers = new SyncedTree(dir).entries().map((r) => r.base);
    expect(tiddlers.map((r) => r.path).sort()).toEqual([copy, file].sort());
    for (const tiddler of tiddlers) expect(tiddler).toMatchObject({ doc: "doc-lares", heads: ["h1"] });
    expect(tiddlers.some((r) => r.disk === made.disk || r.records === made.records)).toBe(false);
    await projector.stop();
  });

  test("RED S6 — the shore's removal answers read hand-only per op, on the shore verb and through wiki-act; the stuck faces read off the tiddlers", () => {
    for (const op of ["restore", "remove"]) {
      expect(shoreHandCode("shore", { op })).toBe(SHORE_HAND_CODE);
      expect(shoreHandCode("wiki-act", { verb: "shore", args: { op } })).toBe(SHORE_HAND_CODE);
    }
    for (const op of ["list", "sense", "settle", "census", "flush"]) expect(shoreHandCode("shore", { op }), op).toBeNull();
    expect(shoreHandCode("wiki-act", { verb: "tiddler-get", args: { op: "remove" } })).toBeNull();
    const reading = { whole: false, islands: [
      { island: "daemon", answered: true as const, written: [], writtenCount: 0, unwritten: [{ state: "failed" as const, uri: "u", bagId: null, why: "w", face: 2 } as never], unwrittenCount: 1, fileWrites: 0, drained: true },
      { island: "wiki:home", answered: true as const, written: [], writtenCount: 0, unwritten: [{ state: "pending" as const, uri: "v", bagId: null, why: "w" }], unwrittenCount: 1, fileWrites: 0, drained: false },
    ] };
    expect(shoreStuckFaces(reading, 0)).toEqual([0, 2]);
  });
});
