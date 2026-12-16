// Talos's first cut over real git: an origin, the forge's bare mirror, an arm's pushed branch. The build and the suites ride ports.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { land, gatesOf, petOf, streamOf, verdictLine, talosWalk, forgeHands, HOST_SEAT } from "./talos-land.mjs";
import { askOf } from "./forge-launch.mjs";

const g = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8", env: { ...process.env, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" } }).trim();

async function world() {
  const root = await mkdtemp(join(tmpdir(), "talos-"));
  const origin = join(root, "origin.git"), work = join(root, "work"), mirror = join(root, "mirror.git"), benches = join(root, "benches");
  await mkdir(benches);
  g(root, "init", "--bare", "-b", "develop", origin);
  g(root, "clone", origin, work);
  g(work, "checkout", "-b", "develop");
  await mkdir(join(work, "packages/alpha/src"), { recursive: true });
  await writeFile(join(work, "packages/alpha/src/a.ts"), "export const a = 1;\n");
  await writeFile(join(work, "README"), "one\n");
  g(work, "add", "-A"); g(work, "commit", "-m", "base"); g(work, "push", "origin", "develop");
  g(root, "init", "--bare", mirror); g(mirror, "remote", "add", "origin", origin);
  // The forge's mirror carries the forge's committer; a runner with no git identity of its own (CI) would refuse the pick.
  g(mirror, "config", "user.name", "talos"); g(mirror, "config", "user.email", "talos@forge");
  const arm = async (branch, files, message = "work") => {
    g(work, "checkout", "-B", branch, "origin/develop");
    for (const [path, text] of Object.entries(files)) { await mkdir(join(work, path, ".."), { recursive: true }); await writeFile(join(work, path), text); }
    g(work, "add", "-A"); g(work, "commit", "-m", message); g(work, "push", "-f", "origin", branch);
    return g(work, "rev-parse", "HEAD");
  };
  const fetch = () => g(mirror, "fetch", "--prune", "origin", "+refs/heads/*:refs/remotes/origin/*");
  return { root, origin, work, mirror, benches, arm, fetch };
}

function hands(w, { red = null } = {}) {
  const real = forgeHands({ mirror: w.mirror, benches: w.benches, provision: async () => {}, refresh: async () => w.fetch(), claim: () => {}, release: () => {} });
  const puts = [], appends = [], ran = [];
  return {
    ...real, puts, appends, ran, folded: [],
    // The real fold hands write the house; a test landing folds into its own record.
    folds: { read: async () => null, kulana: async () => {}, burn: async () => {}, twin: async () => false, mark: async () => {} },
    put: async (title, fields) => { puts.push({ title, fields }); },
    append: async (title, text) => { appends.push({ title, text }); },
    run: async (cmd, args, opts) => { ran.push([cmd, ...args].join(" ")); if (red && [cmd, ...args].join(" ").includes(red)) throw Object.assign(new Error("red"), { stderr: "1 failed" }); },
    scratch: async () => w.root,
    now: () => new Date("2026-12-15T06:30:00Z"),
  };
}
/** A crest the talos pass would write, as the forge's open-ask read hands it to the walk: the heads in order. */
const ask = (...abouts) => ({ title: "lar:///ha.ka.ba/shrine/sprite/talos/crest-0123456789abcdef", asked: "x", kind: "land", ask: {
  heads: abouts.flatMap((about) => { const m = /^(\S+)@([0-9a-f]{7,40})$/.exec(about); return m ? [{ branch: m[1], sha: m[2] }] : []; }), target: "develop", repo: null } });

