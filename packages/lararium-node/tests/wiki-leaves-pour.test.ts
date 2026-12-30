/**
 * EVERY WIKI LEAF POURS (reorg §0, "Sub-roots own many", operator 2026-12-09): `faces/<pet>/` and `realms/<pet>/` each name an
 * owner holding `wikis/<slug>/` one or many, and a face's pour reads every leaf off the disk (never off a label a fresh house
 * has yet to write), each through INGEST into its own wiki, and names each leaf it could not pour.
 */
import { describe, test, expect, beforeEach, afterEach } from "vitest";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { carrierHash } from "@lararium/mesh/crypto";
import { VERB_RESULT_KEY } from "@lararium/mesh/verb-tiddler";
import { wikiBagUri, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { SyncedTree, syncedTreeKey } from "../src/synced-tree.js";
import { wikiHomeOf } from "../src/wiki-home.js";
import { bagLeavesOf, everyWikiLeafOf, wikiLeavesOf } from "../src/wiki-leaves.js";
import { leafAnswers, leafPourOf, pourOwesSeats, pourVerdict, roadLines } from "../src/founding-pour.js";
import { resolveDiskMirrors } from "@lararium/mesh/vessel-island-pool-core-door";
import { workspaceIngestPorts } from "../src/ingest-scan.js";

let house: string;
beforeEach(() => { house = mkdtempSync(join(tmpdir(), "lar-wiki-leaves-")); });
afterEach(() => { rmSync(house, { recursive: true, force: true }); });

const put = (rel: string, text = "title: x\n\nbody\n"): string => { const p = join(house, ...rel.split("/")); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, text); return p; };
const dir = (rel: string): void => { mkdirSync(join(house, ...rel.split("/")), { recursive: true }); };

describe("the leaves a face's pour reads off the disk", () => {
  test("each wikis/<slug>/ leaf under the face root (the daemon wiki aside) and under every realm root, many per owner", () => {
    for (const rel of ["faces/ahi/wikis/daemon", "faces/ahi/wikis/journal", "faces/ahi/wikis/sketch", "faces/other/wikis/theirs",
      "realms/herm/wikis/herm", "realms/forge/wikis/forge", "realms/forge/wikis/benches", "realms/forge/repos/sdm.git"]) dir(rel);
    put("realms/forge/wikis/stray.tid");
    const leaves = wikiLeavesOf(house, "ahi").map((l) => [l.owner, l.pet, l.slug, l.dir]);
    expect(leaves).toEqual([
      ["face", "ahi", "journal", resolve(house, "faces/ahi/wikis/journal")],
      ["face", "ahi", "sketch", resolve(house, "faces/ahi/wikis/sketch")],
      ["realm", "forge", "benches", resolve(house, "realms/forge/wikis/benches")],
      ["realm", "forge", "forge", resolve(house, "realms/forge/wikis/forge")],
      ["realm", "herm", "herm", resolve(house, "realms/herm/wikis/herm")],
    ]);
  });

  test("a retired wiki's folder, a hidden folder and another kind's leaf read as no wiki leaf; no worn face reads the realms alone", () => {
    for (const rel of ["realms/notes/wikis/notes.retired-0a1b2c3d", "realms/notes/wikis/.git", "realms/notes/repos/notes.git", "faces/ahi/wikis/journal"]) dir(rel);
    expect(wikiLeavesOf(house, "ahi").map((l) => l.slug)).toEqual(["journal"]);
    expect(wikiLeavesOf(house, null)).toEqual([]);
  });

  test("every wiki folder the house holds reads whichever face wears, each daemon wiki among them", () => {
    for (const rel of ["faces/ahi/wikis/daemon", "faces/ahi/wikis/journal", "faces/other/wikis/theirs", "faces/other/wikis/Torn_Leaf", "realms/herm/wikis/herm"]) dir(rel);
    expect(everyWikiLeafOf(house).map((l) => [l.pet, l.slug])).toEqual([["ahi", "daemon"], ["ahi", "journal"], ["other", "theirs"], ["herm", "herm"]]);
  });

  test("no tree at all reads no leaf", () => {
    expect(wikiLeavesOf(join(house, "absent"), "ahi")).toEqual([]);
  });

  test("RED: a folder whose name the slug grammar refuses still reads, marked malformed, so the pour names it torn", () => {
    dir("faces/ahi/wikis/Torn_Leaf");
    expect(wikiLeavesOf(house, "ahi")).toEqual([{ owner: "face", pet: "ahi", slug: "Torn_Leaf", dir: resolve(house, "faces/ahi/wikis/Torn_Leaf"), malformed: true }]);
  });
});

