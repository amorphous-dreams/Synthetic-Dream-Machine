import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { LAW_TESTS, LAW_TOOLS, PACKAGES, ROOT, SMALL_PYTEST, SWIFT_SECONDS, VERDICT_KIND, VESSEL, plan, readWeights, runGate, tiers, tmpfsScratch, touchedPackages, touchedTests, treeTests, verdictOf, importersOf, withDependents, censusTests, runFact, HOLDS, HOST_SEAT, IMAGE_MARKS, canRun, forgeHolds, holdSteps, stepEnv, gateTier, gateBase } from "./bench-gate.mjs";

test("the run fact names the build's exit and each other step's; a gate stopped before its build reads unrun", () => {
  const at = { rev: "r", tree: "t", staged: "t" };
  assert.deepEqual(runFact({ steps: [{ name: "build", code: 0 }, { name: "witnesses-fast", code: 1 }] }, at), { ...at, build: "0", tests: "1:witnesses-fast" });
  assert.equal(runFact({ steps: [{ name: "merge-develop", code: 1 }] }, at).build, "unrun");
  assert.equal(runFact({ steps: [] }, { ...at, branch: "bench/p/p.crosses.east" }).branch, "bench/p/p.crosses.east", "the arm's bench branch rides the fact, so Talos queues that ref");
  assert.equal(runFact({ steps: [] }, { ...at, touches: ["tools/a.mjs", "packages/x/b.ts"] }).touches, "tools/a.mjs packages/x/b.ts", "the head's paths ride the fact, so Talos's touches door reads them");
  assert.equal("touches" in runFact({ steps: [] }, at), false, "a fact naming no path carries no touches");
  assert.equal(runFact({ steps: [] }, { ...at, tier: "small" }).tier, "small", "the fact names the tier that judged it");
  assert.deepEqual([runFact({ steps: [] }, { ...at, seat: { forge: "node", repo: "a-b" } })].map((f) => [f.forge, f.repo]), [["node", "a-b"]], "the fact names its bench's seat, so its head queues with that seat's gates");
});

test("THE ERA PICKS THE TIER: with no --tier an alpha house runs small and a beta house whole; a named tier reads no era", () => {
  assert.equal(gateTier(undefined, () => "alpha"), "small");
  assert.equal(gateTier(undefined, () => "beta"), "whole");
  const unread = () => { throw new Error("the forge wiki did not answer"); };
  assert.equal(gateTier("whole", unread), "whole", "a named tier never reads the era, so it needs no forge wiki");
  assert.equal(gateTier("small", unread), "small");
  assert.throws(() => gateTier("medium", () => "alpha"), /name one of small, whole/);
  assert.throws(() => gateTier(undefined, unread), /did not answer/, "a silent forge wiki refuses rather than guessing the era");
});

test("THE TRUNK READS THE BENCH REPO'S ENTRY: with no --base the gate holds the bench to origin/<trunk>, and the merge step checks that trunk", () => {
  assert.equal(gateBase(undefined, () => "develop"), "origin/develop");
  assert.equal(gateBase(undefined, () => "main"), "origin/main");
  const unread = () => { throw new Error("the forge wiki did not answer"); };
  assert.equal(gateBase("origin/x", unread), "origin/x", "a named base never reads the trunk");
  assert.equal(plan({ touched: [], trunk: "main" })[0].check, "main");
  assert.throws(() => plan({ touched: [] }), /names no trunk/, "a gate that merges names its trunk; none stands in");
  assert.equal(plan({ touched: [], verdict: true })[0].name === "merge-develop", false, "the keeper's verdict merges nothing and names no trunk");
});

