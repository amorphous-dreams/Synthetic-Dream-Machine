#!/usr/bin/env node
/**
 * bench-gate — the cheap, deterministic laws that read the SUM of lanes, run on the lane with develop merged in
 * (ruling/2026-11-25-branches-not-prs). Since mandate/floor-gate-1 it runs on the floor only, inside the wave's door: a tasked
 * spirit pushes its branch and joins a wave, and the door runs `lares floor run -- node tools/bench-gate.mjs` once per wave
 * (outside a held run the gate re-enters the floor; `--list` reads and runs anywhere).
 *
 *   node tools/bench-gate.mjs [--list] [--base <ref>] [--tier small|whole]
 *   node tools/bench-gate.mjs --verdict <file>                           (the keeper's local witness; below)
 *
 * THE ERA PICKS THE TIER (`$:/config/lares/talos/era`, Talos #/kulana): with no `--tier`, an alpha house runs the small tier
 * and a beta house the whole; the run fact names the tier it ran (`tier=`), so kilo's talos pass reads what judged the head.
 *
 * THE ONE PLAN: `plan()` below serves this gate (the small and whole tiers over a `bench-run --ref` bench). The seconds table and its re-measure live in `tools/unit-weights.mjs`; the vessel roster rides as
 * data in `tools/vessel-tests.json`.
 *
 * ── THE STEPS (research/test-corpus-mu, "the bench gate") ────────────────────────────────────────
 *   merge-develop   the bench holds `origin/<trunk>` (fetched now): the gate reads the sum, never the lane alone
 *   build           `pnpm build`: every package built and the source digest stamped (the suites' dist guard reads it)
 *   witnesses-fast  `witness-all.sh --fast`: the static fleet without docker, the slow three, or the two that read the forge's
 *                   ground or the landing's bake (repo-tunnel, genesis-parity: LANDING, talos.mem #/kulana); typecheck-witness and
 *                   typecheck-tests-witness (the tests ratchet) ride it, so no second typecheck runs
 *   carrier-pins    `rite-walk.mjs --bind`
 *   tool-tests      every `tools/*.test.mjs` but the VESSEL ones, which stand real houses and ride CI
 *   swift-<pkg>     each package's files the weights table measures under SWIFT_SECONDS (and every file it never measured)
 *   floor-owes      the ticket rule (research/corpus-seams): the lane's diff, folded over the seam table by the wiki's
 *                   `floor-owes` filter (`tools/floor-owes.mjs` gathers the facts and asks). A touched path in no seam
 *                   REFUSES here, by name, and stops the gate before the build.
 *   owed-<pkg>      the unit files the rule names in a package, past its swift tier (`heavy-<pkg>` where the rule owes the
 *                   package whole: a hub, a barrel or config, a `whole=` seam, eight seams hit)
 *   e2e-node        the node package's e2e files the rule names, or its whole set (a trunk seam, a hub, a barrel or config)
 *   e2e-root        the root `tests/e2e` files the rule names, or the whole set
 *   vessel-tools    the VESSEL tool tests the rule names
 *   witness-<name>  a slow witness a seam declares
 * Where no fold answers (the doors dark and develop holding none), the gate FAILS WIDE: `heavy-<pkg>` for every package the
 * diff touches, and the whole node e2e set whenever node, mesh, tw5, keyhive or cli moved.
 * merge-develop and build stop the gate when red: every later step would read a tree that is not the sum. Past them every
 * step runs, none short-circuits, and the last line carries ONE verdict with the wall time, the line a hand-back quotes:
 *   BENCH GATE GREEN at <sha> over develop <sha> · <n> steps · <s> s · owes=<digest>[ · held <need>,… for <seat>]
 *   BENCH GATE REFUSES: <step> (exit n), ... · <s> s           (exit 1; a usage fault exits 2)
 * It stands as the familiar's step on the floor, never a git hook.
 *
 * ── THE FLOOR'S OWN GROUND (gate.reads.true-in-the-forge) ────────────────────────────────────────────────────────────────
 * A gate reads the CHANGE, never the floor it stands on. Two cures keep the forge's ground out of the verdict:
 *   the image's marks   the forge image sets LAR_ENGINE=host and LAR_GENESIS (Dockerfile.forge) for its own `lares`; no step
 *                       inherits them (`stepEnv`), so a suite reads the env CI's runner hands it, not the forge's house.
 *   HELD, never red     a need the floor lacks (`tools/forge-holds.json`: ss, zstd and rsync, a mempalace interpreter, user
 *                       namespaces) is probed live; where its probe fails, its files leave their steps and stand as one
 *                       `held-<need>` step naming the host seat it awaits. The verdict stays GREEN with a `held` tail, the
 *                       run fact carries `held:<step>` and `held=`/`seat=`, and Talos reads the head ready with the hold named.
 * The gate decides nothing about the security class: it runs the lane's own code, so the cold-read judge stands apart
 * (`node tools/cold-read-owed.mjs <lane-ref>`, run by the familiar from the landing bench at develop before the merge).
 *
 * ── THE KEEPER'S LOCAL WITNESS (`--verdict <file>`, ruling 2026-11-25-web2-annotates) ─────────────────────────────────────
 * `lares rite kukulu`'s keeper lei step runs the gate over the exact tree the image carries (the checkout at that revision, its
 * tracked tree clean) and writes ONE verdict document to <file>: {kind, v, rev, tree, code, line, steps, secs}, as
 * `JSON.stringify` writes it (the keeper hashes those very bytes). merge-develop drops out: the tree IS the sum the image
 * carries (the rite's own reach guard reads the revision on develop), and no fetch, no web2 service, decides it. No heavy tier
 * runs (no lane diff names one); CI's full run, where it answers, rides beside the vest as annotation alone.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statfsSync, statSync, writeFileSync } from "node:fs";
import { cpus, homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { enterFloor, laresBin } from "./floor-held.mjs";
import { lines as owesLines, owes as floorOwes } from "./floor-owes.mjs";
import { readForgeEra, readForgeTrunk, seatOf } from "./forge-config.mjs";
import { PACKAGES, SWIFT_SECONDS, isE2e, readWeights } from "./unit-weights.mjs";

export { PACKAGES, SWIFT_SECONDS, readWeights };
export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

/** Self-tests that stand real vessels: the bench leaves them to CI; every other `tools/*.test.mjs` runs here. The roster
 *  rides as data (`tools/vessel-tests.json`, each file with its measured why). */
