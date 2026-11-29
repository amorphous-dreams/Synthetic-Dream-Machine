import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GENERATED } from "./lane-pick.mjs";
import { due, dropFolded, eligible, isGenerated, parseArgs, readHeld, readQueue, runWave, takeLock, tick } from "./floor-wave.mjs";

const BASE = "b".repeat(40), WAVE = "a".repeat(40);
const GEN = GENERATED[0];

function setup(lines) {
  const house = mkdtempSync(join(tmpdir(), "fw-"));
  mkdirSync(join(house, "cache", "bench"), { recursive: true });
  const queue = join(house, "cache", "bench", "wave.queue");
  writeFileSync(queue, lines.join("\n") + "\n");
  return { house, queue };
}

/** Fake spawn: `conflicts` maps a ref to its conflicted paths; `door` answers the floor-gate call. */
function fake({ conflicts = {}, door = { status: 0, stdout: `FLOOR GATE LANDED ${WAVE.slice(0, 9)} on develop\n`, stderr: "" } } = {}) {
  const calls = [];
  let cur = "";
  const sh = (cmd, args) => {
    calls.push([cmd, ...args].join(" "));
    const ok = (stdout = "") => ({ status: 0, stdout, stderr: "" });
    if (cmd !== "git") return door;
    const [verb, ...rest] = args;
    if (verb === "rev-parse") return ok(rest[0] === "origin/develop" ? `${BASE}\n` : `${WAVE}\n`);
    if (verb === "merge" && args[1] !== "--abort") { cur = args[args.length - 1]; return conflicts[cur] ? { status: 1, stdout: "", stderr: "CONFLICT" } : ok(); }
    if (verb === "diff") return ok((conflicts[cur] ?? []).join("\n"));
    return ok();
  };
  return { sh, calls };
}

test("parse: wave defaults under LAR_ROOT, keys validate", () => {
  assert.equal(parseArgs([], { LAR_ROOT: "/h" }).wave, "/h/cache/bench/wave.queue");
  assert.deepEqual(parseArgs(["wave=/q", "cadence=30", "crest=3"], {}), { wave: "/q", cadence: 30, crest: 3, root: "" });
  assert.throws(() => parseArgs([], {}), /LAR_ROOT/);
  assert.throws(() => parseArgs(["--x"], { LAR_ROOT: "/h" }), /unknown argument/);
  assert.throws(() => parseArgs(["crest=0", "wave=/q"], {}), /crest/);
});

test("queue reads name ref owner, skips blanks; dropFolded keeps appended lines", () => {
  const { queue } = setup(["a spirit/a lu", "", "# c", "b spirit/b"]);
  const heads = readQueue(queue);
  assert.deepEqual(heads.map((h) => [h.name, h.ref, h.owner]), [["a", "spirit/a", "lu"], ["b", "spirit/b", ""]]);
  writeFileSync(queue, readFileSync(queue, "utf8") + "c spirit/c\n");
  dropFolded(queue, [heads[0]]);
  assert.deepEqual(readQueue(queue).map((h) => h.name), ["b", "c"]);
});

test("a wave folds every head, lands, drops them, and writes its verdict", () => {
  const { house, queue } = setup(["a spirit/a", "b spirit/b"]);
  const f = fake();
  const r = runWave({ root: "/r", queue, house, sh: f.sh, say: () => {} });
  assert.match(r.line, /^wave 1: folded 2 · bounced none · LANDED aaaaaaaaa$/);
  assert.deepEqual(readQueue(queue), []);
  const v = JSON.parse(readFileSync(join(house, "cache", "bench", "wave-1.json"), "utf8"));
  assert.deepEqual(v.folded, ["a", "b"]);
  assert.equal(v.landed, WAVE);
  assert.ok(f.calls.includes(`git checkout -q -B wave/1 ${BASE}`));
  assert.ok(f.calls.some((c) => /floor-gate\.mjs a{40} land=true$/.test(c)));
  assert.ok(f.calls.some((c) => c.startsWith("git push -q origin wave/1:refs/heads/wave/1")));
});

test("a generated-only conflict takes develop's side and folds; any other conflict bounces and the wave goes on", () => {
  const { house, queue } = setup(["gen spirit/gen", "bad spirit/bad", "ok spirit/ok"]);
  const f = fake({ conflicts: { "spirit/gen": [GEN], "spirit/bad": [GEN, "packages/x.ts"] } });
  const said = [];
  const r = runWave({ root: "/r", queue, house, sh: f.sh, say: (l) => said.push(l) });
  assert.deepEqual(r.folded, ["gen", "ok"]);
  assert.equal(r.bounced[0].name, "bad");
  assert.ok(f.calls.includes(`git checkout --ours -- ${GEN}`));
  assert.ok(f.calls.includes("git merge --abort"));
  assert.ok(said.includes(`bounced: bad ${GEN} packages/x.ts`));
  assert.match(r.line, /folded 2 · bounced bad .*LANDED/);
  assert.deepEqual(readQueue(queue).map((h) => h.name), ["bad"]);
  assert.ok(isGenerated(GEN) && !isGenerated("packages/x.ts"));
});

