// floor-held — a heavy tool reads itself inside `lares floor run` by the key its gate hands down, counted only where that key
// names a live ancestor (same pid, same start tick). RED-FIRST: written by floor-in-the-wiki.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { FLOOR_KEY_ENV, enterFloor, floorHeld, floorRunArgv, laresBin } from "./floor-held.mjs";

/** A fixture /proc: pid -> [ppid, start]. */
function proc(table) {
  const dir = mkdtempSync(join(tmpdir(), "floor-held-"));
  for (const [pid, [ppid, start]] of Object.entries(table)) {
    mkdirSync(join(dir, pid));
    const f = Array.from({ length: 50 }, (_, i) => String(i + 3));
    f[0] = "S"; f[1] = String(ppid); f[19] = start;
    writeFileSync(join(dir, pid, "stat"), `${pid} (node (x)) ${f.join(" ")}`);
  }
  return dir;
}

test("floorHeld names the held run only where the key names a live ancestor with its own start tick", () => {
  const p = proc({ 30: [20, "s30"], 20: [10, "s20"], 10: [1, "s10"] });
  assert.equal(floorHeld({ env: { [FLOOR_KEY_ENV]: "10-s10" }, pid: 30, proc: p }), "10-s10");
  assert.equal(floorHeld({ env: { [FLOOR_KEY_ENV]: "20-s20" }, pid: 30, proc: p }), "20-s20");
  assert.equal(floorHeld({ env: { [FLOOR_KEY_ENV]: "10-old" }, pid: 30, proc: p }), null);
  assert.equal(floorHeld({ env: { [FLOOR_KEY_ENV]: "99-s99" }, pid: 30, proc: p }), null);
  assert.equal(floorHeld({ env: { [FLOOR_KEY_ENV]: "30-s30" }, pid: 30, proc: p }), null);
  assert.equal(floorHeld({ env: {}, pid: 30, proc: p }), null);
});

test("floorHeld reads the live table: a child handed its parent's key reads inside", () => {
  const stat = spawnSync("cat", [`/proc/${process.pid}/stat`], { encoding: "utf8" }).stdout;
  const start = stat.slice(stat.lastIndexOf(")") + 2).split(" ")[19];
  const key = `${process.pid}-${start}`;
  const code = `import("${join(process.cwd(), "tools/floor-held.mjs").replaceAll("\\", "/")}").then((m) => process.exit(m.floorHeld() === process.env.${FLOOR_KEY_ENV} ? 0 : 1))`;
  assert.equal(spawnSync(process.execPath, ["-e", code], { env: { ...process.env, [FLOOR_KEY_ENV]: key } }).status, 0);
  assert.equal(spawnSync(process.execPath, ["-e", code], { env: { ...process.env, [FLOOR_KEY_ENV]: `${process.pid}-0` } }).status, 1);
});

test("floorRunArgv speaks `lares floor run` with its params before the bare --; laresBin takes LARES_BIN, else the checkout's own", () => {
  assert.deepEqual(floorRunArgv({ holder: "h", ref: "r", budgetGb: 3, command: ["pnpm", "build"] }, "/b/lares.mjs"), ["/b/lares.mjs", "floor", "run", "holder=h", "ref=r", "budget=3", "--", "pnpm", "build"]);
  assert.deepEqual(floorRunArgv({ holder: "h", command: ["x"] }, "/b"), ["/b", "floor", "run", "holder=h", "--", "x"]);
  assert.equal(laresBin({ LARES_BIN: "/x/lares.mjs" }), "/x/lares.mjs");
  assert.match(laresBin({}), /packages\/lares-cli\/bin\/lares\.mjs$/);
});

