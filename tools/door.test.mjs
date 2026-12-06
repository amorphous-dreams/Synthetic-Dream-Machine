import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { REGEN, VERDICT_KIND, tmpfsScratch } from "./bench-gate.mjs";
import { assertionOf, failingOf, floorCommand, gate, houseRoot, parseArgs, rerunKind, rerunSpawns, verdictPath, yieldPrefix } from "./door.mjs";

const BASE = "b".repeat(40), HEAD = "a".repeat(40), TREE = "c".repeat(40), MOVED = "d".repeat(40);
const PLAN = [
  { name: "merge-develop", stop: true, check: "merge" },
  { name: "build", stop: true, cmd: "pnpm", args: ["build"], cwd: "." },
  { name: "genesis-bake", stop: true, cmd: "pnpm", args: ["--filter", "@lararium/node", "exec", "tsx", "scripts/build-genesis-island.ts"], cwd: "." },
  { name: "commit-build", stop: true, check: "commit" },
  { name: "witnesses-fast", cmd: "bash", args: ["tools/witness-all.sh", "--fast"], cwd: "." },
  { name: "touched-lares-cli", cmd: "npx", args: ["vitest", "run", "tests/x.test.ts"], cwd: "packages/lares-cli" },
];

/** A fake spawn over a planted repo: git reads answer from the state; every call lands in `calls`; `red` names steps that exit 3. */
function fakeRepo({ red = [], developAfter = BASE, pushStatus = 0, remote = HEAD, dirtyAfter = false, wrote = "", conflicts = "", answer } = {}) {
  const calls = [];
  const seen = new Map();
  let fetches = 0;
  const sh = (cmd, args, opts = {}) => {
    const words = [cmd, ...args].join(" ");
    calls.push(words);
    seen.set(words, (seen.get(words) ?? 0) + 1);
    const answered = answer?.(words, seen.get(words), opts);
    if (answered) return { stdout: "", stderr: "", ...answered };
    if (cmd !== "git") return { status: red.includes(args.join(" ")) ? 3 : 0, stdout: "", stderr: "" };
    const ok = (stdout = "") => ({ status: 0, stdout, stderr: "" });
    const bare = [...args]; while (bare[0] === "-c") bare.splice(0, 2); // config pairs lead the verb
    const [verb, ...rest] = bare;
    if (verb === "fetch") { fetches++; return ok(); }
    if (verb === "rev-parse") {
      if (rest[0] === "origin/develop") return ok(`${fetches > 1 ? developAfter : BASE}\n`);
      if (rest[0] === "--short") return ok("aaaaaaa\n");
      if (rest[0] === "HEAD^{tree}") return ok(`${TREE}\n`);
      return ok(`${HEAD}\n`);
    }
    if (verb === "diff" && rest.includes("--diff-filter=U")) return ok(conflicts);
    if (verb === "diff" && rest[0] === "--name-only" && rest[1] === "HEAD") return ok(wrote);
    if (verb === "diff") return ok("packages/lares-cli/tests/x.test.ts\n");
    if (verb === "status") return ok(dirtyAfter ? " M packages/x.ts\n" : "");
    if (verb === "ls-files") return ok("");
    if (verb === "merge") return { status: red.includes("merge") || conflicts ? 1 : 0, stdout: "", stderr: "" };
    if (verb === "push") return { status: pushStatus, stdout: "", stderr: "" };
    if (verb === "ls-remote") return ok(`${remote}\trefs/heads/develop\n`);
    return ok();
  };
  return { sh, calls };
}

const run = (repo, over = {}) => {
  const said = [], written = {};
  const r = gate({ root: "/bench", sh: repo.sh, yieldTo: [], say: (l) => said.push(l), house: "/house", planFn: () => PLAN.map((s) => ({ ...s })), write: (f, t) => { written[f] = t; }, clock: (() => { let t = 0; return () => (t += 1000); })(), ...over });
  return { r, said, written };
};

test("RED the step order: fetch, then every planned step in plan order, verdict reads, then the land's re-read, push and remote read", () => {
  const repo = fakeRepo();
  const { r, said } = run(repo, { land: true });
  assert.equal(r.code, 0, said.join("\n"));
  assert.ok(r.landed);
  const order = repo.calls.filter((c) => /^(git (-c merge\.renames=false )?(fetch|merge|push|ls-remote)|pnpm|bash|npx)/.test(c));
  assert.deepEqual(order, [
    "git fetch -q origin develop",
    `git -c merge.renames=false merge --no-edit ${BASE}`,
    "pnpm build",
    "pnpm --filter @lararium/node exec tsx scripts/build-genesis-island.ts",
    "bash tools/witness-all.sh --fast",
    "npx vitest run tests/x.test.ts",
    "git fetch -q origin develop",
    "git push origin HEAD:develop",
    "git ls-remote origin refs/heads/develop",
  ]);
  assert.match(said.at(-1), /^FLOOR GATE LANDED aaaaaaaaa on develop \(was bbbbbbbbb\)$/);
});