export const VESSEL = Object.freeze(JSON.parse(readFileSync(join(ROOT, "tools/vessel-tests.json"), "utf8")).vessel.map((v) => v.file));

/** The forge image's own marks (Dockerfile.forge `ENV`): its `lares` reads them; no gate step inherits them. */
export const IMAGE_MARKS = Object.freeze(["LAR_ENGINE", "LAR_GENESIS"]);
/** The env a step runs under: the caller's, the image's marks dropped. */
export function stepEnv(env = process.env) {
  const out = { ...env };
  for (const k of IMAGE_MARKS) delete out[k];
  return out;
}

/** The needs a floor may lack, with the files each holds (`tools/forge-holds.json`). */
export const HOLDS = Object.freeze(JSON.parse(readFileSync(join(ROOT, "tools/forge-holds.json"), "utf8")));
/** The seat a held gate awaits (talos-pass.ts `HOST_SEAT`). */
export const HOST_SEAT = HOLDS.seat;
const TEST_FILE = /\.test\.[cm]?[jt]sx?$/;

/** Whether this floor answers a probe: every `[cmd, ...args]` exits 0, or (`"mempalace"`) an interpreter imports mempalace. */
export function canRun(probe, { run = spawnSync, env = process.env, home = homedir(), root = ROOT } = {}) {
  const ok = (cmd, args, opts = {}) => { const r = run(cmd, args, { stdio: "ignore", timeout: 20_000, ...opts }); return !r.error && r.status === 0; };
  if (probe === "mempalace") {
    // The same reading as @lararium/mempalace `resolveMempalacePython`: LARES_PYTHON, else ~/.venv, importing with the submodule on the path.
    const cands = [env.LARES_PYTHON, join(home, ".venv", "bin", "python3")].filter(Boolean);
    return cands.some((py) => ok(py, ["-c", "import mempalace"], { env: { ...env, PYTHONPATH: join(root, "mempalace") } }));
  }
  return Array.isArray(probe) && probe.length > 0 && probe.every(([cmd, ...args]) => ok(cmd, args));
}

/** The holds standing on this floor: each need whose probe fails, with its why and files. */
export function forgeHolds({ holds = HOLDS.holds, can = canRun } = {}) {
  return holds.filter((h) => !can(h.probe)).map(({ need, why, files }) => ({ need, why, files: [...files] }));
}

/**
 * HELD, NEVER RED: each held file leaves the step that names it (a step left with no file drops whole, since a bare run
 * would run its package whole), and each need that lifted a file stands as one `held-<need>` step at the end, naming the seat.
 */
export function holdSteps(steps, held, seat = HOST_SEAT) {
  if (held.length === 0) return steps;
  const lifted = new Map();
  const out = [];
  for (const s of steps) {
    if (!Array.isArray(s.args) || s.held) { out.push(s); continue; }
    const cwd = !s.cwd || s.cwd === "." ? "" : `${s.cwd}/`;
    const named = s.args.filter((a) => TEST_FILE.test(a)).length;
    const args = s.args.filter((a) => {
      const h = TEST_FILE.test(a) && held.find((x) => x.files.includes(`${cwd}${a}`));
      if (!h) return true;
      lifted.set(h.need, [...new Set([...(lifted.get(h.need) ?? []), `${cwd}${a}`])]);
      return false;
    });
    if (args.length === s.args.length) out.push(s);
    else if (args.filter((a) => TEST_FILE.test(a)).length > 0 || named === 0) out.push({ ...s, args });
  }
  for (const h of held) if (lifted.has(h.need)) out.push({ name: `held-${h.need}`, held: { need: h.need, why: h.why, seat, files: lifted.get(h.need) } });
  return out;
}


/** Every test file a package's tree holds (relative to the package), e2e aside. */
/** The file shape vitest runs; `treeTests` and the owed steps read it alike. */
export const VITEST_FILE = /\.test\.[cm]?[jt]sx?$/;
export function treeTests(dir, root = ROOT) {
  const out = [];
  const walk = (rel) => {
    const abs = join(root, dir, rel);
    if (!existsSync(abs)) return;
    for (const name of readdirSync(abs)) {
      if (name === "node_modules" || name === "dist") continue;
      const r = rel ? `${rel}/${name}` : name;
      if (statSync(join(abs, name)).isDirectory()) walk(r);
      else if (VITEST_FILE.test(name) && !isE2e(r)) out.push(r);
    }
  };
  // The harness package IS `tests/`: its unit files sit under `harness/` (its config's include); every other package
  // keeps them under `tests/` and `src/`.
  if (dir === "tests") walk("harness");
  else { walk("tests"); walk("src"); }
  return out.sort();
}

/** Splits a package's files by measured weight: swift (under SWIFT_SECONDS, or never measured: a new file rides the bench) and heavy. */
export function tiers(files, weights = {}) {
  const swift = [], heavy = [];
  for (const f of files) ((weights[f] ?? 0) < SWIFT_SECONDS ? swift : heavy).push(f);
  return { swift, heavy };
}