/** The shelf of a face-held wiki; null where a realm holds it or nothing does. */
const faceShelfOf = (word: string, plane: "wikis" | "bags", worn = "ahi"): string | null => {
  const home = wikiHomeOf(house, word, worn);
  return home?.holder === "face" ? home.shelf(plane) : null;
};

describe("a wiki the disk declares under a face projects back into that face leaf's own folder", () => {
  test("RED: a face leaf names its own face's shelf; a realm wiki and the daemon wiki name none", () => {
    for (const rel of ["faces/ahi/wikis/notes", "faces/ahi/wikis/daemon", "faces/other/wikis/theirs", "realms/kahu/wikis/kahu"]) dir(rel);
    expect(faceShelfOf("notes", "wikis")).toBe(resolve(house, "faces/ahi/wikis"));
    expect(faceShelfOf("notes", "bags")).toBe(resolve(house, "faces/ahi/bags"));
    expect(faceShelfOf("theirs", "wikis")).toBe(resolve(house, "faces/other/wikis"));
    expect(faceShelfOf("kahu", "wikis")).toBeNull();
    expect(faceShelfOf("daemon", "wikis")).toBeNull();
  });
  test("RED: the working grant's mirror for a face leaf roots at faces/<pet>/wikis/<slug>, so the leaf's wave rests under it", () => {
    dir("faces/ahi/wikis/notes");
    const realmBase = (slug: string): string | null => faceShelfOf(slug, "wikis") ?? join(house, "realms", slug, "wikis");
    const grant = [{ bagId: "working", mirrorRoot: join(house, "realms"), scope: "working", wikiSlot: "working" as const, sourcedRoots: {}, workspaceRoots: {}, realmBase }];
    const [m] = resolveDiskMirrors(grant as never, [wikiSlotUri("notes", "working")], "notes");
    expect(m?.mirrorRoot).toBe(`${resolve(house, "faces/ahi/wikis")}/notes`);
  });
  test("RED: a sibling face worn reads the declaring face's own shelf, so the boot labels no realm for a face leaf and one folder answers it", () => {
    dir("faces/ahi/wikis/notes"); dir("faces/heron/wikis/daemon");
    expect(faceShelfOf("notes", "wikis")).toBe(resolve(house, "faces/ahi/wikis"));
    expect(faceShelfOf("absent", "wikis")).toBeNull();
  });
});