test("RED: a red step refuses by name and the later steps still run; CONTROL: all ok reads one green verdict line", () => {
  const ran = [];
  const steps = [{ name: "a" }, { name: "b" }, { name: "c" }];
  const lines = [];
  const r = runGate(steps, (s) => { ran.push(s.name); return s.name === "b" ? 3 : 0; }, (l) => lines.push(l));
  assert.equal(r.code, 1);
  assert.deepEqual(ran, ["a", "b", "c"], "no short-circuit past the stop steps");
  assert.match(r.line, /^BENCH GATE REFUSES: b \(exit 3\) · \d+ s$/);
  assert.match(lines.join("\n"), /\npono: \S/);
  const g = runGate(steps, () => 0, () => {}, { head: "abc1234", base: "def5678" });
  assert.equal(g.code, 0);
  assert.match(g.line, /^BENCH GATE GREEN at abc1234 over develop def5678 · 3 steps · \d+ s$/);
});

test("RED: a red merge-develop or build stops the gate: no later step reads a tree that is not the sum", () => {
  for (const stopper of ["merge-develop", "build"]) {
    const ran = [];
    const steps = [{ name: "merge-develop", stop: true }, { name: "build", stop: true }, { name: "witnesses-fast" }];
    const r = runGate(steps, (s) => { ran.push(s.name); return s.name === stopper ? 1 : 0; }, () => {});
    assert.equal(r.code, 1);
    assert.equal(ran.at(-1), stopper, `${stopper} red, yet ${ran.at(-1)} ran after it`);
    assert.match(r.line, new RegExp(`^BENCH GATE REFUSES: ${stopper} \\(exit 1\\)`));
  }
});

test("tiers: a file the table measures under the swift bound rides the bench, a file never measured rides it too, the rest wait for a touch", () => {
  const { swift, heavy } = tiers(["a", "b", "c", "d"], { a: 0.2, b: SWIFT_SECONDS, c: 40 });
  assert.deepEqual(swift, ["a", "d"]);
  assert.deepEqual(heavy, ["b", "c"]);
});

test("touchedPackages reads the diff's package dirs alone (a prefix twin never counts)", () => {
  const pk = ["packages/lararium-node", "packages/lararium-node-x", "tests"];
  assert.deepEqual(touchedPackages(["packages/lararium-node/src/a.ts", "tools/x.mjs", "tests/harness/y.test.ts", "packages/lararium-node-xy/z"], pk), ["packages/lararium-node", "tests"]);
  assert.deepEqual(touchedPackages(["bags/x.mem"], pk), []);
});

test("the live plan: the fixed steps in order, a swift step per package, the vessel self-tests left to CI", () => {
  const steps = plan({ trunk: "develop", touched: [] });
  assert.deepEqual(steps.slice(0, 5).map((s) => s.name), ["merge-develop", "build", "witnesses-fast", "carrier-pins", "tool-tests"]);
  assert.ok(steps[0].stop && steps[1].stop && !steps[2].stop);
  for (const v of VESSEL) assert.ok(existsSync(join(ROOT, "tools", v)), `the vessel roster names ${v}, which no longer stands`);
  const tools = steps.find((s) => s.name === "tool-tests").args;
  for (const v of VESSEL) assert.ok(!tools.includes(`tools/${v}`), `${v} stands a vessel, yet the bench runs it`);
  assert.ok(tools.includes("tools/bench-gate.test.mjs"), "CONTROL: the static self-tests ride the bench");
  const swift = steps.filter((s) => s.name.startsWith("swift-"));
  assert.ok(swift.length >= PACKAGES.length - 1, `only ${swift.length} swift steps for ${PACKAGES.length} packages`);
  assert.equal(steps.filter((s) => s.name.startsWith("heavy-")).length, 0, "an untouched bench runs no heavy file");
  const touched = plan({ trunk: "develop", touched: ["packages/lares-cli"] }).filter((s) => s.name.startsWith("heavy-"));
  assert.deepEqual(touched.map((s) => s.name), ["heavy-lares-cli"]);
});

