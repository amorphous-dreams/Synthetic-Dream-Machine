/**
 * realm-labels — A REALM HOLDS ITS WIKIS UNDER THE PET NAME THE OPERATOR GIVES IT (operator ruling 2026-11-19: "The filepath for
 * realms should include their 'pet-name' to match faces."). The label rests local beside the face labels, at
 * `<root>/config/realm-labels/<pet name>.json` (0600), and names the canon realms it holds (`{ id, slug }`: the realm id the
 * vessel's working layer ledger binds for the slug, null until read) and the domain bags beside them. Never a share entry, never a
 * replicated document. EVERY REALM CARRIES A PET NAME: one minted with none takes its slug, so nothing waits.
 *
 *   RL1 a label round-trips: name, place a wiki (its canon bag rides with it), read back; a second naming says "already"
 *   RL2 the pet-name rule refuses by name: empty, a separator, a colon, NUL, a leading dot (`.`, `..`), a case twin of another
 *       realm, and a face's pet name
 *   RL3 one slug rests in one realm: placing it in another regroups it; it reads where it stands until the quiet point's
 *       settle moves its folder (its `.git` with it), and an emptied realm folder leaves
 *   RL3c a wiki moving between two realm trees: its files leave one tree and land in the other, each side commits, and each
 *       commit names both ends
 *   RL4 a rename relabels at once; the settle moves the realm's whole root (its one tree with it), and a folder standing in
 *       both places moves nothing, named
 *   RL5 the default pet name: a realm with no label takes its slug, written once (`realms/<slug>/wikis`, `/bags`); a default that
 *       meets another realm's pet name takes the slug plus the shortest prefix of its canon realm id, or the shortest counter
 */
import { describe, test, expect, beforeEach, afterEach } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  ensureRealmLabel, findRealmLabel, healOwnWikis, markWikiFounded, moveWikiToRealm, nameRealm, wikiOwnerOf, placeInRealm, readRealmLabels, realmLabelPath, realmPlacement, RealmRefused, REALM_LABEL_SCHEMA, realmMoveWaits, settleRealmMoves,
} from "../src/realm-labels.js";
import { carrierHash } from "@lararium/mesh/crypto";
import { writeFaceLabel } from "../src/face-labels.js";
import { SyncedTree, syncedTreeKey } from "../src/synced-tree.js";
import { realmRoot, REALMS_PROJECTION_DIR } from "../src/bag-paths.js";

let p: string;
beforeEach(() => { p = mkdtempSync(join(tmpdir(), "lar-realm-labels-")); });
afterEach(() => { rmSync(p, { recursive: true, force: true }); });

const code = (f: () => unknown): string => { try { f(); } catch (e) { return e instanceof RealmRefused ? e.code : `other: ${String(e)}`; } return "none"; };

