/**
 * AN UNLINK READS THE FILE FIRST.
 *
 * The projector removes a file only where it can prove the file holds nothing a hand added: its bytes
 * equal the disk side of the base that stands at that path, or they say what the records render. This
 * holds at every unlink: the earlier path of a carrier a siting rule moved, a sibling left at an earlier
 * extension, a mirror the carrier left, and the file of a carrier the records dropped. A file that fails
 * the proof stays and goes to the capture door; nothing writes at the new path that reading. Once the
 * capture lands the file's words (or stands them as drafts), the base moves to the file's bytes, and the
 * next reading reads the home agreed and unlinks it. A refused capture leaves the file as the hand left it.
 *
 * The walk: a person edits a carrier's file, then a siting rule moves the carrier. The edit stays where
 * the person left it until the house holds its words; then the move completes.
 *
 * A FILE A CHECKOUT NEVER TRACKED STAYS where the records drop its carrier: it holds the only copy, so no proof
 * of agreement lets it leave. One alert per path names it and the cure; a commit lets it leave and clears the
 * alert. A checkout git cannot read keeps the file too, and says why.
 *
 * Controls: an untouched file at each earlier home leaves as before; a file a second bag still projects
 * to the same path stays.
 */
import { describe, test, expect, afterEach } from "vitest";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { LarDiskProjector } from "./view-projector.js";
import { SyncedTree, syncedTreeKey, syncedPath } from "../src/synced-tree.js";
import { checkoutTracking, type CarrierTracking } from "../src/checkout-carriers.js";
import { carrierBaseRelPath } from "../src/bag-paths.js";
import { refusedFileAlertTitle, untrackedCarrierAlertTitle } from "../src/disk-projector.js";
import { carrierHash } from "@lararium/mesh/crypto";
import type { TW5Engine, CarrierFile } from "@lararium/tw5";
import type { CaptureOutcome, MovedFile } from "../src/disk-projector/entries.js";

let root = "";
afterEach(() => { if (root) { rmSync(root, { recursive: true, force: true }); root = ""; } });

const BAG = "lararium";
const OTHER = "sdm";
const URI = "lar:///ha.ka.ba/probe/moved";
const BODY = "# what the records say\n";
const META = "title: lar:///ha.ka.ba/probe/moved\ntype: text/markdown\n";
const HAND = "# A HAND'S OWN WORDS\n";

interface Stand {
  projector: LarDiskProjector;
  /** Every moved file the projector handed the capture door, in order. */
  captures: MovedFile[];
  /** What the capture door answers; null refuses, so the file stays as the hand left it. */
  answer: ((moved: MovedFile) => Promise<CaptureOutcome>) | null;
  /** What the render shore answers for the carrier right now. */
  file: CarrierFile;
  /** The bag the wiki's resolved view names for the carrier, or null where it holds none. */
  owner: { bag: string | null };
  holding: Set<string>;
  /** The document each bag's records rest in, as the projector's `documentOf` door answers it (none named: none answered). */
  docs: Record<string, string>;
  /** The history each bag's document holds, as the projector's `lineageOf` door answers it: the heads it stands at, and every head it holds. */
  lineage: Record<string, { heads: string[]; holds: string[] }>;
  /** The alerts the projector raised in the wiki, by title. */
  alerts: Map<string, Record<string, unknown>>;
  /** The Synced tree as the directory holds it now. */
  tree: () => SyncedTree;
  at: (rel: string, bag?: string) => string;
  reboot: () => Promise<void>;
}

function stand(mirrorRoots: Record<string, string> = { [BAG]: BAG, [OTHER]: OTHER }, untrackedAt?: CarrierTracking): Stand {
  root = mkdtempSync(join(tmpdir(), "lar-unlink-reads-"));
  const tree = (): SyncedTree => new SyncedTree(join(root, ".projection", "synced-tree"));
  const s = {
    captures: [] as MovedFile[], answer: null as Stand["answer"],
    file: { ext: ".md", body: BODY, metaBody: META, relPath: "a/note.md", encoding: "utf8" } as CarrierFile,
    owner: { bag: BAG as string | null }, holding: new Set<string>([BAG]),
    docs: {} as Record<string, string>,
    lineage: {} as Stand["lineage"],
    alerts: new Map<string, Record<string, unknown>>(),
  };
  const engine = { $tw: { wiki: {
    getTiddler: (title: string) => (s.alerts.has(title) ? { fields: s.alerts.get(title) }
      : title === URI && s.owner.bag !== null ? { fields: { title, "rig-bag": s.owner.bag } } : undefined),
    addTiddler: (fields: Record<string, unknown>) => { s.alerts.set(String(fields["title"]), fields); },
    deleteTiddler: (title: string) => { s.alerts.delete(title); },
    allTitles: () => (s.owner.bag !== null ? [URI] : []),
    addEventListener: () => {}, removeEventListener: () => {},
  } } } as unknown as TW5Engine;
  const make = (): LarDiskProjector => {
    const projector = new LarDiskProjector({
      mirrors: Object.entries(mirrorRoots).map(([bagId, dir]) => ({ bagId, mirrorRoot: join(root, dir) })),
      carrierFileFn: async () => out.file,
      bagsHolding: async () => [...s.holding],
      documentOf: (bagId: string) => s.docs[bagId] ?? null,
      lineageOf: (bagId: string) => {
        const held = s.lineage[bagId];
        return held === undefined ? null : { heads: held.heads, holds: (named: readonly string[]) => named.every((head) => held.holds.includes(head)) };
      },
      syncedTree: tree(),
      capture: async (moved) => {
        out.captures.push(moved);
        return out.answer !== null ? out.answer(moved) : { kind: "refused", why: "the vector's door refuses" };
      },
      ...(untrackedAt ? { untrackedAt } : {}),
    });
    projector.start(engine);
    return projector;
  };
  const out: Stand = {
    ...s, projector: null as unknown as LarDiskProjector, tree,
    at: (rel: string, bag = BAG): string => join(root, mirrorRoots[bag]!, rel),
    reboot: async (): Promise<void> => { await out.projector.stop(); out.projector = make(); await out.projector.idle(); },
  };
  out.projector = make();
  return out;
}
const read = (p: string): string => readFileSync(p, "utf-8");

