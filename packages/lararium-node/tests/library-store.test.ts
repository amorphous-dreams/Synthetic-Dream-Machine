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
 * Every test stands on its own scratch LAR_ROOT.
 */
import { afterEach, beforeEach, describe, test, expect } from "vitest";
import { mkdtempSync, rmSync, mkdirSync, writeFileSync, existsSync, readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  LibraryRefusal, libraryShelvesHome, libraryShelfDir, libraryIndexPath, resolveLibraryRef, readLibraryBody,
  acquireIntoLibrary, listShelves, listShelf, verifyShelf, writeLibraryIndex,
} from "../src/library-store.js";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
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
});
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
    expect(index).toContain("| The Fly by Mark Twain.txt | 6 | `" + out.meta.integrity + "` | Project Gutenberg | //(unrecorded)// |");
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

  test("★ TAMPERED BYTES fail with the index untouched ★", () => {
    const out = acquireIntoLibrary(body("b.txt", "good"), { kind: "c" });
    writeFileSync(out.path, "tampered", "utf8");
    const [v] = verifyShelf("c");
    expect(v?.ok).toBe(false);
    expect(v?.why).toMatch(/bytes digest/);
  });

  test("a line naming a body that does not stand fails", () => {
    const out = acquireIntoLibrary(body("b.txt", "good"), { kind: "c" });
    rmSync(out.path);
    expect(verifyShelf("c")[0]?.why).toMatch(/does not stand/);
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
    for (const bad of ["library:../escape", "library:a/../b", "library:a/b/c", "library:a/.hidden", "library:", "bags/lares", "/abs/path"]) {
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
