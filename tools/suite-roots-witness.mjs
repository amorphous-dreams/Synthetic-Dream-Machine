#!/usr/bin/env node
// suite-roots-witness — a test suite that spawns the lares CLI, a hook, or a house-root resolver names its OWN scratch LAR_ROOT.
//
// Every house-state resolver reads LAR_ROOT alone and refuses an unnamed root (HouseRootUnnamed). A suite whose child inherits the
// runner's env passes by the root the RUNNER happened to carry (vitest's scratch house, a forge body's /lar) and reads red or
// writes into the wrong house under any other runner: the rename hook suite read its counters under root/house while the
// spawned hook rested them under the inherited scratch root (0e4ea4ca09). The law, read from source:
//
//   a test file with a spawn call that reaches a house door (the CLI bin, a plugin hook, a hook's core) names LAR_ROOT in that
//   file — set to its own scratch root, or deleted where the spawn stands no house — so no door's root rides in unnamed.
//
// A planted positive runs first (the scanner must flag it), a planted negative second (a named root reads clean).
//
// Usage: node tools/suite-roots-witness.mjs [--root <repo>]      exits 1 naming each suite that spawns a door with no root named
//        node tools/suite-roots-witness.mjs --env-refusal         the spawn-env refusal alone (no LAR_ROOT, no LARES_HOUSE -> null)
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));

/** The child-spawning calls, and the door targets whose root they inherit. */
const SPAWN_CALL = /\b(spawnSync|spawn|execFileSync|execFile|fork)\s*\(/g;
// A door: the plugin hooks (`join(hooks, ...)`, `lares-*-hook`), the CLI bin (`lares.mjs`, `BIN`) and the hooks' shared core. A git hook,
// git, docker or a bare helper script reaches none, and reads clean on its call text alone.
const DOOR = /(join\(hooks\b|lares-[a-z-]*hook|(?<![-\w])lares\.mjs|\bBIN\b|lares-spirit|lares-house-root|\.claude-plugin)/;

/** Each spawn call's own text: from its line to where its parentheses close (a call never reads the next statement's text). */
export function spawnWindows(source) {
  const lines = source.split("\n");
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    SPAWN_CALL.lastIndex = 0;
    const m = SPAWN_CALL.exec(lines[i]);
    if (!m || /^\s*(\/\/|\*)/.test(lines[i])) continue;
    let depth = 0, text = "", started = false;
    for (let j = i; j < Math.min(lines.length, i + 40); j++) {
      const chunk = j === i ? lines[j].slice(m.index) : lines[j];
      text += chunk + "\n";
      for (const ch of chunk) { if (ch === "(") { depth++; started = true; } else if (ch === ")") depth--; }
      if (started && depth <= 0) break;
    }
    out.push({ line: i + 1, text });
  }
  return out;
}

/** The suites' verdict: spawn windows that reach a door while the file names no LAR_ROOT. */
export function unnamedRoots(source) {
  if (/LAR_ROOT/.test(source)) return [];
  return spawnWindows(source).filter((w) => DOOR.test(w.text));
}

export function testFiles(root) {
  const listed = execFileSync("git", ["-C", root, "ls-files", "-z"], { encoding: "utf8", maxBuffer: 1 << 28 }).split("\0").filter(Boolean);
  return listed.filter((f) => /(^|\/)tests?\//.test(f) || /\.test\.(m?[jt]s)$/.test(f))
    .filter((f) => /\.(m?[jt]s)$/.test(f))
    .filter((f) => !f.includes("node_modules/") && !f.includes("/fixtures/"));
}

/** A spawn env naming no root: the resolver the hooks share answers null, writes nothing, and no home or XDG directory stands in. */
export async function envRefusal() {
  const { hookHouseRoot } = await import(pathToFileURL(join(HERE, "..", "packages/lares-cli/.claude-plugin/hooks/lares-house-root.mjs")).href);
  const bare = { HOME: "/nonexistent-home-for-the-witness", PATH: process.env.PATH };
  const got = hookHouseRoot(bare, null);
  if (got !== null) return [`a spawn env with no LAR_ROOT and no LARES_HOUSE resolved a root (${got}); it must refuse (null)`];
  const named = hookHouseRoot({ ...bare, LAR_ROOT: "/scratch/own" }, null);
  if (named !== "/scratch/own") return [`a spawn env naming LAR_ROOT=/scratch/own did not lead the resolver (${named})`];
  return [];
}

/** The two planted controls: the scanner flags an unnamed spawn and reads a named one clean. */
export function controls() {
  const bad = `const r = spawnSync(process.execPath, [join(hooks, "lares-om-hook.mjs")], { env: { ...process.env, HOME: root } });\n`;
  const good = `const env = { ...process.env, LAR_ROOT: join(root, "house") };\nconst r = spawnSync(process.execPath, [join(hooks, "lares-om-hook.mjs")], { env });\n`;
  const git = `const r = spawnSync("git", ["status"], { cwd });\n`;
  const out = [];
  if (unnamedRoots(bad).length === 0) out.push("CONTROL: the scanner missed a planted hook spawn with no LAR_ROOT");
  if (unnamedRoots(good).length !== 0) out.push("CONTROL: the scanner flagged a hook spawn that names its own LAR_ROOT");
  if (unnamedRoots(git).length !== 0) out.push("CONTROL: the scanner flagged a git spawn, which reaches no house door");
  return out;
}

async function main(argv) {
  const rootAt = argv.indexOf("--root");
  const root = resolve(rootAt >= 0 ? argv[rootAt + 1] : join(HERE, ".."));
  const problems = [];
  if (argv.includes("--env-refusal")) problems.push(...await envRefusal());
  else {
    problems.push(...controls(), ...await envRefusal());
    for (const f of testFiles(root)) {
      let source;
      try { source = readFileSync(join(root, f), "utf8"); } catch { continue; }
      for (const w of unnamedRoots(source)) problems.push(`${relative(root, join(root, f))}:${w.line} spawns a house door and the suite names no LAR_ROOT of its own`);
    }
  }
  if (problems.length) { for (const p of problems) console.error(`suite-roots-witness: ${p}`); process.exit(1); }
  console.log("suite-roots-witness: every suite that spawns a house door names its own LAR_ROOT; a spawn env with none refuses");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await main(process.argv.slice(2));