describe("a siting rule moves a carrier with a hand edit standing at the earlier path", () => {
  test("the edit stays, nothing writes at the new path, and the earlier file goes to capture", async () => {
    const s = stand();
    await s.projector.idle();
    expect(read(s.at("a/note.md"))).toBe(BODY);
    writeFileSync(s.at("a/note.md"), HAND, "utf-8");           // a person edits the file by hand
    s.file = { ...s.file, relPath: "b/note.md" };               // and a siting rule moves the carrier
    await s.projector.sense([URI]);

    expect(read(s.at("a/note.md"))).toBe(HAND);
    expect(existsSync(s.at("a/note.md.meta"))).toBe(true);
    expect(existsSync(s.at("b/note.md"))).toBe(false);
    expect(s.captures).toHaveLength(1);
    expect(s.captures[0]).toMatchObject({ bagId: BAG, uri: URI, path: s.at("a/note.md"), disk: carrierHash(HAND, META) });
    // Nothing holds between readings: the next reading reads the file afresh, hands it again, and still writes nothing.
    await s.projector.sense([URI]);
    expect(s.captures.every((c) => c.path === s.at("a/note.md"))).toBe(true);
    expect(read(s.at("a/note.md"))).toBe(HAND);
    expect(existsSync(s.at("b/note.md"))).toBe(false);
  });

  test("CONTROL: with the earlier file untouched, the move unlinks it and writes the new path", async () => {
    const s = stand();
    await s.projector.idle();
    s.file = { ...s.file, relPath: "b/note.md" };
    await s.projector.sense([URI]);
    expect(existsSync(s.at("a/note.md"))).toBe(false);
    expect(existsSync(s.at("a/note.md.meta"))).toBe(false);
    expect(read(s.at("b/note.md"))).toBe(BODY);
    expect(s.captures).toEqual([]);
  });

  test("captured: the base moves to the hand's bytes, and the next reading unlinks the earlier file and writes the new path", async () => {
    const s = stand();
    await s.projector.idle();
    writeFileSync(s.at("a/note.md"), HAND, "utf-8");
    s.file = { ...s.file, relPath: "b/note.md" };
    // The door lands the file's words in the records, as the island's capture does where only the disk moved.
    s.answer = async () => { s.file = { ...s.file, body: HAND }; return { kind: "landed" }; };
    await s.projector.sense([URI]);
    await s.projector.idle();
    expect(s.captures).toHaveLength(1);
    expect(existsSync(s.at("a/note.md"))).toBe(false);
    expect(existsSync(s.at("a/note.md.meta"))).toBe(false);
    expect(read(s.at("b/note.md"))).toBe(HAND);
    expect(s.tree().baseAt(syncedTreeKey(BAG, URI), s.at("a/note.md"))).toBeNull();
  });

  test("CONTROL: a refused capture moves no base, so the earlier file stays and nothing writes at the new path", async () => {
    const s = stand();
    await s.projector.idle();
    writeFileSync(s.at("a/note.md"), HAND, "utf-8");
    s.file = { ...s.file, relPath: "b/note.md" };
    s.answer = async () => ({ kind: "refused", why: "the words fail the ingest grade" });
    await s.projector.sense([URI]);
    await s.projector.idle();
    expect(read(s.at("a/note.md"))).toBe(HAND);
    expect(existsSync(s.at("b/note.md"))).toBe(false);
    expect(s.tree().baseAt(syncedTreeKey(BAG, URI), s.at("a/note.md"))?.disk).toBe(carrierHash(BODY, META));
  });

  test("settled by the records coming to say what the earlier file says: the move then completes", async () => {
    const s = stand();
    await s.projector.idle();
    writeFileSync(s.at("a/note.md"), HAND, "utf-8");
    s.file = { ...s.file, relPath: "b/note.md" };
    await s.projector.sense([URI]);
    expect(s.captures).toHaveLength(1);
    s.file = { ...s.file, body: HAND };                         // the ingest leg adopted the hand's words
    await s.projector.sense([URI]);
    expect(existsSync(s.at("a/note.md"))).toBe(false);
    expect(read(s.at("b/note.md"))).toBe(HAND);
    expect(s.captures).toHaveLength(1);                         // the agreed home needed no second capture
  });

  test("a vessel that restarted between the edit and the move still reads the earlier path: the base names it", async () => {
    const s = stand();
    await s.projector.idle();
    writeFileSync(s.at("a/note.md"), HAND, "utf-8");
    s.file = { ...s.file, relPath: "b/note.md" };
    await s.reboot();                                           // the projector's siting memory starts empty
    expect(read(s.at("a/note.md"))).toBe(HAND);
    expect(existsSync(s.at("b/note.md"))).toBe(false);
    expect(s.captures.length).toBeGreaterThan(0);
    expect(s.captures.every((c) => c.path === s.at("a/note.md"))).toBe(true);
  });
});

