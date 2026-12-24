/**
 * library-store — the ACQUIRED shelves rest in the library REALM: readable, verifiable, fetched by name or by cid.
 *
 * These hold the properties the shelves exist for:
 *   · they rest in `<root>/realms/library/`, a realm pool beside the hearth, and NO env override re-sites them,
 *   · a body rests at `shelves/<kind>/<name>`, an ordinary file under its own name, never a hash-named dir,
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
  LibraryRefusal, libraryShelvesHome, libraryShelfDir, libraryIndexPath, resolveLibraryRef, readLibraryBody,
  acquireIntoLibrary, listShelves, listShelf, verifyShelf, writeLibraryIndex, readLibraryBlob,
} from "../src/library-store.js";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { makeNodeCasResolver } from "../src/node-cas.js";
import { libraryBlobReader, tendLibrary } from "../src/library-store.js";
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
    expect(libraryIndexPath("kumulipo")).toBe(join(root, "realms", "library", "bags", "library", "ha.ka.ba", "lares", "library", "kumulipo.mem"));
  });
});

describe("acquire lands a body on its shelf under its own name", () => {
  test("★ a body keeps its REAL FILENAME at shelves/<kind>/<name>, the cid in the index ★", () => {
    const out = acquireIntoLibrary(body("The Fly by Mark Twain.txt", "a body"), { kind: "mark-twain", origin: "Project Gutenberg" });
    expect(out.path).toBe(join(libraryShelfDir("mark-twain"), "The Fly by Mark Twain.txt"));
    expect(readFileSync(out.path, "utf8")).toBe("a body");
    expect(out.meta).toMatchObject({ cid: sha("a body"), name: "The Fly by Mark Twain.txt", kind: "mark-twain", size: 6, origin: "Project Gutenberg" });
    expect(out.meta.integrity.startsWith("ni:///sha-256;")).toBe(true);
    // No hash-named directory anywhere on the shelf: git content-addresses the realm pool already.
    expect(readdirSync(libraryShelfDir("mark-twain"))).toEqual(["The Fly by Mark Twain.txt"]);
    const index = readFileSync(libraryIndexPath("mark-twain"), "utf8");
    expect(index).toContain("to=`lar:///ha.ka.ba/lares/library/mark-twain`");
    expect(index).toContain("| The Fly by Mark Twain.txt | 6 | `" + out.meta.integrity + "` | `library@" + out.meta.rests!.commit + ":shelves/mark-twain/The Fly by Mark Twain.txt` | Project Gutenberg | //(unrecorded)// |");
  });

  test("★ acquiring MOVES — leaving the original where it was cures nothing ★", () => {
    const file = body("book.txt", "bytes");
    const out = acquireIntoLibrary(file, { kind: "c" });
    expect(out.moved).toBe(true);
    expect(existsSync(file)).toBe(false);
    expect(existsSync(out.path)).toBe(true);
  });

  test("keep=true copies, for a source the operator does not own", () => {
    const file = body("borrowed.txt", "bytes");
    expect(acquireIntoLibrary(file, { kind: "c", keep: true }).moved).toBe(false);
    expect(existsSync(file)).toBe(true);
  });

  test("★ IDEMPOTENT BY CONTENT — the same bytes under the same name land nothing new, and keep their record ★", () => {
    acquireIntoLibrary(body("x.txt", "same"), { kind: "c", origin: "somewhere", licence: "public domain" });
    const again = acquireIntoLibrary(body("x.txt", "same"), { kind: "c" });
    expect(again.held).toBe(true);
    expect(listShelf("c")).toEqual([expect.objectContaining({ name: "x.txt", origin: "somewhere", licence: "public domain" })]);
  });

  test("★ a DIFFERENT body under a name the shelf holds refuses — a pet-name answers one body ★", () => {
    acquireIntoLibrary(body("x.txt", "first"), { kind: "c" });
    const file = body("x.txt", "second");
    expect(() => acquireIntoLibrary(file, { kind: "c" })).toThrow(LibraryRefusal);
    expect(existsSync(file)).toBe(true);                       // a refused acquire never takes the source
    expect(readFileSync(join(libraryShelfDir("c"), "x.txt"), "utf8")).toBe("first");
  });

  test("a kind that could escape its shelf refuses", () => {
    const file = body("x.txt", "b");
    for (const bad of ["../up", "a/b", "", "Upper"]) expect(() => acquireIntoLibrary(file, { kind: bad }), bad).toThrow(LibraryRefusal);
  });
});

describe("verify reads BYTES against each index line", () => {
  test("an intact shelf verifies", () => {
    acquireIntoLibrary(body("a.txt", "body a"), { kind: "c" });
    acquireIntoLibrary(body("b.txt", "body b"), { kind: "c" });
    expect(verifyShelf("c").map((v) => [v.name, v.ok])).toEqual([["a.txt", true], ["b.txt", true]]);
  });

  test("★ TAMPERED PROJECTION bytes fail with the index untouched ★", () => {
    const out = acquireIntoLibrary(body("b.txt", "good"), { kind: "c" });
    writeFileSync(out.path, "tampered", "utf8");
    const [v] = verifyShelf("c");
    expect(v?.ok).toBe(false);
    expect(v?.why).toMatch(/projection digests/);
  });

  test("a line whose projection does not stand fails", () => {
    const out = acquireIntoLibrary(body("b.txt", "good"), { kind: "c" });
    rmSync(out.path);
    expect(verifyShelf("c")[0]?.why).toMatch(/projection does not stand/);
  });

  test("a body with no index line reads as un-auditable rather than as fine", () => {
    mkdirSync(libraryShelfDir("c"), { recursive: true });
    writeFileSync(join(libraryShelfDir("c"), "stray.txt"), "x", "utf8");
    const [v] = verifyShelf("c");
    expect(v?.ok).toBe(false);
    expect(v?.why).toMatch(/cannot describe itself/);
  });
});

describe("a reference names a shelf, a body by pet-name, or a body by cid", () => {
  test("library:<kind> resolves to the shelf's directory", () => {
    expect(resolveLibraryRef("library:mark-twain")).toBe(libraryShelfDir("mark-twain"));
  });

  test("★ acquire → verify → resolve by NAME and by CID → list: one body, both doors ★", () => {
    const out = acquireIntoLibrary(body("kumulipo-beckwith.mem", "the chant"), { kind: "kumulipo", origin: "Beckwith" });
    expect(verifyShelf("kumulipo").every((v) => v.ok)).toBe(true);
    expect(resolveLibraryRef("library:kumulipo/kumulipo-beckwith.mem")).toBe(out.path);
    expect(resolveLibraryRef(`library:kumulipo/${sha("the chant")}`)).toBe(out.path);
    expect(resolveLibraryRef(`library:KUMULIPO/${sha("the chant").toUpperCase()}`)).toBe(out.path);
    expect(readLibraryBody("library:kumulipo/kumulipo-beckwith.mem").meta.origin).toBe("Beckwith");
    expect(listShelves()).toEqual(["kumulipo"]);
  });

  test("★ a body whose bytes disagree with its line REFUSES rather than answering ★", () => {
    const out = acquireIntoLibrary(body("b.txt", "good"), { kind: "c" });
    writeFileSync(out.path, "tampered", "utf8");
    expect(() => resolveLibraryRef("library:c/b.txt")).toThrow(/digest/);
    expect(() => resolveLibraryRef(`library:c/${sha("good")}`)).toThrow(/digest/);
  });

  test("a name or cid the index never names refuses", () => {
    acquireIntoLibrary(body("b.txt", "good"), { kind: "c" });
    expect(() => resolveLibraryRef("library:c/nope.txt")).toThrow(/names no such body/);
    expect(() => resolveLibraryRef(`library:c/${"f".repeat(64)}`)).toThrow(/names no such body/);
  });

  test("★ a TRAVERSING or foreign reference resolves to NULL — never to a path of its own ★", () => {
    for (const bad of ["library:../escape", "library:a/../b", "library:a/b/c", "library:a/.hidden", "library:", "bags/lararium", "/abs/path"]) {
      expect(resolveLibraryRef(bad), bad).toBeNull();
    }
  });

  test("the index carries names, digests and anchors — and NO path", () => {
    acquireIntoLibrary(body("b.txt", "body"), { kind: "c", origin: "somewhere" });
    const out = join(root, "c.index.mem");
    writeLibraryIndex("c", out);
    const wire = readFileSync(out, "utf8");
    expect(wire).toContain("| b.txt | 4 |");
    expect(wire).toContain("library:c");
    expect(wire).not.toContain(root);
    // The in-place re-render reads back the same lines.
    writeLibraryIndex("c");
    expect(listShelf("c")).toEqual([expect.objectContaining({ name: "b.txt", origin: "somewhere", cid: sha("body") })]);
  });

  test("an empty realm lists nothing rather than throwing", () => {
    expect(listShelves()).toEqual([]);
    expect(listShelf("nope")).toEqual([]);
    expect(verifyShelf("nope")).toEqual([]);
  });

  test("sha256HexBytesSync agrees with node crypto over the bytes an acquire reads", () => {
    const p = body("pin.txt", "pin the digest");
    expect(sha256HexBytesSync(readFileSync(p))).toBe(sha("pin the digest"));
  });
});

describe("git heads serve each body; the shelf file projects", () => {
  test("RED: acquire commits the body, and its index line names (realm, commit, path) where git holds exactly those bytes", () => {
    const out = acquireIntoLibrary(body("The Fly by Mark Twain.txt", "a body"), { kind: "mark-twain" });
    expect(out.meta.rests?.realm).toBe("library");
    expect(out.meta.rests?.path).toBe("shelves/mark-twain/The Fly by Mark Twain.txt");
    expect(out.meta.rests?.commit).toMatch(/^[0-9a-f]{40}$/);
    const atCommit = execFileSync("git", ["-C", join(root, "realms", "library"), "cat-file", "blob", `${out.meta.rests!.commit}:${out.meta.rests!.path}`]);
    expect(createHash("sha256").update(atCommit).digest("hex")).toBe(out.meta.cid);
    // CONTROL: the line reads back whole from the carrier, so the pin travels with the index.
    expect(listShelf("mark-twain")[0]?.rests).toEqual(out.meta.rests);
    expect(readFileSync(libraryIndexPath("mark-twain"), "utf8")).toContain("`library@" + out.meta.rests!.commit + ":shelves/mark-twain/The Fly by Mark Twain.txt`");
  });

  test("RED: a read serves the bytes out of git at the named commit, the projection gone or rewritten; CONTROL: the bytes hash to the cid", () => {
    const out = acquireIntoLibrary(body("a.txt", "the frozen body"), { kind: "c" });
    rmSync(out.path);
    expect(Buffer.from(readLibraryBody("library:c/a.txt").bytes).toString("utf8")).toBe("the frozen body");
    writeFileSync(out.path, "a hand edit on the projection", "utf8");
    expect(Buffer.from(readLibraryBody(`library:c/${sha("the frozen body")}`).bytes).toString("utf8")).toBe("the frozen body");
    // The realm head moves on; the line still names its own commit, so the read never follows the head.
    realmGit("rm", "-q", "-f", "--", "shelves/c/a.txt"); realmGit("commit", "-q", "-m", "the head moves on");
    expect(Buffer.from(readLibraryBlob(sha("the frozen body"))!).toString("utf8")).toBe("the frozen body");
  });

  test("RED: a line whose commit holds other bytes refuses, never answering bytes that miss their cid", () => {
    const first = acquireIntoLibrary(body("a.txt", "first"), { kind: "c" });
    acquireIntoLibrary(body("b.txt", "second"), { kind: "c" });
    const second = listShelf("c").find((e) => e.name === "b.txt")!;
    // Forge the a.txt line to name b.txt's path at its commit: the bytes there digest to another cid.
    const carrier = readFileSync(libraryIndexPath("c"), "utf8").replace(`library@${first.meta.rests!.commit}:shelves/c/a.txt`, `library@${second.rests!.commit}:shelves/c/b.txt`);
    writeFileSync(libraryIndexPath("c"), carrier, "utf8");
    expect(() => readLibraryBody("library:c/a.txt")).toThrow(/digest/);
    expect(readLibraryBlob(sha("first"))).toBeNull();
  });

  test("RED: readLibraryBlob answers any cid a kind's index pins, across every shelf, and null for a cid none names", () => {
    acquireIntoLibrary(body("one.txt", "one"), { kind: "k1" });
    acquireIntoLibrary(body("two.txt", "two"), { kind: "k2" });
    expect(Buffer.from(readLibraryBlob(sha("two"))!).toString("utf8")).toBe("two");
    expect(Buffer.from(readLibraryBlob(sha("one"))!).toString("utf8")).toBe("one");
    expect(readLibraryBlob("f".repeat(64))).toBeNull();
  });

  test("RED: verify reads the git bytes, and flags a projection that drifts from them", () => {
    const out = acquireIntoLibrary(body("a.txt", "good"), { kind: "c" });
    expect(verifyShelf("c")[0]?.ok).toBe(true);
    writeFileSync(out.path, "drift", "utf8");
    expect(verifyShelf("c")[0]?.why).toMatch(/projection/);
  });

  test("RED: an unpinned line whose bytes the realm's head carries reads by scan, never refusing; `index` pins it to the commit that carries them", () => {
    const out = acquireIntoLibrary(body("a.txt", "pin me"), { kind: "c" });
    const pinned = out.meta.rests!.commit;
    writeFileSync(libraryIndexPath("c"), readFileSync(libraryIndexPath("c"), "utf8").replace("`library@" + pinned + ":shelves/c/a.txt`", "//(unpinned)//"), "utf8");
    expect(listShelf("c")[0]?.rests).toBeUndefined();
    // The sleeping cast's road: no vessel tended the line, and the read still serves the bytes git carries, re-hashed.
    expect(Buffer.from(readLibraryBody("library:c/a.txt").bytes).toString("utf8")).toBe("pin me");
    expect(Buffer.from(readLibraryBlob(sha("pin me"))!).toString("utf8")).toBe("pin me");
    expect(resolveLibraryRef("library:c/a.txt")).toBe(out.path);
    expect(verifyShelf("c")[0]?.ok).toBe(true);
    writeLibraryIndex("c");
    expect(listShelf("c")[0]?.rests).toEqual({ realm: "library", commit: pinned, path: "shelves/c/a.txt" });
  });

  test("RED: an unpinned line whose bytes no commit carries refuses by name, and its cure names no shelf", () => {
    const out = acquireIntoLibrary(body("a.txt", "committed"), { kind: "c" });
    writeFileSync(libraryIndexPath("c"), readFileSync(libraryIndexPath("c"), "utf8").replace("`library@" + out.meta.rests!.commit + ":shelves/c/a.txt`", "//(unpinned)//"), "utf8");
    writeFileSync(out.path, "loose bytes", "utf8");
    const forged = readFileSync(libraryIndexPath("c"), "utf8").replace(out.meta.integrity, `ni:///sha-256;${Buffer.from(sha("loose bytes"), "hex").toString("base64url")}`);
    writeFileSync(libraryIndexPath("c"), forged, "utf8");
    expect(() => readLibraryBody("library:c/a.txt")).toThrow(/no commit at the library realm.s head carries its bytes/);
    expect(() => readLibraryBody("library:c/a.txt")).toThrow(/`lares library index` tends every shelf/);
    expect(readLibraryBlob(sha("loose bytes"))).toBeNull();
  });

  test("RED: acquire refuses where the library realm holds no git history, and leaves the source", () => {
    rmSync(join(root, "realms", "library", ".git"), { recursive: true, force: true });
    const file = body("a.txt", "b");
    expect(() => acquireIntoLibrary(file, { kind: "c" })).toThrow(/git history/);
    expect(existsSync(file)).toBe(true);
  });
});

describe("the vessel's cas door reads the shelves through the same reader", () => {
  test("RED: the record's `cas` resolver answers a library body by cid from git after the runtime dir misses, its realms home fixed at construction; CONTROL: the runtime dir takes no copy", async () => {
    acquireIntoLibrary(body("hexagram-15.mem", "a reading"), { kind: "doa" });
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
  const kind = `k${Math.random().toString(36).slice(2, 8)}`;
  /** A shelf laid by hand the way the old era left it: bodies committed, the index lines carrying no commit. */
  function unpinnedShelf(): void {
    const dir = libraryShelfDir(kind);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "a.txt"), "alpha", "utf8");
    writeFileSync(join(dir, "b.txt"), "beta", "utf8");
    writeFileSync(join(dir, "stray.txt"), "no line names me", "utf8");
    realmGit("add", "-A"); realmGit("commit", "-q", "-m", "the old era's shelf");
    const line = (name: string, text: string) => `| ${name} | ${Buffer.byteLength(text)} | \`ni:///sha-256;${Buffer.from(sha(text), "hex").toString("base64url")}\` | //(unpinned)// | //(unrecorded)// | //(unrecorded)// |`;
    mkdirSync(join(libraryIndexPath(kind), ".."), { recursive: true });
    writeFileSync(libraryIndexPath(kind), ["| Name | Bytes | Anchor | Rests | Origin | Licence |", "|---|---|---|---|---|---|",
      line("a.txt", "alpha"), line("b.txt", "beta"), line("gone.txt", "a body nobody holds")].join("\n") + "\n", "utf8");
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