/** The packages a diff touches, by path (a dependent package rides its swift tier here and its whole run in CI). */
export function touchedPackages(paths, packages = PACKAGES) {
  const hit = new Set();
  for (const p of paths) for (const dir of packages) if (p === dir || p.startsWith(`${dir}/`)) hit.add(dir);
  return [...hit].sort();
}

/** The vitest command a package's own `test` script names, with the files appended. */
export function vitestStep(name, dir, files, root = ROOT) {
  const script = JSON.parse(readFileSync(join(root, dir, "package.json"), "utf8")).scripts?.test ?? "";
  const words = script.trim().split(/\s+/);
  if (words[0] !== "vitest" || words[1] !== "run") throw new Error(`bench-gate: ${dir}'s test script reads "${script}", not a plain vitest run`);
  return { name, cmd: "npx", args: [...words, ...files], cwd: dir };
}

/** The packages whose movement owes the whole node e2e set where no fold answers. */
export const E2E_BEARING = Object.freeze(["packages/lararium-node", "packages/lararium-mesh", "packages/lararium-tw5", "packages/lararium-keyhive", "packages/lares-cli"]);
/** The two e2e sets a bench can run: where each stands, the files under it, and its vitest words. */
export const NODE_E2E = Object.freeze({ dir: "packages/lararium-node", under: "tests/e2e/", args: ["vitest", "run", "--config", "vitest.e2e.config.ts"] });
export const ROOT_E2E = Object.freeze({ dir: "tests", under: "e2e/", args: ["vitest", "run"] });
/** Packages whose lamps stand dim (tools/ci-cells.mjs): a named file outside the lit slice collects nothing, and that passes. */
export const DIM = Object.freeze(["packages/lararium-browser", "packages/lararium-web"]);

/** The tracked files a glob names (git's own glob magic), sorted; empty where git answers nothing. */
export function tracked(glob, root = ROOT) {
  const r = spawnSync("git", ["ls-files", "-z", "--", `:(glob)${glob}`], { cwd: root, encoding: "utf8" });
  return r.status === 0 ? r.stdout.split("\0").filter(Boolean).sort() : [];
}

/**
 * The steps the ticket rule owes past the fixed floor. `owed` as `tools/floor-owes.mjs` answers it: { via, touched, refuse,
 * sets, globs, files }. A `dark` answer fails wide; a refusal adds nothing here (the `floor-owes` step stops the gate).
 */
export function owedSteps({ owed, weights = {}, touched = [], root = ROOT, expand = (glob) => tracked(glob, root) }) {
  const slug = (dir) => dir.split("/").pop();
  const steps = [];
  const e2e = (name, set, files) => ({ name, cmd: "npx", args: [...set.args, ...files], cwd: set.dir, scratch: true });
  const heavyOf = (dir) => tiers(treeTests(dir, root), weights[dir]).heavy;
  // A `dark` FILE (its test lane lit by no lamp) rides receipted and unrun, the DARK line names it; going wide would not run it either.
  if (owed.via === "dark") {
    for (const dir of touched) { const heavy = heavyOf(dir); if (heavy.length) steps.push(vitestStep(`heavy-${slug(dir)}`, dir, heavy, root)); }
    const moved = owed.touched ?? [];
    if (moved.length === 0 || moved.some((p) => E2E_BEARING.some((dir) => p.startsWith(`${dir}/`)))) steps.push(e2e("e2e-node", NODE_E2E, []));
    return steps;
  }
  const sets = new Set(owed.sets.map((s) => s.name));
  const named = new Set(owed.files.filter((f) => f.tier !== "dark").map((f) => f.path));
  for (const g of owed.globs) for (const f of expand(g.glob)) named.add(f);
  const under = (dir, lead) => [...named].filter((p) => p.startsWith(`${dir}/${lead}`)).map((p) => p.slice(dir.length + 1)).sort();
  const everything = sets.has("all");
  for (const dir of PACKAGES) {
    const whole = everything || sets.has(`pkg:${dir}`);
    const swift = new Set(tiers(treeTests(dir, root), weights[dir]).swift);
    const own = [...named].filter((p) => p.startsWith(`${dir}/`)).map((p) => p.slice(dir.length + 1))
      // Vitest-shaped files alone: a pytest file the fold names rides the pytest step, never a vitest step that finds nothing.
      .filter((f) => VITEST_FILE.test(f));
    const files = [...new Set([...(whole ? heavyOf(dir) : []), ...own.filter((f) => !isE2e(f) && !swift.has(f))])].sort();
    if (files.length === 0) continue;
    const step = vitestStep(`${whole ? "heavy" : "owed"}-${slug(dir)}`, dir, files, root);
    if (DIM.includes(dir)) step.args.push("--passWithNoTests");
    steps.push(step);
  }
  const nodeFiles = under(NODE_E2E.dir, NODE_E2E.under), rootFiles = under(ROOT_E2E.dir, ROOT_E2E.under);
  if (sets.has("e2e-node")) steps.push(e2e("e2e-node", NODE_E2E, []));
  else if (nodeFiles.length) steps.push(e2e("e2e-node", NODE_E2E, nodeFiles));
  if (sets.has("e2e-root")) steps.push(e2e("e2e-root", ROOT_E2E, []));
  else if (rootFiles.length) steps.push(e2e("e2e-root", ROOT_E2E, rootFiles));
  const vessel = [...named].filter((p) => p.startsWith("tools/") && VESSEL.includes(p.slice("tools/".length))).sort();
  if (vessel.length) steps.push({ name: "vessel-tools", cmd: "node", args: ["--test", ...vessel], cwd: ".", scratch: true });
  for (const name of [...sets].filter((s) => s.startsWith("witness:")).map((s) => s.slice("witness:".length)).sort()) {
    if (/^[A-Za-z0-9._-]+$/.test(name)) steps.push({ name: `witness-${name.replace(/-witness$/, "")}`, cmd: "bash", args: [`tools/${name}.sh`], cwd: "." });
  }
  return steps;
}