describe("a filetype change leaves a sibling at the earlier extension", () => {
  test("a hand-edited sibling stays and goes to capture; an untouched one leaves", async () => {
    const edited = stand();
    edited.file = { ext: ".md", body: BODY, metaBody: META, encoding: "utf8" };
    await edited.projector.idle();
    const md = edited.at("ha.ka.ba/probe/moved.md");
    writeFileSync(md, HAND, "utf-8");
    edited.file = { ext: ".tid", body: `title: ${URI}\n\nwhat the records say\n`, encoding: "utf8" };
    await edited.projector.sense([URI]);
    expect(read(md)).toBe(HAND);
    expect(existsSync(edited.at("ha.ka.ba/probe/moved.tid"))).toBe(false);
    expect(edited.captures.map((c) => c.path)).toEqual([md]);
    rmSync(root, { recursive: true, force: true });

    const clean = stand();
    clean.file = { ext: ".md", body: BODY, metaBody: META, encoding: "utf8" };
    await clean.projector.idle();
    clean.file = { ext: ".tid", body: `title: ${URI}\n\nwhat the records say\n`, encoding: "utf8" };
    await clean.projector.sense([URI]);
    expect(existsSync(clean.at("ha.ka.ba/probe/moved.md"))).toBe(false);
    expect(existsSync(clean.at("ha.ka.ba/probe/moved.md.meta"))).toBe(false);
    expect(existsSync(clean.at("ha.ka.ba/probe/moved.tid"))).toBe(true);
    expect(clean.captures).toEqual([]);
  });
});