test("witnesses-fast carries the typecheck and the tests ratchet, so the gate runs no second typecheck", () => {
  const r = spawnSync("bash", ["tools/witness-all.sh", "--fast", "--list"], { cwd: ROOT, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  for (const w of ["typecheck-witness", "typecheck-tests-witness"]) assert.match(r.stdout, new RegExp(`^\\s*${w}\\b`, "m"), `witness-all --fast leaves ${w} out`);
});

// THE KEEPER'S LOCAL WITNESS (ruling 2026-11-25-web2-annotates): `--verdict <file>` runs the gate over the exact tree the kūkulu built
// and writes one verdict document the keeper names by hash. No fetch decides it: the tree IS the sum the image carries.
test("RED verdict mode: the plan holds no merge-develop (no network decides), every other fixed step stands; runGate names each step's exit", () => {
  const steps = plan({ touched: [], verdict: true });
  assert.deepEqual(steps.slice(0, 4).map((s) => s.name), ["build", "witnesses-fast", "carrier-pins", "tool-tests"]);
  assert.ok(!steps.some((s) => s.check), "a verdict run fetches nothing");
  const r = runGate([{ name: "a" }, { name: "b" }], (s) => (s.name === "b" ? 2 : 0), () => {}, { head: "abc", clock: (() => { let t = 0; return () => (t += 1000); })() });
  assert.deepEqual(r.steps.map(({ name, code }) => ({ name, code })), [{ name: "a", code: 0 }, { name: "b", code: 2 }]);
  assert.ok(r.steps.every((s) => typeof s.secs === "number"));
  assert.ok(Number.isFinite(r.secs));
});

test("RED verdictOf: one document over the revision and its tree, the gate's exit and line, each step's exit; a malformed revision throws", () => {
  const rev = "a".repeat(40), tree = "b".repeat(40);
  const green = verdictOf({ code: 0, line: "BENCH GATE GREEN at aaaaaaa over develop - · 2 steps · 3 s", steps: [{ name: "build", code: 0, secs: 1 }], secs: 3 }, { rev, tree });
  assert.deepEqual(green, { kind: VERDICT_KIND, v: 1, rev, tree, code: 0, line: "BENCH GATE GREEN at aaaaaaa over develop - · 2 steps · 3 s", steps: [{ name: "build", code: 0, secs: 1 }], secs: 3 });
  assert.deepEqual(Object.keys(green), ["kind", "v", "rev", "tree", "code", "line", "steps", "secs"], "the key order the keeper hashes stays fixed");
  assert.throws(() => verdictOf({ code: 0, line: "", steps: [], secs: 0 }, { rev: "HEAD", tree }), /40 hex/);
});

// THE ONE PLAN: `tier` picks the tests.
test("RED small tier: touched test files and a named package whole; no swift sweep", () => {
  const cli = treeTests("packages/lares-cli").slice(0, 2);
  assert.ok(cli.length > 0, "CONTROL: the cli package holds test files");
  const changed = ["tools/bench-gate.test.mjs", `tools/${VESSEL[0]}`, "tools/gone.test.mjs", "packages/lares-cli/src/x.ts", "packages/lares-cli/tests/gone.test.ts", ...cli.map((f) => `packages/lares-cli/${f}`)];
  assert.deepEqual(touchedTests(changed)["packages/lares-cli"], cli, "a source file and a deleted test file never ride as touched tests");
  const steps = plan({ trunk: "develop", tier: "small", changed, whole: ["tests"], python: "py" });
  const by = Object.fromEntries(steps.map((s) => [s.name, s]));
  assert.ok(!steps.some((s) => /^(swift|heavy|carrier)/.test(s.name)), "the small tier sweeps no package");
  for (const f of cli) assert.ok(by["touched-lares-cli"].args.includes(f), `${f} rides as a touched file`);
  assert.ok(by["whole-tests"], "whole=tests runs the harness whole");
  assert.equal(by["whole-tests"].args.filter((a) => /\.test\./.test(a)).length, 0, "a whole step names no files: the package's own test script runs whole");
  assert.deepEqual(by["tool-tests"].args, ["--test", ...["tools/bench-gate.test.mjs", ...LAW_TOOLS].sort()], "the lane's tests and the laws ride; the vessel suite and a deleted file stay out");
  assert.equal(by.pytest, undefined);
});

test("whole tier with whole=: the named package's heavy files ride even untouched", () => {
  const { heavy } = tiers(treeTests("packages/lares-cli"), readWeights()["packages/lares-cli"]);
  const steps = plan({ trunk: "develop", tier: "whole", touched: [], whole: ["packages/lares-cli"] });
  assert.equal(steps.some((s) => s.name === "heavy-lares-cli"), heavy.length > 0);
});

// THE LAWS RIDE EVERY SMALL BENCH; A PACKAGE RUNS ITS SWIFT SUITE WHERE IT OR ANYTHING UNDER IT MOVED.
test("RED small tier: the laws ride a lane that touches nothing, and a tw5 change runs lares-cli's swift suite", () => {
  const bare = plan({ trunk: "develop", tier: "small", changed: [], weights: {} });
  const names = bare.map((s) => s.name);
  assert.ok(names.includes("witnesses-fast") && !names.includes("typecheck"), "the fast witnesses carry the typecheck");
  assert.deepEqual(bare.find((s) => s.name === "tool-tests").args, ["--test", ...LAW_TOOLS]);
  for (const [dir, laws] of Object.entries(LAW_TESTS)) {
    const step = bare.find((s) => s.name === `touched-${dir.split("/").pop()}`);
    assert.ok(step, `${dir}: its laws ride with no touched path`);
    assert.ok(step.args.some((a) => laws.some((l) => a.startsWith(l))), `${dir}: the law files lead the step`);
    assert.ok(step.args.length < 6 + treeTests(dir).length, `${dir}: untouched, only the laws ride`);
  }
  const tw5 = plan({ trunk: "develop", tier: "small", changed: ["packages/lararium-tw5/src/x.ts"], weights: {} });
  const cli = tw5.find((s) => s.name === "touched-lares-cli");
  assert.ok(cli.args.includes("tests/tiddler-door.test.ts"), "the dependent's swift suite rides");
  assert.ok(!tw5.some((s) => s.name === "touched-lararium-memetic-frame"), "a package tw5 builds on stays out");
  const dependents = withDependents(["packages/lararium-mesh"]);
  assert.ok(["packages/lararium-tw5", "packages/lararium-node", "packages/lares-cli"].every((d) => dependents.includes(d)), "the graph reads transitive dependents");
  assert.deepEqual([...withDependents(["packages/lares-cli"])], ["packages/lares-cli"], "a leaf has no dependents");
  const none = importersOf("packages/lares-cli", treeTests("packages/lares-cli"), [{ name: "@lararium/no-such", dir: "packages/no-such" }]);
  assert.deepEqual(none, [], "a dependent runs only the files that import the touched package");
  assert.ok(cli.args.filter((a) => /\.test\./.test(a)).length < treeTests("packages/lares-cli").length / 2, "the dependent runs its importers, never its whole suite");
});

test("the census tests ride every small bench, whatever the diff touches", () => {
  const census = censusTests("packages/lararium-mesh");
  assert.ok(census.includes("tests/o-takiage-names.test.ts"), "a repo-wide text walk reads as a census test");
  const steps = plan({ trunk: "develop", tier: "small", changed: ["tools/x.mjs"], weights: {} });
  const mesh = steps.find((s) => s.name === "touched-lararium-mesh");
  assert.ok(mesh && census.every((f) => mesh.args.includes(f)), "an untouched package still runs its census tests");
});

test("small tier runs touched Python tests and no untouched Python tests", () => {
  const file = "packages/lararium-sensorium/scripts/test_lares_mcp.py";
  const steps = plan({ trunk: "develop", tier: "small", changed: [file], python: "py" });
  assert.deepEqual(steps.find((s) => s.name === "pytest").args, ["-m", "pytest", "-q", file]);
});

test("RED wrote gauge: each step's output blocks ride its run line and the step record, and the verdict line names the sum", () => {
  const lines = [];
  const blocks = { a: 2048, b: 0 };
  const r = runGate([{ name: "a" }, { name: "b" }], () => 0, (l) => lines.push(l), { head: "abc", wrote: (s) => blocks[s.name] * 512 });
  assert.deepEqual(r.steps.map((s) => s.wrote), [1048576, 0]);
  assert.match(lines.join("\n"), /── a: ok \(\d+\.\d s, wrote=1\.0M\) ──/);
  assert.match(r.line, /· wrote=1\.0M$/);
  const plain = runGate([{ name: "a" }], () => 0, () => {}, {});
  assert.ok(!/wrote=/.test(plain.line), "a run with no gauge names no wrote=");
});

test("RED tmpfs scratch: the tool tests ride memory in both tiers; the directory stands under the shm root, and a short or absent shm answers null, and no env var reads", async () => {
  const { mkdtempSync, existsSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  for (const tier of ["small", "whole"]) {
    const steps = plan({ trunk: "develop", tier, changed: ["tools/x.test.mjs"], touched: [] });
    const t = steps.find((s) => s.name === "tool-tests");
    if (tier === "whole") assert.equal(t?.tmpfs, true);
    else if (t) assert.equal(t.tmpfs, true);
  }
  const shm = mkdtempSync(join(tmpdir(), "shm-"));
  try {
    const at = tmpfsScratch("tool-tests", { shm, minFree: 0 });
    assert.ok(at && at.startsWith(join(shm, "gate-tool-tests-")) && existsSync(at));
    assert.equal(tmpfsScratch("x", { shm, free: () => 1, minFree: 10 }), null, "less than minFree answers null");
    assert.equal(tmpfsScratch("x", { shm: join(shm, "absent") }), null, "no shm answers null");
    process.env.LARES_GATE_TMPFS = "0";
    try { assert.ok(tmpfsScratch("x", { shm, minFree: 0 }), "no env var asks for the disk"); } finally { delete process.env.LARES_GATE_TMPFS; }
  } finally { rmSync(shm, { recursive: true, force: true }); }
});

test("RED held, never red: a need the floor lacks lifts its files out of their steps into one held step naming the seat; the verdict stays green and the run fact names the hold", () => {
  const held = [{ need: "ss", why: "no sock_diag", files: ["packages/p/tests/a.test.ts", "tools/x.test.mjs"] }];
  const steps = [
    { name: "build", cmd: "node", args: ["tools/build-cache.mjs", "build"], cwd: "." },
    { name: "swift-p", cmd: "npx", args: ["vitest", "run", "tests/a.test.ts", "tests/b.test.ts"], cwd: "packages/p" },
    { name: "heavy-p", cmd: "npx", args: ["vitest", "run", "tests/a.test.ts"], cwd: "packages/p" },
    { name: "tool-tests", cmd: "node", args: ["--test", "tools/x.test.mjs", "tools/y.test.mjs"], cwd: "." },
  ];
  const out = holdSteps(steps, held, "seat:host");
  assert.deepEqual(out.map((s) => s.name), ["build", "swift-p", "tool-tests", "held-ss"], "a step whose every file left drops whole, never runs its package bare");
  assert.deepEqual(out[1].args, ["vitest", "run", "tests/b.test.ts"]);
  assert.deepEqual(out[2].args, ["--test", "tools/y.test.mjs"]);
  assert.deepEqual(out[3].held, { need: "ss", why: "no sock_diag", seat: "seat:host", files: ["packages/p/tests/a.test.ts", "tools/x.test.mjs"] }, "a file two steps named stands once");
  // CONTROL: nothing held leaves the plan as it stood; a need whose files no step names stands no held step.
  assert.equal(holdSteps(steps, []), steps);
  assert.deepEqual(holdSteps(steps, [{ need: "z", why: "", files: ["nowhere.test.ts"] }]).map((s) => s.name), steps.map((s) => s.name));
  const ran = [];
  const r = runGate(out, (s) => { ran.push(s.name); return 0; }, () => {}, { head: "abc", base: "def" });
  assert.deepEqual(ran, ["build", "swift-p", "tool-tests"], "a held step never runs");
  assert.equal(r.code, 0);
  assert.match(r.line, /^BENCH GATE GREEN at abc over develop def · 4 steps · \d+ s · held ss for seat:host$/);
  const fact = runFact(r, { rev: "r", tree: "t", staged: "t", branch: "bench/p/a.b.c" });
  assert.equal(fact.tests, "0:swift-p 0:tool-tests held:held-ss");
  assert.equal(fact.held, "ss");
  assert.equal(fact.seat, "seat:host");
  // CONTROL: a red beside a hold still refuses, and names the hold too.
  const red = runGate(out, (s) => (s.name === "swift-p" ? 1 : 0), () => {});
  assert.equal(red.code, 1);
  assert.match(red.line, /^BENCH GATE REFUSES: swift-p \(exit 1\) · \d+ s · held ss for seat:host$/);
  assert.equal(runFact(g0(), { rev: "r", tree: "t", staged: "t" }).held, undefined, "an unheld run names no hold");
});

const g0 = () => runGate([{ name: "build" }], () => 0, () => {});

test("RED probes: a need holds only where its probe fails on this floor; the roster names files that stand, and the seat Talos reads", () => {
  const run = (answers) => (cmd) => ({ status: answers[cmd] ?? 1 });
  assert.equal(canRun([["ss", "-V"]], { run: run({ ss: 0 }) }), true);
  assert.equal(canRun([["zstd", "-V"], ["rsync", "--version"]], { run: run({ zstd: 0 }) }), false, "every command of a probe must answer");
  assert.equal(canRun([["x"]], { run: () => ({ error: new Error("ENOENT"), status: null }) }), false);
  assert.equal(canRun([], { run: run({}) }), false, "an empty probe never vouches");
  const seen = [];
  assert.equal(canRun("mempalace", { run: (cmd, args, opts) => { seen.push([cmd, opts.env.PYTHONPATH]); return { status: cmd === "/venv/py" ? 0 : 1 }; }, env: { LARES_PYTHON: "/venv/py" }, home: "/h", root: "/r" }), true);
  assert.deepEqual(seen[0], ["/venv/py", "/r/mempalace"]);
  assert.equal(canRun("mempalace", { run: () => ({ status: 1 }), env: {}, home: "/h" }), false);
  assert.deepEqual(forgeHolds({ can: () => true }), []);
  assert.deepEqual(forgeHolds({ can: () => false }).map((h) => h.need), HOLDS.holds.map((h) => h.need));
  for (const h of HOLDS.holds) for (const f of h.files) assert.ok(existsSync(join(ROOT, f)), `${h.need} holds ${f}, which stands nowhere`);
  assert.equal(HOST_SEAT, "lar:///ha.ka.ba/lararium/hand/host-seat");
});

test("RED the image's marks: LAR_ENGINE and LAR_GENESIS (the forge image's own) never reach a step; every other name rides", () => {
  const env = stepEnv({ LAR_ENGINE: "host", LAR_GENESIS: "/app/genesis", LAR_ROOT: "/lar", PATH: "/bin" });
  assert.deepEqual(env, { LAR_ROOT: "/lar", PATH: "/bin" });
  assert.deepEqual([...IMAGE_MARKS].sort(), ["LAR_ENGINE", "LAR_GENESIS"]);
});

// THE RUN FACT RESTS IN THE FORGE WIKI (land.hand.reads-one): Talos reads it there, so the gate puts it there, never in the herm.
test("RED the gate's run fact door names the forge wiki, under the bench's `<pet>/<bearing>` key", async () => {
  const { putRunArgs } = await import("./bench-gate.mjs");
  assert.deepEqual(putRunArgs("ahi", "a.b.c", { rev: "r" }), ["put", "title=$:/state/lares/ready/ahi/a.b.c", "recipe=forge", 'fields={"rev":"r"}']);
});
