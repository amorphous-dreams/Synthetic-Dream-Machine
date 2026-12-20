import { test } from "node:test";
import { strict as assert } from "node:assert";
import { execFile, execFileSync } from "node:child_process";
import { promisify } from "node:util";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { burnPins, cutPin, pinEnv, pinHeadOf, pinKeeper, pinMoves, supervisedAsks } from "./forge-pin.mjs";
import { actOn, actsOn, ownerRecord, shoreKeeper } from "./forge-launch.mjs";
import { reap, seedStreams } from "./forge-reap.mjs";
import { SHORE as TALOS_SHORE, memSealDriverOf } from "./talos-land.mjs";
import { memoryWiki } from "../packages/lararium-tw5/src/vulcan-pass.ts";

const run = promisify(execFile);
const git = (args) => run("git", args);
const scratch = () => mkdtempSync(join(tmpdir(), "forge-pin-"));
const sh = (dir, args) => execFileSync("git", ["-C", dir, ...args], { encoding: "utf8" }).trim();
const fakeLares = (tree, word) => {
  mkdirSync(join(tree, "node_modules", ".bin"), { recursive: true });
  writeFileSync(join(tree, "node_modules", ".bin", "lares"), `#!/bin/sh\necho ${word}\n`);
  chmodSync(join(tree, "node_modules", ".bin", "lares"), 0o755);
};
// A provision stub: what a built pin holds (pnpm's last-written file, the CLI's dist) and the pin's own `lares`.
const provisionStub = async (tree) => { fakeLares(tree, `pin-${tree.slice(-7)}`); writeFileSync(join(tree, "node_modules", ".modules.yaml"), ""); mkdirSync(join(tree, "packages", "lares-cli", "dist"), { recursive: true }); };
/** An origin with one commit and its bare mirror, fetched the way the forge refreshes. */
function originAndMirror(root) {
  const origin = join(root, "origin"), mirror = join(root, "mirror.git");
  mkdirSync(join(origin, "tools"), { recursive: true });
  sh(origin, ["init", "-q", "-b", "develop"]); sh(origin, ["config", "user.email", "t@t"]); sh(origin, ["config", "user.name", "t"]);
  writeFileSync(join(origin, "tools", "walk.mjs"), "A\n"); writeFileSync(join(origin, "README"), "a\n");
  sh(origin, ["add", "-A"]); sh(origin, ["commit", "-qm", "a"]);
  execFileSync("git", ["init", "-q", "--bare", mirror]); sh(mirror, ["remote", "add", "origin", origin]);
  const fetch = () => { sh(mirror, ["fetch", "-q", "origin", "+refs/heads/*:refs/remotes/origin/*"]); return sh(mirror, ["rev-parse", "refs/remotes/origin/develop"]); };
  const commit = (path, text) => { writeFileSync(join(origin, path), text); sh(origin, ["commit", "-qam", path]); return fetch(); };
  return { origin, mirror, fetch, commit };
}