describe("the records dropped a carrier whose file a hand edited", () => {
  test("the file stays and goes to capture; once captured, the next reading unlinks it", async () => {
    const s = stand();
    await s.projector.idle();
    writeFileSync(s.at("a/note.md"), HAND, "utf-8");
    s.owner.bag = null; s.holding.clear();                      // the carrier left the records
    await s.projector.sense([URI]);
    expect(read(s.at("a/note.md"))).toBe(HAND);
    expect(s.captures).toHaveLength(1);
    expect(s.captures[0]).toMatchObject({ path: s.at("a/note.md"), disk: carrierHash(HAND, META), records: null });
    // Refused, the file stays reading after reading.
    await s.projector.sense([URI]);
    expect(read(s.at("a/note.md"))).toBe(HAND);
    // The door takes the words (here as drafts beside the records): the base moves to them, and the next reading unlinks.
    s.answer = async () => ({ kind: "landed" });
    await s.projector.sense([URI]);
    await s.projector.idle();
    expect(existsSync(s.at("a/note.md"))).toBe(false);
    expect(existsSync(s.at("a/note.md.meta"))).toBe(false);
    expect(s.tree().bases(syncedTreeKey(BAG, URI))).toEqual([]);
  });

  test("a vessel that restarted before the records dropped the carrier still reads the ruled path: the base names it", async () => {
    const s = stand();
    await s.projector.idle();
    writeFileSync(s.at("a/note.md"), HAND, "utf-8");
    await s.projector.stop();
    s.owner.bag = null; s.holding.clear();                      // the records drop it while the vessel rests
    await s.reboot();                                           // no siting memory, and no tiddler to re-run the rule
    await s.projector.sense([URI]);
    expect(read(s.at("a/note.md"))).toBe(HAND);
    expect(s.captures.length).toBeGreaterThan(0);
    expect(s.captures.every((c) => c.path === s.at("a/note.md"))).toBe(true);
  });

  test("a foreign title the address siting rule sites nowhere still gets read at its base's path after a restart", async () => {
    const s = stand();
    const TITLE = "My Notes";
    const live = { on: true };
    await s.projector.stop();
    const tree = new SyncedTree(join(root, ".projection", "foreign-tree.json"));
    const captured: string[] = [];
    const make = (): LarDiskProjector => {
      const p = new LarDiskProjector({
        mirrors: [{ bagId: BAG, mirrorRoot: join(root, "foreign") }],
        carrierFileFn: async () => ({ ext: ".tid", body: `title: ${TITLE}\n\nwhat the records say\n`, defaultRelPath: "My Notes.tid", encoding: "utf8" }),
        syncedTree: tree,
        capture: async (moved) => { captured.push(moved.path); return { kind: "refused", why: "the vector's door refuses" }; },
      });
      p.start({ $tw: { wiki: { getTiddler: (t: string) => (t === TITLE && live.on ? { fields: { title: t, "rig-bag": BAG } } : undefined), allTitles: () => (live.on ? [TITLE] : []), addEventListener: () => {}, removeEventListener: () => {} } } } as unknown as TW5Engine);
      return p;
    };
    const first = make();
    await first.idle();
    const file = join(root, "foreign", "My Notes.tid");
    expect(existsSync(file)).toBe(true);
    await first.stop();
    writeFileSync(file, `title: ${TITLE}\n\nA HAND'S OWN WORDS\n`, "utf-8");
    live.on = false;
    const second = make();
    await second.sense([TITLE]);
    expect(read(file)).toContain("A HAND'S OWN WORDS");
    expect(captured.length).toBeGreaterThan(0);
    expect(captured.every((path) => path === file)).toBe(true);
  });

  test("a refused file stays as the hand left it and one alert says why in its wiki; the alert leaves with those bytes", async () => {
    const s = stand({ [BAG]: BAG });
    await s.projector.idle();
    const file = s.at("a/note.md"), alert = refusedFileAlertTitle(file);
    s.answer = async () => ({ kind: "refused", why: "the title inside names another page" });
    writeFileSync(file, HAND);
    await s.projector.sense([URI]);
    expect(read(file), "nothing writes over the hand's words").toBe(HAND);
    expect(s.alerts.get(alert)).toMatchObject({ tags: "$:/tags/Alert", "alert-kind": "refused-file", path: file, uri: URI, bag: BAG });
    expect(String(s.alerts.get(alert)!["text"])).toContain("the title inside names another page");
    writeFileSync(file, BODY);
    await s.projector.sense([URI]);
    expect(s.alerts.has(alert), "the hand put the page's own words back").toBe(false);
  });

  test("an untouched file a checkout never tracked stays, one alert names it and the cure; a commit lets it leave", async () => {
    const s = stand({ [BAG]: BAG }, checkoutTracking(() => null));
    const git = (...a: string[]): void => {
      const r = spawnSync("git", ["-c", "user.name=Heron", "-c", "user.email=heron@probe.invalid", ...a], { cwd: root, encoding: "utf8", env: { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_"))), GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" } });
      if (r.status !== 0) throw new Error(`git ${a.join(" ")}: ${r.stderr}`);
    };
    git("init", "-q");
    await s.projector.idle();
    const file = s.at("a/note.md");
    expect(read(file)).toBe(BODY);
    s.owner.bag = null; s.holding.clear();                      // a re-found takes the record
    await s.projector.sense([URI]);
    expect(read(file)).toBe(BODY);
    expect(existsSync(`${file}.meta`)).toBe(true);
    const alert = s.alerts.get(untrackedCarrierAlertTitle(file));
    expect(alert).toMatchObject({ tags: "$:/tags/Alert", "alert-kind": "untracked-carrier", path: file, uri: URI, bag: BAG });
    expect(String(alert!["text"])).toMatch(/Commit it, or remove it by hand/);
    expect(s.captures).toEqual([]);
    // Committed, the file holds a copy elsewhere: the next pass lets it leave and the alert clears.
    git("add", "-A"); git("commit", "-q", "-m", "lar:///probe.keeps.the-note/commit");
    await s.projector.sense([URI]);
    expect(existsSync(file)).toBe(false);
    expect(s.alerts.size).toBe(0);
  });

  test("a checkout git cannot read keeps the file, and the alert says why", async () => {
    const s = stand({ [BAG]: BAG }, () => ({ why: "git cannot run in this runtime" }));
    await s.projector.idle();
    s.owner.bag = null; s.holding.clear();
    await s.projector.sense([URI]);
    expect(read(s.at("a/note.md"))).toBe(BODY);
    expect(String(s.alerts.get(untrackedCarrierAlertTitle(s.at("a/note.md")))!["text"])).toMatch(/git cannot run in this runtime/);
  });

  test("CONTROL: an untouched file leaves with its carrier", async () => {
    const s = stand();
    await s.projector.idle();
    s.owner.bag = null; s.holding.clear();
    await s.projector.sense([URI]);
    expect(existsSync(s.at("a/note.md"))).toBe(false);
    expect(existsSync(s.at("a/note.md.meta"))).toBe(false);
    expect(s.captures).toEqual([]);
  });

  test("a base a sibling pinned inside the mirror after this projector loaded gets read before the homes settle", async () => {
    const s = stand();
    await s.projector.idle();
    // The ingest gesture, a separate process over the same tree, pins a base at a second file inside the
    // mirror (a path an earlier siting left the carrier at). This projector loaded the tree before that.
    const sited = s.at("z/note.md");
    mkdirSync(dirname(sited), { recursive: true });
    writeFileSync(sited, BODY, "utf-8");
    writeFileSync(`${sited}.meta`, META, "utf-8");
    new SyncedTree(join(root, ".projection", "synced-tree")).set(syncedTreeKey(BAG, URI), syncedPath(sited), carrierHash(BODY, META));
    s.owner.bag = null; s.holding.clear();                      // the records drop the carrier
    await s.projector.sense([URI]);
    expect(existsSync(s.at("a/note.md"))).toBe(false);
    expect(existsSync(sited)).toBe(false);                      // agreed with its base, so it left with the carrier
    expect(existsSync(`${sited}.meta`)).toBe(false);
    expect(new SyncedTree(join(root, ".projection", "synced-tree")).bases(syncedTreeKey(BAG, URI))).toEqual([]);
    expect(s.captures).toEqual([]);
  });

  test("CONTROL: a file a second bag still projects to the same path stays, whatever the first bag's base says", async () => {
    const s = stand({ [BAG]: "shared", [OTHER]: "shared" });
    await s.projector.idle();
    s.owner.bag = null; s.holding.clear(); s.holding.add(OTHER);   // the first bag dropped it; the second holds it
    await s.projector.sense([URI]);
    expect(read(s.at("a/note.md"))).toBe(BODY);
    expect(s.captures).toEqual([]);
  });
});

