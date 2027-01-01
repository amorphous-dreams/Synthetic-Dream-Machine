/** A face's private layers name the realm that holds their wiki, and move there with their agreements (`face-realm-folders.ts`). */
import { afterEach, describe, expect, test } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { resolveDiskMirrors } from "@lararium/mesh/vessel-island-pool-core-door";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { facePrivateWord, faceRealmOf, settleFaceFolders, wikiAtPlace } from "../src/face-realm-folders.js";
import { ensureRealmLabel, nameRealm, placeInRealm, settleRealmMoves } from "../src/realm-labels.js";
import { poolIngestPorts } from "../src/ingest-scan.js";
import { writeFaceLabel } from "../src/face-labels.js";
import { markFolder } from "../src/folder-marks.js";
import { settleOwnWiki } from "../src/wiki-home.js";
import { SyncedTree, syncedTreeKey } from "../src/synced-tree.js";

const made: string[] = [];
afterEach(() => { for (const d of made.splice(0)) rmSync(d, { recursive: true, force: true }); });
const NOTES = wikiSlotUri("notes", "personal");

function house() {
  const at = mkdtempSync(join(tmpdir(), "face-realm-")); made.push(at);
  const face = join(at, "faces", "Heron");
  mkdirSync(face, { recursive: true });
  const git = (...a: string[]): string => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@face.invalid", ...a], { cwd: face, encoding: "utf8" });
  const put = (rel: string, text = "title: Aside\n\nmine"): string => { const p = join(face, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, text); return p; };
  return { at, face, git, put, tree: () => new SyncedTree(join(at, "synced")) };
}

describe("a private layer names its realm", () => {
  test("one wiki word held by one realm, then another: the two folders stand apart", () => {
    const h = house();
    for (const r of ["forge", "kahu"]) nameRealm(h.at, r);
    const root = (): string => resolveDiskMirrors(
      [{ bagId: "personal", mirrorRoot: join(h.at, "faces"), scope: "personal", wikiSlot: "personal", faceFolder: () => "Heron", faceRealm: (s) => faceRealmOf(h.at, s, "Heron") }], [NOTES], "notes")[0]!.mirrorRoot;
    placeInRealm(h.at, "forge", { slug: "notes" });
    const first = root();
    placeInRealm(h.at, "kahu", { slug: "notes" });
    expect([first, root()].map((r) => r.slice(h.face.length))).toEqual(["/forge/wikis/notes/personal", "/kahu/wikis/notes/personal"]);
  });

  test("a second folder for the same layer pours nothing and names itself", async () => {
    const h = house();
    placeInRealm(h.at, nameRealm(h.at, "kahu").label.petName, { slug: "notes" });
    h.put("kahu/wikis/notes/personal/Aside.tid"); h.put("forge/wikis/notes/personal/Stray.tid", "title: Stray\n\nother");
    const sent: string[] = [], log: string[] = [];
    const ports = poolIngestPorts({ pool: h.face, bags: {}, did: "did:t", sense: async () => null, tree: h.tree, log: (l) => log.push(l), wikiAt: (place) => wikiAtPlace(h.at, place, "Heron"),
      submit: async () => { throw new Error("no daemon wave"); },
      personal: () => ({ sense: async () => null, submit: async (payload) => { sent.push(JSON.stringify(payload)); return { landed: [], conflicts: [], refused: [] } as never; } }) });
    await ports.catchUp!();
    expect(sent.join()).toContain("Aside");
    expect(sent.join()).not.toContain("Stray");
    expect(log.join("\n")).toMatch(/forge\/wikis\/notes\/personal\/Stray\.tid waits: the realm "kahu" holds/);
  });
});