describe("the realm label", () => {
  test("RL1 round-trips local, in config/ beside the face labels, at 0600", () => {
    expect(nameRealm(p, "Garden").did).toBe("named");
    placeInRealm(p, "Garden", { slug: "notes" });
    placeInRealm(p, "Garden", { slug: "works" });
    const path = realmLabelPath("Garden", p);
    expect(path).toBe(join(p, "config", "realm-labels", "Garden.json"));
    expect(statSync(path).mode & 0o777).toBe(0o600);
    expect(JSON.parse(readFileSync(path, "utf8"))).toEqual({
      schema: REALM_LABEL_SCHEMA, petName: "Garden",
      realms: [{ slug: "notes" }, { slug: "works" }], bags: ["notes", "works"],
    });
    expect(readRealmLabels(p).map((l) => l.petName)).toEqual(["Garden"]);
    expect(nameRealm(p, "Garden").did).toBe("already");
    // A placement again changes nothing, and a later read of the id fills it.
    placeInRealm(p, "Garden", { slug: "works" });
    expect(readRealmLabels(p)[0]!.realms).toEqual([{ slug: "notes" }, { slug: "works" }]);
  });

  test("RED RL1b the label keeps its founder's relation, so a name turned on any device carries it; a place wiki, and a face with no label here, name none", () => {
    const relation = "1b1b1b1b-0000-4000-8000-000000000001", heron = { folder: "Heron" };
    expect(markWikiFounded(p, "notes", heron), "no label tells whose card this name means").toBe(false);
    writeFaceLabel({ relation, petname: "Heron", handleIndex: 0 }, p);
    expect([markWikiFounded(p, "notes", heron), markWikiFounded(p, "notes", heron), wikiOwnerOf(p, "notes")]).toEqual([true, false, "Heron"]);
    nameRealm(p, "Garden"); placeInRealm(p, "Garden", { slug: "notes" });
    expect(findRealmLabel(p, "Garden")!.realms).toEqual([{ slug: "notes", owner: relation }]);
    writeFaceLabel({ relation, petname: "Moth", handleIndex: 0 }, p);
    expect(wikiOwnerOf(p, "notes"), "the face label alone moved, as it does when another device turned the name").toBe("Moth");
    expect([markWikiFounded(p, "herm", { folder: "Moth" }), wikiOwnerOf(p, "herm")]).toEqual([false, undefined]);
  });

  test("RL1c a person's next card of the same name takes up what their former card founded", () => {
    const [former, next] = ["1b1b1b1b-0000-4000-8000-000000000001", "2b2b2b2b-0000-4000-8000-000000000002"];
    writeFaceLabel({ relation: former!, petname: "Heron", handleIndex: 0 }, p); markWikiFounded(p, "notes", { folder: "Heron" });
    writeFaceLabel({ relation: next!, petname: "Heron", handleIndex: 0 }, p);
    expect(wikiOwnerOf(p, "notes")).toBe("Heron");
    expect(markWikiFounded(p, "notes", { folder: "Heron", relation: next! })).toBe(true); expect(findRealmLabel(p, "notes")!.realms).toEqual([{ slug: "notes", owner: next }]);
  });

  test("RL2 the pet-name rule refuses by name", () => {
    expect(code(() => nameRealm(p, ""))).toBe("realm-name-empty");
    expect(code(() => nameRealm(p, "a/b"))).toBe("realm-name-separator");
    expect(code(() => nameRealm(p, "a\\b"))).toBe("realm-name-separator");
    expect(code(() => nameRealm(p, "a:b"))).toBe("realm-name-colon");
    expect(code(() => nameRealm(p, "a\0b"))).toBe("realm-name-nul");
    expect(code(() => nameRealm(p, "."))).toBe("realm-name-leading-dot");
    expect(code(() => nameRealm(p, ".."))).toBe("realm-name-leading-dot");
    nameRealm(p, "Garden");
    expect(code(() => nameRealm(p, "garden"))).toBe("realm-name-collision");
    expect(code(() => nameRealm(p, "Engineer", { faceNames: ["engineer"] }))).toBe("realm-name-face");
    expect(readRealmLabels(p).map((l) => l.petName)).toEqual(["Garden"]);
  });

  test("RL3 one slug rests in one realm: placing it elsewhere regroups it, and its folder follows at the quiet point", () => {
    nameRealm(p, "Garden"); nameRealm(p, "Forge");
    placeInRealm(p, "Garden", { slug: "notes" });
    mkdirSync(join(realmRoot(p, "Garden"), "wikis", "notes", ".git"), { recursive: true });
    placeInRealm(p, "Forge", { slug: "notes" });
    expect(readRealmLabels(p).map((l) => [l.petName, l.realms, l.bags])).toEqual([
      ["Forge", [{ slug: "notes" }], ["notes"]],
      ["Garden", [], []],
    ]);
    // Until the quiet point, the wiki reads where it stands: no mount lays a second folder.
    expect(realmPlacement(p).wikisBase("notes")).toBe(join(p, "realms", "Garden", "wikis"));
    expect(realmMoveWaits(p)).toBe(true);
    expect(settleRealmMoves(p, new SyncedTree(null)).moved).toEqual([{ from: join(p, "realms", "Garden", "wikis", "notes"), to: join(p, "realms", "Forge", "wikis", "notes") }]);
    expect(realmMoveWaits(p)).toBe(false);
    expect(existsSync(join(p, "realms", "Forge", "wikis", "notes", ".git")), "the history moves with the folder").toBe(true);
    expect(existsSync(join(p, "realms", "Garden")), "an emptied realm folder leaves").toBe(false);
    expect(realmPlacement(p).wikisBase("notes")).toBe(join(p, "realms", "Forge", "wikis"));
    expect(code(() => placeInRealm(p, "Nowhere", { slug: "works" }))).toBe("realm-unnamed");
    expect(code(() => placeInRealm(p, "Forge", { slug: "daemon" }))).toBe("realm-slug-private");
  });

  test("RED RL3e a folder whose agreements will not all come along stays where it stood, and the answer names it", () => {
    nameRealm(p, "Garden"); placeInRealm(p, "Garden", { slug: "notes" });
    const from = join(p, "realms", "Garden", "wikis", "notes"), at = join(from, "Leaf.tid");
    mkdirSync(from, { recursive: true }); writeFileSync(at, "title: Leaf\n\nmoss");
    const tree = new SyncedTree(null);
    tree.set(syncedTreeKey("lar:///ha.ka.ba/wikis/notes/working", "Leaf"), at, "a");
    const move = tree.movePaths.bind(tree);
    tree.movePaths = (one, other) => one === from ? 0 : move(one, other);
    nameRealm(p, "Forge"); placeInRealm(p, "Forge", { slug: "notes" });
    const settled = settleRealmMoves(p, tree);
    expect([settled.moved, existsSync(at)]).toEqual([[], true]);
    expect(settled.held.join()).toMatch(/agreed file/);
  });
  test("RL3d what the house last agreed with a file follows its folder, for one wiki moved and for a realm renamed whole", () => {
    const tree = new SyncedTree(null), at = (realm: string): string => join(realmRoot(p, realm), "wikis", "notes", "a.tid"), agreed = carrierHash("the words both sides held");
    nameRealm(p, "Garden"); nameRealm(p, "Forge"); placeInRealm(p, "Garden", { slug: "notes" });
    mkdirSync(join(realmRoot(p, "Garden"), "wikis", "notes"), { recursive: true }); writeFileSync(at("Garden"), "typed while the house slept");
    tree.set("k", at("Garden"), agreed);
    placeInRealm(p, "Forge", { slug: "notes" }); settleRealmMoves(p, tree);
    expect([tree.baseAt("k", at("Forge"))?.disk, tree.baseAt("k", at("Garden"))]).toEqual([agreed, null]);
    nameRealm(p, "Orchard", { from: "Forge" }); settleRealmMoves(p, tree);
    expect(tree.baseAt("k", at("Orchard"))?.disk).toBe(agreed); expect(readFileSync(at("Orchard"), "utf8")).toBe("typed while the house slept");
  });

  test("★ RL3c a wiki moving between two realm trees: the files leave one tree and land in the other, each side commits, each commit names both ends ★", () => {
    const g = (cwd: string, ...args: string[]): string => {
      const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_")));
      const r = spawnSync("git", ["-c", "core.quotepath=off", ...args], { cwd, env, encoding: "utf8" });
      if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
      return (r.stdout ?? "").trim();
    };
    const tree = (dir: string, who: string): void => {
      mkdirSync(dir, { recursive: true });
      g(dir, "init", "-q", "-b", "main"); g(dir, "config", "user.name", who); g(dir, "config", "user.email", `${who.toLowerCase()}@realm.invalid`); g(dir, "config", "commit.gpgsign", "false");
    };
    nameRealm(p, "Garden"); nameRealm(p, "Forge");
    placeInRealm(p, "Garden", { slug: "notes" });
    placeInRealm(p, "Garden", { slug: "lore" });
    placeInRealm(p, "Forge", { slug: "works" });
    const garden = realmRoot(p, "Garden"), forge = realmRoot(p, "Forge");
    tree(garden, "Garden"); tree(forge, "Forge");
    for (const [root, slug] of [[garden, "notes"], [garden, "lore"], [forge, "works"]] as const) {
      mkdirSync(join(root, "wikis", slug), { recursive: true });
      writeFileSync(join(root, "wikis", slug, "a.tid"), `title: a\n\n${slug}\n`);
      g(root, "add", "-A"); g(root, "commit", "-q", "--no-verify", "-m", `lays ${slug}`);
    }
    placeInRealm(p, "Forge", { slug: "notes" });
    const r = settleRealmMoves(p, new SyncedTree(null));
    expect(r.moved).toEqual([{ from: join(garden, "wikis", "notes"), to: join(forge, "wikis", "notes") }]);
    expect(g(garden, "ls-tree", "-r", "--name-only", "HEAD").split("\n")).toEqual(["wikis/lore/a.tid"]);
    expect(g(forge, "ls-tree", "-r", "--name-only", "HEAD").split("\n")).toEqual(["wikis/notes/a.tid", "wikis/works/a.tid"]);
    for (const root of [garden, forge]) {
      const msg = g(root, "log", "-1", "--format=%B");
      expect(msg).toContain("lar:///wiki.moves.between-realms/notes");
      expect(msg).toContain('the realm "Garden"');
      expect(msg).toContain('the realm "Forge"');
      expect(g(root, "status", "--porcelain")).toBe("");
    }
    expect(g(forge, "log", "-1", "--format=%an")).toBe("Forge");
    expect(g(garden, "log", "-1", "--format=%an")).toBe("Garden");
  });

  test("RL3b a move mints the target realm where none wears it, keeps the canon realm id, and drops the label it empties", () => {
    ensureRealmLabel(p, "notes");
    const r = moveWikiToRealm(p, "notes", "Garden");
    expect(r).toEqual({ label: { schema: REALM_LABEL_SCHEMA, petName: "Garden", realms: [{ slug: "notes" }], bags: ["notes"] }, from: "notes", minted: true, dropped: ["notes"] });
    expect(readRealmLabels(p).map((l) => l.petName)).toEqual(["Garden"]);
    expect(code(() => moveWikiToRealm(p, "notes", "a/b"))).toBe("realm-name-separator");
  });

  test("RL4 a rename relabels at once; the folder moves at the quiet point, and never half-moved", () => {
    nameRealm(p, "Garden");
    placeInRealm(p, "Garden", { slug: "notes" });
    mkdirSync(join(realmRoot(p, "Garden"), "wikis", "notes"), { recursive: true });
    writeFileSync(join(realmRoot(p, "Garden"), "wikis", "notes", "a.tid"), "title: a\n\nx\n");
    const r = nameRealm(p, "Orchard", { from: "Garden" });
    expect(r.did).toBe("renamed");
    expect(existsSync(realmLabelPath("Garden", p))).toBe(false);
    expect(readRealmLabels(p).map((l) => [l.petName, l.realms.map((x) => x.slug)])).toEqual([["Orchard", ["notes"]]]);
    expect(realmPlacement(p).wikisBase("notes"), "read where it stands until the quiet point").toBe(join(p, "realms", "Garden", "wikis"));
    // The realm's whole root moves in one rename (its one tree with it), since every folder it holds goes to one realm none holds yet.
    expect(realmMoveWaits(p)).toBe(true);
    expect(settleRealmMoves(p, new SyncedTree(null)).moved).toEqual([{ from: join(p, "realms", "Garden"), to: join(p, "realms", "Orchard") }]);
    expect(realmMoveWaits(p)).toBe(false);
    expect(existsSync(join(p, REALMS_PROJECTION_DIR, "Garden"))).toBe(false);
    expect(readFileSync(join(realmRoot(p, "Orchard"), "wikis", "notes", "a.tid"), "utf8")).toContain("x");
    // Both places standing: nothing moves, and the settle names it.
    nameRealm(p, "Grove", { from: "Orchard" });
    mkdirSync(join(realmRoot(p, "Grove"), "wikis", "notes"), { recursive: true });
    const held = settleRealmMoves(p, new SyncedTree(null));
    expect(held.moved).toEqual([]);
    expect(held.held.join("\n")).toMatch(/where a folder already stands/);
    expect(existsSync(join(realmRoot(p, "Orchard"), "wikis", "notes", "a.tid"))).toBe(true);
    expect(code(() => nameRealm(p, "Elsewhere", { from: "Nobody" }))).toBe("realm-unnamed");
  });

  test("RL4b a person's naming asks before it takes a name another realm wore; a default steps aside; a realm takes its own old name back freely", () => {
    ensureRealmLabel(p, "cooking"); ensureRealmLabel(p, "stew"); nameRealm(p, "kitchen", { from: "cooking" });
    const before = JSON.stringify(readRealmLabels(p));
    expect(() => nameRealm(p, "Cooking", { from: "stew", asks: true })).toThrow(/"kitchen" wore the name "Cooking" before.*yes=true/);
    expect(code(() => nameRealm(p, "cooking", { asks: true }))).toBe("realm-name-worn-before");
    expect(code(() => moveWikiToRealm(p, "stew", "cooking", { asks: true }))).toBe("realm-name-worn-before");
    expect(JSON.stringify(readRealmLabels(p)), "a refused naming moves nothing").toBe(before);
    expect(nameRealm(p, "cooking", { from: "kitchen", asks: true }).did).toBe("renamed");
    nameRealm(p, "kitchen", { from: "cooking" });
    expect(nameRealm(p, "cooking", { from: "stew" }).did, "a yes takes it").toBe("renamed");
    nameRealm(p, "pond", { from: "cooking" });
    expect(() => nameRealm(p, "cooking", { asks: true }), "two wore it").toThrow(/"kitchen" and "pond" wore the name/);
    nameRealm(p, "marsh"); placeInRealm(p, "marsh", { slug: "reeds" }); nameRealm(p, "bog", { from: "marsh" });
    const made = ensureRealmLabel(p, "marsh");
    expect(made.label.petName).toBe("marsh-2");
    expect(made.line).toContain("names another realm, now or before");
  });

  test("RL5 every realm carries a pet name: the default is the slug, written once; a collision takes the shortest counter", () => {
    expect(realmPlacement(p).wikisBase("notes")).toBeNull();
    const first = ensureRealmLabel(p, "notes");
    expect(first.minted).toBe(true);
    expect(first.line).toMatch(/default pet name "notes"/);
    expect(readRealmLabels(p)).toEqual([{ schema: REALM_LABEL_SCHEMA, petName: "notes", realms: [{ slug: "notes" }], bags: ["notes"] }]);
    expect(ensureRealmLabel(p, "notes").minted, "written once").toBe(false);
    const at = realmPlacement(p);
    expect(at.wikisBase("notes")).toBe(join(p, "realms", "notes", "wikis"));
    expect(at.bagsBase("notes")).toBe(join(p, "realms", "notes", "bags"));
    expect(at.petNameOf("notes")).toBe("notes");
    // THE COLLISION: a renamed realm "Works" starts at a wiki of its own; the wiki `works` takes `works-` plus the shortest counter free.
    nameRealm(p, "garden"); placeInRealm(p, "garden", { slug: "garden" }); nameRealm(p, "Works", { from: "garden" });
    nameRealm(p, "works-2");
    const collided = ensureRealmLabel(p, "works");
    expect(collided.label.petName).toBe("works-3");
    expect(collided.line).toMatch(/names another realm, now or before, so this realm takes "works-3"/);
  });
  test("RED RL5b a realm that stands with no home of its own takes in the wiki of its word, and no second realm appears", () => {
    nameRealm(p, "play"); placeInRealm(p, "play", { slug: "patch" });
    expect(ensureRealmLabel(p, "play")).toMatchObject({ minted: true, label: { petName: "play", realms: [{ slug: "patch" }, { slug: "play" }] } });
    expect(readRealmLabels(p).map((l) => l.petName)).toEqual(["play"]);
  });

  test("the crossroads joins the herm's realm, whatever name that realm wears, and a wiki already placed stays put", () => {
    expect(ensureRealmLabel(p, "crossroads").label.petName).toBe("herm");
    const at = realmPlacement(p);
    expect(at.wikisBase("crossroads")).toBe(join(p, "realms", "herm", "wikis"));
    expect(at.petNameOf("herm")).toBe("herm");
    expect(ensureRealmLabel(p, "crossroads").minted, "written once").toBe(false);
    moveWikiToRealm(p, "crossroads", "Plaza");
    expect(ensureRealmLabel(p, "crossroads").label.petName).toBe("Plaza");
  });
});