test("RED a red step stops the push: no push runs, the door holds and exits 1", () => {
  const repo = fakeRepo({ red: ["vitest run tests/x.test.ts"] });
  const { r, said } = run(repo, { land: true });
  assert.equal(r.code, 1);
  assert.equal(r.landed, false);
  assert.ok(!repo.calls.some((c) => c.startsWith("git push")), "a red gate pushed");
  assert.match(said.at(-1), /^FLOOR GATE HOLDS: not landed, the gate refused \(touched-lares-cli \(exit 3\)\)$/);
});

test("RED a red build stops every later step (a stop step), and still no push", () => {
  const repo = fakeRepo({ red: ["build"] });
  const { r } = run(repo, { land: true });
  assert.equal(r.code, 1);
  assert.ok(!repo.calls.some((c) => c.startsWith("bash ") || c.startsWith("npx ") || c.startsWith("git push")));
});

test("a merge conflict keeps the first failure in the persisted verdict when the tree moves", () => {
  const repo = fakeRepo({ red: ["merge"], dirtyAfter: true, conflicts: "tools/x.mjs\n" });
  const { r } = run(repo, { land: true });
  assert.match(r.line, /merge-develop \(exit 1\)/);
  assert.match(r.verdict.line, /merge-develop \(exit 1\)/);
  assert.match(r.verdict.line, /tracked tree moved/);
  assert.deepEqual(r.verdict.steps.map((s) => s.name), ["merge-develop"]);
});

test("RED a moved develop refuses the land with the cure: rerun the door; nothing pushes", () => {
  const repo = fakeRepo({ developAfter: MOVED });
  const { r, said } = run(repo, { land: true });
  assert.equal(r.code, 1);
  assert.ok(!repo.calls.some((c) => c.startsWith("git push")));
  assert.match(said.at(-1), /develop moved from bbbbbbbbb to ddddddddd under the gate; pono: rerun the door/);
});

test("RED a failed push reads NOT LANDED and exit 1 (the night a pipe hid the push's exit)", () => {
  const { r, said } = run(fakeRepo({ pushStatus: 1 }), { land: true });
  assert.equal(r.code, 1);
  assert.equal(r.landed, false);
  assert.match(said.at(-1), /^FLOOR GATE NOT LANDED: git push origin HEAD:develop exited 1$/);
});

