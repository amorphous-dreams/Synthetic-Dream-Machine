// herm-partition-events — the partition watch reads its verdict off replicated heads on events alone: two fresh relay-2
// acts past the stop prove the direct pull (one in-flight pull may land one act, never two), the source's own fresh acts
// measure a freeze, and a follow that ends reads incomplete. No settle sleep and no attempt count stand in.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { SOURCE_ACTS_FOR_FREEZE, watchPartition } from "./herm-mesh-partition.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const turn = () => new Promise((r) => setImmediate(r));
const ptr = (actCid) => ({ actCid });

/** A mesh a test moves by hand: set the two heads, then `line()` speaks one log event. */
function handMesh({ relay2 = "r0", source = "s0", carries = true } = {}) {
  const now = { relay2, source, carries, down: null };
  let onLine = () => {}, end = () => {}, reads = 0;
  return {
    now, reads: () => reads,
    follow: (hear) => { onLine = hear; return { ended: new Promise((r) => { end = r; }), stop: () => {} }; },
    read: async () => { reads += 1; return { relay2: now.down ? { reason: now.down } : { pointer: ptr(now.relay2), carries: now.carries }, source: { pointer: ptr(now.source) } }; },
    line: async () => { onLine(); await turn(); await turn(); },
    end: () => end(),
  };
}
const watch = (m) => watchPartition({ follow: m.follow, read: m.read, settled: ptr("r0"), sourceAtStop: ptr("s0") });

test("RED: one fresh act after the stop proves nothing (an in-flight pull may land it); the second confirms the direct pull", async () => {
  const m = handMesh();
  let verdict = null;
  const w = watch(m).then((v) => { verdict = v; });
  await turn();
  for (let i = 0; i < 100; i++) await turn();
  assert.equal(m.reads(), 1, "silent logs owe no reading, however many host turns pass");
  m.now.relay2 = "r1"; await m.line();
  assert.equal(verdict, null, "the old watch called this first fresh act a direct pull after a five-second settle");
  await m.line();
  assert.equal(verdict, null, "the same act read again counts once");
  m.now.relay2 = "r2"; await m.line();
  await w;
  assert.equal(verdict.verdict, "direct");
  assert.equal(verdict.fresh, 2);
});

test("RED: a frozen relay-2 reads frozen by the source's own acts, never by twenty-five elapsed attempts", async () => {
  const m = handMesh();
  let verdict = null;
  const w = watch(m).then((v) => { verdict = v; });
  await turn();
  for (let n = 1; n < SOURCE_ACTS_FOR_FREEZE; n++) { m.now.source = `s${n}`; await m.line(); assert.equal(verdict, null); }
  // Many more lines with no further source act still decide nothing.
  for (let i = 0; i < 40; i++) await m.line();
  assert.equal(verdict, null);
  m.now.source = `s${SOURCE_ACTS_FOR_FREEZE}`; await m.line();
  await w;
  assert.deepEqual({ verdict: verdict.verdict, fresh: verdict.fresh, stillCarries: verdict.stillCarries }, { verdict: "frozen", fresh: 0, stillCarries: true });
});

test("one stale act then silence at relay-2 still reads frozen once the source moves on past it", async () => {
  const m = handMesh();
  const w = watch(m);
  await turn();
  m.now.source = "s1"; await m.line();
  m.now.source = "s2"; await m.line();
  m.now.relay2 = "r1"; await m.line();          // the in-flight pull lands; the source's count starts over
  for (let n = 3; n < 3 + SOURCE_ACTS_FOR_FREEZE; n++) { m.now.source = `s${n}`; await m.line(); }
  assert.equal((await w).verdict, "frozen");
});

test("a relay-2 that lost the needle never counts a fresh act, and names its loss", async () => {
  const m = handMesh();
  const w = watch(m);
  await turn();
  m.now.carries = false; m.now.relay2 = "r1"; await m.line();
  m.now.relay2 = "r2"; await m.line();
  for (let n = 1; n <= SOURCE_ACTS_FOR_FREEZE; n++) { m.now.source = `s${n}`; await m.line(); }
  const v = await w;
  assert.deepEqual({ verdict: v.verdict, stillCarries: v.stillCarries, fresh: v.fresh }, { verdict: "frozen", stillCarries: false, fresh: 0 });
});

test("a follow that ends before a verdict reads incomplete, with the last refusal's words", async () => {
  const m = handMesh();
  const w = watch(m);
  await turn();
  m.now.down = "relay-2 unverified: gate silent"; await m.line();
  m.end();
  const v = await w;
  assert.equal(v.verdict, "incomplete");
  assert.match(v.lastReason, /gate silent/);
});

test("the three mesh tools arm no timer and count no attempts", () => {
  for (const f of ["herm-mesh-partition.mjs", "herm-mesh-witness.mjs", "mesh-pins.mjs"]) {
    const text = readFileSync(join(HERE, f), "utf8");
    assert.doesNotMatch(text, /setTimeout|setInterval|WITNESS_ATTEMPTS|attempts\s*=/, f);
  }
  assert.doesNotMatch(readFileSync(join(HERE, "herm-mesh-witness.sh"), "utf8"), /WITNESS_ATTEMPTS|BOOT_WAIT_SECONDS|timeout [0-9"$]/);
  assert.doesNotMatch(readFileSync(join(HERE, "..", ".github/workflows/held-out.yml"), "utf8"), /WITNESS_ATTEMPTS/);
});
