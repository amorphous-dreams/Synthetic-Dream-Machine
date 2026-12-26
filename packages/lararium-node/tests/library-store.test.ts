/**
 * library-store — the ACQUIRED shelves rest in the library REALM: readable, verifiable, fetched by name or by cid.
 *
 * These hold the properties the shelves exist for:
 *   · they rest in `<root>/realms/library/`, a realm pool beside the hearth, and NO env override re-sites them,
 *   · a body rests at `shelves/<custody>/<content>/<name>`, an ordinary file under its own name, never a hash-named dir,
 *   · each kind's index carrier rests in the realm's bag folder and carries the cid; nothing else joins them,
 *   · acquiring MOVES by default, because leaving the original where it was cures nothing,
 *   · verify re-digests the BYTES against each index line,
 *   · a reference names a shelf, a body by pet-name or a body by cid, re-checks the bytes before it answers,
 *     and refuses anything that could walk out of its shelf.
 *
 *   · git heads SERVE each body: an index line names cid -> (realm, commit, path), and a read takes the bytes out of the
 *     realm's object store at that commit and re-hashes them; the flat shelf file projects, never the source.
 *
 * Every test stands on its own scratch LAR_ROOT, its library realm a scratch git repository.
 */
import { afterEach, beforeEach, describe, test, expect } from "vitest";
import { mkdtempSync, rmSync, mkdirSync, writeFileSync, existsSync, readFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  LibraryRefusal, libraryBagHome, libraryShelvesHome, libraryShelfDir, libraryIndexPath, resolveLibraryRef, readLibraryBody,
  acquireIntoLibrary, libraryCataloguePath, listShelves, listShelf, verifyShelf, writeLibraryIndex, readLibraryBlob,
} from "../src/library-store.js";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { makeNodeCasResolver } from "../src/node-cas.js";
import { acquireAllIntoLibrary, folderBodies, libraryBlobReader, moveShelf, tendLibrary, type FolderManifestEntry } from "../src/library-store.js";
import { larDataDir, larHearthHome, larLibraryRoot, larRealmsHome } from "../src/vessel-paths.js";

const saved: Record<string, string | undefined> = {};
const setEnv = (k: string, v: string | undefined): void => {
  if (!(k in saved)) saved[k] = process.env[k];
  if (v === undefined) delete process.env[k]; else process.env[k] = v;
};
const sha = (s: string): string => createHash("sha256").update(Buffer.from(s)).digest("hex");