/** The bench tiers: `whole` runs the fixed floor, every package's swift tier and what the ticket rule owes; `small` runs the
 *  lane's own touched test files and any explicitly named packages whole. */
export const TIERS = Object.freeze(["small", "whole"]);
/** The tier a run takes: the `--tier` a caller names, else the era's (alpha runs small, beta whole). `era()` reads only where
 *  no flag names one, so a named tier reads no forge wiki. Pure over its ports. */
export function gateTier(flag, era) {
  if (flag !== undefined) {
    if (!TIERS.includes(flag)) throw new Error(`bench-gate: --tier reads "${flag}"; name one of ${TIERS.join(", ")}`);
    return flag;
  }
  return era() === "beta" ? "whole" : "small";
}
/** The base the gate holds the bench to: the `--base` a caller names, else `origin/<trunk>` (the bench repo's forge entry). `trunk()`
 *  reads only where no flag names a base. Pure over its port. */
export function gateBase(flag, trunk) {
  return flag ?? `origin/${trunk()}`;
}
/** THE LAWS: repo-wide invariants that ride every small bench whatever the diff touches (a law one lane breaks reads red where
 *  the lane lands, never in the sweep after). Each reads the tree and nothing else, so each runs in seconds. The witnesses ride
 *  `witness-all.sh --fast`; these name the test files: per package, the files (relative to it; a trailing `*` takes a prefix), and the tools' own. */
export const LAW_TESTS = Object.freeze({
  "packages/lares-cli": ["tests/laws/"],
  "packages/lararium-tw5": ["tests/api-surface-canon.test.ts"],
});
/** The small tier runs a touched package's files measured under TOUCHED_SECONDS; a package that only builds on a touched one runs the swift files that import it; the heavier files wait for the whole tier. */
export const TOUCHED_SECONDS = 1;
export const LAW_TOOLS = Object.freeze(["tools/floor-owes.test.mjs"]);
/** The holder's pytest pair every small bench runs (the venv that holds mempalace, as CI names it, else python3). */
export const SMALL_PYTEST = Object.freeze(["packages/lararium-sensorium/scripts/test_lares_mcp.py", "packages/lararium-sensorium/scripts/test_affordance_skin.py"]);
export const pythonOf = (home = homedir()) => (existsSync(join(home, ".venv/bin/python3")) ? join(home, ".venv/bin/python3") : "python3");

/** The packages that depend on any package of `dirs`, transitively, by the workspace's own `package.json` ranges (dependencies and
 *  devDependencies naming another package's `name`); `dirs` itself comes back too, and `names` maps each package name to its dir. */
export function withDependents(dirs, root = ROOT, packages = PACKAGES) {
  const name = new Map(), deps = new Map();
  for (const dir of packages) {
    const file = join(root, dir, "package.json");
    if (!existsSync(file)) continue;
    const pj = JSON.parse(readFileSync(file, "utf8"));
    name.set(pj.name, dir);
    deps.set(dir, Object.keys({ ...pj.dependencies, ...pj.devDependencies }));
  }
  const hit = new Set(dirs);
  for (let grew = true; grew;) {
    grew = false;
    for (const [dir, ds] of deps) if (!hit.has(dir) && ds.some((d) => hit.has(name.get(d)))) { hit.add(dir); grew = true; }
  }
  return Object.assign([...hit].sort(), { names: name });
}

const IMPORT_SPEC = /(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|\bimport\s+)["']([^"']+)["']/g;
/** The files (relative to `dir`) of `files` that import a target package themselves: a bare specifier naming it, or a relative path
 *  landing inside its dir. `targets` as `[{ name, dir }]`. One level reads: a file's own import lines, never its imports' imports. */
export function importersOf(dir, files, targets, root = ROOT) {
  return files.filter((f) => {
    const abs = join(root, dir, f);
    let text = "";
    try { text = readFileSync(abs, "utf8"); } catch { return false; }
    return [...text.matchAll(IMPORT_SPEC)].some(([, spec]) => spec.startsWith(".")
      ? targets.some((t) => join(dirname(abs), spec).startsWith(join(root, t.dir) + "/"))
      : targets.some((t) => spec === t.name || spec.startsWith(`${t.name}/`)));
  });
}

/** The census tests of `dir`: the files that walk the repo's source trees (a tree walk skipping node_modules, rooted at "packages" or a
 *  ROOTS list) and read all text, so any change can turn one red; they ride every small bench as dependents of every change. Found by
 *  what they read, never by name. */
export function censusTests(dir, root = ROOT) {
  return treeTests(dir, root).filter((f) => {
    let text = "";
    try { text = readFileSync(join(root, dir, f), "utf8"); } catch { return false; }
    return /\breaddirSync\b/.test(text) && /node_modules/.test(text) && /"packages"|\bROOTS\b/.test(text);
  });
}

/** The test files a diff touches in each package (relative to it; e2e aside, deleted files dropped by the tree walk). */
export function touchedTests(changed, root = ROOT, packages = PACKAGES) {
  const out = {};
  for (const dir of packages) {
    const mine = changed.filter((p) => p.startsWith(`${dir}/`)).map((p) => p.slice(dir.length + 1));
    if (mine.length === 0) continue;
    const tree = new Set(treeTests(dir, root));
    const files = mine.filter((f) => tree.has(f)).sort();
    if (files.length) out[dir] = files;
  }
  return out;
}