test("a held wave keeps every folded head and spins no more until a head changes ref", () => {
  const { house, queue } = setup(["a spirit/a", "b spirit/b"]);
  const door = { status: 1, stdout: "  AssertionError: x != y\nBENCH GATE REFUSES: x\nFLOOR GATE HOLDS: not landed, the gate refused (touched-lares-cli, witnesses-fast)\n", stderr: "" };
  const r = runWave({ root: "/r", queue, house, sh: fake({ door }).sh, say: () => {} });
  assert.match(r.line, /HELD touched-lares-cli, witnesses-fast: AssertionError: x != y$/);
  assert.deepEqual(readQueue(queue).map((h) => h.name), ["a", "b"]);
  const state = () => JSON.parse(readFileSync(join(house, "cache", "bench", "wave.state.json"), "utf8"));
  assert.equal(due(readQueue(queue), state()), false);
  writeFileSync(queue, "a spirit/a\nb spirit/b2\n");
  assert.equal(due(readQueue(queue), state()), true);
});

test("a bounced head waits for its own ref to change", () => {
  const state = { bounced: { bad: "spirit/bad" } };
  const q = [{ name: "bad", ref: "spirit/bad" }];
  assert.equal(due(q, state), false);
  assert.equal(due([{ name: "bad", ref: "spirit/bad2" }], state), true);
  assert.deepEqual(eligible(q, state), []);
});

test("readHeld reads the red steps and the first assertion", () => {
  const h = readHeld("not ok 1 - foo\nFLOOR GATE HOLDS: not landed, the gate refused (build)\n");
  assert.equal(h.step, "build");
  assert.match(h.assertion, /not ok 1/);
});

test("the lock refuses a live PID and takes over a dead one", () => {
  const { house } = setup([]);
  const lock = join(house, "wave.lock");
  const rel = takeLock(lock, process.pid);
  assert.ok(rel);
  assert.equal(takeLock(lock, process.pid + 1), null);
  rel();
  assert.equal(existsSync(lock), false);
  writeFileSync(lock, "2147483646\n");
  assert.ok(takeLock(lock, process.pid));
});

test("tick: a landing that empties the queue runs the sweep; a red sweep is reported, never reverted", () => {
  const { house, queue } = setup(["a spirit/a"]);
  const calls = [];
  const sh = (cmd, args, o) => {
    calls.push([cmd, ...args].join(" "));
    if (cmd === "git") return fake().sh(cmd, args, o);
    if (args.some((a) => a.startsWith("whole="))) return { status: 1, stdout: "not ok 3 - boom\nFLOOR GATE HOLDS: x (whole-lararium-node)\n", stderr: "" };
    return { status: 0, stdout: `FLOOR GATE LANDED ${WAVE.slice(0, 9)}\n`, stderr: "" };
  };
  const t = tick({ root: "/r", queue, house, sh, say: () => {}, crest: 5 });
  assert.ok(t.ran);
  assert.match(t.sweep.line, /RED whole-lararium-node: not ok 3/);
  assert.ok(calls.some((c) => c.includes("origin/develop whole=lararium-node,lararium-mesh,lararium-tw5")));
  assert.ok(calls.every((c) => !/reset|revert/.test(c)));
  assert.ok(existsSync(join(house, "cache", "bench", "wave-sweep-1.json")));
  assert.equal(tick({ root: "/r", queue, house, sh, say: () => {} }).ran, false);
});

test("tick: the crest runs the sweep every k landings while the queue stays full", () => {
  const { house, queue } = setup(["a spirit/a"]);
  const sweeps = [];
  const git = fake({ conflicts: { "spirit/keep": ["packages/x.ts"] } }); // keep bounces, so the queue never empties
  const sh = (cmd, args, o) => {
    if (cmd === "git") return git.sh(cmd, args, o);
    if (args.some((a) => a.startsWith("whole="))) { sweeps.push(1); return { status: 0, stdout: "", stderr: "" }; }
    return { status: 0, stdout: `FLOOR GATE LANDED ${WAVE.slice(0, 9)}\n`, stderr: "" };
  };
  for (let i = 0; i < 2; i++) {
    writeFileSync(queue, `h${i} spirit/h${i}\nkeep spirit/keep\n`);
    tick({ root: "/r", queue, house, sh, say: () => {}, crest: 2 });
    writeFileSync(queue, "keep spirit/keep\n");
  }
  assert.equal(sweeps.length, 1);
});