let root: string;
let src: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "lares-library-"));
  setEnv("LAR_ROOT", root);
  src = join(root, "incoming");
  mkdirSync(src, { recursive: true });
  realmGit("init", "-q", "-b", "main");
  realmGit("config", "--local", "user.name", "library");
  realmGit("config", "--local", "user.email", "library@realm.invalid");
  realmGit("config", "--local", "commit.gpgsign", "false");
});
/** The scratch realm's own git, with no outside config read. */
function realmGit(...args: string[]): string {
  const dir = join(root, "realms", "library");
  mkdirSync(dir, { recursive: true });
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_")));
  return execFileSync("git", ["-C", dir, ...args], { encoding: "utf8", env: { ...env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" } }).trim();
}
afterEach(() => {
  for (const [k, v] of Object.entries(saved)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; delete saved[k]; }
  rmSync(root, { recursive: true, force: true });
});
const body = (name: string, text: string): string => { const p = join(src, name); writeFileSync(p, text, "utf8"); return p; };

type Entry = Record<string, string>;
/** The entries a shelf's catalogue holds, by title. */
const entriesOf = (kind: string): Record<string, Entry> => (JSON.parse(readFileSync(libraryCataloguePath(kind), "utf8")) as { tiddlers: Record<string, Entry> }).tiddlers;
/** Forge one entry of a catalogue by hand, the page beside it left as it stood. */
function forge(kind: string, title: string, change: (entry: Entry) => Entry): void {
  const plugin = JSON.parse(readFileSync(libraryCataloguePath(kind), "utf8")) as { tiddlers: Record<string, Entry> };
  plugin.tiddlers[title] = change(plugin.tiddlers[title]!);
  writeFileSync(libraryCataloguePath(kind), JSON.stringify(plugin), "utf8");
}
/** An index the way an older shelf rests it: one page, one table, no catalogue. */
function tableIndex(kind: string, lines: readonly string[]): void {
  mkdirSync(join(libraryIndexPath(kind), ".."), { recursive: true });
  writeFileSync(libraryIndexPath(kind), ["| Name | Bytes | Anchor | Rests | Origin | Licence |", "|---|---|---|---|---|---|", ...lines].join("\n") + "\n", "utf8");
}

describe("the library rests as a realm", () => {
  test("★ it rests at <root>/realms/library — a realm pool beside the hearth, never inside it ★", () => {
    expect(larLibraryRoot()).toBe(join(larRealmsHome(), "library"));
    expect(libraryShelvesHome()).toBe(join(root, "realms", "library", "shelves"));
    expect(libraryShelvesHome().startsWith(larHearthHome())).toBe(false);
    expect(libraryShelvesHome().startsWith(larDataDir())).toBe(false);
  });

  test("★ no env override re-sites it: a stray LAR_LIBRARY moves nothing ★", () => {
    setEnv("LAR_LIBRARY", "/mnt/shelf");
    expect(libraryShelvesHome()).toBe(join(root, "realms", "library", "shelves"));
  });

  test("★ the index carrier rests in the realm's bag folder at its own title's path ★", () => {
    expect(libraryIndexPath("chants/kumulipo")).toBe(join(root, "realms", "library", "bags", "library", "ha.ka.ba", "lares", "library", "chants", "kumulipo.mem"));
  });
});

describe("acquire lands a body on its shelf under its own name", () => {
  test("★ a body keeps its REAL FILENAME at shelves/<custody>/<content>/<name>, the cid in the index ★", () => {
    const out = acquireIntoLibrary(body("The Fly by Mark Twain.txt", "a body"), { kind: "books/mark-twain", origin: "Project Gutenberg" });
    expect(out.path).toBe(join(libraryShelfDir("books/mark-twain"), "The Fly by Mark Twain.txt"));
    expect(readFileSync(out.path, "utf8")).toBe("a body");
    expect(out.meta).toMatchObject({ cid: sha("a body"), name: "The Fly by Mark Twain.txt", kind: "books/mark-twain", size: 6, origin: "Project Gutenberg" });
    expect(out.meta.integrity.startsWith("ni:///sha-256;")).toBe(true);
    // No hash-named directory anywhere on the shelf: git content-addresses the realm pool already.
    expect(readdirSync(libraryShelfDir("books/mark-twain"))).toEqual(["The Fly by Mark Twain.txt"]);
    const index = readFileSync(libraryIndexPath("books/mark-twain"), "utf8");
    expect(index).toContain("to=`lar:///ha.ka.ba/lares/library/books/mark-twain`");
    expect(index).not.toContain("The Fly");
    expect(index).toContain(`Catalogue anchor: \`ni:///sha-256;${createHash("sha256").update(readFileSync(libraryCataloguePath("books/mark-twain"))).digest("base64url")}\``);
    expect(entriesOf("books/mark-twain")).toEqual({ "lar:///books.mark-twain.the-fly-by-mark-twain": {
      size: "6", anchor: out.meta.integrity, rests: "shelves/books/mark-twain/The Fly by Mark Twain.txt", source: "Project Gutenberg", tags: "lar:///ha.ka.ba/lares/library/books/mark-twain" } });
  });

  test("★ acquiring MOVES — leaving the original where it was cures nothing ★", () => {
    const file = body("book.txt", "bytes");
    const out = acquireIntoLibrary(file, { kind: "x/c" });
    expect(out.moved).toBe(true);
    expect(existsSync(file)).toBe(false);
    expect(existsSync(out.path)).toBe(true);
  });

  test("keep=true copies, for a source the operator does not own", () => {
    const file = body("borrowed.txt", "bytes");
    expect(acquireIntoLibrary(file, { kind: "x/c", keep: true }).moved).toBe(false);
    expect(existsSync(file)).toBe(true);
  });

  test("★ IDEMPOTENT BY CONTENT — the same bytes under the same name land nothing new, and keep their record ★", () => {
    acquireIntoLibrary(body("x.txt", "same"), { kind: "x/c", origin: "somewhere", licence: "public domain" });
    const again = acquireIntoLibrary(body("x.txt", "same"), { kind: "x/c" });
    expect(again.held).toBe(true);
    expect(listShelf("x/c")).toEqual([expect.objectContaining({ name: "x.txt", origin: "somewhere", licence: "public domain" })]);
  });

  test("★ a DIFFERENT body under a name the shelf holds refuses — a pet-name answers one body ★", () => {
    acquireIntoLibrary(body("x.txt", "first"), { kind: "x/c" });
    const file = body("x.txt", "second");
    expect(() => acquireIntoLibrary(file, { kind: "x/c" })).toThrow(LibraryRefusal);
    expect(existsSync(file)).toBe(true);                       // a refused acquire never takes the source
    expect(readFileSync(join(libraryShelfDir("x/c"), "x.txt"), "utf8")).toBe("first");
  });

  test("a kind that could escape its shelf refuses", () => {
    const file = body("x.txt", "b");
    for (const bad of ["../up", "a", "a/b/c", "", "Upper/case"]) expect(() => acquireIntoLibrary(file, { kind: bad }), bad).toThrow(LibraryRefusal);
  });
});

describe("verify reads BYTES against each index line", () => {
  test("an intact shelf verifies", () => {
    acquireIntoLibrary(body("a.txt", "body a"), { kind: "x/c" });
    acquireIntoLibrary(body("b.txt", "body b"), { kind: "x/c" });
    expect(verifyShelf("x/c").map((v) => [v.name, v.ok])).toEqual([["a.txt", true], ["b.txt", true]]);
  });

  test("★ TAMPERED PROJECTION bytes fail with the index untouched ★", () => {
    const out = acquireIntoLibrary(body("b.txt", "good"), { kind: "x/c" });
    writeFileSync(out.path, "tampered", "utf8");
    const [v] = verifyShelf("x/c");
    expect(v?.ok).toBe(false);
    expect(v?.why).toMatch(/projection digests/);
  });

  test("a line whose projection does not stand fails", () => {
    const out = acquireIntoLibrary(body("b.txt", "good"), { kind: "x/c" });
    rmSync(out.path);
    expect(verifyShelf("x/c")[0]?.why).toMatch(/projection does not stand/);
  });

  test("a body with no index line reads as un-auditable rather than as fine", () => {
    mkdirSync(libraryShelfDir("x/c"), { recursive: true });
    writeFileSync(join(libraryShelfDir("x/c"), "stray.txt"), "x", "utf8");
    const [v] = verifyShelf("x/c");
    expect(v?.ok).toBe(false);
    expect(v?.why).toMatch(/cannot describe itself/);
  });
});

describe("a reference names a shelf, a body by pet-name, or a body by cid", () => {
  test("library:<custody>/<content> resolves to the shelf's directory", () => {
    expect(resolveLibraryRef("library:books/mark-twain")).toBe(libraryShelfDir("books/mark-twain"));
  });

  test("★ acquire → verify → resolve by NAME and by CID → list: one body, both doors ★", () => {
    const out = acquireIntoLibrary(body("kumulipo-beckwith.mem", "the chant"), { kind: "chants/kumulipo", origin: "Beckwith" });
    expect(verifyShelf("chants/kumulipo").every((v) => v.ok)).toBe(true);
    expect(resolveLibraryRef("library:chants/kumulipo/kumulipo-beckwith.mem")).toBe(out.path);
    expect(resolveLibraryRef(`library:chants/kumulipo/${sha("the chant")}`)).toBe(out.path);
    expect(resolveLibraryRef(`library:CHANTS/KUMULIPO/${sha("the chant").toUpperCase()}`)).toBe(out.path);
    expect(readLibraryBody("library:chants/kumulipo/kumulipo-beckwith.mem").meta.origin).toBe("Beckwith");
    expect(listShelves()).toEqual(["chants/kumulipo"]);
  });

  test("★ a body whose bytes disagree with its line REFUSES rather than answering ★", () => {
    const out = acquireIntoLibrary(body("b.txt", "good"), { kind: "x/c" });
    writeFileSync(out.path, "tampered", "utf8");
    expect(() => resolveLibraryRef("library:x/c/b.txt")).toThrow(/digest/);
    expect(() => resolveLibraryRef(`library:x/c/${sha("good")}`)).toThrow(/digest/);
  });

  test("a name or cid the index never names refuses", () => {
    acquireIntoLibrary(body("b.txt", "good"), { kind: "x/c" });
    expect(() => resolveLibraryRef("library:x/c/nope.txt")).toThrow(/names no such body/);
    expect(() => resolveLibraryRef(`library:x/c/${"f".repeat(64)}`)).toThrow(/names no such body/);
  });

  test("★ a TRAVERSING or foreign reference resolves to NULL — never to a path of its own ★", () => {
    for (const bad of ["library:../escape", "library:a/../b", "library:a/b/c/d", "library:a/.hidden", "library:", "bags/lararium", "/abs/path"]) {
      expect(resolveLibraryRef(bad), bad).toBeNull();
    }
  });

  test("the index carries names, digests and anchors, and no path of this machine; `out` writes the catalogue there and leaves the realm alone", () => {
    acquireIntoLibrary(body("b.txt", "body"), { kind: "x/c", origin: "somewhere" });
    const out = join(root, "c.json");
    writeLibraryIndex("x/c", { out });
    expect(readFileSync(out, "utf8")).toBe(readFileSync(libraryCataloguePath("x/c"), "utf8"));
    expect(readFileSync(out, "utf8")).not.toContain(root);
    expect(readFileSync(libraryIndexPath("x/c"), "utf8")).not.toContain(root);
    writeLibraryIndex("x/c");
    expect(listShelf("x/c")).toEqual([expect.objectContaining({ name: "b.txt", origin: "somewhere", cid: sha("body") })]);
  });

  test("an empty realm lists nothing rather than throwing", () => {
    expect(listShelves()).toEqual([]);
    expect(listShelf("no/pe")).toEqual([]);
    expect(verifyShelf("no/pe")).toEqual([]);
  });

  test("sha256HexBytesSync agrees with node crypto over the bytes an acquire reads", () => {
    const p = body("pin.txt", "pin the digest");
    expect(sha256HexBytesSync(readFileSync(p))).toBe(sha("pin the digest"));
  });
});

describe("git heads serve each body; the shelf file projects", () => {
  test("RED: acquire commits the body, and its index line names (realm, commit, path) where git holds exactly those bytes", () => {
    const out = acquireIntoLibrary(body("The Fly by Mark Twain.txt", "a body"), { kind: "books/mark-twain" });
    expect(out.meta.rests?.realm).toBe("library");
    expect(out.meta.rests?.path).toBe("shelves/books/mark-twain/The Fly by Mark Twain.txt");
    expect(out.meta.rests?.commit).toMatch(/^[0-9a-f]{40}$/);
    const atCommit = execFileSync("git", ["-C", join(root, "realms", "library"), "cat-file", "blob", `${out.meta.rests!.commit}:${out.meta.rests!.path}`]);
    expect(createHash("sha256").update(atCommit).digest("hex")).toBe(out.meta.cid);
    // CONTROL: the line reads back whole from the carrier, so the pin travels with the index.
    expect(listShelf("books/mark-twain")[0]?.rests).toEqual(out.meta.rests);
    expect((JSON.parse(readFileSync(libraryCataloguePath("books/mark-twain"), "utf8")) as { commit: string }).commit).toBe(out.meta.rests!.commit);
  });

  test("RED: a read serves the bytes out of git at the named commit, the projection gone or rewritten; CONTROL: the bytes hash to the cid", () => {
    const out = acquireIntoLibrary(body("a.txt", "the frozen body"), { kind: "x/c" });
    rmSync(out.path);
    expect(Buffer.from(readLibraryBody("library:x/c/a.txt").bytes).toString("utf8")).toBe("the frozen body");
    writeFileSync(out.path, "a hand edit on the projection", "utf8");
    expect(Buffer.from(readLibraryBody(`library:x/c/${sha("the frozen body")}`).bytes).toString("utf8")).toBe("the frozen body");
    // The realm head moves on; the line still names its own commit, so the read never follows the head.
    realmGit("rm", "-q", "-f", "--", "shelves/x/c/a.txt"); realmGit("commit", "-q", "-m", "the head moves on");
    expect(Buffer.from(readLibraryBlob(sha("the frozen body"))!).toString("utf8")).toBe("the frozen body");
  });

  test("RED: a line whose commit holds other bytes refuses, never answering bytes that miss their cid", () => {
    const first = acquireIntoLibrary(body("a.txt", "first"), { kind: "x/c" });
    acquireIntoLibrary(body("b.txt", "second"), { kind: "x/c" });
    const second = listShelf("x/c").find((e) => e.name === "b.txt")!;
    // Forge the a.txt line to name b.txt's path at its commit: the bytes there digest to another cid.
    expect(first.meta.rests!.commit).not.toBe(second.rests!.commit);
    forge("x/c", "lar:///x.c.a", (entry) => ({ ...entry, name: "a.txt", rests: `library@${second.rests!.commit}:shelves/x/c/b.txt` }));
    expect(() => readLibraryBody("library:x/c/a.txt")).toThrow(/digest/);
    expect(readLibraryBlob(sha("first"))).toBeNull();
  });

  test("RED: readLibraryBlob answers any cid a kind's index pins, across every shelf, and null for a cid none names", () => {
    acquireIntoLibrary(body("one.txt", "one"), { kind: "k/k1" });
    acquireIntoLibrary(body("two.txt", "two"), { kind: "j/k2" });
    expect(Buffer.from(readLibraryBlob(sha("two"))!).toString("utf8")).toBe("two");
    expect(Buffer.from(readLibraryBlob(sha("one"))!).toString("utf8")).toBe("one");
    expect(readLibraryBlob("f".repeat(64))).toBeNull();
  });

  test("RED: verify reads the git bytes, and flags a projection that drifts from them", () => {
    const out = acquireIntoLibrary(body("a.txt", "good"), { kind: "x/c" });
    expect(verifyShelf("x/c")[0]?.ok).toBe(true);
    writeFileSync(out.path, "drift", "utf8");
    expect(verifyShelf("x/c")[0]?.why).toMatch(/projection/);
  });

  test("RED: an unpinned line whose bytes the realm's head carries reads by scan, never refusing; `index` pins it to the commit that carries them", () => {
    const out = acquireIntoLibrary(body("a.txt", "pin me"), { kind: "x/c" });
    const pinned = out.meta.rests!.commit;
    forge("x/c", "lar:///x.c.a", ({ rests: _pin, ...entry }) => ({ ...entry, name: "a.txt" }));
    expect(listShelf("x/c")[0]?.rests).toBeUndefined();
    // The sleeping cast's road: no vessel tended the line, and the read still serves the bytes git carries, re-hashed.
    expect(Buffer.from(readLibraryBody("library:x/c/a.txt").bytes).toString("utf8")).toBe("pin me");
    expect(Buffer.from(readLibraryBlob(sha("pin me"))!).toString("utf8")).toBe("pin me");
    expect(resolveLibraryRef("library:x/c/a.txt")).toBe(out.path);
    expect(verifyShelf("x/c").find((v) => v.name === "a.txt")?.ok).toBe(true);
    writeLibraryIndex("x/c");
    expect(listShelf("x/c")[0]?.rests).toEqual({ realm: "library", commit: pinned, path: "shelves/x/c/a.txt" });
  });

  test("RED: an unpinned line whose bytes no commit carries refuses by name, and its cure names no shelf", () => {
    const out = acquireIntoLibrary(body("a.txt", "committed"), { kind: "x/c" });
    writeFileSync(out.path, "loose bytes", "utf8");
    forge("x/c", "lar:///x.c.a", ({ rests: _pin, ...entry }) => ({ ...entry, name: "a.txt", anchor: anchor("loose bytes") }));
    expect(() => readLibraryBody("library:x/c/a.txt")).toThrow(/no commit at the library realm.s head carries its bytes/);
    expect(() => readLibraryBody("library:x/c/a.txt")).toThrow(/`lares library index` tends every shelf/);
    expect(readLibraryBlob(sha("loose bytes"))).toBeNull();
  });

  test("RED: acquire refuses where the library realm holds no git history, and leaves the source", () => {
    rmSync(join(root, "realms", "library", ".git"), { recursive: true, force: true });
    const file = body("a.txt", "b");
    expect(() => acquireIntoLibrary(file, { kind: "x/c" })).toThrow(/git history/);
    expect(existsSync(file)).toBe(true);
  });
});

describe("the vessel's cas door reads the shelves through the same reader", () => {
  test("RED: the record's `cas` resolver answers a library body by cid from git after the runtime dir misses, its realms home fixed at construction; CONTROL: the runtime dir takes no copy", async () => {
    acquireIntoLibrary(body("hexagram-15.mem", "a reading"), { kind: "oracles/doa" });
    const cidDir = join(root, "hearth", "vessel", "cas");
    mkdirSync(cidDir, { recursive: true });
    const resolve = makeNodeCasResolver({ cidDir, corpusCasDir: null, shore: null, library: libraryBlobReader(join(root, "realms")) });
    setEnv("LAR_ROOT", join(root, "elsewhere"));
    expect(Buffer.from((await resolve(sha("a reading")))!).toString("utf8")).toBe("a reading");
    expect(await resolve("f".repeat(64))).toBeNull();
    expect(readdirSync(cidDir)).toEqual([]);
  });
});

describe("the library tends itself: every shelf and every index, scanned, pinned, verified, committed once", () => {
  /** A kind no code names: the tend finds it by scanning, or not at all. */
  const kind = `k/k${Math.random().toString(36).slice(2, 8)}`;
  /** A shelf laid by hand the way the old era left it: bodies committed, the index lines carrying no commit. */
  function unpinnedShelf(): void {
    const dir = libraryShelfDir(kind);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "a.txt"), "alpha", "utf8");
    writeFileSync(join(dir, "b.txt"), "beta", "utf8");
    writeFileSync(join(dir, "stray.txt"), "no line names me", "utf8");
    realmGit("add", "-A"); realmGit("commit", "-q", "-m", "the old era's shelf");
    const line = (name: string, text: string) => `| ${name} | ${Buffer.byteLength(text)} | \`ni:///sha-256;${Buffer.from(sha(text), "hex").toString("base64url")}\` | //(unpinned)// | //(unrecorded)// | //(unrecorded)// |`;
    tableIndex(kind, [line("a.txt", "alpha"), line("b.txt", "beta"), line("gone.txt", "a body nobody holds")]);
  }

  test("RED: a scan finds a kind no code names, pins each line whose body git carries, names the orphan line and the unindexed body, and commits once", () => {
    unpinnedShelf();
    const before = realmGit("rev-list", "--count", "HEAD");
    const reading = tendLibrary();
    const shelf = reading.kinds.find((k) => k.kind === kind)!;
    expect(shelf.pinned).toEqual(["a.txt", "b.txt"]);
    expect(shelf.bodied).toEqual([]);
    expect(shelf.orphans).toEqual(["gone.txt"]);
    expect(shelf.unindexed).toEqual(["stray.txt"]);
    expect(reading.committed).toMatch(/^[0-9a-f]{40}$/);
    expect(Number(realmGit("rev-list", "--count", "HEAD"))).toBe(Number(before) + 1);
    expect(realmGit("status", "--porcelain", "--", `bags/library`)).toBe("");
    expect(Buffer.from(readLibraryBody(`library:${kind}/a.txt`).bytes).toString("utf8")).toBe("alpha");
  });

  test("RED: a body gone from the shelf projects again from git; CONTROL: a hand-edited projection stays as the hand left it, named as drift", () => {
    const a = acquireIntoLibrary(body("a.txt", "alpha"), { kind });
    const b = acquireIntoLibrary(body("b.txt", "beta"), { kind });
    rmSync(a.path);
    writeFileSync(b.path, "a hand edit", "utf8");
    const shelf = tendLibrary().kinds.find((k) => k.kind === kind)!;
    expect(shelf.projected).toEqual(["a.txt"]);
    expect(readFileSync(a.path, "utf8")).toBe("alpha");
    expect(shelf.drift).toEqual(["b.txt"]);
    expect(readFileSync(b.path, "utf8")).toBe("a hand edit");
  });

  test("RED: a body dropped on disk with its line commits under the tend and pins, so no body rests unpinned; a second tend commits nothing", () => {
    unpinnedShelf();
    writeFileSync(join(libraryShelfDir(kind), "c.txt"), "gamma", "utf8");
    const line = `| c.txt | 5 | \`ni:///sha-256;${Buffer.from(sha("gamma"), "hex").toString("base64url")}\` | //(unpinned)// | //(unrecorded)// | //(unrecorded)// |`;
    writeFileSync(libraryIndexPath(kind), readFileSync(libraryIndexPath(kind), "utf8") + line + "\n", "utf8");
    const before = Number(realmGit("rev-list", "--count", "HEAD"));
    const shelf = tendLibrary().kinds.find((k) => k.kind === kind)!;
    expect(shelf.unpinned).toEqual([]);
    expect(shelf.pinned).toEqual(["a.txt", "b.txt", "c.txt"]);
    // A body no commit carried never pins silently: the tend names each one it committed.
    expect(shelf.bodied).toEqual(["c.txt"]);
    const rests = listShelf(kind).find((e) => e.name === "c.txt")!.rests!;
    // A line cannot name the commit that holds itself: the body commits first, and the index pinning it commits right after.
    expect(realmGit("cat-file", "blob", `${rests.commit}:${rests.path}`)).toBe("gamma");
    expect(realmGit("rev-parse", "HEAD~1")).toBe(rests.commit);
    expect(Number(realmGit("rev-list", "--count", "HEAD"))).toBe(before + 2);
    expect(realmGit("status", "--porcelain", "--", `shelves/${kind}/c.txt`, "bags/library")).toBe("");
    const head = realmGit("rev-parse", "HEAD");
    expect(tendLibrary().committed).toBeNull();
    expect(realmGit("rev-parse", "HEAD")).toBe(head);
  });

  test("RED: a second tend moves nothing and commits nothing", () => {
    unpinnedShelf();
    tendLibrary();
    const head = realmGit("rev-parse", "HEAD");
    const again = tendLibrary();
    expect(again.committed).toBeNull();
    expect(again.kinds.find((k) => k.kind === kind)!.pinned).toEqual([]);
    expect(realmGit("rev-parse", "HEAD")).toBe(head);
  });

  test("RED: a realm with no git history tends nothing and says so", () => {
    rmSync(join(root, "realms", "library", ".git"), { recursive: true, force: true });
    expect(tendLibrary()).toMatchObject({ committed: null, kinds: [], why: expect.stringMatching(/git history/) });
  });
});

const code = (f: () => unknown): string => { try { f(); } catch (e) { return (e as LibraryRefusal).code ?? String(e); } return "(stood)"; };
const commits = (): number => Number(realmGit("rev-list", "--count", "HEAD"));
const anchor = (text: string): string => `ni:///sha-256;${Buffer.from(sha(text), "hex").toString("base64url")}`;

describe("a folder lands in one wave", () => {
  const nested = (rel: string, text: string): void => { const p = join(src, rel); mkdirSync(join(p, ".."), { recursive: true }); writeFileSync(p, text, "utf8"); };
  const entry = (name: string, text: string, more: Partial<FolderManifestEntry> = {}): FolderManifestEntry =>
    ({ name, size: Buffer.byteLength(text), ni: anchor(text), origin: `https://example.org/${name}`, licence: "CC-BY-3.0", ...more });

  test("RED: each file a manifest names lands under its folded name with its own origin and licence, in ONE body commit, and a file it names none of stays out", () => {
    nested("lorc/anvil.svg", "<svg>a</svg>"); nested("delapouite/bow.svg", "<svg>b</svg>"); nested("license.txt", "terms"); nested(".git/HEAD", "ref");
    acquireIntoLibrary(body("seed.txt", "s"), { kind: "x/c", keep: true });
    const before = commits();
    const { bodies, unnamed } = folderBodies(src, [entry("lorc-anvil.svg", "<svg>a</svg>"), entry("delapouite-bow.svg", "<svg>b</svg>", { licence: "CC0-1.0" })]);
    expect(unnamed).toEqual(["license.txt", "seed.txt"]);
    const out = acquireAllIntoLibrary(bodies, { kind: "glyphs/game-icons", keep: true });
    expect(commits()).toBe(before + 1);
    expect(out.map((o) => o.meta.name)).toEqual(["delapouite-bow.svg", "lorc-anvil.svg"]);
    expect(listShelf("glyphs/game-icons").map((e) => [e.name, e.licence, e.origin])).toEqual([
      ["delapouite-bow.svg", "CC0-1.0", "https://example.org/delapouite-bow.svg"], ["lorc-anvil.svg", "CC-BY-3.0", "https://example.org/lorc-anvil.svg"]]);
    expect(new Set(listShelf("glyphs/game-icons").map((e) => e.rests?.commit)).size).toBe(1);
    expect(verifyShelf("glyphs/game-icons").every((v) => v.ok)).toBe(true);
    expect(existsSync(join(src, "lorc/anvil.svg"))).toBe(true);
    // The same wave again lands nothing new.
    const head = realmGit("rev-parse", "HEAD");
    expect(acquireAllIntoLibrary(bodies, { kind: "glyphs/game-icons", keep: true }).every((o) => o.held)).toBe(true);
    expect(realmGit("rev-parse", "HEAD")).toBe(head);
  });

  test("RED: with no manifest every file lands but a dot-entry, one origin and licence over all; the default moves the sources", () => {
    nested("a/one.txt", "1"); nested("two.txt", "2"); nested(".hidden/x.txt", "no");
    acquireAllIntoLibrary(folderBodies(src).bodies, { kind: "x/all", origin: "o", licence: "l" });
    expect(listShelf("x/all").map((e) => [e.name, e.origin, e.licence])).toEqual([["a-one.txt", "o", "l"], ["two.txt", "o", "l"]]);
    expect(existsSync(join(src, "a/one.txt"))).toBe(false);
  });

  test("RED: one bad entry stops the whole wave before a byte moves, each by its code", () => {
    nested("a/b.txt", "1"); nested("a-b.txt", "2");
    expect(code(() => folderBodies(src))).toBe("library-names-collide");
    rmSync(join(src, "a"), { recursive: true });
    expect(code(() => folderBodies(src, [entry("gone.txt", "x")]))).toBe("library-manifest-file-absent");
    expect(code(() => folderBodies(src, [entry("a-b.txt", "2"), entry("a-b.txt", "2")]))).toBe("library-names-collide");
    nested("ok.txt", "fine");
    for (const lie of [entry("a-b.txt", "2", { ni: anchor("other") }), entry("a-b.txt", "2", { size: 9 }), entry("a-b.txt", "2", { ni: "sha256:x" })]) {
      const { bodies } = folderBodies(src, [entry("ok.txt", "fine"), lie]);
      expect(code(() => acquireAllIntoLibrary(bodies, { kind: "x/w" }))).toBe("library-manifest-differs");
      expect(existsSync(join(src, "ok.txt"))).toBe(true);
      expect(existsSync(libraryShelfDir("x/w"))).toBe(false);
    }
    acquireIntoLibrary(body("held.txt", "first"), { kind: "x/w" });
    const before = commits();
    nested("held.txt", "second"); nested("new.txt", "n");
    expect(code(() => acquireAllIntoLibrary(folderBodies(src).bodies, { kind: "x/w" }))).toBe("library-name-held");
    expect(commits()).toBe(before);
    expect(listShelf("x/w").map((e) => e.name)).toEqual(["held.txt"]);
  });
});

describe("a shelf moves under its custody", () => {
  /** A shelf standing one folder deep: bodies and index committed at `shelves/<one>` and `<one>.mem`. */
  function oneFolderShelf(one: string, texts: Record<string, string>): void {
    const dir = join(libraryShelvesHome(), one);
    mkdirSync(dir, { recursive: true });
    for (const [name, text] of Object.entries(texts)) writeFileSync(join(dir, name), text, "utf8");
    realmGit("add", "-A"); realmGit("commit", "-q", "-m", `bodies ${one}`);
    const at = realmGit("rev-parse", "HEAD");
    tableIndex(one, Object.entries(texts).map(([n, t]) => `| ${n} | ${Buffer.byteLength(t)} | \`${anchor(t)}\` | \`library@${at}:shelves/${one}/${n}\` | from ${n} | terms ${n} |`));
    realmGit("add", "-A"); realmGit("commit", "-q", "-m", `index ${one}`);
  }

  test("★ RED: a one-folder shelf moves whole: every cid, origin and licence stands, each line pins the commit holding its new path, the old folder and carrier leave ★", () => {
    oneFolderShelf("e-jing", { "hexagram-01.mem": "one", "ejing.html": "page" });
    const before = commits();
    expect(moveShelf("e-jing", "oracles/e-jing")).toMatchObject({ from: "e-jing", to: "oracles/e-jing", bodies: ["ejing.html", "hexagram-01.mem"] });
    expect(commits()).toBe(before + 2);
    expect(listShelf("oracles/e-jing").map((e) => [e.name, e.cid, e.origin, e.licence, e.rests!.path])).toEqual([
      ["ejing.html", sha("page"), "from ejing.html", "terms ejing.html", "shelves/oracles/e-jing/ejing.html"],
      ["hexagram-01.mem", sha("one"), "from hexagram-01.mem", "terms hexagram-01.mem", "shelves/oracles/e-jing/hexagram-01.mem"]]);
    expect(verifyShelf("oracles/e-jing").every((v) => v.ok)).toBe(true);
    expect(existsSync(join(libraryShelvesHome(), "e-jing"))).toBe(false);
    expect(existsSync(join(libraryBagHome(), "ha.ka.ba", "lares", "library", "e-jing.mem"))).toBe(false);
    expect(realmGit("status", "--porcelain")).toBe("");
    expect(Buffer.from(readLibraryBlob(sha("one"))!).toString("utf8")).toBe("one");
    expect(tendLibrary().committed).toBeNull();
  });

  test("★ RED: named bodies split off a shelf that keeps its own name as their custody, and the rest stay where they stand ★", () => {
    oneFolderShelf("discordia", { "a.mem": "a", "b c.txt": "b", "d.mem": "d" });
    moveShelf("discordia", "discordia/mal", ["a.mem", "b c.txt"]);
    expect(listShelves()).toEqual(["discordia", "discordia/mal"]);
    expect(listShelf("discordia").map((e) => e.name)).toEqual(["d.mem"]);
    expect(verifyShelf("discordia").map((v) => [v.name, v.ok])).toEqual([["d.mem", true]]);
    moveShelf("discordia", "discordia/mal");
    expect(listShelves()).toEqual(["discordia/mal"]);
    expect(verifyShelf("discordia/mal").map((v) => [v.name, v.ok])).toEqual([["a.mem", true], ["b c.txt", true], ["d.mem", true]]);
    moveShelf("discordia/mal", "eris/mal");
    expect(listShelves()).toEqual(["eris/mal"]);
    expect(readdirSync(libraryShelvesHome())).toEqual(["eris"]);
    expect(realmGit("status", "--porcelain")).toBe("");
  });

  test("RED: a move refuses by code and moves nothing: no such shelf or body, a name the target holds, an unsafe or one-folder target, loose bytes", () => {
    oneFolderShelf("doa", { "a.txt": "a" });
    acquireIntoLibrary(body("a.txt", "another a"), { kind: "oracles/z" });
    realmGit("add", "-A"); realmGit("commit", "-q", "-m", "index z");
    const head = realmGit("rev-parse", "HEAD");
    expect(code(() => moveShelf("nope", "oracles/nope"))).toBe("library-shelf-absent");
    expect(code(() => moveShelf("doa", "oracles/doa", ["nope.txt"]))).toBe("library-body-absent");
    expect(code(() => moveShelf("doa", "oracles/z"))).toBe("library-name-held");
    for (const bad of ["doa2", "../x/y", "a/b/c"]) expect(code(() => moveShelf("doa", bad)), bad).toBe("library-kind-malformed");
    expect(code(() => moveShelf("../doa", "oracles/doa"))).toBe("library-kind-malformed");
    writeFileSync(join(libraryShelvesHome(), "doa", "stray.txt"), "loose", "utf8");
    expect(code(() => moveShelf("doa", "oracles/doa"))).toBe("library-shelf-unsettled");
    expect(realmGit("rev-parse", "HEAD")).toBe(head);
    expect(readFileSync(join(libraryShelvesHome(), "doa", "a.txt"), "utf8")).toBe("a");
  });

  test("RED: a commit the realm refuses puts every body back where it stood", () => {
    oneFolderShelf("doa", { "a.txt": "a" });
    const hook = join(root, "realms", "library", ".git", "hooks", "pre-commit");
    mkdirSync(join(hook, ".."), { recursive: true });
    writeFileSync(hook, "#!/bin/sh\nexit 1\n", { mode: 0o755 });
    expect(code(() => moveShelf("doa", "oracles/doa"))).toBe("library-commit-refused");
    expect(realmGit("status", "--porcelain")).toBe("");
    expect(verifyShelf("doa").map((v) => v.ok)).toEqual([true]);
    expect(existsSync(join(libraryShelvesHome(), "oracles"))).toBe(false);
  });

  test("a shelf that awaits its custody keeps reading where it stands: listed, tended, by name, by cid and as a folder; nothing lands on it", () => {
    oneFolderShelf("kumulipo", { "kumulipo-beckwith.mem": "the chant", "The Fly.txt": "fly" });
    expect(listShelves()).toEqual(["kumulipo"]);
    expect(tendLibrary().kinds.map((k) => k.kind)).toEqual(["kumulipo"]);
    expect(resolveLibraryRef("library:kumulipo")).toBe(join(libraryShelvesHome(), "kumulipo"));
    // A lowercase name spells a two-folder shelf too; the disk says which one stands.
    for (const ref of ["library:kumulipo/kumulipo-beckwith.mem", `library:kumulipo/${sha("the chant")}`]) {
      expect(Buffer.from(readLibraryBody(ref).bytes).toString("utf8"), ref).toBe("the chant");
      expect(resolveLibraryRef(ref), ref).toBe(join(libraryShelvesHome(), "kumulipo", "kumulipo-beckwith.mem"));
    }
    expect(Buffer.from(readLibraryBody("library:kumulipo/The Fly.txt").bytes).toString("utf8")).toBe("fly");
    expect(Buffer.from(readLibraryBlob(sha("the chant"))!).toString("utf8")).toBe("the chant");
    expect(code(() => acquireIntoLibrary(body("x.txt", "x"), { kind: "kumulipo" }))).toBe("library-kind-malformed");
  });
});

describe("a standing table turns into a catalogue, nothing it told lost", () => {
  const GLYPHS = "glyphs/game-icons";
  const pinned = (n: string, t: string, at: string): string => `| ${n} | ${Buffer.byteLength(t)} | \`${anchor(t)}\` | \`library@${at}:shelves/${GLYPHS}/${n}\` | from ${n} | CC-BY-3.0 |`;
  function icons(...more: string[]): void {
    const dir = libraryShelfDir(GLYPHS);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "lorc-anvil.svg"), "<svg>a</svg>", "utf8");
    writeFileSync(join(dir, "lorc-quill.svg"), "<svg>q</svg>", "utf8");
    realmGit("add", "-A"); realmGit("commit", "-q", "-m", "icons");
    const at = realmGit("rev-parse", "HEAD");
    tableIndex(GLYPHS, [pinned("lorc-anvil.svg", "<svg>a</svg>", at), pinned("lorc-quill.svg", "<svg>q</svg>", at), ...more]);
    realmGit("add", "-A"); realmGit("commit", "-q", "-m", "index");
  }

  test("★ RED: the lines read the same before and after, no body moves, the manifest's words join, a stand leaves a table alone, a second run writes nothing ★", () => {
    icons();
    const before = listShelf(GLYPHS), verdicts = verifyShelf(GLYPHS);
    expect(tendLibrary().committed, "a stand converts no shelf").toBeNull();
    expect(existsSync(libraryCataloguePath(GLYPHS))).toBe(false);
    writeLibraryIndex(GLYPHS);
    expect(listShelf(GLYPHS)).toEqual(before);
    expect(verifyShelf(GLYPHS)).toEqual(verdicts);
    expect(realmGit("status", "--porcelain", "--", "shelves")).toBe("");
    writeLibraryIndex(GLYPHS, { manifest: [{ name: "lorc-quill.svg", ni: anchor("<svg>q</svg>"), size: 12, origin: "elsewhere", fields: { artist: "lorc" } }] });
    expect(entriesOf(GLYPHS)["lar:///game-icons.lorc.quill"], "the line's own origin outranks the manifest's").toMatchObject({ artist: "lorc", source: "from lorc-quill.svg", textCid: sha("<svg>q</svg>") });
    const bytes = readFileSync(libraryCataloguePath(GLYPHS), "utf8"), page = readFileSync(libraryIndexPath(GLYPHS), "utf8");
    writeLibraryIndex(GLYPHS);
    expect(readFileSync(libraryCataloguePath(GLYPHS), "utf8")).toBe(bytes);
    expect(readFileSync(libraryIndexPath(GLYPHS), "utf8")).toBe(page);
    realmGit("add", "-A"); realmGit("commit", "-q", "-m", "catalogue");
    expect(tendLibrary().committed, "a tend over a written catalogue moves nothing").toBeNull();
    // The house serves the catalogue by the cid its page names, beside the bodies.
    expect(Buffer.from(readLibraryBlob(sha(bytes))!).toString("utf8")).toBe(bytes);
    expect(Buffer.from(readLibraryBlob(sha("<svg>q</svg>"))!).toString("utf8")).toBe("<svg>q</svg>");
    // A move carries the entry's own words, and every file of the old index leaves.
    moveShelf(GLYPHS, "glyphs/borrowed");
    expect(entriesOf("glyphs/borrowed")["lar:///borrowed.lorc.quill"]).toMatchObject({ artist: "lorc", rests: "shelves/glyphs/borrowed/lorc-quill.svg" });
    expect(existsSync(libraryCataloguePath(GLYPHS))).toBe(false);
    expect(realmGit("status", "--porcelain")).toBe("");
  });

  test("RED: a table line that would not read stops the rewrite by code, and a manifest that disagrees or names a stranger does too", () => {
    icons("| torn.svg | many | no anchor | — | — | — |");
    const was = readFileSync(libraryIndexPath(GLYPHS), "utf8");
    expect(code(() => writeLibraryIndex(GLYPHS))).toBe("library-index-unread");
    expect(verifyShelf(GLYPHS).filter((v) => !v.ok)).toHaveLength(1);
    expect(tendLibrary().kinds[0]!.broken).toHaveLength(1);
    expect(code(() => writeLibraryIndex(GLYPHS, { manifest: [{ name: "lorc-quill.svg", ni: anchor("other") }] }))).toBe("library-manifest-differs");
    expect(code(() => writeLibraryIndex(GLYPHS, { manifest: [{ name: "nope.svg" }] }))).toBe("library-body-absent");
    expect(readFileSync(libraryIndexPath(GLYPHS), "utf8")).toBe(was);
    expect(existsSync(libraryCataloguePath(GLYPHS))).toBe(false);
  });

  test("RED: a page whose catalogue left, or that names another, says so; one such shelf stops no other's tend", () => {
    acquireIntoLibrary(body("a.txt", "a"), { kind: "x/a" });
    const gone = acquireIntoLibrary(body("b.txt", "b"), { kind: "x/b" });
    forge("x/a", "lar:///x.a.a", (entry) => ({ ...entry, licence: "slipped in" }));
    expect(verifyShelf("x/a").filter((v) => !v.ok).map((v) => v.name)).toEqual(["catalogues/x/a.json"]);
    rmSync(libraryCataloguePath("x/a"));
    expect(code(() => listShelf("x/a"))).toBe("library-catalogue-absent");
    rmSync(gone.path);
    const kinds = tendLibrary().kinds;
    expect(kinds.find((k) => k.kind === "x/a")!.broken).toHaveLength(1);
    expect(kinds.find((k) => k.kind === "x/b")!.projected).toEqual(["b.txt"]);
  });
});