/**
 * THE ONE PLAN: the bench gate (merge-develop CHECKS the trunk, `trunk`, which the bench repo's forge entry names) and the keeper's
 * `--verdict` (no merge, no fold).
 * whole: the fixed steps, the swift tier of every package, then what the ticket rule owes (`owed`, as `tools/floor-owes.mjs`
 *   answers it); with no `owed` the heavy files of the touched packages ride. `whole` names packages whose heavy files ride too.
 * small: the laws (the fast witnesses, LAW_TESTS, LAW_TOOLS) always; per package the swift suite of every touched package and
 *   every package built on one (withDependents: the swift files that import it), the touched files, each package `whole` names run whole; the lane's touched tool and Python test files (VESSEL aside).
 */
export function plan({ tier = "whole", weights = readWeights(), touched = [], changed = [], whole = [], root = ROOT, verdict = false, owed, expand, python = pythonOf(), trunk } = {}) {
  if (!TIERS.includes(tier)) throw new Error(`bench-gate: tier reads "${tier}"; name one of ${TIERS.join(", ")}`);
  if (!verdict && !trunk) throw new Error("bench-gate: the plan names no trunk for its merge step; the bench repo's forge entry names it");
  const slug = (dir) => dir.split("/").pop();
  const folds = tier === "whole" && owed && !verdict;
  const steps = [
    ...(verdict ? [] : [{ name: "merge-develop", stop: true, check: trunk }]),
    ...(folds ? [{ name: "floor-owes", stop: true, check: "owes" }] : []),
    // LAW 3: the heleuma carriers commit BEFORE the host build reads them (the second commit after the build stays, for what the build moves).
    // Every package builds: lararium-node's weld test reads lararium-web's built dist, and a dependent's suite reads its sources' dists.
    // The build rides the incremental cache (tools/build-cache.mjs): a package whose sources did not move skips its build.
    { name: "build", stop: true, cmd: "node", args: ["tools/build-cache.mjs", "build", ], cwd: "." },
    // THE LAWS ride both tiers: the fast witnesses (the typecheck and the tests ratchet among them), run in parallel.
    { name: "witnesses-fast", cmd: "bash", args: ["tools/witness-all.sh", "--fast", "--jobs", String(Math.max(2, Math.min(8, cpus().length)))], cwd: "." },
  ];
  if (tier === "small") {
    // A package runs its swift suite where the diff touches it or anything it builds on (a tw5 change runs lares-cli's tests), its
    // touched files, and its laws always; `whole` names packages run whole. The heavy files wait for the whole tier and CI.
    const hit = touchedTests(changed, root);
    const own = touchedPackages(changed), moved = withDependents(own, root);
    for (const dir of PACKAGES) {
      if (whole.includes(dir)) { const s = vitestStep(`whole-${slug(dir)}`, dir, [], root); if (DIM.includes(dir)) s.args.push("--passWithNoTests"); steps.push(s); continue; }
      const all = treeTests(dir, root);
      const laws = (LAW_TESTS[dir] ?? []).flatMap((p) => all.filter((f) => f === p || (p.endsWith("/") && f.startsWith(p))));
      // A touched package pays the files under TOUCHED_SECONDS; a package merely built on one pays its swift files that import one.
      const under = (limit) => all.filter((f) => (weights[dir]?.[f] ?? 0) < limit);
      const swift = own.includes(dir) ? under(TOUCHED_SECONDS)
        : moved.includes(dir) ? importersOf(dir, under(SWIFT_SECONDS), moved.filter((d) => d !== dir).map((d) => ({ name: [...moved.names].find(([, v]) => v === d)?.[0], dir: d })), root) : [];
      const files = [...new Set([...laws, ...censusTests(dir, root), ...swift, ...(hit[dir] ?? [])])].sort();
      if (files.length === 0) continue;
      const s = vitestStep(`touched-${slug(dir)}`, dir, files, root);
      if (DIM.includes(dir)) s.args.push("--passWithNoTests");
      steps.push(s);
    }
    const ownTools = changed.filter((p) => /^tools\/[^/]+\.test\.mjs$/.test(p) && !VESSEL.includes(p.slice("tools/".length)) && existsSync(join(root, p)));
    const tools = [...new Set([...ownTools, ...LAW_TOOLS])].sort();
    steps.push({ name: "tool-tests", tmpfs: true, cmd: "node", args: ["--test", ...tools], cwd: "." });
    const py = changed.filter((t) => /^packages\/lararium-sensorium\/scripts\/test_[^/]+\.py$/.test(t) && existsSync(join(root, t))).sort();
    if (py.length) steps.push({ name: "pytest", cmd: python, args: ["-m", "pytest", "-q", ...py], cwd: "." });
    return steps;
  }
  const tools = readdirSync(join(root, "tools")).filter((f) => f.endsWith(".test.mjs") && !VESSEL.includes(f)).sort().map((f) => `tools/${f}`);
  steps.push(
    { name: "carrier-pins", cmd: "node", args: ["tools/rite-walk.mjs", "--bind"], cwd: "." },
    { name: "tool-tests", tmpfs: true, cmd: "node", args: ["--test", ...tools], cwd: "." },
  );
  for (const dir of PACKAGES) {
    const { swift } = tiers(treeTests(dir, root), weights[dir]);
    if (swift.length) steps.push(vitestStep(`swift-${slug(dir)}`, dir, swift, root));
  }
  const heavyFor = (dirs) => {
    for (const dir of dirs) {
      if (steps.some((s) => s.name === `heavy-${slug(dir)}`)) continue;
      const { heavy } = tiers(treeTests(dir, root), weights[dir]);
      if (heavy.length) steps.push(vitestStep(`heavy-${slug(dir)}`, dir, heavy, root));
    }
  };
  // A PATH IN NO SEAM RUNS THE WHOLE GATE: the fold reads develop's table, so a wave adding files cannot seat them first; it pays the full floor instead of stopping.
  if (folds && owed.refuse.length === 0) steps.push(...owedSteps({ owed, weights, touched, root, ...(expand ? { expand } : {}) }));
  else heavyFor(touched);
  heavyFor(whole);
  return steps;
}