describe("one name law: a wiki slug reads the wiki word", () => {
  test("RED: a dotted wiki slug refuses by name where a wiki gets placed or minted; a digit slug stands; CONTROL: a bag keeps its dots", () => {
    nameRealm(p, "Garden");
    expect(code(() => placeInRealm(p, "Garden", { slug: "my.wiki" }))).toBe("realm-slug-malformed");
    expect(code(() => ensureRealmLabel(p, "my.wiki"))).toBe("realm-slug-malformed");
    expect(code(() => placeInRealm(p, "Garden", { slug: "4821" }))).toBe("none");
    expect(ensureRealmLabel(p, "9lives").label.petName).toBe("9lives");
  });
});

describe("a realm holds a wiki of its own name", () => {
  const minter = (made: string[]) => async (slug: string) => { made.push(slug); };

  test("RL6 a label without its own-named wiki gains it at the settle, joined to that label", async () => {
    nameRealm(p, "garden");
    placeInRealm(p, "garden", { slug: "works" });
    const made: string[] = [];
    const r = await healOwnWikis(p, new Set(["works"]), minter(made));
    expect(made).toEqual(["garden"]);
    expect(r.minted).toEqual(["garden"]);
    expect(readRealmLabels(p)[0]!.realms.map((x) => x.slug)).toEqual(["works", "garden"]);
  });

  test("RL7 a second settle changes nothing", async () => {
    nameRealm(p, "garden");
    const made: string[] = [];
    await healOwnWikis(p, new Set(), minter(made));
    const bytes = readFileSync(realmLabelPath("garden", p), "utf8");
    const again = await healOwnWikis(p, new Set(["garden"]), minter(made));
    expect(again.minted).toEqual([]);
    expect(made).toEqual(["garden"]);
    expect(readFileSync(realmLabelPath("garden", p), "utf8")).toBe(bytes);
  });

  test("RL10 RED: a wiki another face founded reads standing by its label, so a wear that cannot reach it mints nothing, and one with no id recorded says so; CONTROL: a label naming no such wiki mints", async () => {
    nameRealm(p, "garden");
    placeInRealm(p, "garden", { slug: "garden" });
    nameRealm(p, "marsh");
    placeInRealm(p, "marsh", { slug: "marsh" });
    nameRealm(p, "pond");
    const made: string[] = [];
    const r = await healOwnWikis(p, new Set(), minter(made));
    expect(made).toEqual(["pond"]);
    expect(r.lines.filter((l) => l.startsWith("marsh: ") && l.includes("founds nothing"))).toHaveLength(1);
  });

  test("RL11 a name a realm wore rests in its label alone: no file under realms/ takes it", async () => {
    nameRealm(p, "works");
    placeInRealm(p, "works", { slug: "works" });
    mkdirSync(join(p, REALMS_PROJECTION_DIR, "works", "wikis", "works"), { recursive: true });
    writeFileSync(join(p, REALMS_PROJECTION_DIR, "works", "wikis", "works", "page.tid"), "title: page\n");
    nameRealm(p, "heron", { from: "works" }); settleRealmMoves(p, new SyncedTree(null));
    nameRealm(p, "garden", { from: "heron" }); settleRealmMoves(p, new SyncedTree(null));
    const holding = (readdirSync(p, { recursive: true }) as string[]).filter((f) => f.includes("heron") || (statSync(join(p, f)).isFile() && readFileSync(join(p, f), "utf8").includes("heron")));
    expect(holding).toEqual([join("config", "realm-labels", "garden.json")]);
    expect(readdirSync(join(p, REALMS_PROJECTION_DIR))).toEqual(["garden"]);
  });

  test("RL8 a malformed pet name mints none and says so once", async () => {
    nameRealm(p, "My Garden");
    nameRealm(p, "a.b");
    const made: string[] = [];
    const r = await healOwnWikis(p, new Set(), minter(made));
    expect(made).toEqual([]);
    expect(r.lines).toHaveLength(2);
    expect(r.lines[0]).toContain("reads no wiki word");
  });

  test("RL9 a renamed realm starts at its own pages, and the heal makes no empty room beside them", async () => {
    nameRealm(p, "works");
    placeInRealm(p, "works", { slug: "works" });
    nameRealm(p, "garden", { from: "works" });
    const made: string[] = [];
    await healOwnWikis(p, new Set(["works"]), minter(made));
    expect(made).toEqual([]);
    expect(readRealmLabels(p)).toMatchObject([{ petName: "garden", startsAt: "works", wore: ["works"], realms: [{ slug: "works" }] }]);
  });
});