test("a crest msg reads off its record's tag, its heads off caused-by in order; a stream asking om reads as a launch", () => {
  const crest = { title: "t", breath: "ask", asked: "m", tags: "crest", subscribable: "land", "caused-by": "bench/p/a.b.c@abc1234 bench/q/d.e.f@def5678 nonsense", target: "develop", repo: "r" };
  assert.deepEqual(askOf(crest), { title: "t", asked: "m", kind: "land", ask: { heads: [{ branch: "bench/p/a.b.c", sha: "abc1234" }, { branch: "bench/q/d.e.f", sha: "def5678" }], target: "develop", repo: "r" } });
  assert.equal(askOf({ ...crest, breath: "landed" }), null);
  assert.equal(askOf({ ...crest, subscribable: "sweep" }), null, "a crest asking another subscribable asks no land");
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

test("a green head lands on the trunk, and the verdict lands on the record and in the asking arm's own stream", async () => {
  const w = await world();
  try {
    const sha = await w.arm("bench/uluwehi/fold.sends.a-double", { "packages/alpha/src/a.ts": "export const a = 2;\n" }, "fold");
    const h = hands(w);
    const v = await land(ask(`bench/uluwehi/fold.sends.a-double@${sha}`), h);
    assert.equal(v.outcome, "landed");
    assert.equal(g(w.origin, "log", "-1", "--format=%s", "develop"), "fold", "the arm's commit stands on the trunk");
    assert.deepEqual(h.puts[0].fields, { breath: "landed", landed: v.landed });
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
    assert.deepEqual(h.puts.map((p) => [p.fields.breath, p.fields.gate, p.fields.seat]), [["held", "tools/*.test.mjs", HOST_SEAT]], "the crest names the gate and the seat it awaits");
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

test("a head already on the trunk refuses as nothing to land, and a malformed ask refuses by name", async () => {
  const w = await world();
  try {
    w.fetch();
    const h = hands(w);
    assert.match((await land(ask(`bench/p/n.o.ne@${g(w.origin, "rev-parse", "develop")}`), h)).why, /nothing to land/);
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
    assert.deepEqual(g(w.origin, "log", "-2", "--format=%s", "develop").split("\n"), ["second", "first"]);
    assert.deepEqual(h.puts.map((p) => p.fields), [{ breath: "landed", landed: v.landed }], "one answer, on the crest's own record");
    assert.deepEqual(h.appends.map((x) => x.title), ["lar:///ha.ka.ba/shrine/spirit/ahi/a.lands.first", "lar:///ha.ka.ba/shrine/spirit/kai/b.lands.second"]);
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
import { fold, foldLine, lessonsOf, LANDED_FIELD } from "./talos-land.mjs";
import { twinBurns, twinOnly } from "./summon-launch.mjs";
import { readFileSync } from "node:fs";

const FOLD_STREAM = "lar:///ha.ka.ba/shrine/spirit/ferry/ferry.crosses.river";
const FOLD_TEXT = "[ferry.crosses.river] orders\nwork words\ngem: a kairos fires in the door that answers the moment\nhum · ferry.crosses.river: the river crossed, tested\n";
function foldHandsOver(fields) {
  const said = { kulana: [], burned: [], twins: [], marks: [] };
  const hands = {
    read: async (title) => (title === FOLD_STREAM && fields ? { fields, hash: "sha256-live" } : null),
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
  assert.match(foldLine({ stream: FOLD_STREAM, sha: "abc1234", day: "2026-12-16", lessons: [] }), /^''Folded \(2026-12-16, stream ferry\.crosses\.river, landed abc1234\)\.'' its hum named no lesson/);
});

test("a landed stream that rests folds: its lessons reach #/kulana, then the stream and its home twin burn", async () => {
  const { hands, said } = foldHandsOver({ title: FOLD_STREAM, text: FOLD_TEXT, breath: "hum" });
  assert.deepEqual(await fold(FOLD_STREAM, "abc1234", hands), { folded: true });
  assert.equal(said.kulana.length, 1);
  assert.equal(said.kulana[0][0], "ferry");
  assert.match(said.kulana[0][1], /landed abc1234\)\.'' a kairos fires .* · ferry\.crosses\.river: the river crossed, tested$/);
  assert.deepEqual(said.burned, [[FOLD_STREAM, "sha256-live"]]);
  assert.deepEqual(said.twins, [FOLD_STREAM]);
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

test("the land hand folds each landed head's stream after its verdict lands there; a refused crest folds nothing", async () => {
  const w = await world();
  try {
    const sha = await w.arm("bench/ferry/ferry.crosses.river", { "packages/alpha/src/b.ts": "export const b = 2;\n" });
    const h = hands(w);
    const { hands: folds, said } = foldHandsOver({ title: FOLD_STREAM, text: FOLD_TEXT, breath: "hum" });
    const order = [];
    h.folds = { ...folds, kulana: async (...a) => { order.push("kulana"); await folds.kulana(...a); } };
    const append = h.append; h.append = async (...a) => { order.push("append"); await append(...a); };
    const v = await land(ask(`bench/ferry/ferry.crosses.river@${sha}`), h);
    assert.equal(v.outcome, "landed");
    assert.deepEqual(order, ["append", "kulana"], "the verdict line lands first, then the fold");
    assert.match(said.kulana[0][1], new RegExp(`landed ${v.landed}\\)`));
    assert.deepEqual(said.burned, [[FOLD_STREAM, "sha256-live"]]);
    const refused = foldHandsOver({ title: FOLD_STREAM, text: FOLD_TEXT, breath: "hum" });
    const h2 = hands(w); h2.folds = refused.hands;
    assert.equal((await land(ask(`bench/ferry/ferry.crosses.river@${"f".repeat(40)}`), h2)).outcome, "refused");
    assert.deepEqual(refused.said.kulana, []);
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("the forge's real hands land the verdict in the forge wiki, where the arm's stream rests (never on its home twin)", () => {
  const src = readFileSync(new URL("./talos-land.mjs", import.meta.url), "utf8");
  assert.match(src, /const append = \(title, text\) => exec\("lares", \["put", `title=\$\{title\}`, "recipe=forge", `append=\$\{text\}`\]\)/);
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
