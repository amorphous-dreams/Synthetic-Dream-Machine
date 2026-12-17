// Talos's first cut over real git: an origin, the forge's bare mirror, an arm's pushed branch. The build and the suites ride ports.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { land, gatesOf, petOf, streamOf, verdictLine, talosWalk, forgeHands, HOST_SEAT, ciGateOf, seatAskOf, seatLands, SEAT_ACT, SEAT_CURE } from "./talos-land.mjs";
import { askOf } from "./forge-launch.mjs";
import { TRUNK_FACT } from "../packages/lararium-tw5/src/vulcan-pass.ts";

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

function hands(w, { red = null, ci = null } = {}) {
  const real = forgeHands({ mirror: w.mirror, benches: w.benches, provision: async () => {}, refresh: async () => w.fetch(), claim: () => {}, release: () => {} });
  const puts = [], appends = [], ran = [];
  return {
    ...real, puts, appends, ran, folded: [], ci,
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

test("a green head lands on the trunk, and the verdict lands on the record and in the asking arm's own stream", async () => {
  const w = await world();
  try {
    const sha = await w.arm("bench/uluwehi/fold.sends.a-double", { "packages/alpha/src/a.ts": "export const a = 2;\n" }, "fold");
    const h = hands(w);
    const v = await land(ask(`bench/uluwehi/fold.sends.a-double@${sha}`), h);
    assert.equal(v.outcome, "landed");
    assert.equal(g(w.origin, "log", "-1", "--format=%s", "develop"), "fold", "the arm's commit stands on the trunk");
    assert.deepEqual(h.puts[0].fields, { breath: "landed", landed: v.landed });
    // THE TRUNK MOVED (vulcan #/raise): the landing lays Vulcan's trunk fact at the landed head, so kilo's pass proposes the raise.
    assert.deepEqual(h.puts.find((p) => p.title === TRUNK_FACT)?.fields, { head: v.landed, branch: "develop", place: "forge-node" });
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
    assert.ok(!h.puts.some((p) => p.title === TRUNK_FACT), "a contained crest moved no trunk, so it lays no trunk fact");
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
    assert.deepEqual(g(w.origin, "log", "-2", "--format=%s", "develop").split("\n"), ["second", "first"]);
    assert.deepEqual(h.puts.filter((p) => p.title !== TRUNK_FACT).map((p) => p.fields), [{ breath: "landed", landed: v.landed }], "one answer, on the crest's own record");
    assert.deepEqual(h.puts.filter((p) => p.title === TRUNK_FACT).map((p) => p.fields.head), [v.landed], "one trunk fact, at the one push's head");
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
import * as landModule from "./talos-land.mjs";
import { fold, foldLine, lessonsOf, LANDED_FIELD, SHRINE, KULANA_SLOT, laidText } from "./talos-land.mjs";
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
  assert.deepEqual(lessonsOf("!! hum · vulcan · 2026-12-16 · head e87229c4a\n"), ["vulcan · 2026-12-16 · head e87229c4a"]);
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

test("an AI stream's lesson lands in its OWN spirit shrine: a `-sprite-awakens` pet lays shrine/spirit/<pet>#/kulana, never the sprite's", async () => {
  const stream = "lar:///ha.ka.ba/shrine/spirit/vulcan-sprite-awakens/vulcan.pass.sees-the-disk";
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
  assert.equal(said.laid[0][0], `${SHRINE}vulcan-sprite-awakens${KULANA_SLOT}`, "the spirit's own shrine takes the lesson");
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

// ── THE CATFOOD GATE: CI's verdict on each pushed head (Talos #/kulana) ──────────────────────────────────────────────────────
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

test("a crest whose heads CI reads green lands with no local suite, the tools/ host gate included", async () => {
  const w = await world();
  try {
    const a = await w.arm("bench/ahi/a.ci", { "packages/alpha/src/a.ts": "export const a = 7;\n", "tools/x.mjs": "1\n" }, "ci green");
    const h = hands(w, { ci: ciOf({}) });
    const v = await land(ask(`bench/ahi/a.ci@${a}`), h);
    assert.equal(v.outcome, "landed");
    assert.equal(g(w.origin, "log", "-1", "--format=%s", "develop"), "ci green");
    assert.deepEqual(h.ran, [], "CI's sharded verdict stands in for the local suites and the witnesses");
    assert.match(h.appends[0].text, /landed .* \(gates: the build, the CI verdict on each pushed head\)\./);
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("a head CI reads red refuses by name; a head CI has not read holds the crest and lands the host seat's hand act", async () => {
  const w = await world();
  try {
    const before = g(w.origin, "rev-parse", "develop");
    const a = await w.arm("bench/ahi/a.red", { "packages/alpha/src/a.ts": "export const a = 8;\n" });
    const b = await w.arm("bench/kai/b.wait", { "packages/beta/src/b.ts": "export const b = 8;\n" });
    const red = hands(w, { ci: ciOf({ "bench/ahi/a.red": "red", "bench/kai/b.wait": "unread" }) });
    const v = await land(ask(`bench/ahi/a.red@${a}`, `bench/kai/b.wait@${b}`), red);
    assert.equal(v.outcome, "refused");
    assert.equal(red.puts[0].fields.red, "bench/ahi/a.red");
    const wait = hands(w, { ci: ciOf({ "bench/kai/b.wait": "unread" }) });
    const held = await land(ask(`bench/kai/b.wait@${b}`), wait);
    assert.equal(held.outcome, "held");
    assert.equal(g(w.origin, "rev-parse", "develop"), before, "nothing lands on an unread head");
    assert.deepEqual(wait.puts.map((p) => p.title), ["lar:///ha.ka.ba/shrine/sprite/talos/crest-0123456789abcdef", SEAT_ACT]);
    assert.deepEqual(wait.puts[0].fields.gate, `ci-verdict bench/kai/b.wait@${b}`);
    assert.equal(wait.puts[1].fields.cure, SEAT_CURE);
    assert.equal(wait.puts[1].fields.crest, "lar:///ha.ka.ba/shrine/sprite/talos/crest-0123456789abcdef");
    assert.equal(wait.puts[1].fields.state, "asked");
  } finally { await rm(w.root, { recursive: true, force: true }); }
});

test("the host seat walks every held crest and answers on its record; once none stays held, its hand act reads answered", async () => {
  const crest = (key, breath) => ({ title: `lar:///ha.ka.ba/shrine/sprite/talos/crest-${key}`, tags: "crest", breath, "caused-by": "bench/p/a.b@abc1234 bench/q/c.d@def5678", target: "develop" });
  const records = { b: crest("b", "held"), a: crest("a", "landed"), c: crest("c", "held") };
  assert.deepEqual(seatAskOf(records.b).ask.heads, [{ branch: "bench/p/a.b", sha: "abc1234" }, { branch: "bench/q/c.d", sha: "def5678" }]);
  assert.equal(seatAskOf(records.a), null, "a landed crest asks the seat nothing");
  assert.equal(seatAskOf({ ...records.b, tags: "" }), null);
  const walked = [], puts = [];
  const lands = (outcomes) => seatLands({ titles: async () => Object.values(records).map((r) => r.title).reverse(), read: async (t) => Object.values(records).find((r) => r.title === t),
    walk: async (open) => { walked.push(open.title); return { outcome: outcomes.shift() }; }, put: async (title, fields) => { puts.push({ title, fields }); } });
  await lands(["landed", "held"]);
  assert.deepEqual(walked.map((t) => t.slice(-1)), ["b", "c"], "held crests only, in title order");
  assert.deepEqual(puts, [], "a crest still held keeps the hand act asked");
  await lands(["landed", "landed"]);
  assert.deepEqual(puts, [{ title: SEAT_ACT, fields: { state: "answered" } }]);
});

test("the whole-tier sweep reads CI's verdict on the landed trunk head and answers on its own record, speaking to no arm", async () => {
  const w = await world();
  try {
    w.fetch();
    const trunk = g(w.origin, "rev-parse", "develop");
    const sweep = (sha) => ({ title: "lar:///ha.ka.ba/shrine/sprite/talos/crest-5eed", asked: "s", kind: "land", ask: { heads: [{ branch: "develop", sha }], target: "develop", repo: null, sweep: true } });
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
    assert.equal((await land(sweep(trunk), wait)).outcome, "held");
    assert.deepEqual(wait.puts.map((p) => p.title), ["lar:///ha.ka.ba/shrine/sprite/talos/crest-5eed", SEAT_ACT]);
  } finally { await rm(w.root, { recursive: true, force: true }); }
});