describe("a leaf's catch-up hands back what it poured", () => {
  const ws = (): string => join(house, "realms", "notes", "wikis", "notes");
  const WORKING = wikiSlotUri("notes", "working");
  const tid = (title: string, body: string): string => `title: ${title}\ntype: text/vnd.tiddlywiki\n\n${body}\n`;
  const island = (decide: string, status: "done" | "error" = "done", errorMessage?: string, reason?: string) => async (o: { candidates: ReadonlyArray<{ uri: string; diskHash: string }> }) => status === "error"
    ? { status, requestId: "r1", errorMessage: errorMessage!, ...(reason !== undefined ? { refusal: { reason } } : {}) }
    : { status, requestId: "r1", results: { [VERB_RESULT_KEY]: { ok: true, output: { carriers: o.candidates.map((c) => ({ uri: c.uri, decision: decide, ...(decide === "ingest" ? { canonicalHash: c.diskHash } : { reason: "both-moved" }) })) } } } };

  test("a leaf that lands counts its carriers; one that stands off names each", async () => {
    const tree = new SyncedTree(join(house, "tree"));
    put("realms/notes/wikis/notes/A.tid", tid("A", "a"));
    put("realms/notes/wikis/notes/B.tid", tid("B", "b"));
    const landed = await workspaceIngestPorts({ workspace: ws(), slug: "notes", submit: island("ingest") as never, sense: async () => ({}), did: "0xface", tree: () => tree, log: () => {} }).catchUp();
    expect(landed).toMatchObject({ landed: 2, refused: [], standsOff: [], unanswered: 0 });
    const file = put("realms/notes/wikis/notes/A.tid", tid("A", "moved on disk"));
    tree.set(syncedTreeKey(WORKING, "A"), file, carrierHash(tid("A", "a")), carrierHash(tid("A", "a")));
    const off = await workspaceIngestPorts({ workspace: ws(), slug: "notes", submit: island("conflict") as never, sense: async () => ({}), did: "0xface", tree: () => tree, log: () => {} }).catchUp();
    expect(off && off.standsOff.map((c) => c.uri)).toEqual(["A"]);
    expect(readFileSync(file, "utf8")).toContain("moved on disk");
  });

  test("a hand's edit over canon in the herm's folder goes to the file writer, and the pour names no stand-off", async () => {
    const tree = new SyncedTree(join(house, "tree")), asked: string[] = [];
    const file = put("realms/herm/wikis/herm/A.tid", tid("A", "moved on disk"));
    tree.set(syncedTreeKey(wikiSlotUri("herm", "working"), "A"), file, carrierHash(tid("A", "a")), carrierHash(tid("A", "a")));
    const read = await workspaceIngestPorts({
      workspace: join(house, "realms", "herm", "wikis", "herm"), slug: "herm", submit: island("conflict") as never,
      sense: async (uris?: readonly string[]) => { asked.push(...(uris ?? ["the whole folder"])); return {}; }, did: "0xface", tree: () => tree, log: () => {},
    }).catchUp();
    expect(read).toMatchObject({ landed: 0, standsOff: [], unanswered: 0 });
    expect(asked.length).toBeGreaterThan(0);
  });

  test("RED: a carrier the island answers noop (floor-equal, same-but-stamps) wrote nothing, so the pour counts it landed by none; a re-pour over an unchanged tree lands 0", async () => {
    const tree = new SyncedTree(join(house, "tree"));
    put("realms/notes/wikis/notes/A.tid", tid("A", "a"));
    put("realms/notes/wikis/notes/F.tid", tid("F", "the floor already says this"));
    const lines: string[] = [];
    const submit = async (o: { candidates: ReadonlyArray<{ uri: string; diskHash: string }> }) => ({ status: "done", requestId: "r1", results: { [VERB_RESULT_KEY]: { ok: true, output: { carriers: o.candidates.map((c) =>
      c.uri === "F" ? { uri: c.uri, decision: "noop", reason: "floor-equal" } : { uri: c.uri, decision: "ingest", canonicalHash: c.diskHash }) } } } });
    const first = await workspaceIngestPorts({ workspace: ws(), slug: "notes", submit: submit as never, sense: async () => ({}), did: "0xface", tree: () => tree, log: (l) => lines.push(l) }).catchUp();
    expect(first).toMatchObject({ landed: 1, refused: [], standsOff: [], unanswered: 0 });
    expect(lines.filter((l) => l.startsWith("lands ")).join("\n")).not.toContain("F");
    const again = await workspaceIngestPorts({ workspace: ws(), slug: "notes", submit: submit as never, sense: async () => ({}), did: "0xface", tree: () => tree, log: () => {} }).catchUp();
    expect(again).toMatchObject({ landed: 0, unanswered: 0 });
  });

  test("the pour sums each wave's roads by the layer it wrote, and says what the store took", async () => {
    const tree = new SyncedTree(join(house, "tree"));
    for (let i = 0; i < 60; i++) put(`realms/notes/wikis/notes/P${i}.tid`, tid(`P${i}`, "a"));
    let waves = 0;
    const lines: string[] = [];
    const submit = async (o: { candidates: ReadonlyArray<{ uri: string; diskHash: string }> }) => {
      waves++;
      return { status: "done", requestId: `r${waves}`, results: { [VERB_RESULT_KEY]: { ok: true, output: {
        roads: { changes: 2, wiki: o.candidates.length - 1, beneath: 1, store: 0 },
        carriers: o.candidates.map((c) => ({ uri: c.uri, decision: "ingest", canonicalHash: c.diskHash })) } } } };
    };
    const reading = await workspaceIngestPorts({ workspace: ws(), slug: "notes", submit: submit as never, sense: async () => ({}), did: "0xface", tree: () => tree, log: (l) => lines.push(l) }).catchUp();
    expect(waves, "sixty files take more than one wave").toBeGreaterThan(1);
    expect(lines, "the house log says it too, since most of a founding lands before the closing pour speaks").toContain(`enters ${WORKING}: ${60 - waves} tiddler(s) by the wiki and ${waves} beneath pages a layer above covers, none by the store, in ${2 * waves} change(s)`);
    const daemon = { landed: 1, refused: [], standsOff: [], unanswered: 0, roads: { "lar:///ha.ka.ba/wikis/daemon/working": { changes: 1, wiki: 0, beneath: 0, store: 3 } } };
    const { roads } = pourVerdict({ leaves: [{ leaf: "realms/notes/wikis/notes", reading: reading! }, { leaf: "faces/ahi/", reading: daemon }, { leaf: "faces/ahi/again", reading: daemon }] });
    expect(roads![WORKING]).toEqual({ changes: 2 * waves, wiki: 60 - waves, beneath: waves, store: 0 });
    expect(roadLines(roads)[0]).toBe("lar:///ha.ka.ba/wikis/daemon/working: 0 tiddler(s) by the wiki, 6 by the store where no wiki shows the layer, in 2 change(s)");
  });

  test("a meme whose own title belongs at another place rests unread, and the pour names it to a person", async () => {
    const tree = new SyncedTree(join(house, "tree"));
    put("realms/notes/wikis/notes/A.tid", tid("A", "a"));
    const lost = put("realms/notes/wikis/notes/memory/owed.mem", "```toml meta\ntitle = \"lar:///ha.ka.ba/elsewhere/owed\"\n```\n\nwords nobody reads\n");
    put("realms/notes/wikis/notes/README", "a file with no filetype");
    const loose = put("realms/notes/wikis/notes/ha.ka.ba/walk#/shore.tid", tid("Shore", "a section with no root"));
    const torn = put("realms/notes/wikis/notes/zz.tid", tid("Cafe", "cafe\u0301"));
    const pour = (): ReturnType<ReturnType<typeof workspaceIngestPorts>["catchUp"]> =>
      workspaceIngestPorts({ workspace: ws(), slug: "notes", submit: island("ingest") as never, sense: async () => ({}), did: "0xface", tree: () => tree, log: () => {} }).catchUp();
    const read = await pour();
    expect(read).toMatchObject({ landed: 1, refused: [], left: [{ file: loose }, { file: lost, why: expect.stringContaining("elsewhere/owed") }, { file: torn }] });
    const verdict = pourVerdict({ leaves: [{ leaf: "realms/notes/wikis/notes", reading: read! }] });
    expect(verdict.whole, "a pour that left words behind never reads whole").toBe(false);
    expect(verdict.why).toEqual([loose, lost, torn].map((file) => expect.stringContaining(file)));
    expect((await pour())?.left?.map((f) => f.file), "a second pour with nothing new to land names each still").toEqual([loose, lost, torn]);
  });

  test("a wave the island refuses whole reads its words and reason, never a quiet pour", async () => {
    const tree = new SyncedTree(join(house, "tree"));
    put("realms/notes/wikis/notes/A.tid", tid("A", "a"));
    const r = await workspaceIngestPorts({ workspace: ws(), slug: "notes", submit: island("", "error", "cap-denied: admin on the working layer required", "cap-denied") as never, sense: async () => ({}), did: "0xface", tree: () => tree, log: () => {} }).catchUp();
    expect(r?.waveRefused).toEqual({ why: "cap-denied: admin on the working layer required", reason: "cap-denied" });
  });
});