/** Bytes as the gate prints them: mebibytes under a gibibyte, gibibytes from it. */
export const sizeOf = (n) => (n >= 2 ** 30 ? `${(n / 2 ** 30).toFixed(2)}G` : `${(n / 2 ** 20).toFixed(1)}M`);

/** Runs every step through `run(step) -> exit code`; a red `stop` step ends the run. Returns { code, red, line, steps, secs }. */
export function runGate(steps, run, say = console.log, { head = "", base = "", owes = "", clock = () => performance.now(), wrote = () => undefined } = {}) {
  const red = [], ran = [], held = [];
  let wroteSum = 0, metered = false;
  const t0 = clock();
  for (const s of steps) {
    if (s.held) {
      say(`── ${s.name}: HELD for ${s.held.seat} (${s.held.why}): ${s.held.files.join(", ")} ──`);
      ran.push({ name: s.name, code: "held", secs: 0 });
      held.push(s.held);
      continue;
    }
    const t = clock();
    say(`── gate step ${s.name} ──`);
    const rc = run(s);
    const took = (clock() - t) / 1000;
    // THE WROTE GAUGE: the step's own process tree names the bytes it sent to disk (undefined where no meter answers).
    const w = wrote(s);
    if (Number.isFinite(w)) { wroteSum += w; metered = true; }
    ran.push({ name: s.name, code: rc, secs: Math.round(took * 10) / 10, ...(Number.isFinite(w) ? { wrote: w } : {}) });
    say(`── ${s.name}: ${rc === 0 ? "ok" : `RED exit ${rc}`} (${took.toFixed(1)} s${Number.isFinite(w) ? `, wrote=${sizeOf(w)}` : ""}) ──`);
    if (rc !== 0) {
      red.push(`${s.name} (exit ${rc})`);
      if (s.stop) { say(`── ${s.name} stops the gate: every later step would read a tree that is not the sum ──`); break; }
    }
  }
  const wall = Math.round((clock() - t0) / 1000);
  const secs = `${wall} s`;
  const tail = metered ? ` · wrote=${sizeOf(wroteSum)}` : "";
  const holds = held.length ? ` · held ${held.map((h) => h.need).join(",")} for ${[...new Set(held.map((h) => h.seat))].join(" ")}` : "";
  const line = red.length
    ? `BENCH GATE REFUSES: ${red.join(", ")} · ${secs}${tail}${holds}`
    : `BENCH GATE GREEN at ${head || "?"} over develop ${base || "?"} · ${steps.length} steps · ${secs}${owes ? ` · owes=${owes}` : ""}${tail}${holds}`;
  say(line);
  if (red.length) say("pono: cure each named step's finding (a red merge-develop: `git fetch origin && git merge origin/develop`), then run the gate again");
  if (held.length) say(`held: ${held.map((h) => `${h.need} (${h.files.length} file${h.files.length === 1 ? "" : "s"})`).join(", ")} wait on ${[...new Set(held.map((h) => h.seat))].join(" ")}; the floor lacks the need, the change never read red there`);
  return { code: red.length ? 1 : 0, red, held, line, steps: ran, secs: wall };
}

/** The verdict document's kind: the keeper reads no other. */
export const VERDICT_KIND = "lares-bench-verdict";
/** THE KEEPER'S LOCAL WITNESS: one document over the revision and its tree, in a fixed key order (the keeper hashes the bytes). */
export function verdictOf(r, { rev, tree }) {
  if (!/^[0-9a-f]{40}$/.test(rev) || !/^[0-9a-f]{40}$/.test(tree)) throw new Error("bench-gate: a verdict names its revision and tree as 40 hex each");
  return { kind: VERDICT_KIND, v: 1, rev, tree, code: r.code, line: r.line, steps: r.steps.map(({ name, code, secs }) => ({ name, code, secs })), secs: r.secs };
}

const git = (args) => spawnSync("git", args, { cwd: ROOT, encoding: "utf8" });

/** THE RUN FACT Talos hears (`talos-pass.ts` RUN_FIELDS): the build's exit and one `<exit>:<step>` per other step that ran
 *  (`held:<step>` where the floor lacked a need, with `held` naming the needs and `seat` the seat they await).
 *  `tree` names what the run read ("" where unstaged edits rode in it), `staged` what the bench stages as it ends, `branch` the
 *  arm's bench branch (Talos queues that ref's head), `touches` the paths the head changes against the base (Talos's gates crest
 *  heads that share a file in sequence), `tier` the tier the run took (the pass reads a small-tier fact ready in alpha alone). */
export function runFact(r, { rev, tree, staged, branch, touches = [], tier, seat }) {
  const build = String(r.steps.find((s) => s.name === "build")?.code ?? "unrun");
  const held = r.held ?? [];
  const holds = held.length ? { held: held.map((h) => h.need).join(" "), seat: [...new Set(held.map((h) => h.seat))].join(" ") } : {};
  return { rev, tree, staged, build, tests: r.steps.filter((s) => s.name !== "build").map((s) => `${s.code}:${s.name}`).join(" "), ...(branch ? { branch } : {}), ...(tier ? { tier } : {}), ...(touches.length ? { touches: touches.join(" ") } : {}), ...(seat ? { forge: seat.forge, repo: seat.repo } : {}), ...holds };
}