/**
 * THE INGEST GESTURE READS A SOURCE WHEREVER A PERSON KEEPS IT, and pins the base at the file it read. A
 * holding directory beside the mirror lies outside every mirror root: the projector's ward would refuse a
 * write there, so no unlink may reach it either. The walk: a person ingests a note from a holding directory
 * and keeps the source.
 */
describe("a base that names a file outside the mirror names no home of it", () => {
  /** The gesture's own pin: a sibling writer over the same tree file, as `lares ingest` holds one. */
  function ingestedFromBeside(): string {
    const held = join(root, "holding", "a", "note.md");
    mkdirSync(dirname(held), { recursive: true });
    writeFileSync(held, BODY, "utf-8");
    writeFileSync(`${held}.meta`, META, "utf-8");
    const gesture = new SyncedTree(join(root, ".projection", "synced-tree"));
    gesture.set(syncedTreeKey(BAG, URI), syncedPath(held), carrierHash(BODY, META));
    return held;
  }

  test("the source a person ingested from beside the mirror stays whole while the mirror takes its file", async () => {
    const s = stand();
    await s.projector.idle();
    await s.projector.stop();
    const held = ingestedFromBeside();
    await s.reboot();
    await s.projector.sense([URI]);
    expect(read(held)).toBe(BODY);
    expect(read(`${held}.meta`)).toBe(META);
    expect(read(s.at("a/note.md"))).toBe(BODY);
    expect(s.captures).toEqual([]);
  });

  test("the records drop the carrier: the source beside the mirror still stays", async () => {
    const s = stand();
    await s.projector.idle();
    await s.projector.stop();
    const held = ingestedFromBeside();
    s.owner.bag = null; s.holding.clear();
    await s.reboot();
    await s.projector.sense([URI]);
    expect(read(held)).toBe(BODY);
    expect(read(`${held}.meta`)).toBe(META);
    expect(s.captures).toEqual([]);
  });

  test("CONTROL: a base that names a ruled path inside the mirror still gets read and unlinked after a restart", async () => {
    const s = stand();
    await s.projector.idle();
    s.file = { ...s.file, relPath: "b/note.md" };
    await s.reboot();
    expect(existsSync(s.at("a/note.md"))).toBe(false);
    expect(read(s.at("b/note.md"))).toBe(BODY);
    expect(s.captures).toEqual([]);
  });
});