test("laresBin: an unbuilt branch worktree enters the floor through the main checkout's built bin; a built one keeps its own", () => {
  const main = () => "/main/packages/lares-cli/bin/lares.mjs";
  assert.equal(laresBin({}, { built: (b) => b === main(), main }), main());
  assert.match(laresBin({}, { built: () => true, main }), /tools\/..\/packages|packages\/lares-cli\/bin\/lares\.mjs$/);
  assert.notEqual(laresBin({}, { built: () => true, main }), main());
  assert.match(laresBin({}, { built: () => false, main: () => null }), /packages\/lares-cli\/bin\/lares\.mjs$/);
  assert.equal(laresBin({ LARES_BIN: "/x" }, { built: () => false, main }), "/x");
});

test("laresBin: the house's cut release stands first, so a build clearing this tree's dist never fells the gate a second heavy tool enters", () => {
  const main = () => "/main/packages/lares-cli/bin/lares.mjs";
  const cut = "/house/cli/current/packages/lares-cli/bin/lares.mjs";
  assert.equal(laresBin({}, { built: () => true, main, release: () => cut }), cut);
  assert.equal(laresBin({ LARES_HOUSE: "/house" }, { built: () => true, main }), cut);
  assert.equal(laresBin({ LARES_BIN: "/x" }, { built: () => true, main, release: () => cut }), "/x");
  // A release not yet cut (or no house named) leaves the tree's own built bin, else the main checkout's.
  assert.notEqual(laresBin({}, { built: (b) => b !== cut, main, release: () => cut }), cut);
  assert.equal(laresBin({}, { built: (b) => b === main(), main, release: () => null }), main());
});

test("RED: a second provision entering the floor while a held build clears this tree's dist reaches the lock, never an import failure", () => {
  // The tree's own bin stands built but mid-rebuild; the release stands whole, so the gate loads from it.
  const dir = mkdtempSync(join(tmpdir(), "floor-release-"));
  const cut = join(dir, "cli/current/packages/lares-cli/bin/lares.mjs");
  mkdirSync(join(dir, "cli/current/packages/lares-cli/dist/src/bin"), { recursive: true });
  writeFileSync(join(dir, "cli/current/packages/lares-cli/dist/src/bin/lares.js"), "");
  assert.equal(laresBin({ LARES_HOUSE: dir }), cut);
});

// RED-FIRST (floor-in-the-wiki): the tool wall reads the floor's key alone, and battery.sh and bench-lock.mjs burn.
const TOOLS = fileURLToPath(new URL(".", import.meta.url));

test("enterFloor runs a heavy tool at once inside a held run, and outside re-enters it through lares floor run with its exit", () => {
  const calls = [];
  const inside = enterFloor("door.mjs", ["abc", "land=true"], { held: () => "10-s10", run: (...a) => { calls.push(a); return { status: 0 }; }, exit: (c) => { throw new Error(`exit ${c}`); } });
  assert.equal(inside, true);
  assert.equal(calls.length, 0);
  let code = null;
  enterFloor("door.mjs", ["abc", "land=true"], { env: { LARES_BIN: "/b/lares.mjs" }, held: () => null, run: (...a) => { calls.push(a); return { status: 3 }; }, exit: (c) => { code = c; } });
  assert.equal(code, 3);
  const [bin, argv] = calls[0];
  assert.equal(bin, process.execPath);
  assert.deepEqual(argv, ["/b/lares.mjs", "floor", "run", "holder=door", "--", process.execPath, join(TOOLS, "door.mjs"), "abc", "land=true"]);
});

test("the battery burns: battery.sh and bench-lock.mjs stand gone, and no tool, shim or test of the floor names them", () => {
  assert.equal(existsSync(join(TOOLS, "battery.sh")), false);
  assert.equal(existsSync(join(TOOLS, "bench-lock.mjs")), false);
  const callers = readdirSync(TOOLS).filter((f) => /\.(mjs|sh)$/.test(f) && f !== "floor-held.test.mjs")
    .filter((f) => /battery\.sh|bench-lock\.mjs|bench-lock\.js/.test(readFileSync(join(TOOLS, f), "utf8")));
  assert.deepEqual(callers, []);
});
