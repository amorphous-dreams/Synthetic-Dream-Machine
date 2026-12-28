/** A face's private layers name the realm that holds their wiki, and move there with their agreements (`face-realm-folders.ts`). */
import { afterEach, describe, expect, test } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { resolveDiskMirrors } from "@lararium/mesh/vessel-island-pool-core-door";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { faceRealmOf, settleFaceFolders } from "../src/face-realm-folders.js";
import { ensureRealmLabel, nameRealm, placeInRealm, settleRealmMoves } from "../src/realm-labels.js";
import { poolIngestPorts } from "../src/ingest-scan.js";
import { SyncedTree } from "../src/synced-tree.js";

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
      [{ bagId: "personal", mirrorRoot: join(h.at, "faces"), scope: "personal", wikiSlot: "personal", faceFolder: () => "Heron", faceRealm: (s) => faceRealmOf(h.at, s) }], [NOTES], "notes")[0]!.mirrorRoot;
    placeInRealm(h.at, "forge", { slug: "notes", id: null });
    const first = root();
    placeInRealm(h.at, "kahu", { slug: "notes", id: null });
    expect([first, root()].map((r) => r.slice(h.face.length))).toEqual(["/forge/wikis/notes/personal", "/kahu/wikis/notes/personal"]);
  });

  test("a second folder for the same layer pours nothing and names itself", async () => {
    const h = house();
    placeInRealm(h.at, nameRealm(h.at, "kahu").label.petName, { slug: "notes", id: null });
    h.put("kahu/wikis/notes/personal/Aside.tid"); h.put("forge/wikis/notes/personal/Stray.tid", "title: Stray\n\nother");
    const sent: string[] = [], log: string[] = [];
    const ports = poolIngestPorts({ pool: h.face, bags: {}, did: "did:t", sense: async () => null, tree: h.tree, log: (l) => log.push(l), realmOf: (s) => faceRealmOf(h.at, s),
      submit: async () => { throw new Error("no daemon wave"); },
      personal: () => ({ sense: async () => null, submit: async (payload) => { sent.push(JSON.stringify(payload)); return { landed: [], conflicts: [], refused: [] } as never; } }) });
    await ports.catchUp!();
    expect(sent.join()).toContain("Aside");
    expect(sent.join()).not.toContain("Stray");
    expect(log.join("\n")).toMatch(/forge\/wikis\/notes\/personal\/Stray\.tid waits: the realm "kahu" holds/);
  });
});

describe("the quiet point's moves", () => {
  const seeded = () => {
    const h = house();
    ensureRealmLabel(h.at, "notes", null);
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
    expect([did.moved.map((m) => m.bases), did.held]).toEqual([[1, 0], []]);
    expect(readFileSync(now, "utf8")).toContain("mine");
    expect(existsSync(join(h.face, "notes/wikis/notes/draft/Draft of Aside.tid"))).toBe(true);
    expect([existsSync(join(h.face, "personal")), existsSync(join(h.face, "recovery")), existsSync(join(h.face, "wikis/daemon/Stays.tid"))]).toEqual([false, false, true]);
    const after = h.tree;
    for (const t of [after, new SyncedTree(join(h.at, "synced"))]) expect(t.bases(`${NOTES} Aside`)).toMatchObject([{ path: now, disk: "h1", doc: "doc-1", heads: ["head-1"] }]);
    expect(h.git("show", "-M", "--name-status", "--format=%s", "HEAD").match(/^R100/gm)).toHaveLength(2);
    expect(h.git("status", "--porcelain")).toBe("");
    expect(settleFaceFolders(h.at, h.tree)).toEqual({ moved: [], held: [] });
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
    const settled = settleFaceFolders(h.at, h.tree(), (s) => { ensureRealmLabel(h.at, s, null); return faceRealmOf(h.at, s); });
    expect([settled, existsSync(file), settleRealmMoves(h.at).moved, faceRealmOf(h.at, "notes")]).toEqual([{ moved: [], held: [] }, true, [], "forge"]);
  });

  test("RED: no realm takes a word an older face root held as a shelf", () => {
    const h = house();
    for (const word of ["personal", "Recovery", "temp"]) expect(() => nameRealm(h.at, word), word).toThrow(/every face root holds itself/);
  });

  test("RED: a wiki that will not open holds back its own folder, and the wave names it", async () => {
    const h = house(), sent: string[] = [];
    h.put("forge/wikis/ajar/personal/Stuck.tid", "title: Stuck\n\nshut"); h.put("forge/wikis/notes/personal/Aside.tid");
    const ports = poolIngestPorts({ pool: h.face, bags: {}, did: "did:t", sense: async () => null, tree: h.tree, log: () => {},
      submit: async () => { throw new Error("no daemon wave"); },
      personal: (slug) => ({ sense: async () => { if (slug === "ajar") throw new Error("ajar stays shut"); return null; }, submit: async (payload) => { sent.push(JSON.stringify(payload)); return { landed: [], conflicts: [], refused: [] } as never; } }) });
    await expect(ports.catchUp!()).rejects.toThrow(/1 private folder\(s\) wait.*forge\/wikis\/ajar\/personal\/: ajar stays shut/);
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
    settleRealmMoves(h.at);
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