/** The door argv that puts a bench's one run fact in the forge wiki, where kilo's talos pass reads it, keyed `<pet>/<bearing>`
 *  (talos-pass.ts `runKeyOf`), so two benches of one pet each keep their own. Pure. */
export const putRunArgs = (pet, bearing, fact) => ["put", `title=$:/state/lares/ready/${pet}/${bearing}`, "recipe=forge", `fields=${JSON.stringify(fact)}`];
/** A bench on `bench/<pet>/<bearing>` puts its run fact; a put that fails says so and never moves the gate's exit. */
function putRun(pet, bearing, fact) {
  const put = spawnSync(process.execPath, [laresBin(), ...putRunArgs(pet, bearing, fact)], { cwd: ROOT, stdio: "inherit", timeout: 120_000 });
  if (put.status !== 0) console.error(`bench-gate: the run fact for ${pet} did not land in the forge wiki`);
}

/** The merge-develop check: fetch the trunk, then hold the bench to the base. */
function checkTrunk(base, trunk) {
  const fetched = git(["fetch", "-q", "origin", trunk]);
  if (fetched.status !== 0) { console.error(`bench-gate: git fetch origin ${trunk} refused: ${fetched.stderr.trim()}`); return 1; }
  const held = git(["merge-base", "--is-ancestor", base, "HEAD"]);
  if (held.status === 0) { console.log(`bench-gate: HEAD holds ${base} (${git(["rev-parse", "--short", base]).stdout.trim()})`); return 0; }
  console.error(`bench-gate: HEAD lacks ${base}; merge it in (\`git merge ${base}\`) so the gate reads the sum`);
  return 1;
}

/** The floor-owes step: the owed set printed, red where a touched path stands in no seam. */
export function checkOwes(owed, say = console.log) {
  for (const l of owesLines(owed)) say(l);
  const dark = owed.files.filter((f) => f.tier === "dark");
  if (dark.length) say(`DARK ${dark.length} · owed and unrun, no lamp lit: ${dark.map((f) => f.path).join(", ")}`);
  if (owed.via === "dark") say("floor-owes: no fold answered, so the gate fails wide; land the fold on develop or light the doors for the narrow ticket");
  if (owed.refuse.length === 0) return 0;
  say(`floor-owes: ${owed.refuse.length} path(s) stand in no seam on develop's table, so the gate runs whole; seat them in packages/lararium-tw5/tiddlers-lararium/floor-seams.tid (a MOVES tiddler, or FREE, or CONFIG) and the next ticket narrows`);
  return 0;
}

/** A step that stands vessels runs under a scratch LAR_ROOT of its own and no LAR_BAGS (the e2e isolation law), as CI's shards do. */
export function scratchEnv(name) {
  const at = mkdtempSync(join(process.env.LAR_STAGE_DIR ?? tmpdir(), `bench-${name}-`));
  const env = { ...stepEnv(process.env), LAR_ROOT: join(at, "lar-root") };
  delete env.LAR_BAGS;
  mkdirSync(env.LAR_ROOT, { recursive: true });
  return env;
}
/**
 * THE SCRATCH ON MEMORY: a step marked `tmpfs` (the tool tests, whose scratch repos and shim copies wrote 1.5G of a gate's disk
 * churn) takes a TMPDIR under the memory filesystem, where its scratch never reaches the VHD. Answers the directory, or null where
 * no tmpfs stands or less than `minFree` bytes remain. The caller removes it after the step.
 */
export function tmpfsScratch(name, { shm = "/dev/shm", minFree = 2 * 2 ** 30, free = (p) => { const f = statfsSync(p); return f.bavail * f.bsize; } } = {}) {
  try {
    if (!existsSync(shm) || free(shm) < minFree) return null;
    return mkdtempSync(join(shm, `gate-${name}-`));
  } catch { return null; }
}