test("RED a push that reads 0 while origin's develop names another sha still reads NOT LANDED", () => {
  const { r, said } = run(fakeRepo({ remote: MOVED }), { land: true });
  assert.equal(r.code, 1);
  assert.match(said.at(-1), /NOT LANDED: the push read 0, yet origin's develop reads ddddddddd/);
});

test("CONTROL no land asked: a green gate holds, pushes nothing, exits 0", () => {
  const repo = fakeRepo();
  const { r, said } = run(repo);
  assert.equal(r.code, 0);
  assert.ok(!repo.calls.some((c) => c.startsWith("git push") || c.startsWith("git ls-remote")));
  assert.match(said.at(-1), /^FLOOR GATE HOLDS: green at aaaaaaaaa, not landed \(land=true lands\)$/);
});

test("RED the verdict file: the keeper's shape at <house>/cache/bench/<rev>.json, over the committed HEAD and its tree", () => {
  const { r, written } = run(fakeRepo());
  const file = verdictPath("/house", HEAD);
  assert.equal(file, `/house/cache/bench/${HEAD}.json`);
  assert.equal(r.file, file);
  const doc = JSON.parse(written[file]);
  assert.deepEqual(Object.keys(doc), ["kind", "v", "rev", "tree", "code", "line", "steps", "secs"]);
  assert.equal(doc.kind, VERDICT_KIND);
  assert.equal(doc.rev, HEAD);
  assert.equal(doc.tree, TREE);
  assert.equal(doc.code, 0);
  assert.match(doc.line, /^BENCH GATE GREEN/);
  assert.deepEqual(doc.steps.map((s) => s.name), PLAN.map((s) => s.name));
  assert.equal(written[file], JSON.stringify(doc), "the bytes JSON.stringify writes: the rite hashes them");
});

test("RED a step that moved the tracked tree voids the verdict and refuses the land", () => {
  const repo = fakeRepo({ dirtyAfter: true });
  const { r, written } = run(repo, { land: true });
  assert.equal(r.code, 1);
  const doc = JSON.parse(written[verdictPath("/house", HEAD)]);
  assert.equal(doc.code, 1);
  assert.match(doc.line, /tracked tree moved/);
  assert.ok(!repo.calls.some((c) => c.startsWith("git push")));
});

test("commit-build commits what the build wrote, and nothing where it wrote nothing", () => {
  const quiet = fakeRepo();
  run(quiet);
  assert.ok(!quiet.calls.some((c) => c.startsWith("git commit")));
  const busy = fakeRepo({ wrote: "packages/lararium-sensorium/fixtures/cli-verbs.json\n" });
  run(busy);
  assert.ok(busy.calls.includes("git add -u"));
  assert.ok(busy.calls.some((c) => c.startsWith("git commit -q -m lar:///floor.gate.commits/build-writes")));
});

test("parseArgs: the ref, the tier, whole by slug or dir, land; faults name themselves", () => {
  const pk = ["packages/lares-cli", "tests"];
  assert.deepEqual(parseArgs(["spirit/x"], pk), { ref: "spirit/x", tier: "small", whole: [], land: false, inside: false, holder: "door" });
  assert.deepEqual(parseArgs(["abc", "tier=whole", "whole=lares-cli,tests", "land=true"], pk), { ref: "abc", tier: "whole", whole: ["packages/lares-cli", "tests"], land: true, inside: false, holder: "door" });
  assert.equal(parseArgs(["abc", "holder=wave/abc-2"], pk).holder, "wave/abc-2");
  assert.throws(() => parseArgs(["abc", "holder="], pk), /holder= names/);
  assert.throws(() => parseArgs(["abc", "ticket=t1"], pk), /unknown key ticket=/); // the ticket ledger burned (nalu-landings L4)
  assert.throws(() => parseArgs([], pk), /name the ref/);
  assert.throws(() => parseArgs(["x", "tier=huge"], pk), /tier=huge/);
  assert.throws(() => parseArgs(["x", "whole=nope"], pk), /whole=nope/);
  assert.throws(() => parseArgs(["x", "land=yes"], pk), /land=yes/);
  assert.throws(() => parseArgs(["x", "y"], pk), /unknown argument y/);
});

test("floorCommand: the door enters `lares floor run` with its holder and the ref bench, never re-implementing the floor", () => {
  const words = floorCommand({ ref: "spirit/x", tier: "small", whole: ["tests"], land: true, holder: "wave/abc-2" }, { node: "node", self: "/f/door.mjs", lares: "/f/lares.mjs" });
  assert.deepEqual(words, ["/f/lares.mjs", "floor", "run", "holder=wave/abc-2", "ref=spirit/x", "--", "node", "/f/door.mjs", "--inside", "tier=small", "whole=tests", "land=true"]);
  assert.equal(floorCommand({ ref: "r", tier: "whole", whole: [], land: false, holder: "door" }, { node: "n", self: "/d", lares: "/l" })[3], "holder=door");
});

// GENESIS FOLLOWS THE SKINS (genesis-follows#1): a skin change the door lands without a bake reads red at the parity witness, so the
// door bakes after the plugin pack and commits the bake with every other build write; no hand re-bake, no declaration.
test("RED genesis-bake: the door bakes genesis after the plugin pack and before commit-build, stopping the gate when red", () => {
  const names = REGEN.map((s) => s.name);
  assert.ok(!names.includes("redeclare-unbaked"), "the declaration's re-stamp retired with the bake");
  const bake = REGEN.find((s) => s.name === "genesis-bake");
  assert.ok(bake, "the door carries the genesis bake");
  assert.equal(bake.stop, true);
  assert.deepEqual([bake.cmd, ...bake.args], ["pnpm", "--filter", "@lararium/node", "exec", "tsx", "scripts/build-genesis-island.ts"]);
  assert.ok(names.indexOf("genesis-bake") > names.indexOf("affordance-pack") && names.indexOf("genesis-bake") < names.indexOf("commit-build"), names.join(", "));
  const red = fakeRepo({ red: ["--filter @lararium/node exec tsx scripts/build-genesis-island.ts"] });
  const { r } = run(red, { land: true });
  assert.equal(r.code, 1);
  assert.ok(!red.calls.some((c) => c.startsWith("git commit") || c.startsWith("git push")), "a red bake commits and pushes nothing");
});

test("RED genesis-bake: the seed and CAS the bake wrote ride commit-build, the superseded blob's removal staged by add -u", () => {
  const repo = fakeRepo({ wrote: "genesis/seed.json\ngenesis/cas/" + "e".repeat(64) + "\n" });
  const { r, said } = run(repo);
  assert.equal(r.code, 0, said.join("\n"));
  assert.ok(repo.calls.includes("git add -u"));
  const commit = repo.calls.find((c) => c.startsWith("git commit -q -m lar:///floor.gate.commits/build-writes"));
  assert.ok(commit && commit.includes("genesis/seed.json") && commit.includes("genesis/cas/"), commit);
});

test("houseRoot: LARES_HOUSE from the environment, a relative one names none", () => {
  assert.equal(houseRoot({ LARES_HOUSE: "/h", HOME: "/nonexistent" }), "/h");
  assert.equal(houseRoot({ LARES_HOUSE: "rel/h", HOME: "/nonexistent" }), "");
  assert.equal(houseRoot({ HOME: "/nonexistent" }), "");
});

test("RED a merge conflicting only in build-written files takes develop's side, concludes, and the run continues", () => {
  const repo = fakeRepo({ conflicts: "packages/lararium-tw5/plugins/lares-lararium.json\ngenesis/seed.json\n" });
  const { r, said } = run(repo);
  assert.equal(r.code, 0);
  assert.ok(repo.calls.includes(`git checkout ${BASE} -- genesis`), "genesis takes develop's tree whole");
  assert.ok(repo.calls.includes("git add -A genesis"));
  assert.ok(repo.calls.includes("git checkout --theirs -- packages/lararium-tw5/plugins/lares-lararium.json"));
  assert.ok(!repo.calls.some((c) => c.startsWith("git checkout --theirs") && c.includes("genesis/")));
  assert.ok(repo.calls.some((c) => c.startsWith("git commit --no-edit")));
  assert.ok(said.some((l) => /^merge: generated conflicts resolved \(2\)/.test(l)));
  assert.ok(repo.calls.includes("pnpm build"), "the build step did not run after the resolved merge");
});

test("RED a mixed conflict refuses, naming the non-generated path, and takes no side", () => {
  const repo = fakeRepo({ conflicts: "genesis/seed.json\npackages/lares-cli/src/x.ts\n" });
  const { r, said } = run(repo);
  assert.equal(r.code, 1);
  assert.ok(said.some((l) => l.includes("packages/lares-cli/src/x.ts") && !l.includes("genesis/seed.json")));
  assert.ok(!repo.calls.some((c) => c.startsWith("git checkout --theirs")));
  assert.ok(!repo.calls.includes("pnpm build"));
});

// ── THE RERUN-ALONE RULE ─────────────────────────────────────────────────────────────────────────────────────────────────────

const TOOL_PLAN = [
  { name: "merge-develop", stop: true, check: "merge" },
  { name: "build", stop: true, cmd: "pnpm", args: ["build"], cwd: "." },
  { name: "witnesses-fast", cmd: "bash", args: ["tools/witness-all.sh", "--fast"], cwd: "." },
  { name: "tool-tests", cmd: "node", args: ["--test", "tools/lares-container.test.mjs", "tools/launch-codex.test.mjs"], cwd: "." },
];
/** The node spec reporter's tail over three ps1 shim cases that timed out under floor load. */
const SPEC_RED = [
  "✔ launch-codex reads its seat (2.1ms)",
  "✖ ps1 shim binds the house (30001.2ms)",
  "ℹ tests 40",
  "ℹ pass 37",
  "ℹ fail 3",
  "✖ failing tests:",
  "",
  "test at tools/lares-container.test.mjs:410:1",
  "✖ ps1 shim binds the house (30001.2ms)",
  "  'test timed out after 30000ms'",
  "",
  "test at tools/lares-container.test.mjs:430:1",
  "✖ ps1 shim names the workspace (30000.9ms)",
  "  'test timed out after 30000ms'",
  "",
  "test at tools/lares-container.test.mjs:452:1",
  "✖ ps1 shim refuses a hearth dir (a.k.a. [x]) (30000.4ms)",
  "  'test timed out after 30000ms'",
].join("\n");
const RERUN = "node --test --test-name-pattern=ps1 shim binds the house --test-name-pattern=ps1 shim names the workspace --test-name-pattern=ps1 shim refuses a hearth dir \\(a\\.k\\.a\\. \\[x\\]\\) tools/lares-container.test.mjs";
const runTools = (repo, over = {}) => run(repo, { planFn: () => TOOL_PLAN.map((s) => ({ ...s, ...(s.args ? { args: [...s.args] } : {}) })), ...over });

test("RED a test red that passes alone lands: only the failing cases rerun, once, and the verdict records reran-alone", () => {
  const repo = fakeRepo({ answer: (w, n) => {
    if (w === "node --test tools/lares-container.test.mjs tools/launch-codex.test.mjs") return { status: 1, stdout: SPEC_RED };
    if (w === RERUN) return { status: 0, stdout: "ℹ tests 3\nℹ pass 3\nℹ fail 0" };
  } });
  const { r, said, written } = runTools(repo, { land: true });
  assert.equal(r.code, 0, said.join("\n"));
  assert.ok(r.landed);
  assert.equal(repo.calls.filter((c) => c === RERUN).length, 1, "the failing cases rerun alone, exactly once");
  assert.equal(repo.calls.filter((c) => c.startsWith("node --test")).length, 2, "the whole step never reruns");
  const doc = JSON.parse(written[verdictPath("/house", HEAD)]);
  assert.equal(doc.code, 0);
  assert.equal(doc.steps.find((s) => s.name === "tool-tests").code, 0);
  assert.match(doc.line, /^BENCH GATE GREEN .* · reran-alone: tools\/lares-container\.test\.mjs$/);
  assert.match(said.at(-1), /^FLOOR GATE LANDED/);
});

test("RED a test red that fails alone refuses, naming its first assertion line; nothing pushes", () => {
  const repo = fakeRepo({ answer: (w) => {
    if (w === "node --test tools/lares-container.test.mjs tools/launch-codex.test.mjs") return { status: 1, stdout: SPEC_RED };
    if (w === RERUN) return { status: 1, stdout: "✖ ps1 shim binds the house (12.0ms)\n  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n  '/lar' !== '/home'\nℹ pass 2\nℹ fail 1" };
  } });
  const { r, said, written } = runTools(repo, { land: true });
  assert.equal(r.code, 1);
  assert.equal(r.landed, false);
  assert.ok(!repo.calls.some((c) => c.startsWith("git push")));
  assert.equal(repo.calls.filter((c) => c === RERUN).length, 1);
  assert.match(said.at(-1), /^FLOOR GATE HOLDS: not landed, the gate refused \(tool-tests \(exit 1\)\) · red alone: tool-tests: AssertionError \[ERR_ASSERTION\]: Expected values to be strictly equal:$/);
  assert.match(JSON.parse(written[verdictPath("/house", HEAD)]).line, /red alone: tool-tests: AssertionError/);
});

test("RED a build red never reruns: build runs once, and no later step runs", () => {
  const repo = fakeRepo({ answer: (w) => (w === "pnpm build" ? { status: 1, stdout: " FAIL  tests/x.test.ts > a\nAssertionError: nope" } : undefined) });
  const { r } = runTools(repo, { land: true });
  assert.equal(r.code, 1);
  assert.equal(repo.calls.filter((c) => c === "pnpm build").length, 1);
  assert.ok(!repo.calls.some((c) => c.startsWith("node --test") || c.startsWith("git push")));
});

test("RED a witness red never reruns, even when its log reads like a test's", () => {
  const repo = fakeRepo({ answer: (w) => (w === "bash tools/witness-all.sh --fast" ? { status: 1, stdout: SPEC_RED } : undefined) });
  const { r } = runTools(repo, { land: true });
  assert.equal(r.code, 1);
  assert.equal(repo.calls.filter((c) => c.startsWith("bash tools/witness-all.sh")).length, 1);
  assert.ok(!repo.calls.some((c) => c.includes("--test-name-pattern")));
});

test("RED a vitest red reruns only its FAIL files with the step's own flags; pytest reruns only its failing node ids", () => {
  const whole = { name: "whole-lares-cli", cmd: "npx", args: ["vitest", "run", "--passWithNoTests"], cwd: "packages/lares-cli" };
  const vlog = "\x1b[31m FAIL \x1b[39m tests/a.test.ts > suite > one\n FAIL  tests/a.test.ts > suite > two\n FAIL  |cli| tests/b.test.ts [ tests/b.test.ts ]\n ❯ tests/a.test.ts (4 tests | 2 failed)";
  assert.deepEqual(failingOf("vitest", vlog), ["tests/a.test.ts", "tests/b.test.ts"]);
  assert.deepEqual(rerunSpawns("vitest", whole, ["tests/a.test.ts"])[0].args, ["vitest", "run", "--passWithNoTests", "tests/a.test.ts"]);
  const touched = { name: "touched-lares-cli", cmd: "npx", args: ["vitest", "run", "tests/a.test.ts", "tests/c.test.ts"], cwd: "packages/lares-cli" };
  assert.deepEqual(rerunSpawns("vitest", touched, ["tests/a.test.ts"])[0].args, ["vitest", "run", "tests/a.test.ts"]);
  const py = { name: "pytest", cmd: "python3", args: ["-m", "pytest", "-q", "s/test_a.py", "s/test_b.py"], cwd: "." };
  const plog = "F.\n=== short test summary info ===\nFAILED s/test_a.py::test_one - AssertionError: assert 1 == 2\nERROR s/test_b.py::test_two\n1 failed, 1 error";
  assert.deepEqual(failingOf("pytest", plog), ["s/test_a.py::test_one", "s/test_b.py::test_two"]);
  assert.deepEqual(rerunSpawns("pytest", py, ["s/test_a.py::test_one"])[0].args, ["-m", "pytest", "-q", "s/test_a.py::test_one"]);
  assert.equal(assertionOf("s/test_a.py:3: in test_one\nE       assert 1 == 2\nE        +  where"), "E       assert 1 == 2");
});

test("node --test: spec and TAP logs both name file and cases; a whole-file failure reruns the file unpatterned", () => {
  assert.deepEqual(failingOf("node", SPEC_RED), [{ file: "tools/lares-container.test.mjs", names: ["ps1 shim binds the house", "ps1 shim names the workspace", "ps1 shim refuses a hearth dir (a.k.a. [x])"] }]);
  const tap = "TAP version 13\nnot ok 3 - ps1 shim \\# one\n  ---\n  duration_ms: 30000\n  location: '/bench/tools/lares-container.test.mjs:410:1'\n  failureType: 'testTimeoutFailure'\n  ...\nok 4 - fine\n  ---\n  location: '/bench/tools/lares-container.test.mjs:500:1'\n  ...";
  assert.deepEqual(failingOf("node", tap, "/bench"), [{ file: "tools/lares-container.test.mjs", names: ["ps1 shim # one"] }]);
  const crash = "✖ failing tests:\n\ntest at tools/x.test.mjs:1:1\n✖ tools/x.test.mjs (40.1ms)\n  'test failed'";
  const step = { name: "tool-tests", cmd: "node", args: ["--test", "tools/x.test.mjs"], cwd: "." };
  assert.deepEqual(rerunSpawns("node", step, failingOf("node", crash)).map((s) => s.args), [["--test", "tools/x.test.mjs"]]);
});

test("a rerun whose name pattern matched no test stands red (no silent zero), and a red log naming nothing stands as read", () => {
  const zero = fakeRepo({ answer: (w) => {
    if (w === "node --test tools/lares-container.test.mjs tools/launch-codex.test.mjs") return { status: 1, stdout: SPEC_RED };
    if (w === RERUN) return { status: 0, stdout: "ℹ tests 0\nℹ pass 0\nℹ fail 0" };
  } });
  const a = runTools(zero, { land: true });
  assert.equal(a.r.code, 1);
  assert.match(a.said.at(-1), /red alone: tool-tests: the rerun ran no test/);
  const mute = fakeRepo({ answer: (w) => (w.startsWith("node --test") ? { status: 1, stdout: "Segmentation fault" } : undefined) });
  const b = runTools(mute, { land: true });
  assert.equal(b.r.code, 1);
  assert.equal(mute.calls.filter((c) => c.startsWith("node --test")).length, 1);
});

test("rerunKind: the plan's test steps rerun; build, typecheck, re-bake, witnesses and checks never do", () => {
  assert.equal(rerunKind({ name: "touched-lares-cli", cmd: "npx", args: ["vitest", "run", "x.test.ts"] }), "vitest");
  assert.equal(rerunKind({ name: "whole-lararium-node", cmd: "npx", args: ["vitest", "run"] }), "vitest");
  assert.equal(rerunKind({ name: "tool-tests", cmd: "node", args: ["--test", "tools/a.test.mjs"] }), "node");
  assert.equal(rerunKind({ name: "pytest", cmd: "python3", args: ["-m", "pytest", "-q"] }), "pytest");
  for (const s of [{ name: "build", cmd: "pnpm", args: ["build"] }, { name: "witnesses-fast", cmd: "bash", args: ["tools/witness-all.sh", "--fast"] }, { name: "affordance-pack", cmd: "npx", args: ["tsx", "x.ts"] }, { name: "carrier-pins", cmd: "node", args: ["tools/rite-walk.mjs", "--bind"] }, { name: "commit-build", check: "commit" }]) assert.equal(rerunKind(s), "", s.name);
});

test("a failed merge keeps its name in the verdict even when conflicts dirty the tree", () => {
  const repo = fakeRepo({ conflicts: "packages/lares-cli/src/x.ts\n", dirtyAfter: true });
  const { r, written } = run(repo);
  const doc = JSON.parse(written[verdictPath("/house", HEAD)]);
  assert.match(doc.line, /merge-develop \(exit 1\)/);
  assert.match(doc.line, /tracked tree moved/);
  assert.equal(r.code, 1);
});

test("generated attributes route real conflicts through the configured driver; source conflicts remain", () => {
  const dir = mkdtempSync(join(tmpdir(), "generated-merge-"));
  const git = (...args) => execFileSync("git", args, { cwd: dir, stdio: "pipe" });
  try {
    git("init", "-q"); git("config", "user.name", "test"); git("config", "user.email", "test@example.test");
    git("config", "merge.generated.driver", "true");
    writeFileSync(join(dir, ".gitattributes"), readFileSync(new URL("../.gitattributes", import.meta.url)));
    const path = "packages/lararium-tw5/affordance-pack.json";
    mkdirSync(join(dir, "packages/lararium-tw5"), { recursive: true });
    writeFileSync(join(dir, path), "base\n"); writeFileSync(join(dir, "source.txt"), "base\n");
    git("add", "."); git("commit", "-qm", "base"); git("checkout", "-qb", "other");
    writeFileSync(join(dir, path), "other\n"); writeFileSync(join(dir, "source.txt"), "other\n");
    git("commit", "-qam", "other"); git("checkout", "-q", "-");
    writeFileSync(join(dir, path), "ours\n"); writeFileSync(join(dir, "source.txt"), "ours\n"); git("commit", "-qam", "ours");
    assert.throws(() => git("merge", "other"));
    assert.equal(readFileSync(join(dir, path), "utf8"), "ours\n");
    assert.equal(git("diff", "--name-only", "--diff-filter=U").toString().trim(), "source.txt");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("RED LAW 4: the census reports each owed seam row and never refuses; the landing carries the count", () => {
  const rows = ["CENSUS 2", "UNMAPPED packages/x/new.ts", "UNDECLARED vessel/y"];
  const steps = [PLAN[0], PLAN[1], { name: "census", check: "census" }, PLAN[3]];
  const repo = fakeRepo();
  const { r, said } = run(repo, { land: true, planFn: () => steps, censusFn: () => ({ clean: false, rows, why: "" }) });
  assert.equal(r.code, 0, said.join("\n"));
  assert.ok(r.landed);
  assert.ok(said.some((l) => l.includes("UNMAPPED packages/x/new.ts")), "each owed row is said aloud");
  assert.match(r.line, /seams owed: 2/);
});

test("RED LAW 4: a census that cannot run reports its reason and still passes; a clean census says nothing owed", () => {
  const steps = [PLAN[0], { name: "census", check: "census" }, PLAN[3]];
  const dark = run(fakeRepo(), { planFn: () => steps, censusFn: () => ({ clean: false, rows: [], why: "the fold stands dark" }) });
  assert.equal(dark.r.code, 0);
  assert.ok(dark.said.some((l) => l.includes("the fold stands dark")));
  const clean = run(fakeRepo(), { planFn: () => steps, censusFn: () => ({ clean: true, rows: ["CENSUS 0"], why: "" }) });
  assert.equal(clean.r.code, 0);
  assert.ok(!/seams owed/.test(clean.r.line));
});

test("RED the checkout re-seats after build and before build-writes commit; a refusal stops the gate", () => {
  const steps = [PLAN[0], PLAN[1], { name: "repo-tend", stop: true, check: "repo-tend" }, PLAN[3], PLAN[4]];
  const repo = fakeRepo({ answer: (words) => words.includes(" repo tend ") ? { status: 3 } : null });
  const { r } = run(repo, { land: true, planFn: () => steps });
  assert.equal(r.code, 1);
  assert.match(r.line, /repo-tend \(exit 3\)/);
  assert.ok(repo.calls.some((c) => c.includes(" repo tend root=/bench")));
  assert.ok(!repo.calls.some((c) => c.startsWith("bash ") || c.startsWith("git push")));
});

test("checkout re-seat uses the built head's CLI and precedes the commit and witness", () => {
  const steps = [PLAN[0], PLAN[1], { name: "repo-tend", stop: true, check: "repo-tend" }, PLAN[3], PLAN[4]];
  const repo = fakeRepo({ wrote: "CLAUDE.md\n" });
  const { r } = run(repo, { planFn: () => steps });
  assert.equal(r.code, 0);
  const tend = repo.calls.findIndex((c) => c.includes("/bench/packages/lares-cli/bin/lares.mjs repo tend root=/bench"));
  const commit = repo.calls.findIndex((c) => c.startsWith("git commit -q -m"));
  const witness = repo.calls.findIndex((c) => c.startsWith("bash tools/witness-all"));
  assert.ok(tend > repo.calls.indexOf("pnpm build") && tend < commit && commit < witness);
});

test("RED wrote gauge: with the meter on each step spawn rides /usr/bin/time and its output blocks print per step; CONTROL: meter off spawns bare", () => {
  const repo = fakeRepo();
  const timed = (cmd, args, o) => {
    if (cmd !== "/usr/bin/time") return repo.sh(cmd, args, o);
    writeFileSync(args[args.indexOf("-o") + 1], "4096\n");
    return repo.sh(args[4], args.slice(5), o);
  };
  const on = run({ sh: timed }, { meter: true, sh: timed });
  assert.match(on.said.join("\n"), /── build: ok \([\d.]+ s, wrote=2\.0M\) ──/);
  assert.match(on.said.join("\n"), /BENCH GATE GREEN .*wrote=\d+\.\dM/);
  const off = run(repo);
  assert.ok(!/wrote=/.test(off.said.join("\n")));
});

test("RED tmpfs scratch: a tmpfs step runs with TMPDIR under /dev/shm and the directory goes after it; CONTROL: memScratch off leaves TMPDIR alone", () => {
  const seen = [];
  const repo = fakeRepo();
  const sh = (cmd, args, o) => { if (cmd === "node") seen.push(o.env.TMPDIR ?? ""); return repo.sh(cmd, args, o); };
  const plan1 = [{ name: "tool-tests", tmpfs: true, cmd: "node", args: ["--test", "tools/a.test.mjs"], cwd: "." }];
  // The memory root rides injected: a wall whose /dev/shm lies small or absent leaves the host's own answer null, and the step's law stays the same.
  const shm = mkdtempSync(join(tmpdir(), "door-shm-"));
  const tmpfsFn = (name) => tmpfsScratch(name, { shm, free: () => 2 ** 40 });
  run({ sh }, { sh, planFn: () => plan1.map((s) => ({ ...s })), memScratch: true, tmpfsFn });
  assert.ok(seen[0].startsWith(join(shm, "gate-tool-tests-")), `TMPDIR rides the memory root: ${seen[0]}`);
  assert.equal(existsSync(seen[0]), false, "the scratch goes after the step");
  seen.length = 0;
  run({ sh }, { sh, planFn: () => plan1.map((s) => ({ ...s })) });
  assert.equal(seen[0], process.env.TMPDIR ?? "", "the step keeps the TMPDIR the gate itself runs under");
  rmSync(shm, { recursive: true, force: true });
});

test("RED the bench yields: yieldPrefix names nice and ionice where present, leaves the absent one out, and plain where neither stands", () => {
  assert.deepEqual(yieldPrefix(() => true), ["nice", "-n", "10", "ionice", "-c3"]);
  assert.deepEqual(yieldPrefix((n) => n === "nice"), ["nice", "-n", "10"]);
  assert.deepEqual(yieldPrefix((n) => n === "ionice"), ["ionice", "-c3"]);
  assert.deepEqual(yieldPrefix(() => false), []);
});

test("RED every step launch leads with the yield prefix; git reads stay plain; CONTROL: an empty prefix runs plain", () => {
  const repo = fakeRepo();
  const plan1 = [{ name: "tool-tests", cmd: "node", args: ["--test", "tools/a.test.mjs"], cwd: "." }];
  run(repo, { yieldTo: yieldPrefix(() => true), planFn: () => plan1.map((s) => ({ ...s })) });
  assert.ok(repo.calls.includes("nice -n 10 ionice -c3 node --test tools/a.test.mjs"), repo.calls.join("\n"));
  assert.ok(repo.calls.every((c) => !/^nice .* git /.test(c)), "git reads never ride the prefix");
  const plain = fakeRepo();
  run(plain, { yieldTo: [], planFn: () => plan1.map((s) => ({ ...s })) });
  assert.ok(plain.calls.includes("node --test tools/a.test.mjs"));
});
