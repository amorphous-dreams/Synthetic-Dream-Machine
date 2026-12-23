// Talos's first cut over real git: an origin, the forge's bare mirror, an arm's pushed branch. The build and the suites ride ports.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { land, gatesOf, petOf, streamOf, verdictLine, talosWalk, forgeHands, HOST_SEAT, ciGateOf, ciRead, ciSweepRead, crestReadings, readCovered, seatAskOf, seatLands, SEAT_ACT, SEAT_CURE, CI_AFTER, CI_GATE, mergeMessage, bakeLanding, BAKE_MESSAGE, rewakeFieldsOf, benchReadies, benchRecordOf, BENCH_CUT_REF, memSealDriverOf, weighNetwork, failureSignature, redCrestOf, clearCoveredSweeps } from "./talos-land.mjs";
import { distModule } from "./corpus-read.mjs";
import { askOf } from "./forge-launch.mjs";
import { NODE_FORGE, benchTitleOf, repoNameOf, seatWordOf, trunkFactTitle } from "../packages/lararium-mesh/src/config-defaults.ts";

/** The tree this suite runs from, built: the shore a walk merges memes with. */
const SHORE = resolve(dirname(fileURLToPath(import.meta.url)), "..");

// The seat the current world's mirror clones: each crest names it, as the talos pass writes it off the run fact.
let seatNow = null;
const TRUNK_FACT_NOW = () => trunkFactTitle(seatNow);

const g = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8", env: { ...process.env, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" } }).trim();

async function world(trunk = "develop") {
  const root = await mkdtemp(join(tmpdir(), "talos-"));
  const origin = join(root, "origin.git"), work = join(root, "work"), mirror = join(root, "mirror.git"), benches = join(root, "benches");
  await mkdir(benches);
  g(root, "init", "--bare", "-b", trunk, origin);
  seatNow = { forge: NODE_FORGE, repo: repoNameOf(origin) };
  g(root, "clone", origin, work);
  g(work, "checkout", "-b", trunk);
  await mkdir(join(work, "packages/alpha/src"), { recursive: true });
  await writeFile(join(work, "packages/alpha/src/a.ts"), "export const a = 1;\n");
  await writeFile(join(work, "README"), "one\n");
  g(work, "add", "-A"); g(work, "commit", "-m", "base"); g(work, "push", "origin", trunk);
  g(root, "init", "--bare", mirror); g(mirror, "remote", "add", "origin", origin);
  // The forge's mirror carries the forge's committer; a runner with no git identity of its own (CI) would refuse the pick.
  g(mirror, "config", "user.name", "talos"); g(mirror, "config", "user.email", "talos@forge");
  const arm = async (branch, files, message = "work") => {
    g(work, "checkout", "-B", branch, `origin/${trunk}`);
    for (const [path, text] of Object.entries(files)) { await mkdir(join(work, path, ".."), { recursive: true }); await writeFile(join(work, path), text); }
    g(work, "add", "-A"); g(work, "commit", "-m", message); g(work, "push", "-f", "origin", branch);
    return g(work, "rev-parse", "HEAD");
  };
  const fetch = () => g(mirror, "fetch", "--prune", "origin", "+refs/heads/*:refs/remotes/origin/*");
  return { root, origin, work, mirror, benches, arm, fetch };
}

function hands(w, { red = null, ci = null, era = "alpha", trunk = "develop", seats = [] } = {}) {
  const real = forgeHands({ mirror: w.mirror, benches: w.benches, provision: async () => {}, refresh: async () => w.fetch(), claim: () => {}, release: () => {} });
  const puts = [], appends = [], ran = [], baked = [], rewoke = [];
  return {
    ...real, puts, appends, ran, baked, rewoke, ci, sweepCi: ci, crests: null, notify: null,
    // The real era reads the forge wiki through the door; a test landing names its own.
    era: () => era,
    // The real trunk reads the forge wiki's entry for the seat it is handed; a test landing names its own and keeps each seat.
    trunk: (at) => { seats.push(at); return trunk; },
    // The real set-aside read asks the forge wiki; a test landing sets nothing aside unless it says so.
    aside: async () => null,
    // The real bake runs pnpm and the parity witness in the bench; a test landing records it.
    bake: async (bench) => { baked.push(bench); },
    rewake: async (stream, sha, why) => { rewoke.push({ stream, sha, why }); },
    put: async (title, fields) => { puts.push({ title, fields }); },
    append: async (title, text) => { appends.push({ title, text }); },
    run: async (cmd, args, opts) => { ran.push([cmd, ...args].join(" ")); if (red && [cmd, ...args].join(" ").includes(red)) throw Object.assign(new Error("red"), { stderr: "1 failed" }); },
    scratch: async () => w.root,
    now: () => new Date("2026-12-15T06:30:00Z"),
  };
}
/** A crest the talos pass would write, as the forge's open-ask read hands it to the walk: the heads in order. */
const ask = (...abouts) => ({ title: "lar:///ha.ka.ba/shrine/sprite/talos/crest-0123456789abcdef", asked: "x", kind: "land", ask: {
  heads: abouts.flatMap((about) => { const m = /^(\S+)@([0-9a-f]{7,40})$/.exec(about); return m ? [{ branch: m[1], sha: m[2] }] : []; }), target: "develop", forge: seatNow.forge, repo: seatNow.repo } });

test("a crest msg reads off its record's tag, its heads off caused-by in order; a stream asking om reads as a launch", () => {
  const crest = { title: "t", breath: "ask", asked: "m", tags: "crest", subscribable: "land", "caused-by": "bench/p/a.b.c@abc1234 bench/q/d.e.f@def5678 nonsense", target: "develop", forge: "node", repo: "r" };
  assert.deepEqual(askOf(crest), { title: "t", asked: "m", kind: "land", ask: { heads: [{ branch: "bench/p/a.b.c", sha: "abc1234" }, { branch: "bench/q/d.e.f", sha: "def5678" }], target: "develop", forge: "node", repo: "r" } });
  assert.equal(askOf({ ...crest, breath: "landed" }), null);
  assert.equal(askOf({ ...crest, subscribable: "raise" }), null, "a crest asking another subscribable asks no land");
  assert.equal(askOf({ ...crest, subscribable: "sweep", "caused-by": "develop@abc1234" }).ask.sweep, true, "the whole-tier sweep asks the same hand, marked");
  assert.equal(askOf({ title: "t", breath: "ask", tags: "land", about: "bench/p/a.b.c@abc1234" }), null, "the burned land ask reads nothing");
  assert.equal(askOf({ title: "lar:///ha.ka.ba/shrine/spirit/p/a.b.c", breath: "ask", subscribable: "om", place: "forge-node" }).kind, "launch");
  assert.equal(askOf({ title: "t", breath: "ask", tags: "wake", place: "forge-node", cap: "c", prompt: "p", cwd: "/" }), null, "the burned wake record asks nothing");
});

test("gates follow the paths: touched packages run their suites, witnesses always, tools/ owes a host gate", () => {
  assert.deepEqual(gatesOf(["packages/b/x.ts", "packages/a/y.ts", "packages/a/z.ts", "bags/m.mem"]).packages, ["a", "b"]);
  assert.deepEqual(gatesOf(["bags/m.mem"]).host, []);
  assert.deepEqual(gatesOf(["tools/x.mjs"]).host, ["tools/*.test.mjs"]);
  assert.equal(petOf("bench/p/a.b.c"), "p");
  assert.equal(petOf("spirit/p"), null);
  assert.equal(streamOf("bench/p/a.b.c"), "lar:///ha.ka.ba/shrine/spirit/p/a.b.c");
  assert.equal(streamOf("bench/p/a/b"), null);
  assert.equal(streamOf("spirit/p"), null);
});

