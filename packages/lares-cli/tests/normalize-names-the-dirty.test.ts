/**
 * normalize names what it did NOT stamp — the parallel-writer guard.
 *
 * STAMPING SEALS A CARRIER'S BYTES. Doing it while OTHER carriers sit dirty and unread is how one
 * hand seals another hand's half-finished work: the check goes over whatever stands, and afterwards
 * nothing distinguishes a body its author finished from a body someone else caught mid-edit.
 *
 * The gesture already refuses a glob and takes named files only, which stops a blanket sweep. It said
 * nothing about the carriers it passed over — so a caller naming two files while a third stood dirty
 * got a clean run and no reason to look. Measured live: two carriers stamped through this door while
 * a third sat dirty and unnamed, and the door reported success.
 *
 * A dirty carrier nobody named reads two ways — yours and forgotten, or nobody's — and the door
 * cannot tell which. So it names them and carries on: a warning a caller can weigh, never a refusal
 * that would block a legitimate partial sweep.
 *
 * DRIVEN THROUGH THE BUILT BINARY in a real git tree, because the guard reads `git diff` and a helper
 * test would pass on a door that never calls it.
 */
import { describe, test, expect, beforeAll } from "vitest";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, copyFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const REPO = path.resolve(new URL("../../..", import.meta.url).pathname);
const BIN = path.join(REPO, "packages/lares-cli/dist/src/bin/lares.js");
/** The suite names its own scratch house root: the child never reads the runner's. */
const HOUSE = mkdtempSync(path.join(tmpdir(), "lar-suite-root-"));
const SOURCE = path.join(REPO, "bags/lararium/ha.ka.ba/lares/api/pono/prism.mem");

const skip = !existsSync(BIN) || !existsSync(SOURCE);
const note = skip ? " [SKIPPED: no built binary — run: pnpm --filter @lares/cli build]" : "";

describe.skipIf(skip)(`normalize names the dirty it did not stamp${note}`, () => {
  let tree: string;
  let named: string;
  let unnamed: string;

  beforeAll(() => {
    // A REAL GIT TREE. The guard asks git which carriers stand dirty, so a bare tmpdir would answer
    // "none" and the law would pass over a door that never looked.
    tree = mkdtempSync(path.join(tmpdir(), "lares-normalize-guard-"));
    mkdirSync(path.join(tree, "bags/lararium/x"), { recursive: true });
    named   = path.join(tree, "bags/lararium/x/named.mem");
    unnamed = path.join(tree, "bags/lararium/x/unnamed.mem");
    copyFileSync(SOURCE, named);
    copyFileSync(SOURCE, unnamed);
    const git = (...a: string[]) => execFileSync("git", a, { cwd: tree, encoding: "utf8", env: { ...process.env, LAR_ROOT: HOUSE } });
    git("init", "-q");
    git("config", "user.email", "t@t"); git("config", "user.name", "t");
    git("add", "-A"); git("commit", "-qm", "seed");
    // Both drift; only one gets named on the run.
    // THE DRIFT MUST LAND INSIDE THE CHECKED SPAN. Text before STX moves no check, and the door would
    // read the carrier as canonical — a fixture that proves nothing while looking like it does.
    for (const f of [named, unnamed]) {
      const t = readFileSync(f, "utf8");
      writeFileSync(f, t.replace("<<~ ahu", "drifted here\n\n<<~ ahu"));
    }
  });

  /** Each vector spawns the built CLI cold (two seconds on an idle floor); beside another heavy run the default 5 s clock runs out first. */
  const SPAWN_CLOCK = 30_000;
  /** `check` reads alone; `normalize` stamps — the guard names the unread dirty under both seats. */
  const run = (sub: "check" | "normalize", ...files: string[]) => {
    try {
      return execFileSync("node", [BIN, "meme", sub, ...files], { cwd: tree, encoding: "utf8" });
    } catch (e) { return (e as { stdout?: string }).stdout ?? ""; }
  };

  test("CONTROL — the door still stamps the carrier it was given", () => {
    const out = run("normalize", named);
    expect(out).toContain("normalized:");
    }, SPAWN_CLOCK);

  test("★ it names the dirty carrier nobody asked it about ★", () => {
    const out = run("check", named);
    expect(out, "a carrier stood dirty and unnamed and the door said nothing").toContain("unnamed.mem");
    }, SPAWN_CLOCK);

  test("★ and says nothing when every dirty carrier was named ★", () => {
    const out = run("check", named, unnamed);
    expect(out).not.toMatch(/dirty and NOT named/);
    }, SPAWN_CLOCK);
  test("★ a check from a cwd outside any git tree answers a verdict, with no git usage dump ★", () => {
    const bare = mkdtempSync(path.join(tmpdir(), "lares-check-nogit-"));
    const f = path.join(bare, "prism.mem");
    copyFileSync(SOURCE, f);
    const r = spawnSync("node", [BIN, "meme", "check", f], { cwd: bare, encoding: "utf8", env: { ...process.env, LAR_ROOT: HOUSE } });
    const all = `${r.stdout}${r.stderr}`;
    expect(all, "git's usage dump leaked into the verdict").not.toMatch(/git diff --no-index|Not a git repository/);
    expect(r.stdout, "no verdict answered").toMatch(/canonical|prism\.mem/);
    }, SPAWN_CLOCK);
});