test("a walk started at pin A runs every child at A even after the checkout and the trunk move", async () => {
  const root = scratch();
  try {
    const { mirror, fetch, commit } = originAndMirror(root);
    const a = fetch(), pins = join(root, "pins"), checkout = join(root, "checkout");
    fakeLares(checkout, "checkout");
    const tree = await cutPin(a, { mirror, root: pins, git, provision: provisionStub });
    assert.equal(pinHeadOf(tree, pins), a);
    const env = pinEnv(tree, { PATH: [join(checkout, "node_modules", ".bin"), process.env.PATH].join(delimiter) }, pins);
    assert.equal((await run("lares", [], { env })).stdout.trim(), `pin-${tree.slice(-7)}`);
    // The checkout moves under the forge (a landing, a build:host), and the trunk moves past the pin's code.
    fakeLares(checkout, "moved");
    const b = commit("tools/walk.mjs", "B\n");
    assert.notEqual(a, b);
    assert.equal((await run("lares", [], { env })).stdout.trim(), `pin-${tree.slice(-7)}`);
    assert.equal(readFileSync(join(tree, "tools", "walk.mjs"), "utf8"), "A\n");
    assert.equal(env.LARES_BIN, join(tree, "packages", "lares-cli", "bin", "lares.mjs"));
    assert.equal(env.LAR_GENESIS, join(tree, "genesis"));
    // A built pin answers as it stands; the next pin's env drops the prior pin's PATH entry.
    assert.equal(await cutPin(a, { mirror, root: pins, git, provision: async () => { throw new Error("no second provision"); } }), tree);
    const next = await cutPin(b, { mirror, root: pins, git, provision: provisionStub });
    assert.deepEqual(pinEnv(next, env, pins).PATH.split(delimiter).filter((d) => d.startsWith(pins)), [join(next, "node_modules", ".bin")]);
    assert.deepEqual(await burnPins(next, { mirror, root: pins, git }), [tree]);
    assert.ok(!existsSync(tree) && existsSync(next));
    assert.ok(!sh(mirror, ["worktree", "list"]).includes(tree));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("a trunk move re-pins only where it touches code the forge runs; a refused provision leaves no half pin", async () => {
  const root = scratch();
  try {
    const { mirror, fetch, commit } = originAndMirror(root);
    const a = fetch(), b = commit("README", "b\n"), c = commit("tools/walk.mjs", "C\n");
    assert.equal(await pinMoves(null, a, { mirror }), true);
    assert.equal(await pinMoves(a, a, { mirror }), false);
    assert.equal(await pinMoves(a, b, { mirror }), false);
    assert.equal(await pinMoves(b, c, { mirror }), true);
    const pins = join(root, "pins");
    await assert.rejects(cutPin(c, { mirror, root: pins, git, provision: async () => { throw new Error("install red"); } }), /install red/);
    assert.ok(!existsSync(join(pins, c)));
    // A provision that answers and leaves no build refuses too, so the forge runs on and never re-execs onto an empty pin.
    await assert.rejects(cutPin(c, { mirror, root: pins, git, provision: async () => {} }), /left no build in the pin/);
    assert.ok(!existsSync(join(pins, c)));
    assert.equal(pinHeadOf(join(root, "elsewhere"), pins), null);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

const keeperOf = (heads, { running = "a".repeat(40), moves = async () => true } = {}) => {
  const execs = [], cuts = [];
  let head = heads;
  const keeper = pinKeeper({ running, hear: async () => head, moves, cut: async (h) => { cuts.push(h); return `/pins/${h}`; }, exec: (tree) => execs.push(tree), say: () => {} });
  return { keeper, execs, cuts, move: (h) => { head = h; } };
};

test("a trunk move with no walk in flight re-pins at once; the same head never cuts twice", async () => {
  const b = "b".repeat(40);
  const { keeper, execs, cuts } = keeperOf(b);
  await keeper.attend();
  assert.deepEqual(cuts, [b]);
  assert.deepEqual(execs, [`/pins/${b}`]);
  await keeper.attend();
  assert.deepEqual(execs, [`/pins/${b}`]);
});

test("a trunk that stands still, or moves outside the forge's code, keeps the pin", async () => {
  const a = "a".repeat(40);
  const still = keeperOf(a);
  await still.keeper.attend();
  assert.deepEqual([still.cuts, still.execs], [[], []]);
  const outside = keeperOf("c".repeat(40), { moves: async () => false });
  await outside.keeper.attend();
  assert.deepEqual([outside.cuts, outside.execs], [[], []]);
  assert.equal(outside.keeper.admits(), true);
});

test("a walk in flight re-pins after its answer: the ready pin stops new asks, the last release re-execs", async () => {
  const b = "b".repeat(40);
  const { keeper, execs } = keeperOf(b);
  const walk = keeper.hold(), body = keeper.hold();
  await keeper.attend();
  assert.deepEqual(execs, []);
  assert.equal(keeper.admits(), false);
  walk(); walk();
  assert.deepEqual(execs, []);
  body();
  assert.deepEqual(execs, [`/pins/${b}`]);
});

test("the forge's acts hold the pin: a land walk until it answers, a body until its end is heard", async () => {
  const b = "b".repeat(40);
  const { keeper, execs } = keeperOf(b);
  let finishWalk;
  const walking = actOn({ kind: "land", title: "crest" }, async () => {}, { hold: keeper.hold, say: () => {}, talos: () => new Promise((r) => { finishWalk = r; }) });
  await keeper.attend();
  assert.deepEqual(execs, []);
  finishWalk();
  await walking;
  assert.deepEqual(execs, [`/pins/${b}`]);

  const second = keeperOf(b);
  let endBody;
  const puts = [];
  const launch = async (_args, { out, exited }) => { out(JSON.stringify({ ok: true, pid: 4242 })); endBody = () => exited(0, null); };
  await actOn({ kind: "launch", title: "wake", ask: { cap: "claude-cli", prompt: "p", cwd: "/tmp", model: null, log: null, doorsOnly: true } }, async (t, f) => { puts.push([t, f]); }, { hold: second.keeper.hold, launch, probe: async () => ({ ok: true }), standing: async () => ({ breath: "om", returned: "x" }), rests: async () => {}, readies: async () => ({ why: "" }) });
  await second.keeper.attend();
  assert.equal(second.keeper.holds, 1);
  assert.deepEqual(second.execs, []);
  endBody();
  for (let i = 0; i < 20 && second.execs.length === 0; i++) await new Promise((r) => setImmediate(r));
  assert.deepEqual(second.execs, [`/pins/${b}`]);
  // A wake that started no body releases at its answer.
  const third = keeperOf(b);
  await actOn({ kind: "launch", title: "wake", ask: { cap: "claude-cli", prompt: "p", cwd: "/tmp", model: null, log: null } }, async () => {}, { hold: third.keeper.hold, probe: async () => ({ ok: false, relation: "door", cure: "c", message: "m" }) });
  assert.equal(third.keeper.holds, 0);
});

test("the shore keeper leaves asks untaken while a new pin stands ready", async () => {
  const acted = [];
  let admit = false;
  const records = async () => [{ title: "lar:///ha.ka.ba/shrine/sprite/talos/crest-1", breath: "ask", asked: "1", tags: "crest", subscribable: "land", "caused-by": "bench/p/a.b.c@" + "d".repeat(40) }];
  const keeper = shoreKeeper({ records, act: async (ask) => { acted.push(ask.title); }, sweep: async () => {}, admits: () => admit, say: () => {} });
  await keeper.reconcile();
  assert.deepEqual(acted, []);
  assert.equal(keeper.taken.size, 0);
  admit = true;
  await keeper.reconcile();
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(acted, ["lar:///ha.ka.ba/shrine/sprite/talos/crest-1"]);
});

test("a ready pin admits bench wakes while crests and unbenched wakes wait", async () => {
  const b = "b".repeat(40), { keeper } = keeperOf(b);
  const release = keeper.hold();
  await keeper.attend();
  assert.equal(keeper.admits({ kind: "land" }), false);
  assert.equal(keeper.admits({ kind: "launch", ask: { branch: null } }), false);
  assert.equal(keeper.admits({ kind: "launch", ask: { branch: "bench/p/a.b.c" } }), true);
  release();
});

test("the shore passes each ask to the admission decision", async () => {
  const acted = [], seen = [];
  const asks = [{ title: "wake", asked: "1", kind: "launch", ask: { branch: "bench/p/a.b.c" } }, { title: "crest", asked: "1", kind: "land" }];
  const shore = shoreKeeper({ records: async () => asks, select: x => x, admits: ask => { seen.push(ask.title); return ask.kind === "launch"; }, act: async ask => acted.push(ask.title), sweep: async () => {}, say: () => {} });
  await shore.reconcile();
  assert.deepEqual(seen, ["wake", "crest"]);
  assert.deepEqual(acted, ["wake"]);
});

test("late setup cannot keep opening admission after the original holds drain", async () => {
  const b = "b".repeat(40), { keeper, execs } = keeperOf(b);
  const original = keeper.hold();
  await keeper.attend();
  const wake = { kind: "launch", ask: { branch: "bench/p/a.b.c" } };
  assert.equal(keeper.admits(wake), true);
  const lateSetup = keeper.hold();
  original();
  assert.equal(keeper.admits(wake), false);
  assert.deepEqual(execs, []);
  lateSetup();
  assert.deepEqual(execs, [`/pins/${b}`]);
});

test("pin cleanup retains live supervisors and clears dead leases", async () => {
  const root = scratch(), old = join(root, "a".repeat(40)), current = join(root, "b".repeat(40));
  try {
    mkdirSync(join(old, ".forge-supervisors"), { recursive: true });
    mkdirSync(current);
    const lease = join(old, ".forge-supervisors", "owner");
    writeFileSync(lease, ownerRecord());
    const git = async () => {};
    assert.deepEqual(await burnPins(current, { root, mirror: "/unused", git }), []);
    assert.ok(existsSync(old));
    writeFileSync(lease, JSON.stringify({ pid: 2147483647, start: "1", host: JSON.parse(ownerRecord()).host }));
    assert.deepEqual(await burnPins(current, { root, mirror: "/unused", git }), [old]);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("a live supervisor reserves its exact ask until it finishes", async () => {
  const root = scratch(), dir = join(root, "a".repeat(40), ".forge-supervisors");
  try {
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "1"), JSON.stringify({ ...JSON.parse(ownerRecord()), title: "wake", asked: "first" }));
    const acted = [];
    const asks = [{ title: "wake", asked: "first" }, { title: "other", asked: "first" }];
    const shore = shoreKeeper({ records: async () => asks, select: x => x, supervised: () => supervisedAsks(root), act: async x => acted.push(x.title), sweep: async () => {}, say: () => {} });
    await shore.reconcile();
    assert.deepEqual(acted, ["other"]);
    assert.equal((await supervisedAsks(root)).has(JSON.stringify(["wake", "first"])), true);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("a supervised body records its end after its launcher execs away", async () => {
  const root = scratch(), pin = join(root, "pin"), events = join(root, "events"), gate = join(root, "gate"), worker = join(root, "worker.mjs"), driver = join(root, "driver.mjs");
  const supervisor = new URL("./forge-wake-supervisor.mjs", import.meta.url).href;
  const forge = new URL("./forge-launch.mjs", import.meta.url).href;
  try {
    mkdirSync(pin);
    writeFileSync(worker, `import {runSupervisor} from ${JSON.stringify(supervisor)};
import {actOn} from ${JSON.stringify(forge)};
import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {appendFile} from 'node:fs/promises';
process.once('message', ({open}) => void runSupervisor(open, {pin:${JSON.stringify(pin)}, answer:async (_t,f)=>{while(!existsSync(${JSON.stringify(gate)})) await new Promise(r=>setTimeout(r,20)); await appendFile(${JSON.stringify(events)},JSON.stringify(f)+'\\n');}, act:(o,p,opts)=>actOn(o,p,{...opts,probe:async()=>({ok:true}),launch:async (_a,{out,exited})=>{const c=spawn(process.execPath,['-e','setTimeout(()=>process.exit(7),1500)'],{stdio:'ignore'}); c.once('exit',exited); out(JSON.stringify({ok:true,pid:c.pid}));}, standing:async()=>({breath:'om'}), tail:async()=>'', readies:async()=>({why:''}), rests:async()=>{}, say:()=>{}})}));`);
    writeFileSync(driver, `import {fork} from 'node:child_process';
const c=fork(${JSON.stringify(worker)},[],{detached:true,stdio:['ignore','ignore','ignore','ipc']});
c.on('message',()=>{c.disconnect();c.unref();process.execve(process.execPath,[process.execPath,'-e',''],process.env);});
c.send({open:{kind:'launch',title:'wake',ask:{cap:'claude-cli',prompt:'p',cwd:'/tmp',model:null,log:null}}});`);
    await run(process.execPath, [driver]);
    assert.ok(existsSync(join(pin, ".forge-supervisors")), "the old pin carries the supervisor lease");
    assert.equal(existsSync(events), false, "exec does not wait for the start answer");
    writeFileSync(gate, "open");
    for (let i = 0; i < 100 && (!existsSync(events) || !readFileSync(events, "utf8").includes('"breath":"refused"')); i++) await new Promise(r => setTimeout(r, 50));
    assert.match(readFileSync(events, "utf8"), /"breath":"om"/);
    assert.match(readFileSync(events, "utf8"), /"refused":"forge-body-died"/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("the reap passes the forge's pins by: a dot dir under a bench root names no bench", async () => {
  const lines = [], removed = [];
  const list = "worktree /m\0HEAD z\0\0worktree /b/.forge-pin/" + "a".repeat(40) + "\0HEAD a1\0detached\0\0worktree /b/dead\0HEAD d1\0branch refs/heads/spirit/dead\0\0";
  const gitStub = (args, where) => { if (args[1] === "list") return list; if (args[1] === "remove") removed.push(args[3]); return ""; };
  const n = await reap({ house: (streams = []) => seedStreams(memoryWiki([]), streams), cwd: "/e", sources: [{ repo: "/m", roots: ["/b"] }], git: gitStub, bench: () => ({ live: false, closed: true }), edges: () => [], out: (x) => lines.push(x) });
  assert.equal(n, 1);
  assert.ok(!lines.join("\n").includes(".forge-pin"));
  assert.deepEqual(removed, ["/b/dead"]);
});

test("a landing the walk lays moves the trunk mid-walk: the walk finishes on its pin, the next idle re-pins on the new head", async () => {
  const a = "a".repeat(40), b = "b".repeat(40);
  const { keeper, execs, cuts, move } = keeperOf(a, { running: a });
  const hold = () => { const release = keeper.hold(); return () => { release(); void keeper.attend(); }; };
  let landTrunk;
  const walking = actOn({ kind: "land", title: "crest" }, async () => {}, { hold, say: () => {}, talos: () => new Promise((r) => { landTrunk = () => { move(b); r({ outcome: "landed" }); }; }) });
  await keeper.attend();
  assert.deepEqual([cuts, execs], [[], []]);
  // The walk pushes its landing: the trunk (and its fact) now names b, and a sweep hears it while the walk still answers.
  move(b);
  await keeper.attend();
  assert.deepEqual(cuts, [b]);
  assert.deepEqual(execs, [], "the walk in flight keeps its pin");
  assert.equal(keeper.admits(), false);
  landTrunk();
  await walking;
  for (let i = 0; i < 20 && execs.length === 0; i++) await new Promise((r) => setImmediate(r));
  assert.deepEqual(execs, [`/pins/${b}`]);
});

test("a trunk fact that moves with no act in flight re-pins at the next sweep's hearing", async () => {
  const a = "a".repeat(40), c = "c".repeat(40);
  const { keeper, execs, move } = keeperOf(a, { running: a });
  await keeper.attend();
  assert.deepEqual(execs, []);
  move(c);
  await keeper.attend();
  assert.deepEqual(execs, [`/pins/${c}`]);
});

test("the walk's meme driver names the tree the walk's own code rests in, so a pinned forge merges with its pin's build", () => {
  const tree = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  assert.equal(TALOS_SHORE, tree);
  assert.ok(memSealDriverOf(TALOS_SHORE).includes(JSON.stringify(join(tree, "tools/mem-merge-driver.mjs"))));
});

// THE RAISE WAKES THE FORGE (forge-hand.the-raise.wakes-the-forge). Live, 2026-12-19: pin 57ebd8c5bb stood built at 07:49 and the
// forge sat 25 minutes on `new asks wait for the re-exec` until a hand restarted it. The act that held: crest-fe9b02042f56324f, the
// whole-tier sweep on develop, which pauses four minutes between CI reads up to eight reads and held the pin through every pause.
// A sweep moves nothing and its crest stays `ask` until it answers, so the next image takes it again: its pauses hold no pin.
test("a whole-tier sweep's paced CI wait holds no pin: the re-exec lands inside the pause, and a hold stands again around each read", async () => {
  const b = "b".repeat(40);
  const { keeper, execs } = keeperOf(b);
  let resume, reading;
  const read = () => new Promise((r) => { reading = r; });
  const walking = actOn({ kind: "land", title: "crest", ask: { sweep: true } }, async () => {}, { hold: keeper.hold, say: () => {}, talos: async (_open, _put, rest) => {
    await read();
    await rest(() => new Promise((r) => { resume = r; }));
    await read();
    return { outcome: "held" };
  } });
  await keeper.attend();
  assert.deepEqual(execs, [], "a CI read in flight holds the pin");
  reading();
  for (let i = 0; i < 20 && execs.length === 0; i++) await new Promise((r) => setImmediate(r));
  assert.deepEqual(execs, [`/pins/${b}`], "the pause between two reads holds nothing, so the ready pin re-execs there");
  resume();
  for (let i = 0; i < 20 && keeper.holds === 0; i++) await new Promise((r) => setImmediate(r));
  assert.equal(keeper.holds, 1, "the next read holds its tree again");
  reading();
  await walking;
  assert.equal(keeper.holds, 0, "the answer releases the last hold");
});

test("a body that began before a pin stood ready never holds the re-exec: every launch on a pin starts supervised, and a landing still holds its tree", async () => {
  const took = [], moved = [];
  let ended; const body = new Promise((resolve) => { ended = resolve; });
  const keeper = pinKeeper({ running: "a".repeat(40), hear: async () => "b".repeat(40), moves: async () => true, cut: async (head) => `/pins/${head}`, exec: (tree) => moved.push(tree), say: () => {} });
  const acts = actsOn({
    hold: keeper.hold, pinned: () => true,
    supervise: async (open, _land, { hold }) => { const release = hold(); took.push(`supervised ${open.title}`); release(); void body; },
    act: async (open, _land, { hold }) => { const release = hold(); took.push(`held ${open.title}`); await body; release(); },
  });
  await acts({ kind: "launch", title: "builds-long" });
  await keeper.attend();
  assert.deepEqual(took, ["supervised builds-long"]);
  assert.equal(moved.length, 1, "the body still runs and the forge moved on");
  ended();
  const unpinned = actsOn({ hold: () => () => {}, pinned: () => false, supervise: () => took.push("supervised bare"), act: () => took.push("held bare") });
  unpinned({ kind: "launch", title: "bare" });
  actsOn({ hold: () => () => {}, pinned: () => true, supervise: () => took.push("supervised land"), act: () => took.push("held land") })({ kind: "land", title: "crest" });
  assert.deepEqual(took.slice(1), ["held bare", "held land"]);
});