describe("a carrier left one mirror for another", () => {
  test("a hand-edited file in the mirror it left stays and goes to capture; an untouched one leaves", async () => {
    const s = stand();
    await s.projector.idle();
    writeFileSync(s.at("a/note.md"), HAND, "utf-8");
    s.owner.bag = OTHER; s.holding.clear(); s.holding.add(OTHER);
    await s.projector.sense([URI]);
    expect(read(s.at("a/note.md", OTHER))).toBe(BODY);
    expect(read(s.at("a/note.md"))).toBe(HAND);
    expect(s.captures.map((c) => c.bagId)).toEqual([BAG]);
    await s.projector.sense([URI]);
    expect(new Set(s.captures.map((c) => c.path))).toEqual(new Set([s.at("a/note.md")]));
    expect(read(s.at("a/note.md"))).toBe(HAND);
    rmSync(root, { recursive: true, force: true });

    const clean = stand();
    await clean.projector.idle();
    clean.owner.bag = OTHER; clean.holding.clear(); clean.holding.add(OTHER);
    await clean.projector.sense([URI]);
    expect(read(clean.at("a/note.md", OTHER))).toBe(BODY);
    expect(existsSync(clean.at("a/note.md"))).toBe(false);
    expect(clean.captures).toEqual([]);
  });

  test("the mirror it moved into already holds its bytes: nothing writes there, and the untouched file it left still leaves", async () => {
    // The seed's road for a leaf bag: LOAD onto the wiki's working layer (whose mirror writes the file), then
    // MOVE the layer into canon, whose mirror already holds the same bytes. The canon flush writes nothing,
    // and the file in the working layer's mirror must leave all the same, or a copy of canon rests there.
    const s = stand();
    await s.projector.idle();
    expect(read(s.at("a/note.md"))).toBe(BODY);
    mkdirSync(dirname(s.at("a/note.md", OTHER)), { recursive: true });
    writeFileSync(s.at("a/note.md", OTHER), BODY, "utf-8");
    writeFileSync(s.at("a/note.md.meta", OTHER), META, "utf-8");
    s.owner.bag = OTHER; s.holding.clear(); s.holding.add(OTHER);
    await s.projector.sense([URI]);
    expect(read(s.at("a/note.md", OTHER))).toBe(BODY);
    expect(existsSync(s.at("a/note.md"))).toBe(false);
    expect(existsSync(s.at("a/note.md.meta"))).toBe(false);
    expect(s.captures).toEqual([]);
  });

  test("CONTROL: the bag it shadows still holds it: the file in that mirror stays when the other flush writes nothing", async () => {
    const s = stand();
    await s.projector.idle();
    mkdirSync(dirname(s.at("a/note.md", OTHER)), { recursive: true });
    writeFileSync(s.at("a/note.md", OTHER), BODY, "utf-8");
    writeFileSync(s.at("a/note.md.meta", OTHER), META, "utf-8");
    s.owner.bag = OTHER; s.holding.add(OTHER);
    await s.projector.sense([URI]);
    expect(read(s.at("a/note.md"))).toBe(BODY);
    expect(s.captures).toEqual([]);
  });
});

describe("a file answers only to the document whose records its base read", () => {
  // Each face of a vessel mounts its OWN working layer document for an unshared wiki, and every face's document serves one
  // bag id over one mirror root. The base names the document its records side read, so a pass under another face's
  // document never judges that file.
  const KEY = syncedTreeKey(BAG, URI);

  test("another document's pass finds the carrier in a second bag: the first document's file stays, its base stands, and nothing goes to capture", async () => {
    const s = stand();
    s.docs[BAG] = "automerge:face-a";
    await s.projector.idle();
    expect(read(s.at("a/note.md"))).toBe(BODY);
    // Another face stands worn: its own document serves the bag, holds no such carrier, and the view resolves the
    // carrier from the second bag (canon under a working copy the other face forked).
    s.docs[BAG] = "automerge:face-b";
    s.owner.bag = OTHER; s.holding.clear(); s.holding.add(OTHER);
    await s.projector.sense([URI]);
    expect(read(s.at("a/note.md", OTHER))).toBe(BODY);
    expect(read(s.at("a/note.md"))).toBe(BODY);
    expect(existsSync(s.at("a/note.md.meta"))).toBe(true);
    expect(s.tree().baseAt(KEY, s.at("a/note.md"))?.doc).toBe("automerge:face-a");
    expect(s.captures).toEqual([]);
  });

  test("CONTROL: the same document's pass finds the carrier in a second bag: its own untouched file leaves", async () => {
    const s = stand();
    s.docs[BAG] = "automerge:face-a";
    await s.projector.idle();
    s.owner.bag = OTHER; s.holding.clear(); s.holding.add(OTHER);
    await s.projector.sense([URI]);
    expect(read(s.at("a/note.md", OTHER))).toBe(BODY);
    expect(existsSync(s.at("a/note.md"))).toBe(false);
    expect(s.tree().baseAt(KEY, s.at("a/note.md"))).toBeNull();
  });

  test("another document's records hold no such carrier: the first document's file and base stay", async () => {
    const s = stand();
    s.docs[BAG] = "automerge:face-a";
    await s.projector.idle();
    s.docs[BAG] = "automerge:face-b";
    s.owner.bag = null; s.holding.clear();
    await s.reboot();
    await s.projector.sense([URI]);
    expect(read(s.at("a/note.md"))).toBe(BODY);
    expect(s.tree().baseAt(KEY, s.at("a/note.md"))?.doc).toBe("automerge:face-a");
    expect(s.captures).toEqual([]);
  });

  test("two documents hold one title: the second writes nothing over the first's file and hands it to no capture", async () => {
    const s = stand();
    s.docs[BAG] = "automerge:face-a";
    await s.projector.idle();
    s.docs[BAG] = "automerge:face-b";
    s.file = { ...s.file, body: "# what the second face's records say\n" };
    await s.reboot();
    expect(read(s.at("a/note.md"))).toBe(BODY);
    expect(s.tree().baseAt(KEY, s.at("a/note.md"))?.doc).toBe("automerge:face-a");
    // The file mirrors the first document's records: this document's pass neither writes over it nor captures it.
    expect(s.captures).toEqual([]);
  });

  test("CONTROL: one document's records move: its own file takes the new render", async () => {
    const s = stand();
    s.docs[BAG] = "automerge:face-a";
    await s.projector.idle();
    s.file = { ...s.file, body: "# what the records say now\n" };
    await s.reboot();
    expect(read(s.at("a/note.md"))).toBe("# what the records say now\n");
    expect(s.captures).toEqual([]);
  });
});