test("THE TRUNK READS EACH REPO'S ENTRY: a crest naming no target lands on the trunk its own (forge, repo) names, and one naming its target lands there", async () => {
  const w = await world("main");
  try {
    const sha = await w.arm("bench/uluwehi/trunk.reads.main", { "packages/alpha/src/a.ts": "export const a = 3;\n" });
    const bare = ask(`bench/uluwehi/trunk.reads.main@${sha}`);
    const seats = [];
    const h = hands(w, { trunk: "main", seats });
    const v = await land({ ...bare, ask: { ...bare.ask, target: null } }, h);
    assert.equal(v.outcome, "landed");
    assert.deepEqual(seats, [{ forge: NODE_FORGE, repo: repoNameOf(w.origin) }], "the hand asks the trunk of the seat the crest names");
    assert.equal(g(w.origin, "rev-parse", "main^2"), sha, "the head merges onto the trunk the config names");
    assert.equal(g(w.origin, "log", "-1", "--format=%s", "main"), mergeMessage("bench/uluwehi/trunk.reads.main", "main"));
    assert.deepEqual(h.puts.find((p) => p.title === TRUNK_FACT_NOW())?.fields, { head: v.landed, branch: "main", ...seatNow, place: "forge-node" });
    assert.match(h.appends[0].text, / on main as [0-9a-f]+/);
    const again = await w.arm("bench/kai/trunk.rides.the-crest", { "README": "two\n" });
    const named = ask(`bench/kai/trunk.rides.the-crest@${again}`);
    const unasked = [];
    const v2 = await land({ ...named, ask: { ...named.ask, target: "main" } }, hands(w, { trunk: "develop", seats: unasked }));
    assert.equal(v2.outcome, "landed", "the crest's own target outranks the repo's entry");
    assert.deepEqual(unasked, [], "a crest naming its target reads no entry");
    assert.equal(g(w.origin, "rev-parse", "main^2"), again);
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("RED a crest naming no seat lands nothing and says so; a second repo's landing lays the trunk fact its own seat keys", async () => {
  const w = await world();
  try {
    const sha = await w.arm("bench/lua/lua.reads.tw5", { "README": "tw5\n" });
    const seatless = ask(`bench/lua/lua.reads.tw5@${sha}`);
    const h0 = hands(w);
    const refused = await land({ ...seatless, ask: { ...seatless.ask, forge: null, repo: null } }, h0);
    assert.equal(refused.outcome, "refused");
    assert.match(refused.why, /names no forge and repo/);
    assert.equal(g(w.origin, "rev-parse", "develop"), g(w.work, "rev-parse", "origin/develop"), "nothing reached the trunk");
    const h = hands(w);
    const v = await land(ask(`bench/lua/lua.reads.tw5@${sha}`), h);
    assert.equal(v.outcome, "landed");
    const facts = h.puts.filter((p) => p.title.startsWith("$:/state/lares/vulcan/trunk/"));
    assert.deepEqual(facts.map((p) => p.title), [trunkFactTitle(seatNow)], "the landing lays only its own seat's fact, never the house's");
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("a green head lands on the trunk, and the verdict lands on the record and in the asking arm's own stream", async () => {
  const w = await world();
  try {
    const sha = await w.arm("bench/uluwehi/fold.sends.a-double", { "packages/alpha/src/a.ts": "export const a = 2;\n" }, "fold");
    const h = hands(w);
    const v = await land(ask(`bench/uluwehi/fold.sends.a-double@${sha}`), h);
    assert.equal(v.outcome, "landed");
    assert.equal(g(w.origin, "log", "-1", "--format=%s", "develop"), mergeMessage("bench/uluwehi/fold.sends.a-double", "develop"), "the head merges, as the familiar's hand merged each bench");
    assert.equal(g(w.origin, "rev-parse", "develop^2"), sha, "the arm's own head stands as the merge's second parent");
    assert.deepEqual(h.puts[0].fields, { breath: "landed", landed: v.landed });
    // THE TRUNK MOVED (vulcan #/raise): the landing lays Vulcan's trunk fact at the landed head, so kilo's pass proposes the raise.
    assert.deepEqual(h.puts.find((p) => p.title === TRUNK_FACT_NOW())?.fields, { head: v.landed, branch: "develop", ...seatNow, place: "forge-node" });
    assert.equal(h.appends[0].title, "lar:///ha.ka.ba/shrine/spirit/uluwehi/fold.sends.a-double", "the verdict lands in the arm's own stream tiddler, never a side stream or the #/streams view");
    assert.match(h.appends[0].text, /\[06:30\] Talos: landed bench\/uluwehi\/fold\.sends\.a-double@[0-9a-f]+ on develop as [0-9a-f]+ \(gates: alpha suite, witnesses\)/);
    assert.ok(h.ran.includes("npx vitest run") && h.ran.includes("bash tools/witness-all.sh --except-apart"));
    assert.equal(g(w.mirror, "worktree", "list").split("\n").length, 1, "the land bench leaves");
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("a red suite refuses: nothing reaches the trunk, and the verdict names the suite", async () => {
  const w = await world();
  try {
    const before = g(w.origin, "rev-parse", "develop");
    const sha = await w.arm("bench/p/x.y.z", { "packages/alpha/src/a.ts": "export const a = 3;\n" });
    const h = hands(w, { red: "vitest" });
    const v = await land(ask(`bench/p/x.y.z@${sha}`), h);
    assert.equal(v.outcome, "refused");
    assert.equal(g(w.origin, "rev-parse", "develop"), before);
    assert.match(h.appends[0].text, /Talos: refused .*the alpha suite reads red/);
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("a change under tools/ holds for the host seat instead of landing on a skipped gate", async () => {
  const w = await world();
  try {
    const before = g(w.origin, "rev-parse", "develop");
    const sha = await w.arm("bench/p/t.o.ol", { "tools/x.mjs": "1\n" });
    const h = hands(w);
    const v = await land(ask(`bench/p/t.o.ol@${sha}`), h);
    assert.equal(v.outcome, "held");
    assert.equal(g(w.origin, "rev-parse", "develop"), before);
    assert.match(h.appends[0].text, /held .*tools\/\*\.test\.mjs owed to the host/);
    assert.deepEqual(h.puts.filter((p) => p.title !== SEAT_ACT).map((p) => [p.fields.breath, p.fields.gate, p.fields.seat]), [["held", "tools/*.test.mjs", HOST_SEAT]], "the crest names the gate and the seat it awaits");
    assert.deepEqual(h.puts.filter((p) => p.title === SEAT_ACT).map((p) => [p.fields.kind, p.fields.gate, p.fields.state]), [["hand-act", "tools/*.test.mjs", "asked"]], "the hold names the seat's hand act");
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("a held crest of many holds every head, a verdict line in each arm's own stream", async () => {
  const w = await world();
  try {
    const a = await w.arm("bench/ahi/a.tools", { "tools/a.mjs": "1\n" });
    const b = await w.arm("bench/kai/b.pkg", { "packages/beta/src/b.ts": "export const b = 2;\n" });
    const h = hands(w);
    const v = await land(ask(`bench/ahi/a.tools@${a}`, `bench/kai/b.pkg@${b}`), h);
    assert.equal(v.outcome, "held");
    assert.deepEqual(h.appends.map((x) => x.title), ["lar:///ha.ka.ba/shrine/spirit/ahi/a.tools", "lar:///ha.ka.ba/shrine/spirit/kai/b.pkg"]);
    for (const x of h.appends) assert.match(x.text, /Talos: held /);
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("a pick that conflicts with the trunk refuses and names the file", async () => {
  const w = await world();
  try {
    const sha = await w.arm("bench/p/c.o.n", { README: "arm\n" });
    g(w.work, "checkout", "develop"); await writeFile(join(w.work, "README"), "trunk\n"); g(w.work, "commit", "-am", "trunk moves"); g(w.work, "push", "origin", "develop");
    const h = hands(w);
    const v = await land(ask(`bench/p/c.o.n@${sha}`), h);
    assert.equal(v.outcome, "refused");
    assert.match(v.why, /conflicts in README/);
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("a head the trunk already contains answers landed as contained, never refused; a malformed ask refuses by name", async () => {
  const w = await world();
  try {
    const sha = await w.arm("bench/p/n.o.ne", { "packages/alpha/src/a.ts": "export const a = 9;\n" }, "held by develop");
    g(w.work, "checkout", "develop"); g(w.work, "merge", "--ff-only", sha); g(w.work, "push", "origin", "develop");
    const before = g(w.origin, "rev-parse", "develop");
    const h = hands(w);
    const v = await land(ask(`bench/p/n.o.ne@${sha}`), h);
    assert.equal(v.outcome, "landed", "crest-fc3a45383dc798db read refused here: a head develop held");
    assert.equal(g(w.origin, "rev-parse", "develop"), before, "a contained crest pushes nothing");
    assert.ok(!h.puts.some((p) => p.title === TRUNK_FACT_NOW()), "a contained crest moved no trunk, so it lays no trunk fact");
    assert.deepEqual(h.puts[0].fields, { breath: "landed", landed: before.slice(0, 10), contained: "yes", why: `contained: every commit of bench/p/n.o.ne@${sha} already stands on develop@${before.slice(0, 10)}` });
    assert.match(h.appends[0].text, /Talos: landed bench\/p\/n\.o\.ne@[0-9a-f]+: contained, develop@[0-9a-f]{10} already holds its every commit\./);
    assert.deepEqual(h.ran, [], "no gate runs for a contained crest");
    assert.match((await land(ask("nonsense"), h)).why, /crest-malformed/);
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("a crest of two heads picks both in order and lands them as one push, a verdict line in each arm's shrine", async () => {
  const w = await world();
  try {
    const a = await w.arm("bench/ahi/a.lands.first", { "packages/alpha/src/a.ts": "export const a = 4;\n" }, "first");
    const b = await w.arm("bench/kai/b.lands.second", { "packages/beta/src/b.ts": "export const b = 1;\n" }, "second");
    const h = hands(w);
    const v = await land(ask(`bench/ahi/a.lands.first@${a}`, `bench/kai/b.lands.second@${b}`), h);
    assert.equal(v.outcome, "landed");
    assert.deepEqual(g(w.origin, "log", "--first-parent", "-2", "--format=%s", "develop").split("\n"), [mergeMessage("bench/kai/b.lands.second", "develop"), mergeMessage("bench/ahi/a.lands.first", "develop")]);
    assert.deepEqual(h.puts.filter((p) => p.title !== TRUNK_FACT_NOW()).map((p) => p.fields), [{ breath: "landed", landed: v.landed }], "one answer, on the crest's own record");
    assert.deepEqual(h.puts.filter((p) => p.title === TRUNK_FACT_NOW()).map((p) => p.fields.head), [v.landed], "one trunk fact, at the one push's head");
    assert.deepEqual(h.appends.map((x) => x.title), ["lar:///ha.ka.ba/shrine/spirit/ahi/a.lands.first", "lar:///ha.ka.ba/shrine/spirit/kai/b.lands.second"]);
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("RED a head set aside while its crest builds never reaches the trunk; a set-aside naming another sha stops nothing", async () => {
  const w = await world();
  try {
    const a = await w.arm("bench/ahi/a.stays.out", { "packages/alpha/src/a.ts": "export const a = 6;\n" });
    const b = await w.arm("bench/kai/b.goes.on", { "packages/beta/src/b.ts": "export const b = 2;\n" });
    const before = g(w.origin, "rev-parse", "develop");
    let record = null;
    const h = hands(w, { ci: async () => ({ state: "green" }) });
    h.aside = async (at, branch) => (branch === "bench/ahi/a.stays.out" ? record : null);
    h.bake = async () => { record = { state: "kapae", head: a, by: "kai", why: "a fault met late" }; };
    const v = await land(ask(`bench/ahi/a.stays.out@${a}`, `bench/kai/b.goes.on@${b}`), h);
    assert.equal(v.outcome, "refused");
    assert.match(v.why, /drops bench\/ahi\/a\.stays\.out@[0-9a-f]+, set aside by kai: a fault met late/);
    assert.equal(v.red, undefined, "no culprit: the rest crest again");
    assert.equal(g(w.origin, "rev-parse", "develop"), before);
    h.bake = async () => { record = { state: "kapae", head: "0".repeat(40), by: "kai", why: "an older head" }; };
    assert.equal((await land(ask(`bench/ahi/a.stays.out@${a}`), h)).outcome, "landed");
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("a crest whose second head conflicts names that head red, so the gates bounce it alone; a red crest of many speaks to no arm", async () => {
  const w = await world();
  try {
    const a = await w.arm("bench/ahi/a.ok", { "packages/alpha/src/a.ts": "export const a = 5;\n" });
    const b = await w.arm("bench/kai/b.clash", { README: "arm\n" });
    g(w.work, "checkout", "develop"); await writeFile(join(w.work, "README"), "trunk\n"); g(w.work, "commit", "-am", "trunk moves"); g(w.work, "push", "origin", "develop");
    const h = hands(w);
    const v = await land(ask(`bench/ahi/a.ok@${a}`, `bench/kai/b.clash@${b}`), h);
    assert.equal(v.outcome, "refused");
    assert.equal(h.puts[0].fields.red, "bench/kai/b.clash");
    assert.equal(h.appends.length, 0);
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("a sweep reads again while CI's run still runs, paced apart, then answers; it never waits in the landing queue", async () => {
  const w = await world();
  try {
    const trunk = g(w.origin, "rev-parse", "develop");
    const sweep = { title: "lar:///ha.ka.ba/shrine/sprite/talos/crest-feedfacefeedface", asked: "x", kind: "land", ask: { heads: [{ branch: "develop", sha: trunk }], target: "develop", forge: NODE_FORGE, repo: "r", sweep: true } };
    const h = hands(w, { ci: async () => ({ state: "green", why: "run 3" }) });
    assert.equal((await land(sweep, h)).outcome, "landed");
    const still = hands(w, { ci: async () => ({ state: "unread", why: "run 3 in_progress" }) });
    const asked = await land(sweep, still);
    assert.equal(asked.outcome, "ask", "a run still going asks again, its pass one read");
    assert.equal(asked.retryAfterMs, 240000, "the next read stands four minutes on (the house poll law)");
    const limited = hands(w, { ci: async () => ({ state: "rate-limited", why: "HTTP 429; allowance resets at 2026-12-20T16:00:00Z" }) });
    assert.equal((await land(sweep, limited)).outcome, "ask");
    assert.equal(limited.puts.length, 0, "a refused read leaves the ask untouched for a later pass");
    const failed = hands(w, { ci: async () => ({ state: "red", why: "run 9 failed", url: "https://github.com/o/r/actions/runs/9", failing: [{ job: "Test", steps: ["Typecheck"] }] }) });
    await land(sweep, failed);
    assert.match(failed.puts[0].fields.why, /Test: Typecheck.*actions\/runs\/9/);
    let release; const gate = new Promise((r) => { release = r; });
    const order = [];
    const walk = talosWalk(async (open) => { order.push(open.ask?.sweep ? "sweep" : "land"); if (!open.ask?.sweep) await gate; });
    const landing = walk({ ask: {} });
    await walk({ ask: { sweep: true } });
    await new Promise((r) => setImmediate(r));
    assert.deepEqual([...order].sort(), ["land", "sweep"], "the sweep ran to its end while a landing still waited on its gate");
    release(); await landing;
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("a red crest finds its makers once per failing step set since green", () => {
  const head = "a".repeat(40), older = "b".repeat(40), green = "c".repeat(40);
  const seat = { forge: "node", repo: "repo" }, common = { ...seat, target: "develop" };
  const signature = failureSignature([{ job: "Test", steps: ["Typecheck", "Typecheck"] }]);
  const crest = { ...common, title: "maker", breath: "landed", subscribable: "land", landed: head.slice(0, 10), owners: "p q", "caused-by": "bench/p/one.two.three@abcdef1 bench/q/four.five.six@abcdef2" };
  const old = { ...common, title: "old", breath: "refused", subscribable: "sweep", "caused-by": `develop@${older.slice(0, 10)}`, "ci-signature": signature };
  const args = { ancestry: [head, older, green], head, signature, seat, branch: "develop", title: "current" };
  assert.equal(redCrestOf({ ...args, records: [crest] }).crest, crest);
  assert.equal(redCrestOf({ ...args, records: [crest, { ...old, breath: "ask", "caused-by": `develop@${head}` }] }).crest, crest, "a parallel sweep of the covered head cannot deadlock this sweep");
  assert.deepEqual(redCrestOf({ ...args, records: [crest, old] }), { duplicate: true });
  assert.deepEqual(redCrestOf({ ...args, records: [crest, { ...old, breath: "ask" }] }), { pending: true });
  assert.deepEqual(redCrestOf({ ...args, records: [crest, { ...old, breath: "held" }] }), { pending: true, reopen: "old" });
  assert.deepEqual(redCrestOf({ ...args, records: [crest, { ...old, "ci-signature": "" }] }), { pending: true, reopen: "old" });
  const interveningGreen = { ...old, breath: "landed", "caused-by": `develop@${older.slice(0, 10)}` };
  assert.equal(redCrestOf({ ...args, records: [crest, interveningGreen, { ...old, "caused-by": `develop@${green.slice(0, 10)}` }] }).crest, crest);
});

/** A trunk of `n` empty commits, oldest first, and the GitHub answers a sweep of it meets: `runs` full runs, `checks` one head's jobs. */
async function trunkRead(n) {
  const root = await mkdtemp(join(tmpdir(), "talos-look-"));
  g(root, "init"); g(root, "remote", "add", "origin", "https://github.com/o/r.git");
  const heads = Array.from({ length: n }, (_, i) => { g(root, "commit", "--allow-empty", "-m", `c${i}`); return g(root, "rev-parse", "HEAD"); });
  const w = { root, heads, runs: [], checks: [], paths: [], named: [], refuse: null, crest: {} };
  const get = (path) => {
    w.paths.push(path);
    if (w.refuse) throw Object.assign(new Error(w.refuse), { stderr: w.refuse });
    return path.includes("/check-runs") ? { total_count: w.checks.length, check_runs: w.checks } : { workflow_runs: w.runs };
  };
  const detail = async (_branch, sha) => { w.named.push(sha); return { state: "red", why: "failed", failing: [{ job: "Test", steps: ["Typecheck"] }], names: { state: w.whole ? "read" : "unread", new: ["a"] } }; };
  w.read = (sha, line = new Map()) => ciSweepRead("develop", sha, { tree: root, get, detail, line, kept: crestReadings({ title: "crest", heldReading: async (run) => w.crest["ci-run"] === run ? w.crest["ci-read"] : null, put: async (_title, fields) => { Object.assign(w.crest, fields); } }) });
  w.run = (id, at, conclusion, status = "completed") => ({ id, head_sha: heads[at], status, conclusion, html_url: `https://github.com/o/r/actions/runs/${id}`, event: "workflow_dispatch" });
  return w;
}
const checkJob = (name, id, conclusion = "success") => ({ id, name, conclusion, status: "completed", details_url: "https://github.com/o/r/actions/runs/7/job/1" });

test("one look answers a whole line: each head reads at its own full run or the first later one that carries it; a red names its failures once", async () => {
  const w = await trunkRead(6);
  try {
    const [gaveWay, red, notes, gone, green, flying] = w.heads;
    // Newest first, as GitHub answers. `notes` asked for no full run; two runs gave way to a newer head.
    w.runs = [w.run(15, 5, null, "in_progress"), w.run(14, 4, "success"), w.run(13, 3, "cancelled"), w.run(11, 1, "failure"), w.run(10, 0, "cancelled")];
    const line = new Map(), ci = (_b, sha) => w.read(sha, line);
    const said = [];
    for (const sha of w.heads) { const r = await readCovered(ci, "develop", sha); said.push([r.state, r.at ?? sha]); }
    assert.deepEqual(said, [["red", red], ["red", red], ["green", green], ["green", green], ["green", green], ["unread", flying]]);
    assert.equal(w.paths.length, 1, "six heads, one request");
    assert.deepEqual(w.named, [red]);
    assert.notEqual(gaveWay, notes); assert.notEqual(gone, green);
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("a red run read whole answers every later line off its crest; one read in part, or run again, asks afresh", async () => {
  const w = await trunkRead(1);
  try {
    w.runs = [w.run(11, 0, "failure")];
    await w.read(w.heads[0]); await w.read(w.heads[0]);
    assert.equal(w.named.length, 2, "a part reading rests nowhere");
    w.whole = true;
    const first = await w.read(w.heads[0]);
    assert.deepEqual(await w.read(w.heads[0]), first);
    assert.equal(w.named.length, 3);
    w.runs = [{ ...w.run(11, 0, "failure"), run_attempt: 2 }];
    await w.read(w.heads[0]);
    assert.equal(w.named.length, 4);
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("a refused look answers the whole line, so the sweeps behind it ask nothing", async () => {
  const w = await trunkRead(2);
  try {
    w.refuse = "HTTP 429; resets later";
    const line = new Map();
    for (const sha of w.heads) assert.equal((await w.read(sha, line)).state, "rate-limited");
    assert.equal(w.paths.length, 1);
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("a head no full run speaks for reads its own checks: small checks alone never read green, and a red among them names itself", async () => {
  const w = await trunkRead(2);
  try {
    w.runs = [w.run(9, 0, "success")];
    const small = [checkJob("Scope", 1), checkJob("Quick gates", 2), checkJob("Test cell a", 3, "skipped"), checkJob("Test", 4, "skipped"), checkJob("Witnesses", 5, "skipped"), checkJob("Ask for the full run", 6)];
    w.checks = small;
    assert.equal((await w.read(w.heads[1])).state, "unread"); assert.deepEqual(w.named, []);
    w.checks = [checkJob("Scope", 1), checkJob("Quick gates", 2, "failure")];
    assert.equal((await w.read(w.heads[1])).state, "red"); assert.deepEqual(w.named, [w.heads[1]]);
    // CONTROL: a trunk that dispatches no full run carries its verdict on the push's own checks.
    w.runs = []; w.checks = [checkJob("Scope", 1), checkJob("Quick gates", 2), checkJob("Test cell a", 3), checkJob("Test", 4), checkJob("Witnesses", 5), checkJob("Ask for the full run", 6, "skipped")];
    assert.equal((await w.read(w.heads[1])).state, "green");
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("sweeps in line share one look, and the next line looks afresh", async () => {
  const looks = [], walk = talosWalk(async (_open, hands) => { looks.push(hands.line); });
  await Promise.all([walk({ ask: { sweep: true } }), walk({ ask: { sweep: true } })]);
  await new Promise((r) => setImmediate(r));
  await walk({ ask: { sweep: true } });
  assert.equal(looks[0], looks[1]); assert.notEqual(looks[1], looks[2]);
});

test("RED a sweep never holds: an unread end, a ring of covered heads, a network red and an unreadable look all ask again; the covering head's verdict answers", async () => {
  const w = await world();
  try {
    w.fetch();
    const trunk = g(w.origin, "rev-parse", "develop"), took = "b".repeat(40);
    const sweep = { title: "lar:///ha.ka.ba/shrine/sprite/talos/crest-c0be", asked: "s", kind: "land", ask: { heads: [{ branch: "develop", sha: trunk }], target: "develop", forge: NODE_FORGE, repo: "r", sweep: true } };
    const chain = (tail) => async (_branch, sha) => (sha === trunk ? { state: "unread", coveredBy: took, why: "covered" } : tail(sha));
    for (const [name, tail] of [["unread end", () => ({ state: "unread", why: "run 9 still reads queued" })], ["ring", () => ({ state: "unread", coveredBy: trunk, why: "covered" })], ["network", () => ({ state: "network", why: "red: network" })], ["unreadable", () => ({ state: "unreadable", why: "gh refused" })]]) {
      const h = hands(w, { ci: chain(tail) });
      const v = await land(sweep, h);
      assert.equal(v.outcome, "ask", name);
      assert.deepEqual(h.puts, [], `${name}: no held record, no seat act`);
    }
    const green = hands(w, { ci: chain(() => ({ state: "green", why: "run 9 completed success" })) });
    const v = await land(sweep, green);
    assert.equal(v.outcome, "landed");
    assert.match(green.puts[0].fields.why, /lost its run to the newer head bbbbbbbbbb/);
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("a newer verdict clears held sweeps only where its read followed coverage", async () => {
  const old = "b".repeat(40), newer = "a".repeat(40), other = "c".repeat(40), puts = [];
  const record = (sha, title) => ({ title, forge: "node", repo: "r", target: "develop", subscribable: "sweep", breath: "held", "caused-by": `develop@${sha.slice(0, 10)}` });
  await clearCoveredSweeps({ records: [record(old, "covered"), record(other, "untouched")], reading: { at: newer, covered: [old] }, head: old, seat: { forge: "node", repo: "r" }, branch: "develop", title: "current", put: async (title, fields) => puts.push({ title, fields }), verdict: { outcome: "landed", landed: newer, why: "green" } });
  assert.deepEqual(puts.map((p) => [p.title, p.fields.breath]), [["covered", "landed"]]);
  puts.length = 0;
  await clearCoveredSweeps({ records: [record(old, "older")], reading: { at: newer }, head: newer, seat: { forge: "node", repo: "r" }, branch: "develop", title: "current", put: async (title, fields) => puts.push({ title, fields }), verdict: { outcome: "landed", landed: newer, why: "green" }, ancestry: [newer, old] });
  assert.deepEqual(puts.map((p) => [p.title, p.fields.breath]), [["older", "ask"]], "an older held head must be read to establish coverage");
});

test("a red sweep notifies each walked stream and retries a partial delivery with the same message", async () => {
  const w = await world();
  try {
    const sha = g(w.origin, "rev-parse", "develop"), seat = { forge: NODE_FORGE, repo: "r" };
    const open = { title: "sweep", ask: { heads: [{ branch: "develop", sha }], target: "develop", ...seat, sweep: true } };
    const entries = [
      { title: "sweep", ...seat, target: "develop", breath: "ask", subscribable: "sweep", "caused-by": `develop@${sha}` },
      { title: "crest", ...seat, target: "develop", breath: "landed", subscribable: "land", landed: sha.slice(0, 10), owners: "p q", "caused-by": "bench/p/one.two.three@abcdef1 bench/q/four.five.six@abcdef2" },
    ];
    const delivered = new Map(); let refused = true;
    const h = hands(w, { ci: async () => ({ state: "red", why: "run 9 failed", url: "https://github.com/o/r/actions/runs/9", failing: [{ job: "Test", steps: ["Typecheck"] }] }) });
    h.crests = async () => entries;
    h.put = async (title, fields) => Object.assign(entries.find((e) => e.title === title), fields);
    h.notify = async (stream, cause, note) => {
      if (stream === "q" && refused) { refused = false; throw new Error("door unavailable"); }
      delivered.set(`${stream}|${cause}|${note}`, { stream, cause, note });
    };
    assert.equal((await land(open, h)).outcome, "ask");
    assert.equal(entries[0].breath, "ask");
    assert.equal((await land(open, h)).outcome, "refused");
    assert.equal(delivered.size, 2);
    assert.deepEqual([...delivered.values()].map((x) => x.stream).sort(), ["p", "q"]);
    assert.ok([...delivered.values()].every((x) => x.cause === "crest" && x.note.includes("Typecheck") && x.note.includes(sha.slice(0, 10)) && x.note.includes("actions/runs/9")));
    assert.match(entries[0].why, /Test: Typecheck/);
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("a red names only what newly broke, to each pet that landed since the last full run, and says nothing where nothing is new", async () => {
  const w = await world();
  try {
    const before = g(w.origin, "rev-parse", "develop");
    for (const branch of ["bench/p/one.two.three", "bench/p/four.five.six", "bench/q/seven.eight.nine"]) {
      await w.arm(branch, { [`${branch.split("/")[2]}.txt`]: "x\n" });
      g(w.work, "fetch", "origin"); g(w.work, "checkout", "develop"); g(w.work, "merge", "--no-ff", "-m", `Merge remote-tracking branch 'origin/${branch}' into develop`, `origin/${branch}`); g(w.work, "push", "origin", "develop");
    }
    const sha = g(w.origin, "rev-parse", "develop"), seat = { forge: NODE_FORGE, repo: "r" };
    const open = { title: "sweep", ask: { heads: [{ branch: "develop", sha }], target: "develop", ...seat, sweep: true } };
    const read = async (names) => {
      const told = [];
      const h = hands(w, { ci: async () => ({ state: "red", why: "run 9 failed", url: "https://github.com/o/r/actions/runs/9", failing: [{ job: "Shard 3", steps: ["Run this shard's slice"] }], names: { state: "read", previousHead: before, still: ["b.test > old"], ...names } }) });
      // An earlier red failed the very same step: a step that many tests share never hides a new name.
      h.crests = async () => [{ title: "crest", ...seat, target: "develop", breath: "landed", subscribable: "land", landed: sha.slice(0, 10), "caused-by": "bench/q/seven.eight.nine@abcdef2" },
        { title: "old", ...seat, target: "develop", breath: "refused", subscribable: "sweep", "caused-by": `develop@${before.slice(0, 10)}`, "ci-signature": failureSignature([{ job: "x", steps: ["Run this shard's slice"] }]) }];
      h.notify = async (pet, cause, note) => { told.push([pet, cause, note]); };
      assert.equal((await land(open, h)).outcome, "refused");
      return told;
    };
    const told = await read({ new: ["a.test > breaks", "c.test > one", "c.test > two"] });
    assert.deepEqual(told.map(([pet, cause]) => [pet, cause]).sort(), [["p", "crest"], ["q", "crest"]]);
    assert.ok(told.every(([, , note]) => note.includes("newly failing: a.test (breaks); c.test (2 tests); 1 more failed before it")));
    assert.deepEqual(await read({ new: [] }), []);
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("Talos walks one landing at a time", async () => {
  const order = [];
  let release;
  const first = new Promise((r) => { release = r; });
  const walk = talosWalk(async (open) => { order.push(`start ${open}`); if (open === "a") await first; order.push(`end ${open}`); });
  const a = walk("a"), b = walk("b");
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(order, ["start a"]);
  release(); await Promise.all([a, b]);
  assert.deepEqual(order, ["start a", "end a", "start b", "end b"]);
});

test("the verdict line reads plain", () => {
  assert.equal(verdictLine({ at: "06:30", about: "b@1234567", outcome: "refused", why: "w" }), "[06:30] Talos: refused b@1234567: w. Cure it on your bench, push, and ask again.");
});

// ── agathodaemon.folds.at-landing: a landed stream folds into its shrine's #/kulana; its home twin burns ──────────────────────
import * as landModule from "./talos-land.mjs";
import { fold, foldLine, lessonsOf, LANDED_FIELD, SHRINE, KULANA_SLOT, laidText, trunkFolds, mirrorsHear, containsOver } from "./talos-land.mjs";
import { twinBurns, twinOnly } from "./summon-launch.mjs";
import { readFileSync } from "node:fs";

const FOLD_STREAM = "lar:///ha.ka.ba/shrine/spirit/ferry/ferry.crosses.river";
const FOLD_TEXT = "[ferry.crosses.river] orders\nwork words\ngem: a kairos fires in the door that answers the moment\nhum · ferry.crosses.river: the river crossed, tested\n";
function foldHandsOver(fields, steps = []) {
  const said = { kulana: [], burned: [], twins: [], marks: [] };
  const hands = {
    read: async (title) => (title === FOLD_STREAM && fields ? { fields, hash: "sha256-live" } : null),
    steps: async () => steps,
    kulana: async (pet, line) => { said.kulana.push([pet, line]); },
    burn: async (title, hash) => { said.burned.push([title, hash]); },
    twin: async (title) => { said.twins.push(title); return true; },
    mark: async (title, f) => { said.marks.push([title, f]); },
    now: () => new Date("2026-12-16T12:00:00Z"),
  };
  return { hands, said };
}

test("a fold reads the hum's lessons: gem and hum lines, once each, in order", () => {
  assert.deepEqual(lessonsOf(FOLD_TEXT), ["a kairos fires in the door that answers the moment", "ferry.crosses.river: the river crossed, tested"]);
  assert.deepEqual(lessonsOf("* gem: one\ngem: one\nhumming along\n"), ["one"]);
  assert.deepEqual(lessonsOf("!! hum · vulcan · 2026-12-16 · head e87229c4a\n"), ["vulcan · 2026-12-16 · head e87229c4a"]);
  assert.match(foldLine({ stream: FOLD_STREAM, sha: "abc1234", day: "2026-12-16", lessons: [] }), /^''Folded \(2026-12-16, stream ferry\.crosses\.river, landed abc1234\)\.'' its hum named no lesson/);
});

test("a landed stream that rests folds: its own lessons and its steps' reach #/kulana, then its spent steps, the stream and its home twin burn", async () => {
  const step = (leaf, text) => ({ title: `${FOLD_STREAM}/ah/${leaf}`, fields: { text }, hash: `h-${leaf}` });
  const { hands, said } = foldHandsOver({ title: FOLD_STREAM, text: FOLD_TEXT, breath: "hum" }, [step("one", "rowed\ngem: a rope outlasts its knot"), step("two", "open: the far bank stands unread")]);
  assert.deepEqual(await fold(FOLD_STREAM, "abc1234", hands), { folded: true });
  assert.equal(said.kulana.length, 1);
  assert.equal(said.kulana[0][0], "ferry");
  assert.match(said.kulana[0][1], /landed abc1234\)\.'' a rope outlasts its knot · a kairos fires .* · ferry\.crosses\.river: the river crossed, tested$/);
  assert.deepEqual(said.burned, [[`${FOLD_STREAM}/ah/one`, "h-one"], [FOLD_STREAM, "sha256-live"]], "the step still open stays");
  assert.deepEqual(said.twins, [FOLD_STREAM]);
});

test("a fold burns against the document base when it differs from the record hash", async () => {
  const { hands, said } = foldHandsOver({ title: FOLD_STREAM, text: FOLD_TEXT, breath: "hum" });
  hands.read = async () => ({ fields: { text: FOLD_TEXT, breath: "hum" }, hash: "record-hash", base: "document-base" });
  await fold(FOLD_STREAM, "abc1234", hands);
  assert.deepEqual(said.burned, [[FOLD_STREAM, "document-base"]]);
});

test("a landed stream whose body still breathes takes `landed` and keeps its words for its hum", async () => {
  const { hands, said } = foldHandsOver({ title: FOLD_STREAM, text: FOLD_TEXT, breath: "om" });
  const done = await fold(FOLD_STREAM, "abc1234", hands);
  assert.equal(done.folded, false);
  assert.deepEqual(said.marks, [[FOLD_STREAM, { [LANDED_FIELD]: "abc1234" }]]);
  assert.deepEqual([said.kulana, said.burned, said.twins], [[], [], []]);
  // a stream already gone folds nothing
  const gone = foldHandsOver(null);
  assert.deepEqual(await fold(FOLD_STREAM, "abc1234", gone.hands), { folded: false, why: "absent" });
});

test("an AI stream's lesson lands in its OWN spirit shrine: a pet sharing a sprite's name lays shrine/spirit/<pet>#/kulana, never the sprite's", async () => {
  const stream = "lar:///ha.ka.ba/shrine/spirit/vulcan/vulcan.pass.sees-the-disk";
  const said = { kulana: [], laid: [], burned: [] };
  const hands = {
    read: async (title) => (title === stream ? { fields: { title, text: FOLD_TEXT, breath: "hum" }, hash: "sha256-live" } : null),
    kulana: async (pet, line) => { said.kulana.push([pet, line]); throw Object.assign(new Error("lares exited 3"), { stderr: `spirit-slot-missing: ${SHRINE}${pet} holds no slot #/kulana` }); },
    lay: async (title, line) => { said.laid.push([title, line]); },
    burn: async (title, hash) => { said.burned.push([title, hash]); },
    twin: async () => true, mark: async () => {}, now: () => new Date("2026-12-16T12:00:00Z"),
  };
  assert.deepEqual(await fold(stream, "abc1234", hands), { folded: true });
  assert.equal(said.laid.length, 1);
  assert.equal(said.laid[0][0], `${SHRINE}vulcan${KULANA_SLOT}`, "the spirit's own shrine takes the lesson");
  assert.doesNotMatch(said.laid[0][0], /shrine\/sprite\//, "a sprite's shrine takes no AI stream's prose");
  assert.match(said.laid[0][1], /stream vulcan\.pass\.sees-the-disk, landed abc1234/);
  assert.deepEqual(said.burned, [[stream, "sha256-live"]]);
  assert.equal("spriteShrineOf" in landModule, false, "no reader turns a pet's name into a sprite");
  // any other refusal stays a refusal, and nothing burns
  said.burned.length = 0;
  const broken = { ...hands, kulana: async () => { throw Object.assign(new Error("lares exited 4"), { stderr: "spirit-write-refused: moved" }); }, lay: async () => { throw new Error("never reached"); } };
  await assert.rejects(fold(stream, "abc1234", broken), /exited 4/);
  assert.deepEqual(said.burned, []);
});

test("a missing slot lays through its shrine root's text: the `kahea` call becomes the whole `ahu` block, and a standing block lays nothing", () => {
  const root = "<<~ kahea ahu slot=`#/intent`>>\n\n<<~ kahea ahu slot=`#/kulana`>>\n\n<<~ kahea ahu slot=`#/streams`>>";
  const line = "''Folded (2026-12-16, stream a.b.c, landed abc1234).'' a lesson with $& in it";
  assert.equal(laidText(root, KULANA_SLOT, line),
    `<<~ kahea ahu slot=\`#/intent\`>>\n\n<<~ ahu slot=\`#/kulana\`>>\n\n${line}\n\n<<~/ahu>>\n\n<<~ kahea ahu slot=\`#/streams\`>>`);
  assert.equal(laidText("<<~ kahea ahu slot=`#/intent`>>\n", KULANA_SLOT, "x"), "<<~ kahea ahu slot=`#/intent`>>\n\n<<~ ahu slot=`#/kulana`>>\n\nx\n\n<<~/ahu>>", "a root calling none takes the block at its end");
  assert.equal(laidText("<<~ ahu slot=`#/kulana`>>\n\nold\n\n<<~/ahu>>", KULANA_SLOT, "x"), null);
});

// ── talos.fold.hears-every-landing: the fold hears the trunk move, whichever hand merged the head ────────────────────────────
/** Fold hands over a live store: a fold burns its stream, so a later read finds none. */
function foldStore(streams) {
  const live = new Map(streams.map((f) => [f.title, f]));
  const said = { kulana: [], burned: [], marks: [] };
  const hands = {
    read: async (title) => (live.has(title) ? { fields: live.get(title), hash: `sha256-${title.length}` } : null),
    kulana: async (pet, line) => { said.kulana.push([pet, line]); },
    burn: async (title, hash) => { said.burned.push([title, hash]); live.delete(title); },
    twin: async () => true,
    mark: async (title, f) => { said.marks.push([title, f]); live.set(title, { ...live.get(title), ...f }); },
  };
  return { hands, said };
}

test("RED a head merged by a plain `git merge` folds its stream once the trunk is heard; a head the trunk lacks never folds; a second hearing folds nothing more", async () => {
  const w = await world();
  try {
    const landedSha = await w.arm("bench/ferry/ferry.crosses.river", { "packages/alpha/src/b.ts": "export const b = 2;\n" });
    const strandSha = await w.arm("bench/ferry/ferry.waits.ashore", { "packages/alpha/src/c.ts": "export const c = 3;\n" });
    // THE FAMILIAR'S HAND: a plain merge onto the trunk and a push, no crest and no walk.
    g(w.work, "checkout", "develop");
    g(w.work, "merge", "--no-ff", "--no-edit", landedSha);
    g(w.work, "push", "origin", "develop");
    const head = g(w.work, "rev-parse", "HEAD");
    const waiting = "lar:///ha.ka.ba/shrine/spirit/ferry/ferry.waits.ashore";
    const { hands: folds, said } = foldStore([{ title: FOLD_STREAM, text: FOLD_TEXT, breath: "hum" }, { title: waiting, text: FOLD_TEXT, breath: "hum" }]);
    const runs = async () => [
      { title: benchTitleOf(seatNow, "bench/ferry/ferry.crosses.river"), head: landedSha, state: "ready", branch: "bench/ferry/ferry.crosses.river", forge: seatNow.forge, repo: seatNow.repo },
      { title: benchTitleOf(seatNow, "bench/ferry/ferry.waits.ashore"), head: strandSha, state: "ready", branch: "bench/ferry/ferry.waits.ashore", forge: seatNow.forge, repo: seatNow.repo },
      { title: benchTitleOf({ ...seatNow, repo: "another-repo" }, "bench/ferry/elsewhere"), head: landedSha, state: "ready", branch: "bench/ferry/elsewhere", forge: seatNow.forge, repo: "another-repo" },
    ];
    const contains = async (rev, trunkHead) => { try { g(w.work, "merge-base", "--is-ancestor", rev, trunkHead); return true; } catch { return false; } };
    const heard = await trunkFolds(seatNow, head, { runs, contains, folds, now: () => new Date("2026-12-18T09:00:00Z") });
    assert.deepEqual(heard.folded, [FOLD_STREAM], "the hand-merged head folds; the stranded head and another seat's fact never do");
    assert.deepEqual(heard.broke, []);
    assert.equal(said.kulana.length, 1);
    assert.match(said.kulana[0][1], new RegExp(`stream ferry\\.crosses\\.river, landed ${landedSha.slice(0, 10)}\\)`));
    assert.deepEqual(said.burned.map(([t]) => t), [FOLD_STREAM]);
    const again = await trunkFolds(seatNow, head, { runs, contains, folds });
    assert.deepEqual([again.folded, said.kulana.length, said.burned.length, said.marks.length], [[], 1, 1, 0], "a second hearing folds and writes nothing");
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("RED a landing on a second repo's mirror folds its stream at the forge's hearing; the house seat stands aside for the raise hand; each head folds once", async () => {
  const w = await world();
  try {
    const sha = await w.arm("bench/ferry/ferry.crosses.river", { "packages/alpha/src/b.ts": "export const b = 2;\n" });
    g(w.work, "checkout", "develop"); g(w.work, "merge", "--no-ff", "--no-edit", sha); g(w.work, "push", "origin", "develop");
    const head = g(w.work, "rev-parse", "HEAD");
    const house = { forge: seatNow.forge, repo: "the-house-checkout" };
    const facts = new Map([[TRUNK_FACT_NOW(), { head, branch: "develop", ...seatNow }], [trunkFactTitle(house), { head, branch: "develop", ...house }]]);
    const read = async (t) => facts.get(t) ?? null;
    const put = async (t, f) => { facts.set(t, { ...facts.get(t), ...f }); };
    const { hands: folds, said } = foldStore([{ title: FOLD_STREAM, text: FOLD_TEXT, breath: "hum" }]);
    const runs = async () => [{ title: "r", head: sha, state: "ready", branch: "bench/ferry/ferry.crosses.river", ...seatNow }];
    const fetches = [];
    const folding = (at, h, mirror) => trunkFolds(at, h, { runs, folds, contains: containsOver(mirror, async () => { fetches.push(at.repo); w.fetch(); }) });
    const mirrors = async () => [{ at: seatNow, mirror: w.mirror }, { at: house, mirror: w.mirror }];
    const heard = await mirrorsHear({ mirrors, house, read, put, folding });
    assert.deepEqual(heard.map((h) => [h.at.repo, h.folded]), [[seatNow.repo, [FOLD_STREAM]]], "the mirrored seat folds; the house seat never hears here");
    assert.deepEqual(fetches, [seatNow.repo], "the mirror fetches before its ancestry read");
    assert.equal(facts.get(TRUNK_FACT_NOW()).folded, head);
    assert.equal(facts.get(trunkFactTitle(house)).folded, undefined, "the house seat's mark stays the raise hand's");
    assert.deepEqual(await mirrorsHear({ mirrors, house, read, put, folding }), [], "a second wake folds nothing more");
    assert.equal(said.kulana.length, 1);
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("the trunk's hearing marks a breathing stream `landed` once, so its hum folds it; a fold that breaks names its stream and the rest still fold", async () => {
  const breathing = "lar:///ha.ka.ba/shrine/spirit/ferry/ferry.still.crosses";
  const { hands: folds, said } = foldStore([{ title: breathing, text: FOLD_TEXT, breath: "om" }, { title: FOLD_STREAM, text: FOLD_TEXT, breath: "hum" }]);
  const broken = { ...folds, kulana: async (pet, line) => { if (said.kulana.length === 0 && !said.broke) { said.broke = true; throw new Error("door down"); } return folds.kulana(pet, line); } };
  const runs = async () => [
    { title: "r1", head: "a".repeat(40), branch: "bench/ferry/ferry.still.crosses" },
    { title: "r2", head: "b".repeat(40), branch: "bench/ferry/ferry.crosses.river" },
  ];
  const first = await trunkFolds({ forge: "node", repo: "r" }, "c".repeat(40), { runs, contains: async () => true, folds: broken });
  assert.deepEqual(first.folded, []);
  assert.deepEqual(first.broke.map((b) => b.stream), [FOLD_STREAM]);
  assert.deepEqual(said.marks, [[breathing, { [LANDED_FIELD]: "a".repeat(10) }]]);
  const second = await trunkFolds({ forge: "node", repo: "r" }, "c".repeat(40), { runs, contains: async () => true, folds: broken });
  assert.deepEqual([second.folded, second.broke, said.marks.length], [[FOLD_STREAM], [], 1], "the broken fold folds on the next hearing; the mark stands once");
});

test("the land walk folds nothing: a landed crest leaves its arms' streams to the trunk's hearing", async () => {
  const w = await world();
  try {
    const sha = await w.arm("bench/ferry/ferry.crosses.river", { "packages/alpha/src/b.ts": "export const b = 2;\n" });
    const h = hands(w);
    const v = await land(ask(`bench/ferry/ferry.crosses.river@${sha}`), h);
    assert.equal(v.outcome, "landed");
    assert.equal("folds" in forgeHands({ mirror: w.mirror, benches: w.benches }), false, "the walk's hands carry no fold");
    assert.ok(h.appends.some((a) => a.title === FOLD_STREAM), "the verdict line still lands in the arm's stream");
    assert.ok(h.puts.some((p) => p.title === TRUNK_FACT_NOW()), "the trunk fact the hearing reads lands");
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("the forge's real hands land the verdict in the forge wiki, where the arm's stream rests (never on its home twin)", () => {
  const src = readFileSync(new URL("./talos-land.mjs", import.meta.url), "utf8");
  assert.match(src, /const append = \(title, text\) => exec\("lares", \["put", `title=\$\{wikiTitle\("forge", title\)\}`, `append=\$\{text\}`\]\)/);
});

test("the home twin burns only where it reads twin-only, under the base it read", async () => {
  const address = `lar://forge/${FOLD_STREAM.slice("lar:///".length)}`;
  assert.equal(twinOnly({ title: FOLD_STREAM, "msg-to": address, text: "" }, address), true);
  assert.equal(twinOnly({ title: FOLD_STREAM, "msg-to": address, text: "\n[talos] landed" }, address), false);
  assert.equal(twinOnly({ title: FOLD_STREAM, "msg-to": address, breath: "om" }, address), false);
  const removed = [];
  const hands = (fields) => ({ read: async () => (fields ? { fields, hash: "sha256-home" } : null), remove: async (t, h) => { removed.push([t, h]); return true; } });
  assert.equal(await twinBurns(FOLD_STREAM, "forge", hands({ title: FOLD_STREAM, "msg-to": address })), true);
  assert.equal(await twinBurns(FOLD_STREAM, "forge", hands({ title: FOLD_STREAM, "msg-to": address, text: "words of its own" })), false);
  assert.equal(await twinBurns(FOLD_STREAM, null, hands({ title: FOLD_STREAM, "msg-to": address })), false, "a stream at home lays no twin");
  assert.deepEqual(removed, [[FOLD_STREAM, "sha256-home"]]);
});

// ── THE BETA GATE: CI's verdict on each pushed head (Talos #/kulana) ──────────────────────────────────────────────────────
const ciOf = (states) => async (branch, sha) => ({ state: states[branch] ?? "green", why: `run 7 for ${sha.slice(0, 7)}` });

test("the CI gate reads each pushed head: all green lands, a red head refuses by name, an unread head holds for the host seat", () => {
  const r = (branch, state) => ({ branch, sha: "abcdef0123456789", state, why: "w" });
  assert.equal(ciGateOf([r("a", "green"), r("b", "green")]), null);
  assert.deepEqual(ciGateOf([r("a", "green"), r("b", "red"), r("c", "unread")]).red, ["b"], "red outranks a wait");
  const held = ciGateOf([r("a", "green"), r("c", "unread"), r("d", "unreadable")]);
  assert.equal(held.outcome, "held");
  assert.equal(held.seat, HOST_SEAT);
  assert.equal(held.gate, "ci-verdict c@abcdef0123456789 d@abcdef0123456789");
});

test("an alpha crest lands on the merge, the build and the bake, with no local suite, the tools/ host gate included", async () => {
  const w = await world();
  try {
    const a = await w.arm("bench/ahi/a.ci", { "packages/alpha/src/a.ts": "export const a = 7;\n", "tools/x.mjs": "1\n" }, "ci green");
    const h = hands(w, { ci: ciOf({}) });
    const v = await land(ask(`bench/ahi/a.ci@${a}`), h);
    assert.equal(v.outcome, "landed");
    assert.equal(g(w.origin, "rev-parse", "develop^2"), a);
    assert.deepEqual(h.ran, [], "CI's sharded verdict stands in for the local suites; no suite and no witness holds the push");
    assert.equal(h.baked.length, 1, "the landing bakes genesis and reads its parity, its own duty");
    assert.match(h.appends[0].text, new RegExp(`landed .* \\(gates: the build, ${CI_AFTER}\\)\\.`));
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("CI never reads ahead of the push (land early, CI delivers): a head CI reads red or unread still lands; a red bake refuses", async () => {
  const w = await world();
  try {
    const a = await w.arm("bench/ahi/a.red", { "packages/alpha/src/a.ts": "export const a = 8;\n" });
    const asked = [];
    const h = hands(w, { ci: async (branch) => { asked.push(branch); return { state: "red", why: "run 1 failed" }; } });
    const v = await land(ask(`bench/ahi/a.red@${a}`), h);
    assert.equal(v.outcome, "landed");
    assert.deepEqual(asked, [], "the crest reads no CI; the whole-tier sweep reads the pushed trunk after");
    const before = g(w.origin, "rev-parse", "develop");
    const b = await w.arm("bench/kai/b.bake", { "packages/beta/src/b.ts": "export const b = 8;\n" });
    const red = { ...hands(w, { ci: async () => ({ state: "green", why: "" }) }), bake: async () => { throw Object.assign(new Error("parity"), { stderr: "genesis-parity-witness: DRIFT" }); } };
    const refused = await land(ask(`bench/kai/b.bake@${b}`), red);
    assert.equal(refused.outcome, "refused");
    assert.match(refused.why, /genesis bake or its parity reads red: .*DRIFT/);
    assert.equal(g(w.origin, "rev-parse", "develop"), before, "a red bake pushes nothing");
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("THE ERA ROUTES THE GATE: a beta crest reads CI at each head before the push; red refuses by name, unread holds, green lands", async () => {
  const w = await world();
  try {
    const before = g(w.origin, "rev-parse", "develop");
    const a = await w.arm("bench/ahi/a.beta", { "packages/alpha/src/a.ts": "export const a = 21;\n" });
    const asked = [];
    const reader = (states) => async (branch, sha) => { asked.push(`${branch}@${sha}`); return { state: states[branch] ?? "green", why: "run 9" }; };
    const red = await land(ask(`bench/ahi/a.beta@${a}`), hands(w, { ci: reader({ "bench/ahi/a.beta": "red" }), era: "beta" }));
    assert.equal(red.outcome, "refused");
    assert.deepEqual(red.red, ["bench/ahi/a.beta"]);
    assert.equal(red.gates.ci, CI_GATE);
    assert.deepEqual(asked, [`bench/ahi/a.beta@${a}`], "beta reads CI at the pushed head, ahead of the push");
    assert.equal(g(w.origin, "rev-parse", "develop"), before, "a red head pushes nothing");
    const held = await land(ask(`bench/ahi/a.beta@${a}`), hands(w, { ci: reader({ "bench/ahi/a.beta": "unread" }), era: "beta" }));
    assert.equal(held.outcome, "held");
    assert.equal(held.seat, HOST_SEAT);
    assert.equal(g(w.origin, "rev-parse", "develop"), before, "an unread head holds and pushes nothing");
    const h = hands(w, { ci: reader({}), era: "beta" });
    const green = await land(ask(`bench/ahi/a.beta@${a}`), h);
    assert.equal(green.outcome, "landed", green.why);
    assert.equal(g(w.origin, "rev-parse", "develop^2"), a);
    assert.equal(h.baked.length, 1, "beta bakes genesis and reads its parity too");
    assert.deepEqual(h.ran, [], "CI's verdict stands in for the local suites; no suite and no witness holds the push");
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("the forge's real hands read the era and each repo's trunk off the forge wiki", () => {
  const src = readFileSync(new URL("./talos-land.mjs", import.meta.url), "utf8");
  assert.match(src, /const era = \(\) => readForgeEra\(\);/);
  assert.match(src, /const trunk = \(at\) => readForgeTrunk\(at\);/);
});

test("a merge that conflicts only in genesis takes the trunk's side and lands, the bake re-cutting it; elsewhere it re-wakes the arm's stream", async () => {
  const w = await world();
  try {
    g(w.work, "checkout", "develop");
    await mkdir(join(w.work, "genesis/cas"), { recursive: true });
    await writeFile(join(w.work, "genesis/seed.json"), "{\"v\":0}\n");
    g(w.work, "add", "-A"); g(w.work, "commit", "-m", "genesis"); g(w.work, "push", "origin", "develop");
    const a = await w.arm("bench/ahi/a.bakes", { "genesis/seed.json": "{\"v\":\"arm\"}\n", "genesis/cas/arm": "arm\n", "packages/alpha/src/a.ts": "export const a = 11;\n" });
    g(w.work, "checkout", "develop"); await writeFile(join(w.work, "genesis/seed.json"), "{\"v\":\"trunk\"}\n"); g(w.work, "commit", "-am", "trunk bakes"); g(w.work, "push", "origin", "develop");
    const h = hands(w, { ci: async () => ({ state: "green", why: "" }) });
    const v = await land(ask(`bench/ahi/a.bakes@${a}`), h);
    assert.equal(v.outcome, "landed", v.why);
    assert.equal(g(w.origin, "show", "develop:genesis/seed.json"), "{\"v\":\"trunk\"}", "genesis takes the trunk's side");
    assert.throws(() => g(w.origin, "cat-file", "-e", "develop:genesis/cas/arm"), "the arm's genesis leaves whole, no stray blob");
    assert.equal(g(w.origin, "show", "develop:packages/alpha/src/a.ts"), "export const a = 11;", "the arm's work lands");
    assert.equal(h.baked.length, 1);
    assert.deepEqual(h.rewoke, []);

    g(w.work, "fetch", "origin"); g(w.work, "checkout", "-B", "develop", "origin/develop");
    const b = await w.arm("bench/kai/b.clash", { README: "arm\n" });
    g(w.work, "checkout", "develop"); await writeFile(join(w.work, "README"), "trunk\n"); g(w.work, "commit", "-am", "trunk moves"); g(w.work, "push", "origin", "develop");
    const c = hands(w, { ci: async () => ({ state: "green", why: "" }) });
    const r = await land(ask(`bench/kai/b.clash@${b}`), c);
    assert.equal(r.outcome, "refused");
    assert.deepEqual(c.rewoke.map((x) => [x.stream, x.sha]), [["lar:///ha.ka.ba/shrine/spirit/kai/b.clash", b]], "the stream that made the conflict wakes");
    assert.match(c.rewoke[0].why, /conflicts in README/);
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("a re-wake asks a resting stream once per head, never a breathing one", () => {
  const at = new Date("2026-12-17T09:00:00Z");
  assert.deepEqual(rewakeFieldsOf({ breath: "hum", subscribable: "om" }, "abc", at), { breath: "ask", asked: at.toISOString(), rewoke: "abc" });
  assert.equal(rewakeFieldsOf({ breath: "hum", subscribable: "om", rewoke: "abc" }, "abc", at), null, "once per head");
  assert.equal(rewakeFieldsOf({ breath: "om", subscribable: "om" }, "abc", at), null, "a body still breathes on it");
  assert.equal(rewakeFieldsOf({ breath: "hum" }, "abc", at), null, "a stream whose summons burned asks no body");
  assert.equal(rewakeFieldsOf(null, "abc", at), null);
});

test("the bake names the bench's own genesis, never the image's LAR_GENESIS", async () => {
  const before = process.env.LAR_GENESIS;
  process.env.LAR_GENESIS = "/app/genesis";
  try {
    const seen = [];
    await bakeLanding("/forge/benches/b1", { git: async (args) => { if (args.includes("--quiet")) return; }, run: async (cmd, args, opts) => { seen.push(opts?.env?.LAR_GENESIS); } });
    assert.deepEqual(seen, Array(4).fill("/forge/benches/b1/genesis/"));
  } finally { if (before === undefined) delete process.env.LAR_GENESIS; else process.env.LAR_GENESIS = before; }
});

test("the bake commits what the build and bake wrote, nothing where they stood still, then reads parity", async () => {
  const w = await world();
  try {
    g(w.work, "checkout", "develop");
    const ran = [];
    const git = async (args) => g(w.work, ...args.slice(2));
    const still = await bakeLanding(w.work, { git, run: async (cmd, args) => { ran.push([cmd, ...args].join(" ")); } });
    assert.equal(still.moved, false);
    // RED the bake re-stamps the tw5 build it moved, so type-parity reads the landed dist as built from its source (the proof's red).
    assert.deepEqual(ran, ["pnpm --filter @lararium/tw5 build:heleuma", "pnpm --filter @lararium/node build:genesis", "node tools/stamp-build.mjs . --pkg lararium-tw5", "bash tools/genesis-parity-witness.sh"]);
    const moved = await bakeLanding(w.work, { git, run: async (cmd) => { if (cmd === "pnpm") { await mkdir(join(w.work, "genesis"), { recursive: true }); await writeFile(join(w.work, "genesis/seed.json"), "{}\n"); await writeFile(join(w.work, "README"), "rebuilt\n"); } } });
    assert.equal(moved.moved, true);
    assert.equal(g(w.work, "log", "-1", "--format=%s"), BAKE_MESSAGE);
    assert.deepEqual(g(w.work, "show", "--name-only", "--format=", "HEAD").split("\n").sort(), ["README", "genesis/seed.json"]);
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("a landing whose build cache skipped the stamp writer still commits the canon stamp the bake restamps (a-landing-leaves-its-stamp-behind)", async () => {
  const w = await world();
  try {
    g(w.work, "checkout", "develop");
    const stamp = "bags/lararium/ha.ka.ba/lararium/mesh/uds-channel-seat.mem";
    await mkdir(join(w.work, dirname(stamp)), { recursive: true });
    await writeFile(join(w.work, stamp), "source-sha256 = \"old\"\n");
    g(w.work, "add", "-A"); g(w.work, "commit", "-qm", "stamp at its old digest");
    const git = async (args) => g(w.work, ...args.slice(2));
    // The tw5 cache HIT ran no writer; only the bake's own `build:heleuma` step restamps the anchor, as sync-heleuma does on drift.
    const run = async (cmd, args) => { if (args.includes("build:heleuma")) await writeFile(join(w.work, stamp), "source-sha256 = \"new\"\n"); };
    const baked = await bakeLanding(w.work, { git, run });
    assert.equal(baked.moved, true, "the restamped anchor rides the landing");
    assert.equal(g(w.work, "log", "-1", "--format=%s"), BAKE_MESSAGE);
    assert.deepEqual(g(w.work, "show", "--name-only", "--format=", "HEAD").split("\n"), [stamp]);
    assert.equal(g(w.work, "status", "--porcelain"), "", "no fresh build finds the stamp stale");
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("a body's end pushes what its bench holds and readies a head the trunk lacks; a head the trunk holds readies nothing", async () => {
  const w = await world();
  try {
    const branch = "bench/ahi/ah.lands.everywhere";
    g(w.work, "checkout", "-B", branch, "origin/develop");
    await writeFile(join(w.work, "packages/alpha/src/a.ts"), "export const a = 12;\n");
    g(w.work, "commit", "-am", "never pushed");
    const head = g(w.work, "rev-parse", "HEAD");
    const readied = [];
    const git = async (args) => g(w.work, ...args.slice(2));
    const seats = [];
    const r = await benchReadies({ bench: w.work, branch }, { git, era: () => "alpha", aside: async () => null, trunk: (at) => { seats.push(at); return "develop"; }, ready: async (record) => { readied.push(record); } });
    assert.equal(r.readied, true, r.why);
    assert.deepEqual(seats, [{ forge: NODE_FORGE, repo: repoNameOf(w.origin) }], "the bench's trunk reads off the entry for the repo it clones");
    assert.deepEqual([readied[0].forge, readied[0].repo, readied[0].seat], [NODE_FORGE, repoNameOf(w.origin), seatWordOf(seatNow)], "the record names the bench's seat, so its head queues with that seat's gates");
    assert.equal(g(w.origin, "rev-parse", branch), head, "no commit sits private on the bench through its reap");
    const tree = g(w.work, "rev-parse", "HEAD^{tree}");
    assert.deepEqual(readied, [benchRecordOf({ head, tree, branch, touches: ["packages/alpha/src/a.ts"], tier: "small", seat: seatNow })]);
    assert.deepEqual(readied[0], { seat: seatWordOf(seatNow), ...seatNow, branch, head, state: "ready", why: "", by: "", tree, staged: tree, build: "landing", tests: "", touches: "packages/alpha/src/a.ts", tier: "small" }, "the record carries every field, so a write in place overwrites a set-aside whole");
    g(w.work, "checkout", "develop"); g(w.work, "merge", "--ff-only", head); g(w.work, "push", "origin", "develop"); g(w.work, "checkout", branch);
    const again = await benchReadies({ bench: w.work, branch }, { git, aside: async () => null, trunk: () => "develop", ready: async () => { throw new Error("no ready owed"); } });
    assert.deepEqual([again.pushed, again.readied], [true, false]);
    assert.match((await benchReadies({ bench: w.work, branch: "develop" }, { git, aside: async () => null, trunk: () => "develop", ready: async () => {} })).why, /names no arm's bench/);
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("a bench whose body made no commit past its cut pushes nothing and readies nothing when the trunk moves past the cut (the-fold.reads-its-own.commits)", async () => {
  const w = await world();
  try {
    const branch = "bench/pueo/the-patch.keeps-its.witness";
    g(w.work, "checkout", "-B", branch, "origin/develop");
    const cut = g(w.work, "rev-parse", "HEAD");
    g(w.work, "update-ref", BENCH_CUT_REF, cut);
    // The trunk moves on under the bench: another hand lands, so the trunk holds the bench's cut.
    g(w.work, "checkout", "-B", "elsewhere", "origin/develop");
    await writeFile(join(w.work, "packages/alpha/src/a.ts"), "export const a = 13;\n");
    g(w.work, "commit", "-am", "an unrelated landing");
    g(w.work, "push", "origin", "HEAD:develop");
    g(w.work, "checkout", branch);
    const git = async (args) => g(w.work, ...args.slice(2));
    const r = await benchReadies({ bench: w.work, branch }, { git, era: () => "alpha", aside: async () => null, trunk: () => "develop", ready: async () => { throw new Error("no ready owed"); } });
    assert.deepEqual([r.pushed, r.readied], [false, false], r.why);
    assert.match(r.why, /no commit of its own past its cut/);
    assert.throws(() => g(w.origin, "rev-parse", "--verify", "-q", `refs/heads/${branch}`), "an unborn stream's branch never reaches the origin");
    // One commit of its own past the cut readies as ever.
    await writeFile(join(w.work, "packages/alpha/src/a.ts"), "export const a = 14;\n");
    g(w.work, "commit", "-am", "its own");
    const own = await benchReadies({ bench: w.work, branch }, { git, era: () => "alpha", aside: async () => null, trunk: () => "develop", ready: async () => {} });
    assert.deepEqual([own.pushed, own.readied], [true, true], own.why);
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("the host seat walks every held crest and answers on its record; once none stays held, its hand act reads answered", async () => {
  const AT = { forge: NODE_FORGE, repo: "amorphous-dreams-Synthetic-Dream-Machine" };
  const crest = (key, breath, at = AT) => ({ title: `lar:///ha.ka.ba/shrine/sprite/talos/crest-${key}`, tags: "crest", breath, "caused-by": "bench/p/a.b@abc1234 bench/q/c.d@def5678", target: "develop", ...at });
  // a held crest of another repo stays held for the seat that clones that repo
  const records = { b: crest("b", "held"), a: crest("a", "landed"), c: crest("c", "held"), d: crest("d", "held", { forge: NODE_FORGE, repo: "amorphous-dreams-TiddlyWiki5" }) };
  assert.deepEqual(seatAskOf(records.b).ask.heads, [{ branch: "bench/p/a.b", sha: "abc1234" }, { branch: "bench/q/c.d", sha: "def5678" }]);
  assert.equal(seatAskOf(records.a), null, "a landed crest asks the seat nothing");
  assert.equal(seatAskOf({ ...records.b, tags: "" }), null);
  const walked = [], puts = [];
  const lands = (outcomes) => seatLands({ titles: async () => Object.values(records).map((r) => r.title).reverse(), read: async (t) => Object.values(records).find((r) => r.title === t),
    walk: async (open) => { walked.push(open.title); return { outcome: outcomes.shift() }; }, put: async (title, fields) => { puts.push({ title, fields }); }, at: AT });
  await lands(["landed", "held"]);
  assert.deepEqual(walked.map((t) => t.slice(-1)), ["b", "c"], "held crests of the seat's own repo only, in title order");
  assert.deepEqual(puts, [], "a crest still held keeps the hand act asked");
  await lands(["landed", "landed"]);
  assert.deepEqual(puts, [{ title: SEAT_ACT, fields: { state: "answered" } }]);
});

test("the whole-tier sweep reads CI's verdict on the landed trunk head and answers on its own record, speaking to no arm", async () => {
  const w = await world();
  try {
    w.fetch();
    const trunk = g(w.origin, "rev-parse", "develop");
    const sweep = (sha) => ({ title: "lar:///ha.ka.ba/shrine/sprite/talos/crest-5eed", asked: "s", kind: "land", ask: { heads: [{ branch: "develop", sha }], target: "develop", forge: NODE_FORGE, repo: "r", sweep: true } });
    const read = [];
    const green = hands(w, { ci: async (branch, sha) => { read.push(`${branch}@${sha}`); return { state: "green", why: "run 9 completed success" }; } });
    const v = await land(sweep(trunk.slice(0, 10)), green);
    assert.equal(v.outcome, "landed");
    assert.deepEqual(read, [`develop@${trunk}`], "the sweep reads CI at the full trunk sha");
    assert.deepEqual(green.appends, [], "a sweep speaks to no arm");
    assert.deepEqual(green.ran, [], "no local suite runs");
    const red = hands(w, { ci: async () => ({ state: "red", why: "run 9 completed failure" }) });
    assert.match((await land(sweep(trunk), red)).why, /red: run 9 completed failure: fix forward/);
    const wait = hands(w, { ci: async () => ({ state: "unread", why: "run 9 still reads in_progress" }) });
    assert.equal((await land(sweep(trunk), wait)).outcome, "ask");
    assert.deepEqual(wait.puts, [], "a run still going asks again and writes nothing");
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("RED a trunk holding `/` (dev/sdm-integration) lands, cuts and reads whole: the land walk merges onto it, the seat's trunk fact names it, and a bench readies off it", async () => {
  const TRUNK = "dev/sdm-integration";
  const w = await world(TRUNK);
  try {
    const sha = await w.arm("bench/ahi/slash.rides.whole", { "README": "slash\n" });
    const bare = ask(`bench/ahi/slash.rides.whole@${sha}`);
    const h = hands(w, { trunk: TRUNK });
    const v = await land({ ...bare, ask: { ...bare.ask, target: null } }, h);
    assert.equal(v.outcome, "landed", v.why);
    assert.equal(g(w.origin, "rev-parse", `${TRUNK}^2`), sha, "the head merges onto the slashed trunk");
    assert.equal(g(w.origin, "log", "-1", "--format=%s", TRUNK), mergeMessage("bench/ahi/slash.rides.whole", TRUNK));
    assert.deepEqual(h.puts.find((p) => p.title === trunkFactTitle(seatNow))?.fields, { head: v.landed, branch: TRUNK, ...seatNow, place: "forge-node" });
    assert.match(h.appends[0].text, / on dev\/sdm-integration as [0-9a-f]+/);
    const branch = "bench/ahi/slash.readies";
    g(w.work, "fetch", "origin"); g(w.work, "checkout", "-B", branch, `origin/${TRUNK}`);
    await writeFile(join(w.work, "README"), "ready\n"); g(w.work, "commit", "-am", "ready");
    const git = async (args) => g(w.work, ...args.slice(2));
    const readied = [];
    const r = await benchReadies({ bench: w.work, branch }, { git, era: () => "alpha", aside: async () => null, trunk: () => TRUNK, ready: async (record) => { readied.push(record); } });
    assert.equal(r.readied, true, r.why);
    assert.equal(readied[0].branch, branch);
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("RED a body's end writes the seat's bench slot into the stream child its branch names, in the forge wiki where Talos reads it", async () => {
  const { readyArgsOf, RUN_RECIPE, benchFilterOf } = await import("./talos-land.mjs");
  assert.equal(RUN_RECIPE, "forge");
  const record = { ...seatNow, branch: "bench/ahi/a.b.c", head: "r" };
  assert.deepEqual(readyArgsOf(record), ["put", `title=lar://forge/ha.ka.ba/shrine/spirit/ahi/a.b.c#/bench/${seatWordOf(seatNow)}`, `fields=${JSON.stringify(record)}`]);
  assert.throws(() => readyArgsOf({ ...record, repo: "" }), /names no bench slot/);
  assert.equal(benchFilterOf("field:state[ready]"), "[prefix[lar:///ha.ka.ba/shrine/spirit/]regexp[#/bench/]field:state[ready]]", "every bench slot under every shrine, one step narrowing it");
});

// THE ANSWER LANDS ON EVERY EXIT (talos.land.reads-its-bench, 2026-12-18): a walk that throws before its bench stands still
// answers on the crest, so no crest keeps breathing `ask` past a throw.
test("RED a walk that throws before its bench stands answers fault on the crest, naming why", async () => {
  const w = await world();
  try {
    const a = await w.arm("bench/ahi/a.throw", { "packages/alpha/src/a.ts": "export const a = 3;\n" });
    const gone = "git fetch failed with exit 128";
    const h = hands(w);
    h.refresh = async () => { throw Object.assign(new Error(gone), { code: "ENOENT" }); };
    const verdict = await land(ask(`bench/ahi/a.throw@${a}`), h);
    assert.equal(verdict.outcome, "fault");
    assert.match(verdict.why, /talos-hand-broken: .*128/);
    assert.equal(h.puts.at(-1).title, ask().title);
    assert.equal(h.puts.at(-1).fields.breath, "fault");
    // a crest naming no target reads its seat's trunk first; a trunk read that throws answers the same way
    const t = hands(w);
    t.trunk = async () => { throw new Error(gone); };
    const open = ask(`bench/ahi/a.throw@${a}`);
    const untargeted = await land({ ...open, ask: { ...open.ask, target: null } }, t);
    assert.equal(untargeted.outcome, "fault");
    assert.equal(t.puts.at(-1).fields.breath, "fault");
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

// THE WALK READS ITS BENCH: the forge's code tree links into the host's live checkout, which a hand moves under the running forge;
// the CI reader the walk runs comes off the land bench's own tree, cut at the trunk it lands on.
test("RED a beta landing reads CI through the land bench's own tree, never the forge's code tree", async () => {
  const w = await world();
  try {
    const a = await w.arm("bench/ahi/a.tree", { "packages/alpha/src/a.ts": "export const a = 4;\n" });
    const trees = [];
    const h = hands(w, { era: "beta", ci: async (_branch, _sha, tree) => { trees.push(tree); return { state: "green", why: "run 1" }; } });
    const green = await land(ask(`bench/ahi/a.tree@${a}`), h);
    assert.equal(green.outcome, "landed", green.why);
    assert.equal(trees.length, 1);
    assert.ok(typeof trees[0] === "string" && trees[0].startsWith(join(w.benches, "talos-")), `the reader names the land bench: ${trees[0]}`);
    // the reader runs the tree's own tools/ci-verdict.mjs, in that tree
    const tree = join(w.root, "tree");
    await mkdir(join(tree, "tools"), { recursive: true });
    await writeFile(join(tree, "tools/ci-verdict.mjs"), "process.stdout.write(JSON.stringify({ state: 'green', why: process.cwd() }));\n");
    const read = await ciRead("develop", a, { tree });
    assert.equal(read.state, "green");
    assert.equal(read.why, tree);
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

// THE SWEEP READS A PINNED TREE: CI's reader runs from a detached tree cut at the landed trunk sha, never the forge's code tree
// (the live checkout a hand moves); the tree leaves the mirror once the sweep answers.
test("RED a sweep reads CI through a tree pinned to the landed sha, then removes it", async () => {
  const w = await world();
  try {
    const trunk = g(w.origin, "rev-parse", "develop");
    const sweep = { title: "lar:///ha.ka.ba/shrine/sprite/talos/crest-feedfacefeedface", asked: "x", kind: "land", ask: { heads: [{ branch: "develop", sha: trunk }], target: "develop", forge: NODE_FORGE, repo: "r", sweep: true } };
    const heads = [];
    const h = hands(w, { ci: async (_branch, _sha, tree) => { heads.push(tree ? g(tree, "rev-parse", "HEAD") : null); return { state: "green", why: "run 5" }; } });
    assert.equal((await land(sweep, h)).outcome, "landed");
    assert.deepEqual(heads, [trunk], "the reader's tree stands at the landed sha");
    assert.doesNotMatch(g(w.mirror, "worktree", "list"), /talos-sweep-/, "the pinned tree leaves once the sweep answers");
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

// THE CI READ FINDS ITS TREE (talos.ci-read.finds-its-tree): the forge's reap sweeps every clean, landed, unclaimed worktree, and
// a sweep's pinned tree reads clean and landed by design, so the reap took it between two paced reads and the next read spawned
// in a cwd gone (`spawn node ENOENT`), holding every landing. The sweep claims its tree for its whole wait and cuts it again at the
// landed sha where it stands absent before a read; a read whose tree stands absent says so in words a hand can act on.
test("RED a sweep claims its pinned tree through every read and re-cuts it at the landed sha where a reap took it", async () => {
  const w = await world();
  try {
    const trunk = g(w.origin, "rev-parse", "develop");
    const sweep = { title: "lar:///ha.ka.ba/shrine/sprite/talos/crest-feedfacefeedface", asked: "x", kind: "land", ask: { heads: [{ branch: "develop", sha: trunk }], target: "develop", forge: NODE_FORGE, repo: "r", sweep: true } };
    const claimed = new Set(), heads = [], held = [];
    const states = ["unread", "green"];
    const h = {
      ...hands(w, { ci: async (_branch, _sha, tree) => {
        held.push(claimed.has(tree));
        heads.push(existsSync(tree) ? g(tree, "rev-parse", "HEAD") : null);
        // the reap's act on a clean landed bench: the worktree leaves the mirror between the reads
        g(w.mirror, "worktree", "remove", "--force", tree);
        return { state: states.shift(), why: "run 7" };
      } }),
      claim: (bench) => { claimed.add(bench); return bench; },
      release: (bench) => { claimed.delete(bench); },
    };
    assert.equal((await land(sweep, h)).outcome, "ask", "a run still going asks again");
    const v = await land(sweep, h);
    assert.equal(v.outcome, "landed", v.why);
    assert.deepEqual(heads, [trunk, trunk], "each read finds its tree standing at the landed sha");
    assert.deepEqual(held, [true, true], "the tree stands claimed while the reader reads it");
    assert.equal(claimed.size, 0, "the claim leaves once the sweep answers");
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("RED a CI read whose tree stands absent names the absent tree, never a bare spawn ENOENT", async () => {
  const root = await mkdtemp(join(tmpdir(), "talos-gone-"));
  const gone = join(root, "reaped");
  const read = await ciRead("develop", "82788b4708", { tree: gone });
  assert.equal(read.state, "unreadable");
  assert.match(read.why, new RegExp(`no tree stands at ${gone.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
  assert.match(read.why, /82788b4708/);
  assert.doesNotMatch(read.why, /ENOENT/);
  await rm(root, { recursive: true, force: true });
});

// A CREST'S PARALLEL DRAFT ASKS NOTHING (talos.crest.reads-one-record): the CRDT stands a losing write as `Draft of '<crest>' by
// <actor>`, which keeps the crest's tag and breath; no listing walks it, and no answer lands on it.
test("RED every crest listing reads live crests only: a draft breathing held or ask asks neither the seat nor the forge", async () => {
  const { SEAT_FILTER } = await import("./talos-land.mjs");
  const { CREST } = await import("../packages/lararium-tw5/src/vulcan-pass.ts");
  const crest = "lar:///ha.ka.ba/shrine/sprite/talos/crest-07f6311b111df03d";
  const live = { title: crest, tags: "crest", breath: "held", subscribable: "land", "caused-by": "bench/p/a.b@abc1234", target: "develop", forge: NODE_FORGE, repo: "r" };
  const draft = { ...live, title: `Draft of '${crest}' by 70760ce405e9220f0976bf5c4efea269`, "draft.of": crest, "draft.title": crest, "lar-conflict-fields": "*" };
  assert.notEqual(seatAskOf(live), null);
  assert.equal(seatAskOf(draft), null, "the host seat walks no draft");
  assert.notEqual(askOf({ ...live, breath: "ask" }), null);
  assert.equal(askOf({ ...draft, breath: "ask" }), null, "the forge takes no draft as an ask");
  assert.equal(askOf({ ...live, breath: "ask", "draft.of": crest }), null, "a draft reads by its draft.of, whatever its title");
  assert.equal(SEAT_FILTER, `[prefix[${CREST}]!is[draft]]`, "the seat lists the crest root, drafts aside");
});

test("RED a walk logs one line per answer with its heads: landed, contained, refused, held", async () => {
  const { walkLine } = await import("./talos-land.mjs");
  const open = { title: "lar:///ha.ka.ba/shrine/sprite/talos/crest-161bf77a42367c9f", ask: { heads: [{ branch: "bench/p/a.b", sha: "abc1234" }, { branch: "bench/q/c.d", sha: "def5678" }] } };
  const at = "lar:///ha.ka.ba/shrine/sprite/talos/crest-161bf77a42367c9f";
  assert.equal(walkLine(open, { outcome: "landed", landed: "0bfd4ad72d" }), `${at}: landed bench/p/a.b@abc1234 bench/q/c.d@def5678 as 0bfd4ad72d`);
  assert.equal(walkLine(open, { outcome: "landed", contained: true, landed: "0bfd4ad72d", why: "contained: every commit" }), `${at}: contained bench/p/a.b@abc1234 bench/q/c.d@def5678 at 0bfd4ad72d`);
  assert.equal(walkLine(open, { outcome: "refused", red: ["bench/q/c.d"], why: "the merge conflicts" }), `${at}: refused bench/p/a.b@abc1234 bench/q/c.d@def5678 (red bench/q/c.d): the merge conflicts`);
  assert.equal(walkLine(open, { outcome: "held", gate: "tools/*.test.mjs", why: "host gate" }), `${at}: held bench/p/a.b@abc1234 bench/q/c.d@def5678 for tools/*.test.mjs: host gate`);
  const { actOn } = await import("./forge-launch.mjs");
  const said = [];
  await actOn({ ...open, kind: "land" }, async () => {}, { talos: async () => ({ outcome: "landed", contained: true, landed: "0bfd4ad72d" }), say: (l) => said.push(l) });
  assert.deepEqual(said, [`${at}: contained bench/p/a.b@abc1234 bench/q/c.d@def5678 at 0bfd4ad72d`], "a landed walk writes its line");
  said.length = 0;
  await actOn({ ...open, kind: "land" }, async () => {}, { talos: async () => { throw new Error("ENOENT x.tid"); }, say: (l) => said.push(l) });
  assert.equal(said.length, 1);
  assert.match(said[0], /: fault bench\/p\/a\.b@abc1234 bench\/q\/c\.d@def5678: talos-hand-broken: ENOENT x\.tid$/);
});

// ONE ROAD FOR EVERY ARM (forge.readies.every-bench, the operator 2026-12-18): the forge readies any pushed `bench/<pet>/<bearing>`
// head its mirror's fetch finds that the trunk lacks and no live body holds, so an arm that pushed from the host and a hummed body
// reach Talos by the same `build=landing` run fact; no arm lays its own.
test("RED a pushed bench head with no body readies once; a head the trunk holds never readies; a held head waits; touches names the changed paths", async () => {
  const { pushedReadies } = await import("./talos-land.mjs");
  const w = await world();
  try {
    const host = await w.arm("bench/ahi/host.pushes.alone", { "packages/alpha/src/a.ts": "export const a = 2;\n", "tools/x.mjs": "x\n" });
    const breathing = await w.arm("bench/lua/body.still.breathes", { "README": "breathing\n" });
    const landed = await w.arm("bench/kai/trunk.took.it", { "README": "landed\n" });
    g(w.work, "push", "origin", `${landed}:refs/heads/develop`);
    await w.arm("lane/not-a-bench", { "README": "lane\n" });
    w.fetch();
    const facts = {}, readied = [];
    const git = async (args) => execFileSync("git", args, { encoding: "utf8" });
    const ports = (era = "alpha") => ({
      git, mirror: w.mirror, trunk: () => "develop", era: () => era,
      held: async (branch) => branch === "bench/lua/body.still.breathes", lift: async () => { throw new Error("no lift owed"); },
      records: async () => Object.values(facts),
      ready: async (record) => { readied.push([record.branch, record]); facts[benchTitleOf(record, record.branch)] = { title: benchTitleOf(record, record.branch), ...record }; },
    });
    const first = await pushedReadies(seatNow, ports());
    const tree = g(w.mirror, "rev-parse", `${host}^{tree}`);
    assert.deepEqual(readied, [["bench/ahi/host.pushes.alone", { seat: seatWordOf(seatNow), ...seatNow, branch: "bench/ahi/host.pushes.alone", head: host, state: "ready", why: "", by: "", tree, staged: tree, build: "landing", tests: "", touches: "packages/alpha/src/a.ts tools/x.mjs", tier: "small" }]], "only the bodiless head the trunk lacks readies, its touches the paths it changes against the trunk");
    assert.deepEqual(first.find((r) => r.branch === "bench/lua/body.still.breathes"), { branch: "bench/lua/body.still.breathes", rev: breathing, readied: false, why: "a live body holds its bench; its end readies it" });
    assert.ok(!first.some((r) => r.branch === "bench/kai/trunk.took.it" && r.readied), "a head the trunk holds never readies");
    await pushedReadies(seatNow, ports());
    assert.equal(readied.length, 1, "a head already readied readies once");
    const slot = facts[benchTitleOf(seatNow, "bench/ahi/host.pushes.alone")];
    delete slot.build;
    delete slot.staged;
    await pushedReadies(seatNow, ports());
    assert.equal(readied.length, 2, "an incomplete ready record at the same head gets repaired");
    assert.equal(facts[slot.title].build, "landing");
    assert.equal(facts[slot.title].staged, tree);
    const moved = await w.arm("bench/ahi/host.pushes.alone", { "README": "moved\n" });
    w.fetch();
    await pushedReadies(seatNow, ports("beta"));
    assert.deepEqual([readied.length, readied[2][1].head, readied[2][1].tier], [3, moved, "whole"], "a moved head readies again, its tier read off the era");
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

// THE BENCH RESTS ON ITS BEARING (mantle.holds.intent, the operator 2026-12-18): a seat's bench branch keeps one slot in its stream child, `state` naming
// `ready` or `kapae`. The forge readies no head a kapae record names, a different head pushed on the branch overwrites the record at
// `ready` (the set-aside falls out), and the forge removes every record of its own seat whose branch left that seat's mirror: no
// commit lookup, and another seat's record never lifts on this mirror.
test("RED the forge readies no head a kapae record names; a new head overwrites it at ready; a record whose branch left its own seat's mirror lifts", async () => {
  const { pushedReadies } = await import("./talos-land.mjs");
  const w = await world();
  try {
    const set = await w.arm("bench/ahi/set.down.once", { "README": "set down\n" });
    const left = await w.arm("bench/kai/branch.left", { "README": "left\n" });
    w.fetch();
    g(w.origin, "branch", "-D", "bench/kai/branch.left");
    w.fetch();
    const by = "lar:///ha.ka.ba/memory/rulings/patch-retired";
    const elsewhere = { forge: NODE_FORGE, repo: "another-repo" };
    const at = (seat, branch, fields) => ({ title: benchTitleOf(seat, branch), seat: seatWordOf(seat), ...seat, branch, hash: "h", ...fields });
    const records = new Map([
      at(seatNow, "bench/ahi/set.down.once", { head: set, state: "kapae", why: "a measurement retired the patch", by }),
      at(seatNow, "bench/kai/branch.left", { head: left, state: "kapae", why: "on the delete list", by }),
      at(seatNow, "bench/lua/never.here", { head: "0".repeat(40), state: "ready", tree: "t" }),
      at(elsewhere, "bench/kai/branch.left", { head: left, state: "kapae", why: "another repo's word", by }),
    ].map((r) => [r.title, r]));
    const readied = [], lifted = [];
    const ports = {
      git: async (args) => execFileSync("git", args, { encoding: "utf8" }), mirror: w.mirror, trunk: () => "develop", era: () => "alpha",
      held: async () => false,
      records: async () => [...records.values()],
      ready: async (record) => { readied.push([record.branch, record.head]); const title = benchTitleOf(record, record.branch); records.set(title, { ...records.get(title), ...record, title }); },
      lift: async (record) => { lifted.push(record.title); records.delete(record.title); },
    };
    const first = await pushedReadies(seatNow, ports);
    assert.deepEqual(readied, [], "a head a kapae record names readies nothing");
    assert.deepEqual(first.find((r) => r.branch === "bench/ahi/set.down.once"), { branch: "bench/ahi/set.down.once", rev: set, readied: false, why: `set aside by ${by}: a measurement retired the patch` });
    assert.deepEqual(lifted.sort(), [benchTitleOf(seatNow, "bench/kai/branch.left"), benchTitleOf(seatNow, "bench/lua/never.here")].sort(), "every record of this seat whose branch left this mirror lifts, whatever its state and whether the mirror ever held its head");
    assert.ok(records.has(benchTitleOf(elsewhere, "bench/kai/branch.left")), "another seat's record of the same branch name never lifts on this mirror");
    assert.deepEqual(first.find((r) => r.lifted && r.branch === "bench/kai/branch.left"), { branch: "bench/kai/branch.left", rev: left, readied: false, lifted: true, why: "bench/kai/branch.left left the mirror; its record lifts" });
    const moved = await w.arm("bench/ahi/set.down.once", { "README": "pushed again\n" });
    w.fetch();
    await pushedReadies(seatNow, ports);
    assert.deepEqual(readied, [["bench/ahi/set.down.once", moved]], "a different head on the branch overwrites the record");
    assert.deepEqual([records.get(benchTitleOf(seatNow, "bench/ahi/set.down.once")).state, records.get(benchTitleOf(seatNow, "bench/ahi/set.down.once")).why], ["ready", ""], "the overwrite lifts the set-aside in place");
    await pushedReadies(seatNow, ports);
    assert.equal(readied.length, 1, "a ready record at the head readies once");
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("RED a body's end pushes its bench yet readies no head its seat's kapae record names", async () => {
  const w = await world();
  try {
    const branch = "bench/ahi/end.set.aside";
    g(w.work, "checkout", "-B", branch, "origin/develop");
    await writeFile(join(w.work, "README"), "set aside at the end\n");
    g(w.work, "commit", "-am", "set aside");
    const head = g(w.work, "rev-parse", "HEAD");
    const git = async (args) => g(w.work, ...args.slice(2));
    const asked = [];
    const r = await benchReadies({ bench: w.work, branch }, { git, era: () => "alpha", trunk: () => "develop", aside: async (seat, b) => { asked.push([seat, b]); return { head, state: "kapae", why: "landed under another commit", by: "talos/the-branch.sets-aside" }; }, ready: async () => { throw new Error("no ready owed"); } });
    assert.deepEqual(r, { pushed: true, readied: false, why: "set aside by talos/the-branch.sets-aside: landed under another commit" });
    assert.deepEqual(asked, [[seatNow, branch]], "the end reads its own seat's record");
    assert.equal(g(w.origin, "rev-parse", branch), head, "the push still lands, so no commit sits private through the reap");
    const readied = [];
    const past = await benchReadies({ bench: w.work, branch }, { git, era: () => "alpha", trunk: () => "develop", aside: async () => ({ head: "0".repeat(40), state: "kapae", why: "an older head", by: "x" }), ready: async (record) => { readied.push(record.head); } });
    assert.deepEqual([past.readied, readied], [true, [head]], "a kapae record naming another head reads past this one");
    const ready = await benchReadies({ bench: w.work, branch }, { git, era: () => "alpha", trunk: () => "develop", aside: async () => ({ head, state: "ready" }), ready: async (record) => { readied.push(record.head); } });
    assert.equal(ready.readied, true, "a ready record at the head sets nothing aside");
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

// THE WALK MERGES MEMES WITH A BUILT SHORE IT ALREADY HOLDS (talos.walk.merges-memes): the mirror names the seal driver as the
// reality tunnel installs it (a path the worktree top resolves), and a land bench cut from the mirror carries the driver's file
// but no build, so the driver there leaves every seal conflict standing. The walk names the driver of the tree it runs from.
test("RED a crest of two heads that each re-seal one .mem in its own slot lands both: the walk merges with its own tree's built shore", async () => {
  const { readFileSync } = await import("node:fs");
  const { stampCarrier, verifyBcc } = await distModule(SHORE, "packages/lararium-memetic-frame/dist/index.js", "talos-land.test", "pnpm --filter @lararium/memetic-frame build");
  const { CARRIER_TYPE } = await distModule(SHORE, "packages/lararium-mesh/dist/carrier-type.js", "talos-land.test", "pnpm --filter @lararium/mesh build");
  const TITLE = "lar:///ha.ka.ba/lares/test/walk-merges-memes";
  const carrier = (lines) => stampCarrier(["<<!DOCTYPE type=`memetic-wikitext+tiddlywiki` spec=`lar:///ha.ka.ba/lares/api/pono/memetic-wikitext`>>", "",
    `<<^ code=\`&#x0001;\` from=\`?\` to=\`${TITLE}\`>>`, "<<^ code=`&#x0002;`>>", "", "```toml meta", `title = "${TITLE}"`, `type  = "${CARRIER_TYPE}"`, "```", "",
    ...lines, "", "<<^ code=`&#x0003;`>>", "", "<<^ code=`&#x0004;` to=`?`>>", ""].join("\n"));
  const BODY = ["! Walk merge", "", "The first paragraph holds.", "", "The middle paragraph holds.", "", "The last paragraph holds."];
  const edit = (at, line) => BODY.map((l, i) => (i === at ? line : l));
  const w = await world();
  try {
    await mkdir(join(w.work, "tools"), { recursive: true });
    await writeFile(join(w.work, ".gitattributes"), "*.mem text eol=lf merge=mem-seal\n");
    await writeFile(join(w.work, "tools/mem-merge-driver.mjs"), readFileSync(join(SHORE, "tools/mem-merge-driver.mjs"), "utf8"));
    await writeFile(join(w.work, "c.mem"), carrier(BODY));
    g(w.work, "add", "-A"); g(w.work, "commit", "-m", "carrier"); g(w.work, "push", "origin", "develop");
    g(w.mirror, "config", "merge.mem-seal.driver", "node tools/mem-merge-driver.mjs %O %A %B %P %L");
    const a = await w.arm("bench/ahi/a.reseals.first", { "c.mem": carrier(edit(2, "The first paragraph moved on a.")) });
    const b = await w.arm("bench/kai/b.reseals.last", { "c.mem": carrier(edit(6, "The last paragraph moved on b.")) });
    const h = hands(w);
    const v = await land(ask(`bench/ahi/a.reseals.first@${a}`, `bench/kai/b.reseals.last@${b}`), h);
    assert.equal(v.outcome, "landed", v.why);
    const landed = g(w.origin, "show", "develop:c.mem");
    assert.ok(landed.includes("The first paragraph moved on a.") && landed.includes("The last paragraph moved on b."), "both slots land");
    assert.equal(verifyBcc(landed + "\n"), "ok", "the landed carrier stands sealed");
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("the seal driver a walk names runs from the shore's own tree, its path quoted for the shell", () => {
  assert.equal(memSealDriverOf("/a b/tree"), `${JSON.stringify(process.execPath)} "/a b/tree/tools/mem-merge-driver.mjs" %O %A %B %P %L`);
});

// THE CI READ WEIGHS WHAT RAN (talos.the-ci-read.weighs-what-ran): runs on b7e1b3e4ff and b7bc67f2f4 failed in checkout on a
// connection timeout, and Talos refused the landings as code-red. A red: network re-runs the run's failed jobs once and holds the
// crest owed, never refused; a second network red (the run's own attempt count, never a clock) holds and names it, with no rerun.
test("RED a network red re-runs its failed jobs once and holds the crest owed; a second network red holds and names it", async () => {
  const reruns = [];
  const rerun = async (id) => { reruns.push(id); };
  const first = await weighNetwork({ state: "red", network: true, run: 50410203573, attempt: 1, why: "red: network — checkout" }, { rerun });
  assert.equal(first.state, "network");
  assert.deepEqual(reruns, [50410203573]);
  assert.match(first.why, /re-ran run 50410203573's failed jobs once/);
  const second = await weighNetwork({ state: "red", network: true, run: 50410203573, attempt: 2, why: "red: network — checkout" }, { rerun });
  assert.equal(second.state, "network");
  assert.deepEqual(reruns, [50410203573], "a second network red asks no rerun");
  assert.match(second.why, /second network red/);
  const refusedRerun = await weighNetwork({ state: "red", network: true, run: 7, attempt: 1, why: "w" }, { rerun: async () => { throw new Error("HTTP 403"); } });
  assert.equal(refusedRerun.state, "network");
  assert.match(refusedRerun.why, /HTTP 403/);
  // CONTROL: a code red and a green pass untouched
  const code = { state: "red", network: false, run: 8, attempt: 1, why: "w" };
  assert.equal(await weighNetwork(code, { rerun }), code);
  assert.deepEqual(reruns, [50410203573]);
  const r = (branch, state) => ({ branch, sha: "abcdef0123456789", state, why: "w" });
  const held = ciGateOf([r("a", "green"), r("b", "network")]);
  assert.equal(held.outcome, "held", "a network red holds the crest owed, never refused");
  assert.equal(held.seat, HOST_SEAT);
  // the reader's network word reaches the gate through ciRead, which re-runs through its port
  const tree = await mkdtemp(join(tmpdir(), "talos-net-"));
  await mkdir(join(tree, "tools"), { recursive: true });
  await writeFile(join(tree, "tools/ci-verdict.mjs"), "process.stdout.write(JSON.stringify({ state: 'red', network: true, run: 9, attempt: 1, why: 'red: network' })); process.exitCode = 1;\n");
  const read = await ciRead("develop", "abc", { tree, rerun });
  assert.equal(read.state, "network");
  assert.deepEqual(reruns, [50410203573, 9]);
  await rm(tree, { recursive: true, force: true });
});

// ── forge-hand.landing.hums-its-lane: a landing closes the lane its bench names, through the hum's own door ─────────────────────
import { landingHumWords } from "./talos-land.mjs";
/** Fold hands where the forge holds no stream and the home wiki holds the lane a harness om'd: `home` reads it, `hum` runs the door. */
function laneStore(home) {
  const said = { hums: [], burned: [], marks: [] };
  const hands = {
    read: async () => null,
    kulana: async () => { throw new Error("no kulana for a home lane"); },
    burn: async (t) => { said.burned.push(t); }, twin: async () => true, mark: async (t, f) => { said.marks.push([t, f]); },
    home: async (title) => home.get(title) ?? null,
    hum: async (pet, stream, words) => {
      said.hums.push({ pet, stream, words });
      const was = home.get(stream);
      home.set(stream, { ...was, hummed: true });
      return { hummed: true };
    },
  };
  return { hands, said };
}

test("RED a landed bench whose lane breathes om in the home wiki hums closed at its landing, through the hum door, once", async () => {
  const lane = "lar:///ha.ka.ba/shrine/spirit/ferry/ferry.crosses.river";
  const home = new Map([[lane, { fields: { title: lane, breath: "om", text: "brief" }, hummed: false }]]);
  const { hands, said } = laneStore(home);
  const runs = async () => [{ title: "r", head: "a".repeat(40), branch: "bench/ferry/ferry.crosses.river" }];
  const first = await trunkFolds({ forge: "node", repo: "r" }, "c".repeat(40), { runs, contains: async () => true, folds: hands });
  assert.deepEqual(first.hummed, [lane], "the landing hums the lane its body never hummed");
  assert.deepEqual([first.folded, first.waits, first.broke], [[], [], []]);
  assert.equal(said.hums.length, 1);
  assert.deepEqual([said.hums[0].pet, said.hums[0].stream], ["ferry", lane], "the hum names the pet and its stream, as a spirit's own return does");
  assert.equal(said.hums[0].words, landingHumWords({ branch: "bench/ferry/ferry.crosses.river", sha: "a".repeat(10) }));
  assert.deepEqual([said.burned, said.marks], [[], []], "the landing writes nothing past the hum door");
  const again = await trunkFolds({ forge: "node", repo: "r" }, "c".repeat(40), { runs, contains: async () => true, folds: hands });
  assert.deepEqual([again.hummed, again.waits, said.hums.length], [[], [], 1], "a lane already hummed reads idempotent");
});

test("RED the landing hums no lane it cannot own: a home twin, an absent lane, or a refused hum each leave the lane, named", async () => {
  const twin = "lar:///ha.ka.ba/shrine/spirit/ferry/ferry.twin.points";
  const home = new Map([[twin, { fields: { title: twin, "msg-to": "lar://forge/ha.ka.ba/shrine/spirit/ferry/ferry.twin.points", text: "" }, hummed: false }]]);
  const { hands, said } = laneStore(home);
  assert.deepEqual(await fold(twin, "abc1234", hands), { folded: false, why: "absent" }, "a twin points at a forge stream: the forge's own road folds it");
  assert.deepEqual(await fold("lar:///ha.ka.ba/shrine/spirit/ferry/ferry.never.oms", "abc1234", hands), { folded: false, why: "absent" });
  assert.equal(said.hums.length, 0);
  const lane = "lar:///ha.ka.ba/shrine/spirit/ferry/ferry.owes.an-answer";
  home.set(lane, { fields: { title: lane, breath: "om" }, hummed: false });
  const refusing = { ...hands, hum: async () => ({ hummed: false, why: "return-unanswered: 1 partner finding stands unanswered" }) };
  assert.deepEqual(await fold(lane, "abc1234", refusing), { folded: false, why: "the landing hum refused: return-unanswered: 1 partner finding stands unanswered" });
  // the forge's breathing stream keeps its own kairos: its body's hum folds it
  const { hands: forge, said: fsaid } = foldHandsOver({ title: FOLD_STREAM, text: FOLD_TEXT, breath: "om" });
  const humming = { ...forge, home: async () => { throw new Error("never read"); }, hum: async () => { throw new Error("never hummed"); } };
  assert.equal((await fold(FOLD_STREAM, "abc1234", humming)).folded, false);
  assert.deepEqual(fsaid.marks, [[FOLD_STREAM, { [LANDED_FIELD]: "abc1234" }]]);
});

test("RED the landing hum's words name the bench and the head, and carry no lesson line", () => {
  const words = landingHumWords({ branch: "bench/ferry/ferry.crosses.river", sha: "abc1234" });
  assert.match(words, /bench\/ferry\/ferry\.crosses\.river@abc1234/);
  assert.deepEqual(lessonsOf(words), [], "the landing speaks no lesson for the lane");
});

// THE HEARD PUSH SURVIVES THE STAND-DOWN (forge-hand.heard.survives-the-stand-down): a filter read while the house stands down
// answers the house's await (house-down-get.ts), which names no titles; read as an empty list it once let a walk ready blind over
// every set-aside and a hearing fold nothing. It refuses by the house's own words, so the reader waits through the restand.
test("RED a filter read the stood-down house answers refuses as standing down, never as no records", async () => {
  const { titlesAnswered } = await import("./talos-land.mjs");
  const { standsDown } = await import("./forge-config.mjs");
  const down = JSON.stringify({ ok: true, data: { "house-down": true, await: { why: "the read needs the house's engine (a filter, a render, a slot, or an aperture past the whole text), and the house stands down" } } });
  let refused = null;
  try { titlesAnswered(down, "[prefix[x]]"); } catch (error) { refused = error; }
  assert.ok(refused !== null && standsDown(refused), String(refused));
  assert.deepStrictEqual(titlesAnswered(JSON.stringify({ ok: true, data: { titles: ["a", "b"] } }), "[prefix[x]]"), ["a", "b"]);
  assert.deepStrictEqual(titlesAnswered(JSON.stringify({ ok: true, data: {} }), "[prefix[x]]"), []);
});

test("RED a crest walks each bench at the head origin holds as it walks, never the head it asked; its answer and lines name the walked heads", async () => {
  const { walkLine } = await import("./talos-land.mjs");
  const w = await world();
  try {
    const old = await w.arm("bench/iris/old-floors.rest-in.checkout-git", { "packages/alpha/src/a.ts": "export const a = 7;\n" }, "red head");
    // the arm pushes a cure after the crest asked: origin now names another head on the same branch
    const cure = await w.arm("bench/iris/old-floors.rest-in.checkout-git", { "packages/alpha/src/a.ts": "export const a = 8;\n" }, "the cure");
    assert.notEqual(old, cure);
    const h = hands(w);
    const open = ask(`bench/iris/old-floors.rest-in.checkout-git@${old}`);
    const v = await land(open, h);
    assert.equal(v.outcome, "landed");
    assert.equal(g(w.origin, "rev-parse", "develop^2"), cure, "the walk merged the head origin holds");
    assert.deepEqual(h.puts[0].fields, { breath: "landed", landed: v.landed, walked: `bench/iris/old-floors.rest-in.checkout-git@${cure}` });
    assert.match(h.appends[0].text, new RegExp(`landed bench/iris/old-floors\\.rest-in\\.checkout-git@${cure} on develop`));
    assert.match(walkLine(open, v), new RegExp(`: landed bench/iris/old-floors\\.rest-in\\.checkout-git@${cure} as `));
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("RED a crest whose heads origin still holds names no walked field", async () => {
  const w = await world();
  try {
    const a = await w.arm("bench/ahi/a.holds", { "packages/alpha/src/a.ts": "export const a = 9;\n" });
    const h = hands(w);
    const v = await land(ask(`bench/ahi/a.holds@${a}`), h);
    assert.equal(v.outcome, "landed");
    assert.equal("walked" in h.puts[0].fields, false);
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

// THE LANDING SHEDS ITS BRANCH (forge-hand.the-landing.sheds-its-branch, the operator 2026-12-19): Talos and Vulcan tend the
// branches; a bench branch whose head the pushed trunk holds leaves origin in the landing's own act, keyed on content alone, and
// the forge's resume sweep clears a backlog by the same law. Each test runs against a scratch bare origin.
test("RED a landed crest sheds each bench branch it walked from origin and the mirror; a sibling bench and the trunk stay", async () => {
  const { walkLine } = await import("./talos-land.mjs");
  const w = await world();
  try {
    const sha = await w.arm("bench/ahi/sheds.its.branch", { "packages/alpha/src/a.ts": "export const a = 3;\n" });
    const sibling = await w.arm("bench/lua/still.works", { "README": "sibling\n" });
    const h = hands(w);
    const open = ask(`bench/ahi/sheds.its.branch@${sha}`);
    const v = await land(open, h);
    assert.equal(v.outcome, "landed");
    assert.deepEqual(v.shed, ["bench/ahi/sheds.its.branch"]);
    assert.equal(g(w.origin, "for-each-ref", "--format=%(refname)", "refs/heads/bench/ahi/"), "", "the landed branch left origin");
    assert.equal(g(w.mirror, "for-each-ref", "--format=%(refname)", "refs/remotes/origin/bench/ahi/"), "", "the mirror prunes the shed ref");
    assert.equal(g(w.origin, "rev-parse", "bench/lua/still.works"), sibling, "a bench the crest never walked stays");
    assert.equal(g(w.origin, "rev-parse", "--short=10", "develop"), v.landed, "the trunk stands at the landing");
    assert.deepEqual(h.puts[0].fields, { breath: "landed", landed: v.landed }, "the record's fields stay the landing's own");
    assert.match(walkLine(open, v), /: landed bench\/ahi\/sheds\.its\.branch@/);
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("RED a contained crest sheds its branch too; a refused crest sheds nothing", async () => {
  const w = await world();
  try {
    const sha = await w.arm("bench/kai/took.by.hand", { "README": "by hand\n" });
    g(w.work, "push", "origin", `${sha}:refs/heads/develop`);
    const v = await land(ask(`bench/kai/took.by.hand@${sha}`), hands(w));
    assert.equal(v.contained, true);
    assert.deepEqual(v.shed, ["bench/kai/took.by.hand"]);
    assert.equal(g(w.origin, "for-each-ref", "--format=%(refname)", "refs/heads/bench/kai/"), "");
    const red = await w.arm("bench/kai/reads.red", { "packages/alpha/src/a.ts": "export const a = 4;\n" });
    const r = await land(ask(`bench/kai/reads.red@${red}`), hands(w, { red: "vitest" }));
    assert.equal(r.outcome, "refused");
    assert.equal(g(w.origin, "rev-parse", "bench/kai/reads.red"), red, "a refused head's branch stays");
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("RED the shed sweep clears every landed bench branch and nothing else: an unlanded head, the trunk and every non-bench ref stay", async () => {
  const { shedLanded, sheddable } = await import("./talos-land.mjs");
  const w = await world();
  try {
    const landedA = await w.arm("bench/ahi/landed.a", { "README": "a\n" });
    const landedB = await w.arm("bench/lua/landed.b", { "packages/alpha/src/a.ts": "export const a = 5;\n" });
    g(w.work, "checkout", "-B", "develop", "origin/develop");
    g(w.work, "merge", "--no-ff", "-m", "land a", landedA); g(w.work, "merge", "--no-ff", "-m", "land b", landedB);
    g(w.work, "push", "origin", "develop");
    for (const b of ["feature/held", "wip/held", "crest/held", "main", "lane/not-a-bench"]) g(w.work, "push", "origin", `${landedA}:refs/heads/${b}`);
    const unlanded = await w.arm("bench/kai/still.owed", { "README": "owed\n" });
    w.fetch();
    const git = async (args) => execFileSync("git", args, { encoding: "utf8" });
    const out = await shedLanded({ git, mirror: w.mirror, trunk: "develop" });
    assert.deepEqual(out.filter((r) => r.shed).map((r) => r.branch).sort(), ["bench/ahi/landed.a", "bench/lua/landed.b"]);
    assert.deepEqual(out.filter((r) => !r.shed).map((r) => r.branch), ["bench/kai/still.owed"]);
    const left = g(w.origin, "for-each-ref", "--format=%(refname:short)", "refs/heads/").split("\n").sort();
    assert.deepEqual(left, ["bench/kai/still.owed", "crest/held", "develop", "feature/held", "lane/not-a-bench", "main", "wip/held"]);
    assert.equal(g(w.origin, "rev-parse", "bench/kai/still.owed"), unlanded);
    assert.deepEqual(["develop", "main", "feature/x/y", "wip/a/b", "crest/a/b", "bench/ahi", "bench/ahi/x.y.z"].map((b) => sheddable(b, "develop")), [false, false, false, false, false, false, true]);
    assert.equal(sheddable("bench/ahi/x.y.z", "bench/ahi/x.y.z"), false, "a trunk named like a bench never sheds");
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("RED a head that moves between the read and the delete wins: the lease refuses and the branch stays at the new head", async () => {
  const { shedLanded } = await import("./talos-land.mjs");
  const w = await world();
  try {
    const sha = await w.arm("bench/ahi/races.a.push", { "README": "landed\n" });
    g(w.work, "push", "origin", `${sha}:refs/heads/develop`);
    w.fetch();
    let moved = null;
    const git = async (args) => {
      if (args.includes("push") && moved === null) moved = await w.arm("bench/ahi/races.a.push", { "README": "a newer head\n" });
      return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    };
    const out = await shedLanded({ git, mirror: w.mirror, trunk: "develop", branches: ["bench/ahi/races.a.push"] });
    assert.equal(out.length, 1);
    assert.equal(out[0].shed, false);
    assert.match(out[0].why, /refused .*it stays/);
    assert.equal(g(w.origin, "rev-parse", "bench/ahi/races.a.push"), moved, "the concurrent push wins");
    // a head off the trunk at the read stays (it readies again); a trunk or non-bench name never weighs
    w.fetch();
    const again = await shedLanded({ git: async (args) => execFileSync("git", args, { encoding: "utf8" }), mirror: w.mirror, trunk: "develop", branches: ["bench/ahi/races.a.push", "develop", "feature/x"] });
    assert.deepEqual(again.map((r) => [r.branch, r.shed]), [["bench/ahi/races.a.push", false]]);
    assert.match(again[0].why, /stands off develop/);
    assert.equal(g(w.origin, "rev-parse", "bench/ahi/races.a.push"), moved);
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("RED a shed landing's ready slot lifts only once the trunk hearing folded a head that holds it", async () => {
  const { pushedReadies } = await import("./talos-land.mjs");
  const w = await world();
  try {
    const sha = await w.arm("bench/ahi/folds.first", { "README": "fold me\n" });
    g(w.work, "push", "origin", `${sha}:refs/heads/develop`);
    g(w.work, "push", "origin", ":refs/heads/bench/ahi/folds.first");
    w.fetch();
    const record = { title: "slot", branch: "bench/ahi/folds.first", head: sha, state: "ready", seat: seatWordOf(seatNow), ...seatNow };
    const lifted = [];
    const ports = (folded) => ({ git: async (args) => execFileSync("git", args, { encoding: "utf8" }), mirror: w.mirror, trunk: () => "develop", era: () => "alpha", held: async () => false, records: async () => [record], ready: async () => { throw new Error("no ready owed"); }, lift: async (r) => { lifted.push(r.title); }, folded });
    await pushedReadies(seatNow, ports(async () => null));
    assert.deepEqual(lifted, [], "no hearing folded it yet: the slot stays for the fold");
    await pushedReadies(seatNow, ports(async () => sha));
    assert.deepEqual(lifted, ["slot"], "once folded, the slot lifts");
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("RED a land crest that names no head builds nothing and answers malformed, whatever control field it carries", async () => {
  const w = await world();
  try {
    const base = g(w.origin, "rev-parse", "develop");
    const h = hands(w);
    let provisioned = 0;
    h.provision = async () => { provisioned++; };
    const open = askOf({ title: "control", breath: "ask", asked: "one", tags: "crest", subscribable: "land", control: "yes", at: base, target: "develop", forge: seatNow.forge, repo: seatNow.repo });
    const v = await land(open, h);
    assert.equal(v.outcome, "refused");
    assert.match(v.why, /crest-malformed/);
    assert.equal(provisioned, 0);
    assert.equal(g(w.origin, "rev-parse", "develop"), base);
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("RED a head that lost its waiting run takes the newer head's verdict; small checks wait, an unknown answer never lands, and a ring ends unread", async () => {
  const { readCovered, ciGateOf } = await import("./talos-land.mjs");
  const [a, b, c] = ["a", "b", "c"].map((x) => x.repeat(40));
  const asked = [];
  const ciOf = (answers) => async (_branch, sha) => { asked.push(sha); return answers[sha]; };
  const covered = (by) => ({ state: "unread", why: "covered", coveredBy: by });
  const green = await readCovered(ciOf({ [a]: covered(b), [b]: covered(c), [c]: { state: "green", why: "run 3 completed success" } }), "develop", a, "/t");
  assert.deepEqual([green.state, green.at, asked], ["green", c, [a, b, c]]);
  assert.match(green.why, /^aaaaaaaaaa lost its run to the newer head cccccccccc, whose reading stands for it: run 3 completed success$/);
  const red = await readCovered(ciOf({ [a]: covered(b), [b]: { state: "red", why: "a test failed" } }), "develop", a, "/t");
  assert.equal(ciGateOf([{ branch: "develop", sha: a, ...red }]).outcome, "refused");
  // A ring of covered heads ends, unread.
  assert.equal((await readCovered(ciOf({ [a]: covered(b), [b]: covered(a) }), "develop", a, "/t")).state, "unread");
  // CONTROL: small checks only stays unread and asks no other head; a word this hand never learned holds.
  asked.length = 0;
  assert.equal((await readCovered(ciOf({ [a]: { state: "unread", smallOnly: true, why: "small checks only" } }), "develop", a, "/t")).state, "unread");
  assert.deepEqual(asked, [a]);
  assert.equal(ciGateOf([{ branch: "develop", sha: a, state: "weathered", why: "?" }]).outcome, "held");
});

test("RED a landing the machine refused a process to asks again; a true red still refuses", async () => {
  const { waitsForRoom } = await import("./talos-land.mjs");
  for (const why of ["the genesis bake or its parity reads red: fatal: unable to create threaded lstat: Resource temporarily unavailable", "talos-hand-broken: spawn git EAGAIN", "error: cannot fork() for ssh", "pthread_create failed",
    "the build refused: floor: STOPPED run=1-2 · floor: stopped on memory (under its floor or past its pressure ceiling) · node", "the build refused: floor: stopped below the C: floor"])
    assert.equal(waitsForRoom({ outcome: "refused", why }).outcome, "fault");
  const red = { outcome: "refused", why: "the genesis bake or its parity reads red: DRIFT" };
  assert.equal(waitsForRoom(red), red);
  const landed = { outcome: "landed", landed: "abc" };
  assert.equal(waitsForRoom(landed), landed);
});

 test("a resource refusal before the walk asks again", async () => {
  const puts = [];
  const verdict = await land({ title: "crest", ask: { heads: [], forge: "node", repo: "r" } }, { trunk: async () => { throw new Error("spawn git EAGAIN"); }, put: async (...args) => puts.push(args) });
  assert.equal(verdict.outcome, "fault");
  assert.equal(puts[0][1].breath, "fault");
});

test("a long diagnostic still carries its resource refusal into the verdict", async () => {
  const puts = [];
  const verdict = await land({ title: "crest", ask: { heads: [], forge: "node", repo: "r" } }, {
    trunk: async () => { throw Object.assign(new Error("git failed"), { stderr: `${'x'.repeat(600)} pthread_create failed` }); },
    put: async (...args) => puts.push(args),
  });
  assert.equal(verdict.outcome, "fault");
  assert.match(puts[0][1].why, /pthread_create/);
});

test("a build the floor gate stopped on disk or memory names the limit and waits; one that fell still refuses and says so", async () => {
  const w = await world();
  try {
    const branch = "bench/ahi/gate.stops-the.build";
    const sha = await w.arm(branch, { "README": "another\n" });
    for (const [said, outcome] of [["floor: stopped on memory (under its floor or past its pressure ceiling)", "fault"], ["stopped on stillness", "refused"]]) {
      const h = hands(w);
      h.provision = async () => { throw Object.assign(new Error("node exited 65"), { code: 65, stderr: `floor: stopped run=9-9 · ${said} · node provision`, stdout: "SUBMODULE a: cloned\nSUBMODULE b: cloned\nSUBMODULE c: cloned" }); };
      const verdict = await land(ask(`${branch}@${sha}`), h);
      assert.equal(verdict.outcome, outcome, said);
      assert.ok(verdict.why.includes(said), verdict.why);
    }
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("resource refusals at git guards and merge wait without waking the head", async () => {
  const w = await world();
  try {
    const branch = "bench/ahi/room.waits.again";
    const sha = await w.arm(branch, { "README": "another\n" });
    for (const command of ["cat-file", "merge-base", "merge"]) {
      const h = hands(w), git = h.git;
      h.git = async (args) => {
        if (args.includes(command)) throw Object.assign(new Error("child failed"), { stderr: "pthread_create failed\nfollow-up noise\nmore noise\nlast line" });
        return git(args);
      };
      const verdict = await land(ask(`${branch}@${sha}`), h);
      assert.equal(verdict.outcome, "fault", command);
      assert.equal(h.rewoke.length, 0, command);
      assert.equal(h.puts[0].fields.breath, "fault", command);
      assert.equal(h.puts[0].fields.red, undefined, command);
      assert.equal(h.appends.length, 0);
    }
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

 test("git exit 128 inside the landing leaves no red head", async () => {
  const w = await world();
  try {
    const branch = "bench/ahi/git.fault.retries";
    const sha = await w.arm(branch, { "README": "changed\n" });
    for (const command of ["cat-file", "merge-base", "merge", "push"]) {
      const h = hands(w), git = h.git;
      h.git = async (args) => {
        if (args.includes(command)) throw Object.assign(new Error("git exit 128"), { code: 128, stderr: "fatal: unable to access repository" });
        return git(args);
      };
      const verdict = await land(ask(`${branch}@${sha}`), h);
      assert.equal(verdict.outcome, "fault", command);
      assert.equal(h.puts[0].fields.breath, "fault", command);
      assert.equal(h.puts[0].fields.red, undefined, command);
    }
  } finally { await rm(w.root, { recursive: true, force: true }); }
});
