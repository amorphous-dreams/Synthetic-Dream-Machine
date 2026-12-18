/**
 * `lares library` reads and writes the library REALM: acquire → verify → path by pet-name and by cid → list, on a
 * scratch LAR_ROOT.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { dispatch } from "../src/bin/lares.js";

async function run(argv: string[]): Promise<{ code: number; out: string; err: string }> {
  const out: string[] = []; const err: string[] = [];
  const lo = vi.spyOn(console, "log").mockImplementation((...a) => { out.push(a.map(String).join(" ")); });
  const le = vi.spyOn(console, "error").mockImplementation((...a) => { err.push(a.map(String).join(" ")); });
  try { const code = await dispatch(argv); return { code, out: out.join("\n"), err: err.join("\n") }; }
  finally { lo.mockRestore(); le.mockRestore(); }
}

/** The scratch library realm stands as its own git history, as every house's does: git serves each body. */
function realmHistory(house: string): void {
  const dir = join(house, "realms", "library");
  mkdirSync(dir, { recursive: true });
  const env = { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_"))), GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };
  for (const args of [["init", "-q", "-b", "main"], ["config", "--local", "user.name", "library"], ["config", "--local", "user.email", "library@realm.invalid"]]) {
    execFileSync("git", ["-C", dir, ...args], { env });
  }
}

let root: string;
const savedRoot = process.env["LAR_ROOT"];
beforeEach(() => { root = mkdtempSync(join(tmpdir(), "lares-library-cmd-")); process.env["LAR_ROOT"] = root; realmHistory(root); });
afterEach(() => {
  if (savedRoot === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = savedRoot;
  rmSync(root, { recursive: true, force: true });
  vi.restoreAllMocks();
});

describe("lares library reads the realm", () => {
  test("★ acquire → verify → path by name and by cid → list ★", async () => {
    mkdirSync(join(root, "in"));
    const file = join(root, "in", "kumulipo-beckwith.mem");
    writeFileSync(file, "the chant", "utf8");
    const cid = createHash("sha256").update("the chant").digest("hex");
    const body = join(root, "realms", "library", "shelves", "kumulipo", "kumulipo-beckwith.mem");

    const acq = await run(["library", "acquire", file, "to=kumulipo", "origin=Beckwith"]);
    expect(acq.code, acq.err).toBe(0);
    expect(acq.out).toContain("library:kumulipo/kumulipo-beckwith.mem");
    expect(existsSync(body)).toBe(true);
    expect(existsSync(file)).toBe(false);

    expect((await run(["library", "verify"])).code).toBe(0);
    expect((await run(["library", "path", "kumulipo/kumulipo-beckwith.mem"])).out).toBe(body);
    expect((await run(["library", "path", `library:kumulipo/${cid}`])).out).toBe(body);
    expect((await run(["library", "path", "kumulipo"])).out).toBe(join(root, "realms", "library", "shelves", "kumulipo"));
    expect((await run(["library", "list"])).out).toContain("library:kumulipo");
  });

  test("★ a tampered body fails verify and path refuses it ★", async () => {
    mkdirSync(join(root, "in"));
    writeFileSync(join(root, "in", "b.txt"), "good", "utf8");
    await run(["library", "acquire", join(root, "in", "b.txt"), "to=c"]);
    writeFileSync(join(root, "realms", "library", "shelves", "c", "b.txt"), "tampered", "utf8");
    expect((await run(["library", "verify", "c"])).code).not.toBe(0);
    const path = await run(["library", "path", "c/b.txt"]);
    expect(path.code).not.toBe(0);
    expect(path.err).toMatch(/digest/);
  });

  test("★ `index` with no kind tends every shelf the realm holds: each unpinned line pins to the commit carrying its bytes ★", async () => {
    mkdirSync(join(root, "in"));
    for (const [kind, name] of [["k1", "one.txt"], ["k2", "two.txt"]] as const) {
      writeFileSync(join(root, "in", name), name, "utf8");
      expect((await run(["library", "acquire", join(root, "in", name), `to=${kind}`])).code).toBe(0);
      const carrier = join(root, "realms", "library", "bags", "library", "ha.ka.ba", "lares", "library", `${kind}.mem`);
      writeFileSync(carrier, readFileSync(carrier, "utf8").replace(/`library@[0-9a-f]{40}:[^`]+`/, "//(unpinned)//"), "utf8");
    }
    const tend = await run(["library", "index"]);
    expect(tend.code, tend.err).toBe(0);
    expect(tend.out).toContain("library:k1: pinned one.txt");
    expect(tend.out).toContain("library:k2: pinned two.txt");
    for (const kind of ["k1", "k2"]) {
      expect(readFileSync(join(root, "realms", "library", "bags", "library", "ha.ka.ba", "lares", "library", `${kind}.mem`), "utf8")).toMatch(/`library@[0-9a-f]{40}:shelves\//);
    }
  });

  test("an empty realm lists no shelf", async () => {
    const list = await run(["library", "list"]);
    expect(list.code).toBe(0);
    expect(list.out).toContain("holds no shelf");
  });
});