describe("a base names the history its records side read: records that fell behind it write nothing", () => {
  // THE WORN-HOUSE LOSS (2026-11-25). A put landed newer words in a wiki's working document and the file agreed; that
  // save never rested. The vessel stood again, the document read back as it stood before the put, and the projector
  // read `disk == base, records != base` as records that moved on: it wrote the older render over the tracked file.
  // Two hashes cannot tell records that moved on from records that lost history. The base's heads can.
  const KEY = syncedTreeKey(BAG, URI);
  const NEWER = "# what the records say, with a bullet a later write added\n";
  /** A write lands in the records at head `h2` and the file takes it; then the document reads back at `h1`, without it. */
  const agreeThenFallBehind = async (): Promise<Stand> => {
    const s = stand();
    s.docs[BAG] = "automerge:working";
    s.lineage[BAG] = { heads: ["h1"], holds: ["h1"] };
    await s.projector.idle();
    s.file = { ...s.file, body: NEWER };
    s.lineage[BAG] = { heads: ["h2"], holds: ["h1", "h2"] };
    await s.projector.sense([URI]);
    expect(read(s.at("a/note.md"))).toBe(NEWER);
    expect(s.tree().baseAt(KEY, s.at("a/note.md"))?.heads).toEqual(["h2"]);
    s.file = { ...s.file, body: BODY };
    s.lineage[BAG] = { heads: ["h1"], holds: ["h1"] };
    return s;
  };

  test("the document reads back without the agreed write: the file keeps its newer words and goes to capture, behind", async () => {
    const s = await agreeThenFallBehind();
    await s.reboot();
    expect(read(s.at("a/note.md"))).toBe(NEWER);
    expect(s.tree().baseAt(KEY, s.at("a/note.md"))?.heads).toEqual(["h2"]);
    expect(s.captures.length).toBeGreaterThan(0);
    // The door hears that the file holds the newer words: its base agrees with the file, and the records fell behind it.
    expect(s.captures[0]).toMatchObject({ path: s.at("a/note.md"), disk: carrierHash(NEWER, META), behind: true });
    expect(s.captures[0]!.base?.disk).toBe(carrierHash(NEWER, META));
    // A refused capture writes nothing, reading after reading.
    await s.projector.sense([URI]);
    expect(read(s.at("a/note.md"))).toBe(NEWER);
  });

  test("the file moved too while the records fell behind: it still goes to capture behind, and the hand's words stay", async () => {
    const s = await agreeThenFallBehind();
    writeFileSync(s.at("a/note.md"), HAND, "utf-8");
    await s.reboot();
    expect(read(s.at("a/note.md"))).toBe(HAND);
    expect(s.captures.length).toBeGreaterThan(0);
    expect(s.captures.at(-1)).toMatchObject({ disk: carrierHash(HAND, META), behind: true });
  });

  test("the file vanished while the records fell behind: the carrier pends and asks, nothing re-projects and nothing tombstones", async () => {
    const s = await agreeThenFallBehind();
    rmSync(s.at("a/note.md")); rmSync(s.at("a/note.md.meta"), { force: true });
    await s.reboot();
    expect(existsSync(s.at("a/note.md"))).toBe(false);
    expect(s.projector.pendingRemovals().map((p) => p.uri)).toEqual([URI]);
    expect(s.tree().baseAt(KEY, s.at("a/note.md"))?.heads).toEqual(["h2"]);
    expect(s.captures).toEqual([]);
  });

  test("a capture of the file's words moves the base to them at the records' new heads, and nothing writes over the file", async () => {
    const s = await agreeThenFallBehind();
    // The door stands the newer words inside the house (the island's capture drafts a file whose records fell behind).
    s.answer = async () => { s.file = { ...s.file, body: NEWER }; s.lineage[BAG] = { heads: ["h3"], holds: ["h1", "h3"] }; return { kind: "landed" }; };
    await s.reboot();
    await s.projector.idle();
    expect(read(s.at("a/note.md"))).toBe(NEWER);
    expect(s.tree().baseAt(KEY, s.at("a/note.md"))).toMatchObject({ disk: carrierHash(NEWER, META), heads: ["h3"] });
  });

  test("a blank document stands in for one that failed to load: the file its base agrees with stays, and goes to capture behind", async () => {
    const s = await agreeThenFallBehind();
    s.owner.bag = null; s.holding.clear();                      // the stand-in holds no such carrier
    s.lineage[BAG] = { heads: ["blank"], holds: ["blank"] };
    await s.reboot();
    await s.projector.sense([URI]);
    expect(read(s.at("a/note.md"))).toBe(NEWER);
    expect(s.tree().baseAt(KEY, s.at("a/note.md"))?.heads).toEqual(["h2"]);
    expect(s.captures.length).toBeGreaterThan(0);
    expect(s.captures.every((c) => c.behind === true)).toBe(true);
  });

  test("the lost history returns (the document hydrates late): the file reads agreed and nothing wrote meanwhile", async () => {
    const s = await agreeThenFallBehind();
    await s.reboot();
    expect(s.captures.length).toBeGreaterThan(0);
    s.file = { ...s.file, body: NEWER };
    s.lineage[BAG] = { heads: ["h2"], holds: ["h1", "h2"] };
    const before = s.captures.length;
    await s.projector.sense([URI]);
    expect(read(s.at("a/note.md"))).toBe(NEWER);
    expect(s.captures).toHaveLength(before);
  });

  test("CONTROL: records that moved on from the agreement still hold its heads: the file takes the new render", async () => {
    const s = stand();
    s.docs[BAG] = "automerge:working";
    s.lineage[BAG] = { heads: ["h1"], holds: ["h1"] };
    await s.projector.idle();
    s.file = { ...s.file, body: NEWER };
    s.lineage[BAG] = { heads: ["h2"], holds: ["h1", "h2"] };
    await s.reboot();
    expect(read(s.at("a/note.md"))).toBe(NEWER);
    expect(s.captures).toEqual([]);
  });

  test("CONTROL: records that dropped a carrier after the agreement still hold its heads: the untouched file leaves", async () => {
    const s = stand();
    s.docs[BAG] = "automerge:working";
    s.lineage[BAG] = { heads: ["h1"], holds: ["h1"] };
    await s.projector.idle();
    s.owner.bag = null; s.holding.clear();
    s.lineage[BAG] = { heads: ["h2"], holds: ["h1", "h2"] };
    await s.projector.sense([URI]);
    expect(existsSync(s.at("a/note.md"))).toBe(false);
    expect(s.captures).toEqual([]);
  });

  test("CONTROL: a base that names no heads vouches as before, and a store that answers no history pins none", async () => {
    const s = stand();
    s.docs[BAG] = "automerge:working";
    await s.projector.idle();
    expect("heads" in s.tree().baseAt(KEY, s.at("a/note.md"))!).toBe(false);
    s.file = { ...s.file, body: NEWER };
    s.lineage[BAG] = { heads: ["h9"], holds: ["h9"] };
    await s.reboot();
    expect(read(s.at("a/note.md"))).toBe(NEWER);
    expect(s.captures).toEqual([]);
  });
});