describe("each leaf's pour reads one of four ways, and the verdict reads whole only where every leaf poured clean", () => {
  test("poured, unheld (the island's own words, no hand road), outside (the cap), failed", () => {
    const quiet = { landed: 3, refused: [], standsOff: [], unanswered: 0 };
    expect(leafPourOf("realms/herm/wikis/herm", "herm", { ran: true, reading: quiet })).toEqual({ leaf: "realms/herm/wikis/herm", slug: "herm", reading: quiet });
    const unheld = leafPourOf("realms/forge/wikis/benches", "benches", { ran: false, why: "wiki-act: no-such-bag: benches" }).unheld;
    expect(unheld).toMatch(/no wiki "benches" after the pour's mint \(wiki-act: no-such-bag: benches\)/);
    expect(unheld).not.toMatch(/wiki init/);
    expect(leafPourOf("realms/x/wikis/x", "x", { ran: true, reading: { ...quiet, landed: 0, waveRefused: { why: "cap-denied: admin on x", reason: "cap-denied" } } }).outside).toMatch(/no writer's seat/);
    expect(leafPourOf("faces/ahi/", undefined, { ran: false, why: "ENOSPC" }).failed).toBe("ENOSPC");
  });

  test("a folder that waits for its wiki names itself and tears nothing; beside a torn leaf it still names itself", () => {
    const waiting = { landed: 2, refused: [], standsOff: [], unanswered: 0, waits: [{ folder: "personal/notes/", why: "no wiki \"notes\" stands for this face yet" }] };
    const read = pourVerdict({ leaves: [{ leaf: "faces/ahi/", reading: waiting }] });
    expect(read).toMatchObject({ whole: true, landed: 2, why: [] });
    expect(pourOwesSeats({ leaves: [{ leaf: "faces/ahi/", reading: waiting }] }), "the household seats may stand the wiki it waits for").toBe(true);
    expect(pourOwesSeats({ leaves: [{ leaf: "faces/ahi/", reading: { ...waiting, waits: [] } }] })).toBe(false);
    expect(read.waits).toEqual([expect.stringMatching(/personal\/notes\/" waits, whole on the disk: no wiki "notes"/)]);
    const torn = pourVerdict({ leaves: [{ leaf: "faces/ahi/", reading: waiting }, { leaf: "realms/herm/wikis/herm", failed: "ENOSPC" }] });
    expect(torn.whole).toBe(false);
    expect(torn.why).toHaveLength(1);
    expect(torn.waits).toHaveLength(1);
  });

  test("a leaf outside the face's realms fails nothing; a failed, unheld or refusing leaf names itself", () => {
    const quiet = { landed: 2, refused: [], standsOff: [], unanswered: 0 };
    const whole = pourVerdict({ leaves: [{ leaf: "faces/ahi/", reading: quiet }, { leaf: "realms/x/wikis/x", outside: "no seat" }] });
    expect(whole).toEqual({ whole: true, landed: 2, leaves: 2, outside: 1, why: [] });
    const torn = pourVerdict({ leaves: [
      { leaf: "faces/ahi/", reading: { ...quiet, refused: [{ uri: "T", why: "non-NFC" }] } },
      { leaf: "realms/forge/wikis/benches", unheld: "the island holds no wiki \"benches\" after the pour's mint (no-such-bag)" },
      { leaf: "realms/herm/wikis/herm", failed: "ENOSPC" },
      { leaf: "realms/notes/wikis/notes", reading: { ...quiet, landed: 0, standsOff: [{ uri: "A", why: "both-moved" }] } },
    ] });
    expect(torn.whole).toBe(false);
    expect(torn.why).toHaveLength(4);
    expect(torn.why.join("\n")).toMatch(/T: non-NFC[\s\S]*after the pour's mint[\s\S]*ENOSPC[\s\S]*stand off/);
  });
});

describe("a realm's bag leaves pour into their wiki's canon (lay folds into the pour)", () => {
  const tid = (title: string, body: string): string => `title: ${title}\ntype: text/vnd.tiddlywiki\n\n${body}\n`;
  test("RED: each realms/<pet>/bags/<slug>/ reads as a bag leaf; a face's own bags/ shelf and a retired folder read as none", () => {
    for (const rel of ["realms/forge/bags/forge", "realms/forge/bags/benches", "realms/herm/bags/herm", "realms/herm/bags/herm.retired-0a1b", "faces/ahi/bags/daemon"]) dir(rel);
    expect(bagLeavesOf(house).map((l) => [l.owner, l.pet, l.slug, l.dir])).toEqual([
      ["realm", "forge", "benches", resolve(house, "realms/forge/bags/benches")],
      ["realm", "forge", "forge", resolve(house, "realms/forge/bags/forge")],
      ["realm", "herm", "herm", resolve(house, "realms/herm/bags/herm")],
    ]);
  });
  test("RED: a bag leaf edited on disk lands in its wiki's canon bag, in that wiki's island, through the pour and through the live wave", async () => {
    const tree = new SyncedTree(join(house, "tree"));
    const CANON = wikiBagUri("notes");
    const file = put("realms/notes/bags/notes/A.tid", tid("A", "a"));
    const waves: Array<{ toBag: string; wiki?: string; candidates: ReadonlyArray<{ uri: string; status: string; diskHash: string }> }> = [];
    const submit = async (o: (typeof waves)[number]) => { waves.push(o); return { status: "done", requestId: "r1", results: { [VERB_RESULT_KEY]: { ok: true, output: { carriers: o.candidates.map((c) => ({ uri: c.uri, decision: "ingest", canonicalHash: c.diskHash })) } } } }; };
    const ports = workspaceIngestPorts({ workspace: join(house, "realms/notes/bags/notes"), slug: "notes", bag: CANON, submit: submit as never, sense: async () => ({}), did: "0xface", tree: () => tree, log: () => {} });
    expect(await ports.catchUp()).toMatchObject({ landed: 1 });
    expect(waves.map((w) => [w.toBag, w.wiki])).toEqual([[CANON, "notes"]]);
    writeFileSync(file, tid("A", "moved on disk"));
    await ports.wave([file]);
    expect(waves.map((w) => w.toBag)).toEqual([CANON, CANON]);
    expect(waves[1]!.candidates.map((c) => [c.uri, c.status])).toEqual([["A", "changed"]]);
  });
});

describe("one name law: a wiki folder reads the wiki word", () => {
  test("a dotted wiki folder reads malformed, a digit one stands; a bag folder keeps its dots; no face shelf stands for a dotted slug", () => {
    for (const rel of ["realms/forge/wikis/4821", "realms/forge/wikis/my.wiki", "realms/forge/bags/my.bag"]) dir(rel);
    const wikis = wikiLeavesOf(house, "ahi").map((l) => [l.slug, l.malformed === true]);
    expect(wikis).toEqual([["4821", false], ["my.wiki", true]]);
    expect(bagLeavesOf(house).map((l) => [l.slug, l.malformed === true])).toEqual([["my.bag", false]]);
    dir("faces/ahi/wikis/my.wiki");
    expect(faceShelfOf("my.wiki", "wikis")).toBeNull();
  });
});

test("RED a later ask looks at the disk anew: a mended file leaves the list and a fresh damaged one enters it; CONTROL: the first ask takes the arm's reading, and a quiet look keeps its count", async () => {
  const leaf = "faces/ahi/", quiet = { landed: 0, refused: [], standsOff: [], unanswered: 0 };
  const whole = { leaf, reading: { ...quiet, landed: 2 } }, still = { leaf, reading: quiet };
  const shut = { leaf, reading: { ...quiet, left: [{ file: "/lar/faces/ahi/room", why: "it did not open" }] } };
  const never = async (): Promise<never> => { throw new Error("nobody asked for a second look"); };
  expect(await leafAnswers(shut, false, never)).toBe(shut);
  expect(await leafAnswers(shut, true, async () => still)).toBe(still);
  expect(await leafAnswers(whole, true, async () => shut)).toBe(shut);
  expect(await leafAnswers(whole, true, async () => still)).toBe(whole);
});