describe("a face's private page beside a wiki a sibling made", () => {
  const ID = { Heron: `id-${"a".repeat(26)}`, Egret: `id-${"b".repeat(26)}`, Ibis: `id-${"c".repeat(26)}` } as const, FACES = ["Heron", "Egret", "Ibis"] as const;
  type Face = typeof FACES[number];
  /** Three faces of one house; each named one makes a `notes`, the first in the realm and the rest in their own roots. */
  const faces = (...makers: Face[]) => {
    const h = house();
    FACES.forEach((petname, n) => { expect(writeFaceLabel({ relation: `${String(n + 1).repeat(8)}-0000-4000-8000-00000000000${n + 1}`, petname, handleIndex: n }, h.at)).toBe(true); });
    for (const petname of makers) { const face = { folder: petname, petname }; markFolder(h.at, face, { id: ID[petname], word: "notes" }); settleOwnWiki(h.at, ID[petname], face); }
    const place = (reader: Face, maker: Face) => ({ realm: faceRealmOf(h.at, ID[maker], reader)!, slug: facePrivateWord(h.at, ID[maker], reader), layer: "personal" as const });
    return { ...h, place, back: (reader: Face, maker: Face) => wikiAtPlace(h.at, place(reader, maker), reader) };
  };

  test("the place a private layer rests at leads back to the one wiki laid there, whoever made it and whoever reads", () => {
    const h = faces("Heron", "Egret", "Ibis");
    for (const reader of FACES) {
      expect(FACES.map((maker) => h.back(reader, maker)), reader).toEqual(FACES.map((maker) => ({ slug: ID[maker] })));
      expect(new Set(FACES.map((maker) => JSON.stringify(h.place(reader, maker)))).size, `${reader}'s three private layers take three folders`).toBe(3);
    }
  });

  test("an own-copy page beside a sibling's wiki pours into that wiki, and never waits for a wiki of the reader's own", async () => {
    const h = faces("Heron"), at = h.place("Egret", "Heron"), egret = join(h.at, "faces", "Egret"), file = join(egret, at.realm, "wikis", at.slug, "personal", "Aside.tid");
    mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, "title: Aside\n\nmine");
    const asked: string[] = [], sent: string[] = [];
    const ports = poolIngestPorts({ pool: egret, bags: {}, did: "did:t", sense: async () => null, tree: h.tree, log: () => {}, wikiAt: (place) => wikiAtPlace(h.at, place, "Egret"),
      submit: async () => { throw new Error("no daemon wave"); },
      personal: (slug) => { asked.push(slug); return { sense: async () => null, submit: async (payload) => { sent.push(JSON.stringify(payload)); return { landed: [], conflicts: [], refused: [] } as never; } }; } });
    await ports.catchUp!();
    expect([...new Set(asked)]).toEqual([ID.Heron]);
    expect(sent.join()).toContain("Aside"); expect(sent.join()).toContain(wikiSlotUri(ID.Heron, "personal"));
  });

  test("the realm takes another word: the folder follows its own wiki, and never the reader's wiki of the same word", () => {
    const h = faces("Heron", "Egret"), at = h.place("Egret", "Heron"), egret = join(h.at, "faces", "Egret"), was = join(egret, at.realm, "wikis", at.slug, "personal", "Aside.tid");
    mkdirSync(dirname(was), { recursive: true }); writeFileSync(was, "title: Aside\n\nmine");
    const tree = h.tree();
    tree.set(syncedTreeKey(wikiSlotUri(ID.Heron, "personal"), "Aside"), was, "h1", "doc-1", ["head-1"]);
    nameRealm(h.at, "yard", { from: "notes" });
    expect(h.place("Egret", "Heron").realm, "CONTROL: the realm wears its new word").toBe("yard");
    expect(settleFaceFolders(h.at, tree).held).toEqual([]);
    expect([existsSync(was), existsSync(join(egret, "yard", "wikis", "notes", "personal", "Aside.tid")), existsSync(join(egret, "daemon"))]).toEqual([false, true, false]);
  });
});

describe("a folder whose wiki nobody can tell", () => {
  const ID = [`id-${"a".repeat(26)}`, `id-${"b".repeat(26)}`];
  const told = (makers: readonly string[]) => {
    const h = house(), file = h.put("gone/wikis/notes/personal/Aside.tid");
    ["Heron", "Egret"].forEach((petname, n) => { writeFaceLabel({ relation: `${String(n + 1).repeat(8)}-0000-4000-8000-00000000000${n + 1}`, petname, handleIndex: n }, h.at); });
    makers.forEach((petname, n) => { markFolder(h.at, { folder: petname, petname }, { id: ID[n]!, word: "notes" }); settleOwnWiki(h.at, ID[n]!, { folder: petname, petname }); });
    return { file, held: settleFaceFolders(h.at, h.tree()).held, stays: existsSync(file) };
  };

  test("two faces keep a `notes` and no realm wears the folder's name: the pages stay and say so", () => {
    const { held, stays, file } = told(["Egret", "Heron"]);
    expect([stays, held.length]).toEqual([true, 1]);
    expect(held[0]).toContain(dirname(file)); expect(held[0]).toContain("more than one face");
  });

  test("CONTROL: the reader alone keeps a `notes`, so the folder follows it", () => {
    expect(told(["Heron"])).toMatchObject({ held: [], stays: false });
  });
});