/**
 * A FLOOR TWIN THE HOUSE NEVER INGESTED (kīnā capture-unlinks-floor-twins): a hand commits into a realm bag leaf a file
 * whose title the floor already answers, byte for byte. The view answers that title from a bag no mirror holds, so the
 * reconcile settles the realm mirror's file as a dropped carrier's. No base ever stood at that path: the house never wrote
 * the file and never ingested it, so nothing proves it holds only the house's words. It stays, and no capture reads it.
 */
describe("a twin of a title the view answers from an unmirrored bag rests in a mirror the house never wrote", () => {
  const FLOOR = "floor";
  const twin = (s: Stand): string => {
    // The address siting rule names the twin's path: the realm leaf holds it where the title sites.
    const path = s.at(`${carrierBaseRelPath(URI)}.md`, OTHER);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, BODY, "utf-8");
    writeFileSync(`${path}.meta`, META, "utf-8");
    return path;
  };

  test("RED: the twin stays on disk, no capture reads it, and a second reading still leaves it", async () => {
    const s = stand({ [OTHER]: OTHER });
    s.owner.bag = FLOOR; s.holding.clear(); s.holding.add(FLOOR);
    await s.projector.idle();
    const path = twin(s);
    // The door would take the words (as drafts), and a pinned base would then let the next reading unlink the file.
    s.answer = async () => ({ kind: "landed" });
    await s.projector.sense([URI]);
    await s.projector.idle();
    await s.projector.sense([URI]);
    await s.projector.idle();
    expect(read(path)).toBe(BODY);
    expect(read(`${path}.meta`)).toBe(META);
    expect(s.captures).toEqual([]);
    expect(s.tree().bases(syncedTreeKey(OTHER, URI))).toEqual([]);
  });

  test("CONTROL: a file the house wrote there (its base stands) still leaves once the records drop it", async () => {
    const s = stand({ [OTHER]: OTHER });
    s.owner.bag = OTHER; s.holding.clear(); s.holding.add(OTHER);
    await s.projector.sense([URI]);
    await s.projector.idle();
    expect(read(s.at("a/note.md", OTHER))).toBe(BODY);
    s.owner.bag = FLOOR; s.holding.clear(); s.holding.add(FLOOR);
    await s.projector.sense([URI]);
    await s.projector.idle();
    expect(existsSync(s.at("a/note.md", OTHER))).toBe(false);
    expect(s.captures).toEqual([]);
  });
});
