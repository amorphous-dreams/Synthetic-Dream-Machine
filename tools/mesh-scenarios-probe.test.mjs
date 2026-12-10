// mesh-scenarios-probe.test.mjs — the held-out mesh-scenarios driver's readiness probe crosses the socket with a verb the
// probed place ANSWERS. A herm stands as a place with no face, and a faceless place answers only its floor
// (packages/lararium-node/src/floor-verbs.ts): `wiki status` (`residency`) refuses `place-faceless` there on every poll,
// which read as "the relay never answered" in realm-crossing, quorum-realm, meme and board. The probe asks a herm a floor
// query (`vessel unbound` -> `unbound-docs`) and a hearth `wiki status`, each through `docker compose exec` (the socket).
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync, chmodSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = readFileSync(join(ROOT, "tools/mesh-scenarios.sh"), "utf8");

/** The `answers` function as the driver defines it, cut whole from the script. */
function answersFn() {
  const start = SCRIPT.indexOf("answers() {");
  assert.ok(start >= 0, "mesh-scenarios.sh defines answers()");
  const end = SCRIPT.indexOf("\n}\n", start);
  return SCRIPT.slice(start, end + 3);
}

function probe(svc) {
  const dir = mkdtempSync(join(tmpdir(), "mesh-probe-"));
  try {
    const log = join(dir, "calls.log");
    writeFileSync(join(dir, "compose"), `#!/bin/sh\nprintf '%s\\n' "$*" >> "${log}"\n`);
    chmodSync(join(dir, "compose"), 0o755);
    const r = spawnSync("bash", ["-c", `COMPOSE="${join(dir, "compose")}"\n${answersFn()}\nanswers "$1"`, "probe", svc], { encoding: "utf8" });
    return { status: r.status, calls: readFileSync(log, "utf8") };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

test("a herm's probe rides a floor query across the socket; a hearth's rides wiki status", () => {
  const herm = probe("herm-source");
  assert.equal(herm.status, 0);
  assert.match(herm.calls, /^exec -T herm-source node packages\/lares-cli\/dist\/src\/bin\/lares\.js vessel unbound\n$/);
  const relay = probe("herm-relay-2");
  assert.match(relay.calls, /vessel unbound/);
  const hearth = probe("lararium-a");
  assert.match(hearth.calls, /^exec -T lararium-a node packages\/lares-cli\/dist\/src\/bin\/lares\.js wiki status json=true\n$/);
});

test("the herm's verb stands on the floor, and `vessel unbound` names that verb", () => {
  const floor = readFileSync(join(ROOT, "packages/lararium-node/src/floor-verbs.ts"), "utf8");
  const queries = /FLOOR_QUERY_VERBS[^=]*=\s*\[([^\]]*)\]/.exec(floor)?.[1] ?? "";
  assert.match(queries, /"unbound-docs"/, "unbound-docs answers on the floor");
  assert.doesNotMatch(queries, /"residency"/, "residency stays off the floor, so a herm never answers wiki status");
  const vessel = readFileSync(join(ROOT, "packages/lares-cli/src/commands/vessel.ts"), "utf8");
  assert.match(vessel, /unbound:[\s\S]{0,200}runVerb\("unbound-docs"/);
});

// ── THE HELD WAITS: an event wakes every reading, and no clock ends one ─────────────────────────────────────────
// `held_on`, `held_until` and `follow_until` replaced every `deadline=$((SECONDS + N))` + `sleep` loop whose reading a
// log line or a container's state moves. Each case cuts the helpers whole from the driver and feeds them a hand-driven
// stream; `sleep` and `timeout` stand shadowed, so a helper that paced itself by either would say so.
import { closeSync, existsSync, openSync, writeSync, appendFileSync } from "node:fs";
import { spawn, execFileSync } from "node:child_process";

function cut(name) {
  const start = SCRIPT.indexOf(`\n${name}() {`);
  assert.ok(start >= 0, `mesh-scenarios.sh defines ${name}()`);
  const oneLine = SCRIPT.slice(start + 1, SCRIPT.indexOf("\n", start + 1));
  if (oneLine.trimEnd().endsWith("}")) return oneLine + "\n";
  return SCRIPT.slice(start + 1, SCRIPT.indexOf("\n}\n", start) + 3);
}
const HELPERS = ["held_on", "held_until", "container_runs", "follow_until", "false_until_line", "logs_have"].map(cut).join("\n");

/** Run `body` in bash with the helpers cut from the driver; answers { done: Promise<{ code, out }>, dir }. */
function held(body, setup = () => {}) {
  const dir = mkdtempSync(join(tmpdir(), "mesh-held-"));
  execFileSync("mkfifo", [join(dir, "feed")]);
  setup(dir);
  const script = `set -uo pipefail\nD="${dir}"\nMESH_PROJECT=p\nsleep() { echo "sleep $*" >> "$D/clocks"; }\ntimeout() { echo "timeout $*" >> "$D/clocks"; shift; "$@"; }\n${HELPERS}\nreading() { echo r >> "$D/readings"; [ -f "$D/flag" ]; }\n${body}\n`;
  const child = spawn("bash", ["-c", script], { stdio: ["ignore", "pipe", "pipe"] });
  let out = "";
  child.stdout.on("data", (c) => { out += c; });
  child.stderr.on("data", (c) => { out += c; });
  const done = new Promise((res) => child.on("close", (code) => res({ code, out })));
  return { dir, done, child };
}
const readings = (dir) => (existsSync(join(dir, "readings")) ? readFileSync(join(dir, "readings"), "utf8").length / 2 : 0);

test("RED held_on: the reading runs as the stream stands and on its lines, the line that finds it true ends the wait, and no clock paces it", async () => {
  const h = held('held_on cat "$D/feed" -- reading; echo "rc=$?"');
  try {
    const feed = openSync(join(h.dir, "feed"), "w");
    writeSync(feed, "a line\nanother\nand a third\n");
    writeFileSync(join(h.dir, "flag"), "");
    writeSync(feed, "the line after the fact\n");
    const { out } = await h.done;
    closeSync(feed);
    assert.match(out, /rc=0/);
    const n = readings(h.dir);
    assert.ok(n >= 1 && n <= 5, `between one reading and one per line, read ${n}`);
    assert.equal(existsSync(join(h.dir, "clocks")), false, "no sleep and no timeout ran");
  } finally { rmSync(h.dir, { recursive: true, force: true }); }
});

test("held_on: a stream that ends takes one last reading: false answers 1, a fact that landed with no line still answers 0", async () => {
  const gone = held('held_on cat "$D/feed" -- reading; echo "rc=$?"');
  const late = held('held_on cat "$D/feed" -- reading; echo "rc=$?"');
  try {
    closeSync(openSync(join(gone.dir, "feed"), "w"));
    assert.match((await gone.done).out, /rc=1/);
    const feed = openSync(join(late.dir, "feed"), "w");
    writeFileSync(join(late.dir, "flag"), "");
    closeSync(feed);
    assert.match((await late.done).out, /rc=0/);
  } finally { rmSync(gone.dir, { recursive: true, force: true }); rmSync(late.dir, { recursive: true, force: true }); }
});

/** A `compose` whose `logs --follow` prints the next numbered feed file and ends (a container that left), marking each follow. */
const endingCompose = (dir) => {
  writeFileSync(join(dir, "compose"), `#!/bin/sh\nn=$(cat "${dir}/follows" 2>/dev/null || echo 0); n=$((n + 1)); echo $n > "${dir}/follows"\n[ "$n" -ge 2 ] && : > "${dir}/flag"\necho "boot line $n"\n`);
  chmodSync(join(dir, "compose"), 0o755);
};

test("held_until: a follow that ends over a container docker still runs follows again; one that exited for good ends the wait", async () => {
  const runs = held('COMPOSE="$D/compose"\ndocker() { echo running; }\nheld_until lararium-a -- reading; echo "rc=$? follows=$(cat "$D/follows")"', endingCompose);
  const left = held('COMPOSE="$D/compose"\ndocker() { echo exited; }\nrm -f "$D/flag"\nreading() { false; }\nheld_until lararium-a -- reading; echo "rc=$? follows=$(cat "$D/follows")"', endingCompose);
  try {
    assert.match((await runs.done).out, /rc=0 follows=2/);
    assert.match((await left.done).out, /rc=1 follows=1/);
    assert.equal(existsSync(join(runs.dir, "clocks")), false);
  } finally { rmSync(runs.dir, { recursive: true, force: true }); rmSync(left.dir, { recursive: true, force: true }); }
});

test("held_until: a restarting container's next start (docker's own event) leads to the next follow", async () => {
  const setup = (dir) => {
    endingCompose(dir);
    writeFileSync(join(dir, "state"), "restarting\n");
  };
  const h = held('COMPOSE="$D/compose"\ndocker() { case "$1" in inspect) cat "$D/state" ;; events) echo events >> "$D/asked"; echo running > "$D/state"; echo "container start" ;; esac; }\nheld_until lararium-a -- reading; echo "rc=$? follows=$(cat "$D/follows") events=$(wc -l < "$D/asked")"', setup);
  try {
    assert.match((await h.done).out, /rc=0 follows=2 events=1/);
  } finally { rmSync(h.dir, { recursive: true, force: true }); }
});

test("follow_until: the boot line's arrival ends the wait 0; the container leaving first ends it 1", async () => {
  const setup = (dir) => {
    writeFileSync(join(dir, "log"), "");
    writeFileSync(join(dir, "compose"), `#!/bin/sh\ncase "$*" in *--follow*) cat "${dir}/feed" ;; *) cat "${dir}/log" ;; esac\n`);
    chmodSync(join(dir, "compose"), 0o755);
  };
  const body = 'COMPOSE="$D/compose"\nfollow_until lararium-a "[boot] serving…"; echo "rc=$?"';
  const serves = held(body, setup), leaves = held(body, setup);
  try {
    const feed = openSync(join(serves.dir, "feed"), "w");
    appendFileSync(join(serves.dir, "log"), "[lararium] founding\n"); writeSync(feed, "[lararium] founding\n");
    appendFileSync(join(serves.dir, "log"), "[boot] serving…\n"); writeSync(feed, "[boot] serving…\n");
    assert.match((await serves.done).out, /rc=0/);
    closeSync(feed);
    const gone = openSync(join(leaves.dir, "feed"), "w");
    appendFileSync(join(leaves.dir, "log"), "[lararium] fatal: no\n"); writeSync(gone, "[lararium] fatal: no\n");
    closeSync(gone);
    assert.match((await leaves.done).out, /rc=1/);
  } finally { rmSync(serves.dir, { recursive: true, force: true }); rmSync(leaves.dir, { recursive: true, force: true }); }
});

test("RED: no clock paces or ends any wait in the driver — no SECONDS deadline, no sleep", () => {
  assert.doesNotMatch(SCRIPT, /BOOT_WAIT_SECONDS|timeout "?\$?\{?[A-Z0-9]/);
  const clocked = SCRIPT.split("\n").filter((l) => /\$SECONDS|\$\(\(SECONDS/.test(l) || /^\s*sleep\b|[;&|]\s*sleep\b/.test(l));
  assert.deepEqual(clocked, [], "the verb-answer polls hold on the mesh's own lines, and the noop proof holds on a barrier carrier");
});

test("RED: a verb-answer reading (the co-sign, the put, a meme read) asks again on each mesh line and ends on its own answer", async () => {
  const h = held('COMPOSE="$D/compose"\ndocker() { echo exited; }\nheld_until herm-source lararium-a lararium-b -- reading; echo "rc=$?"', (dir) => {
    writeFileSync(join(dir, "compose"), `#!/bin/sh\ncat "${dir}/feed"\n`);
    chmodSync(join(dir, "compose"), 0o755);
  });
  try {
    const feed = openSync(join(h.dir, "feed"), "w");
    writeSync(feed, "[relay] synced a doc\n");
    writeFileSync(join(h.dir, "flag"), "");
    writeSync(feed, "[realm] folded a registration\n");
    const { out } = await h.done;
    closeSync(feed);
    assert.match(out, /rc=0/);
    assert.equal(existsSync(join(h.dir, "clocks")), false, "no sleep and no timeout ran");
  } finally { rmSync(h.dir, { recursive: true, force: true }); }
});

test("barrier_projected reads the later carrier's file on A's disk through the compose exec", () => {
  const dir = mkdtempSync(join(tmpdir(), "mesh-barrier-"));
  try {
    const run = (found) => {
      writeFileSync(join(dir, "compose"), `#!/bin/sh\nprintf '%s\\n' "$*" >> "${dir}/calls"\n${found ? "echo /state/lares/t.noop.barrier/one.mem" : ":"}\n`);
      chmodSync(join(dir, "compose"), 0o755);
      return spawnSync("bash", ["-c", `COMPOSE="${join(dir, "compose")}"\n${cut("barrier_projected")}\nbarrier_projected`], { encoding: "utf8" }).status;
    };
    assert.equal(run(false), 1);
    assert.equal(run(true), 0);
    assert.match(readFileSync(join(dir, "calls"), "utf8"), /^exec -T lararium-a sh -c find \/state -path '\*t\.noop\.barrier\*'/m);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("RED reads_once: a known gap reads once and moves on while the vessels' follow stands open and silent", async () => {
  // The compose follow never ends (a fifo nobody writes or closes): a hold over it would end only at the cell's cancel.
  const h = held(`COMPOSE="$D/compose"\ndocker() { echo running; }\n${cut("reads_once")}\nreads_once reading; echo "rc=$?"`, (dir) => {
    writeFileSync(join(dir, "compose"), `#!/bin/sh\necho follow >> "${dir}/follows"\ncat "${dir}/feed"\n`);
    chmodSync(join(dir, "compose"), 0o755);
  });
  try {
    const { out } = await h.done;
    assert.match(out, /rc=1/);
    assert.equal(readings(h.dir), 1, "one reading");
    assert.equal(existsSync(join(h.dir, "follows")), false, "no follow opened");
    assert.equal(existsSync(join(h.dir, "clocks")), false, "no sleep and no timeout ran");
  } finally { rmSync(h.dir, { recursive: true, force: true }); }
});

test("RED: every known-gap reading (slot #/b's return lane, slot #/c's reconnect, the crossed faces) reads once, never under held_until", () => {
  for (const reading of ['GA2=$(glance_meme lararium-a "<<~ ahu slot=\\`#/b\\`>>")', 'GA2=$(glance_meme lararium-a "<<~ ahu slot=\\`#/c\\`>>")', "reads_once faces_crossed"]) {
    assert.ok(SCRIPT.includes(reading), `the driver reads ${reading}`);
  }
  assert.doesNotMatch(SCRIPT, /held_until[^\n]*faces_crossed|await_meme lararium-a "<<~ ahu slot=\\`#\/[bc]\\`>>"/);
  assert.match(SCRIPT, /glance_meme\(\) \{\n[^\n]*\n\s*reads_once meme_carries/);
});