/** Output blocks per step, as `/usr/bin/time -f %O` reports them for the step's waited-for process tree (the floor's own meter). */
export const wroteBlocks = new Map();
const exec = (s) => {
  const dir = mkdtempSync(join(tmpdir(), "bench-wrote-")), out = join(dir, "blocks");
  const metered = existsSync("/usr/bin/time");
  const mem = s.tmpfs ? tmpfsScratch(s.name) : null;
  const [cmd, args] = metered ? ["/usr/bin/time", ["-f", "%O", "-o", out, s.cmd, ...s.args]] : [s.cmd, s.args];
  const rc = spawnSync(cmd, args, { cwd: join(ROOT, s.cwd), stdio: "inherit", env: { ...(s.scratch ? scratchEnv(s.name) : stepEnv(process.env)), ...(mem ? { TMPDIR: mem } : {}) } }).status ?? 1;
  if (mem) rmSync(mem, { recursive: true, force: true });
  try { const n = Number(readFileSync(out, "utf8").trim().split("\n").pop()); if (Number.isFinite(n)) wroteBlocks.set(s.name, n * 512); } catch { /* no time report */ }
  rmSync(dir, { recursive: true, force: true });
  return rc;
};
const wroteOf = (s) => wroteBlocks.get(s.name);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const flag = (n) => { const i = args.indexOf(n); return i === -1 ? undefined : args[i + 1]; };
  const known = new Set(["--list", "--base", "--verdict", "--tier"]);
  const valued = new Set(["--base", "--verdict", "--tier"]);
  for (let i = 0; i < args.length; i++) {
    if (!known.has(args[i])) { console.error(`bench-gate: unknown argument ${args[i]}`); process.exit(2); }
    if (valued.has(args[i])) { if (!args[i + 1]) { console.error(`bench-gate: ${args[i]} wants a value`); process.exit(2); } i++; }
  }
  const verdictFile = flag("--verdict");
  if (verdictFile) {
    // THE FLOOR first: the keeper's witness builds and tests like any gate run, so it too runs on the work floor (`lares floor run`).
    enterFloor("bench-gate.mjs", args);
    // THE TREE IS THE SUM: no merge-develop, no fetch; a dirty tracked tree names no revision, so it refuses before any step.
    if (args.includes("--base") || args.includes("--list") || args.includes("--tier")) { console.error("bench-gate: --verdict runs over the checkout's own revision; it takes no --base, --list or --tier"); process.exit(2); }
    if (git(["status", "--porcelain", "--untracked-files=no"]).stdout.trim() !== "") { console.error("bench-gate: --verdict reads a clean tracked tree, and this checkout carries uncommitted changes; commit or drop them, then run it again"); process.exit(2); }
    const rev = git(["rev-parse", "HEAD"]).stdout.trim(), tree = git(["rev-parse", "HEAD^{tree}"]).stdout.trim();
    const r = runGate(holdSteps(plan({ verdict: true }), forgeHolds()), exec, console.log, { head: rev.slice(0, 9), base: "-", wrote: wroteOf });
    // A STEP THAT MOVED THE TRACKED TREE voids the verdict: a moved tree reads another revision than the one the verdict names.
    const moved = git(["status", "--porcelain", "--untracked-files=no"]).stdout.trim() !== "" || git(["rev-parse", "HEAD"]).stdout.trim() !== rev;
    const out = moved ? { ...r, code: 1, line: `BENCH GATE REFUSES: the tracked tree moved under the gate · ${r.secs} s` } : r;
    writeFileSync(verdictFile, JSON.stringify(verdictOf(out, { rev, tree })));
    console.log(`bench-gate: verdict over ${rev.slice(0, 12)} written to ${verdictFile}${moved ? " (void: the tracked tree moved)" : ""}`);
    process.exit(out.code);
  }
  // THE TRUNK READS THE BENCH REPO'S ENTRY (the forge wiki's `$:/config/lares/forge/node/repo/<repo>`, for the repo the bench's
  // origin names): the merge step fetches it, and the base defaults to its origin head.
  let trunk, seat;
  try { seat = await seatOf(ROOT); trunk = await readForgeTrunk(seat); }
  catch (error) { console.error(`bench-gate: ${error.message}; the trunk reads off the forge wiki through the house's door`); process.exit(2); }
  const base = gateBase(flag("--base"), () => trunk);
  // THE ERA reads the forge wiki's `$:/config/lares/talos/era`, only where no --tier names the tier.
  let tier;
  try { const era = flag("--tier") === undefined ? await readForgeEra() : undefined; tier = gateTier(flag("--tier"), () => era); }
  catch (error) { console.error(`bench-gate: ${error.message.replace(/^bench-gate: /, "")}; name --tier small|whole where the forge wiki does not answer`); process.exit(2); }
  const changed = git(["diff", "--name-only", `${base}...HEAD`]);
  const paths = changed.status === 0 ? changed.stdout.split("\n").filter(Boolean) : [];
  const touched = touchedPackages(paths);
  // THE TICKET RULE: the diff's facts, folded by the wiki's `floor-owes` filter; an unreadable diff rides in as an UNREAD fact.
  const owed = floorOwes({ root: ROOT, base, head: "HEAD" });
  const steps = holdSteps(plan({ tier, touched, changed: paths, owed, trunk }), forgeHolds());
  if (args.includes("--list")) {
    console.log(`bench-gate: the ${tier} tier`);
    checkOwes(owed);
    for (const s of steps) console.log(s.held ? `${s.name}: HELD for ${s.held.seat} (${s.held.files.join(", ")})` : s.check === "owes" ? `${s.name}: via ${owed.via}, ${owed.refuse.length} refused` : s.check ? `${s.name}: HEAD holds ${base}` : `${s.name}: ${s.cmd} ${s.args.length > 8 ? `${s.args.slice(0, 4).join(" ")} … (${s.args.length - 4} more)` : s.args.join(" ")} (in ${s.cwd})`);
    process.exit(0);
  }
  // THE FLOOR (mandate/floor-gate-1): the gate builds and tests, so it runs only on the work floor; the familiar runs
  // it through `lares floor run -- node tools/bench-gate.mjs`, and a tasked spirit hands that line back.
  enterFloor("bench-gate.mjs", args);
  const head = git(["rev-parse", "--short", "HEAD"]).stdout.trim();
  const branch = git(["branch", "--show-current"]).stdout.trim();
  const [, pet, bearing] = /^bench\/([^/]+)\/([^/]+)$/.exec(branch) ?? [];
  const staged = () => git(["write-tree"]).stdout.trim();
  const rev = git(["rev-parse", "HEAD"]).stdout.trim(), tree = git(["diff", "--quiet"]).status === 0 ? staged() : "";
  const r = runGate(steps, (s) => (s.check === "owes" ? checkOwes(owed) : s.check ? checkTrunk(base, s.check) : exec(s)), console.log, { head, base: git(["rev-parse", "--short", base]).stdout.trim(), owes: owed.digest.slice(0, 16), wrote: wroteOf });
  if (pet) putRun(pet, bearing, runFact(r, { rev, tree, staged: staged(), branch, touches: paths, tier, seat }));
  process.exit(r.code);
}