describe("the quiet point's moves", () => {
  const seeded = () => {
    const h = house();
    ensureRealmLabel(h.at, "notes");
    const file = h.put("personal/notes/Aside.tid"), draft = h.put("recovery/notes/Draft of Aside.tid", "title: Draft of Aside\n\nhalf");
    h.put("wikis/daemon/Stays.tid", "title: Stays\n\nhere");
    h.git("init", "-q"); h.git("config", "user.name", "Heron"); h.git("config", "user.email", "heron@face.invalid"); h.git("add", "-A"); h.git("commit", "-qm", "before");
    const tree = h.tree();
    tree.set(`${NOTES} Aside`, file, "h1", "doc-1", ["head-1"]);
    return { ...h, file, draft, tree };
  };

  test("a folder moves with its agreements, the daemon wiki stays, one commit holds the renames, and a second settle does nothing", () => {
    const h = seeded();
    const now = join(h.face, "notes/wikis/notes/personal/Aside.tid");
    const did = settleFaceFolders(h.at, h.tree);
    expect([did.moved.map((m) => m.bases), did.held]).toEqual([[1, 0, 0], []]);
    expect(readFileSync(now, "utf8")).toContain("mine");
    expect(readFileSync(join(h.face, "notes/wikis/notes/personal/Draft of Aside.tid"), "utf8")).toContain("half");
    expect([existsSync(join(h.face, "personal")), existsSync(join(h.face, "recovery")), existsSync(join(h.face, "wikis/daemon/Stays.tid"))]).toEqual([false, false, true]);
    const after = h.tree;
    for (const t of [after, new SyncedTree(join(h.at, "synced"))]) expect(t.bases(`${NOTES} Aside`)).toMatchObject([{ path: now, disk: "h1", doc: "doc-1", heads: ["head-1"] }]);
    expect(h.git("show", "-M", "--name-status", "--format=%s", "HEAD").match(/^R100/gm)).toHaveLength(2);
    expect(h.git("status", "--porcelain")).toBe("");
    expect(settleFaceFolders(h.at, h.tree)).toEqual({ moved: [], held: [] });
  });

  test("RED: an older house's draft folder empties into personal beside it: sidecars go along, old agreements leave, and a taken name waits by name", () => {
    const h = house(), at = (layer: string, name: string): string => join(h.face, "forge/wikis/notes", layer, name);
    const said = h.put("forge/wikis/notes/draft/Draft of Pond.tid", "title: Draft of Pond\n\nhalf");
    h.put("forge/wikis/notes/draft/Draft of Map.png", "bytes"); h.put("forge/wikis/notes/draft/Draft of Map.png.meta", "title: Draft of Map");
    h.put("forge/wikis/notes/draft/Draft of Twin.tid", "title: Draft of Twin\n\nolder"); h.put("forge/wikis/notes/personal/Draft of Twin.tid", "title: Draft of Twin\n\nmine");
    const tree = h.tree(), key = syncedTreeKey(wikiSlotUri("notes", "working").replace(/working$/, "draft"), "Draft of Pond");
    tree.set(key, said, "h1", "doc-1", ["head-1"]);
    const did = settleFaceFolders(h.at, tree, () => "forge");
    expect(did.moved.map((m) => [m.from, m.to])).toEqual([[dirname(at("draft", "x")), dirname(at("personal", "x"))]]);
    expect(["Draft of Pond.tid", "Draft of Map.png", "Draft of Map.png.meta"].map((n) => [existsSync(at("personal", n)), existsSync(at("draft", n))])).toEqual([[true, false], [true, false], [true, false]]);
    expect(tree.bases(key), "the pour meets the words as new").toEqual([]);
    expect([did.held.length, did.held[0]]).toEqual([1, expect.stringContaining("Draft of Twin.tid")]);
    expect([readFileSync(at("draft", "Draft of Twin.tid"), "utf8"), readFileSync(at("personal", "Draft of Twin.tid"), "utf8")].map((t) => t.split("\n\n")[1])).toEqual(["older", "mine"]);
    expect(settleFaceFolders(h.at, tree, () => "forge").moved, "a second settle moves nothing").toEqual([]);
  });

  test("a folder tree holding no file leaves, and mints no realm label", () => {
    const h = house();
    mkdirSync(join(h.face, "personal/forge/ha.ka.ba/shard/tools"), { recursive: true });
    const asked: string[] = [];
    expect(settleFaceFolders(h.at, h.tree(), (s) => { asked.push(s); return s; })).toEqual({ moved: [], held: [] });
    expect([existsSync(join(h.face, "personal")), asked]).toEqual([false, []]);
  });

  test("a stop between the agreements' move and the rename finishes at the next settle", () => {
    const h = seeded();
    h.tree.movePaths(join(h.face, "personal/notes"), join(h.face, "notes/wikis/notes/personal"));
    settleFaceFolders(h.at, h.tree);
    const [base] = h.tree.bases(`${NOTES} Aside`);
    expect([base!.path, existsSync(base!.path), existsSync(h.file)]).toEqual([join(h.face, "notes/wikis/notes/personal/Aside.tid"), true, false]);
  });

  test("RED: a house that lost its labels keeps a wiki in the realm whose folder holds it", () => {
    const h = house();
    mkdirSync(join(h.at, "realms/forge/wikis/notes"), { recursive: true });
    const file = h.put("forge/wikis/notes/personal/Aside.tid");
    const settled = settleFaceFolders(h.at, h.tree(), (s) => { ensureRealmLabel(h.at, s); return faceRealmOf(h.at, s, "Heron"); });
    expect([settled, existsSync(file), settleRealmMoves(h.at, new SyncedTree(null)).moved, faceRealmOf(h.at, "notes", "Heron")]).toEqual([{ moved: [], held: [] }, true, [], "forge"]);
  });

  test("RED: no realm takes a word an older face root held as a shelf", () => {
    const h = house();
    for (const word of ["personal", "Recovery", "temp"]) expect(() => nameRealm(h.at, word), word).toThrow(/every face root holds itself/);
  });

  test("RED: a wiki that will not open holds back its own folder, and its fault rises once the rest have poured", async () => {
    const h = house(), sent: string[] = [];
    h.put("forge/wikis/ajar/personal/Stuck.tid", "title: Stuck\n\nshut"); h.put("forge/wikis/notes/personal/Aside.tid");
    const ports = poolIngestPorts({ pool: h.face, bags: {}, did: "did:t", sense: async () => null, tree: h.tree, log: () => {},
      submit: async () => { throw new Error("no daemon wave"); },
      personal: (slug) => ({ sense: async () => { if (slug === "ajar") throw new Error("ajar stays shut"); return null; }, submit: async (payload) => { sent.push(JSON.stringify(payload)); return { landed: [], conflicts: [], refused: [] } as never; } }) });
    await expect(ports.catchUp!()).rejects.toThrow(/ajar stays shut/);
    expect(sent.join()).toContain("Aside");
  });

  test("both places stand: nothing moves, and the folder names itself", () => {
    const h = seeded();
    h.put("notes/wikis/notes/personal/Other.tid", "title: Other\n\nthere");
    const r = settleFaceFolders(h.at, h.tree);
    expect(r.held.join()).toContain("one folder answers a layer");
    expect(existsSync(h.file)).toBe(true);
    expect(h.tree.bases(`${NOTES} Aside`)[0]!.path).toBe(h.file);
  });

  test("a realm renamed takes each face's folder with it", () => {
    const h = seeded();
    settleFaceFolders(h.at, h.tree);
    nameRealm(h.at, "Pond", { from: "notes" });
    settleRealmMoves(h.at, new SyncedTree(null));
    settleFaceFolders(h.at, h.tree);
    expect(existsSync(join(h.face, "Pond/wikis/notes/personal/Aside.tid"))).toBe(true);
    expect(existsSync(join(h.face, "notes"))).toBe(false);
  });

  test("a wiki no label names yet keeps its folder; a realm takes no name a face root spells itself", () => {
    const h = house();
    const p = h.put("forge/wikis/unnamed/personal/Aside.tid");
    expect(settleFaceFolders(h.at, h.tree())).toEqual({ moved: [], held: [] });
    expect(existsSync(p)).toBe(true);
    for (const n of ["wikis", "bags", "daemon"]) expect(() => nameRealm(h.at, n)).toThrow(/realm-name-reserved/);
  });
});
