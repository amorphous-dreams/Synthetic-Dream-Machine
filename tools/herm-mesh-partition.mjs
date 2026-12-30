// herm-mesh-partition — the partition-resilience witness for docker-compose.mesh.yml. It tests the claim
// the compose file makes about herm-relay-2: that it SELF-PEERS the source transitively — it learns the
// source's endpoint from the dial it pulled through relay-1, then dials the source DIRECTLY, so federation
// rides carried dials, not a hardcoded peer list.
//
// The test that falsifies (or confirms) the claim: cut relay-1 out of the chain and watch relay-2.
//   · baseline — relay-2 carries the source's alpha dial (learned via relay-1), its pointer at act A0.
//   · partition — stop relay-1. relay-2's only configured peer (LAR_STAGE_PEERS) is now dead.
//   · verdict — if relay-2's pointer ADVANCES to a fresh act past A0 while still carrying alpha, it pulls the
//     source directly through the learned dial (the claim holds). If the pointer FREEZES at A0, relay-2 only
//     ever relayed through relay-1 (stale cache, the claim fails) — the source re-publishes as it works, so a
//     live direct pull advances; a dead chain does not. An act is named by its `actCid`; no sequence rides.
//   · NO CLOCK READS THE VERDICT. The watch holds on the logs of relay-2 and the source: each line owes one verified
//     reading of both. One pull already in flight when relay-1 stopped may still land one act, never two, so the claim
//     holds once relay-2 shows TWO fresh acts past its reading at the stop. The source's own acts measure a freeze:
//     relay-2 froze once the source published SOURCE_ACTS_FOR_FREEZE fresh acts while relay-2 showed no further one. A mesh
//     where neither moves keeps the watch open until the person cancels (the interrupt restores relay-1).
//   · restore — relay-1 comes back up, the full mesh returns.
//
// Run:  node tools/mesh-pins.mjs --up herm-source herm-relay herm-relay-2
//       export LAR_ROOT=$(mktemp -d) && node packages/lares-cli/bin/lares.mjs found skip-build=true
//       node tools/herm-mesh-partition.mjs        (LAR_ROOT names the founded READER vessel; peers prove first)

import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { pullHop, dialsOf, actOf, pointerAdvanced } from "./herm-mesh-reader.mjs";
import { followLogs, heldRead, readPins } from "./mesh-pins.mjs";

/** The fresh source acts relay-2 may miss before its pointer reads frozen. */
export const SOURCE_ACTS_FOR_FREEZE = 3;

/**
 * Watch relay-2 after relay-1 stopped, on events alone. `read()` answers one verified reading
 * `{ relay2: { pointer, carries } | { reason }, source: { pointer } | { reason } }`; `settled` names relay-2's pointer
 * and `sourceAtStop` the source's, both read once the stop landed. The watch counts the distinct fresh acts each shows:
 * two at relay-2 (while it carries the needle) confirm a direct pull; {@link SOURCE_ACTS_FOR_FREEZE} at the source since
 * relay-2 last showed a fresh one name a freeze; a follow that ends names the watch incomplete.
 */
export async function watchPartition({ follow, read, settled, sourceAtStop, log = () => {} }) {
  // `sourceFresh` counts the source's fresh acts since relay-2 last showed one of its own (or since the stop).
  const fresh = new Set();
  let sourceFresh = new Set();
  let last = settled, stillCarries = true, lastReason = "";
  const verdictOf = () => (fresh.size >= 2 && stillCarries ? "direct" : fresh.size < 2 && sourceFresh.size >= SOURCE_ACTS_FOR_FREEZE ? "frozen" : null);
  const held = await heldRead({
    follow, read,
    done: (now) => {
      if (now.source.pointer && pointerAdvanced(sourceAtStop, now.source.pointer)) sourceFresh.add(actOf(now.source.pointer));
      if (now.relay2.pointer) {
        last = now.relay2.pointer;
        stillCarries = now.relay2.carries;
        if (pointerAdvanced(settled, now.relay2.pointer) && now.relay2.carries && !fresh.has(actOf(now.relay2.pointer))) { fresh.add(actOf(now.relay2.pointer)); sourceFresh = new Set(); }
      } else lastReason = now.relay2.reason;
      return verdictOf() !== null;
    },
    onReading: (now, { reads }) => log(`  reading ${reads}: relay-2 ${now.relay2.pointer ? `act=${actOf(now.relay2.pointer).slice(0, 12)}… carries=${now.relay2.carries}` : now.relay2.reason} · fresh acts ${fresh.size} · source fresh acts ${sourceFresh.size}`),
  });
  return { verdict: held.ok ? verdictOf() : "incomplete", last, stillCarries, lastReason, fresh: fresh.size, sourceFresh: sourceFresh.size };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
const run = promisify(execFile);
const COMPOSE = ["compose", "-f", "docker-compose.mesh.yml"];
const PINS = readPins();
const pinned = (url, name) => (PINS[name] ? `${url}#${PINS[name]}` : url);
const RELAY2 = process.env.HOP_RELAY2 ?? pinned(`http://localhost:${process.env.MESH_PORT_RELAY_2 ?? "18093"}`, "HERM_RELAY_2_PUBLISHER");
const SOURCE = process.env.HOP_SOURCE ?? pinned(`http://localhost:${process.env.MESH_PORT_SOURCE ?? "18092"}`, "HERM_SOURCE_PUBLISHER");
const NEEDLE = process.env.NEEDLE ?? "node/alpha";
const dockerRelay1 = process.env.RELAY1_SERVICE ?? "herm-relay";  // compose SERVICE name (not the container name)

// One proven, verified read of relay-2 → { pointer, carries } (or throws its reason on an unverified pull).
async function readRelay2() {
  const r = await pullHop(RELAY2);
  if (!r.ok) throw new Error(`relay-2 unverified: ${r.reason}`);
  return { pointer: r.pointer, carries: dialsOf(r.doc).some((b) => b.includes(NEEDLE)) };
}
async function readSource() {
  const r = await pullHop(SOURCE);
  if (!r.ok) throw new Error(`source unverified: ${r.reason}`);
  return { pointer: r.pointer };
}
const orReason = (p) => p.then((v) => v, (e) => ({ reason: String(e.message) }));
const short = (pointer) => `${actOf(pointer).slice(0, 12)}…`;

async function compose(...args) {
  try { await run("docker", [...COMPOSE, ...args]); return true; }
  catch (e) { console.error(`  docker ${args.join(" ")} failed: ${e.message}`); return false; }
}

// This witness STOPS a container mid-run; an interrupt between the stop and the restore would leave the
// mesh degraded. Track whether the relay stands down and restore it on any exit path — a signal (Ctrl-C),
// an uncaught throw, or normal completion — so an aborted run never orphans a stopped node.
let relay1Down = false;
async function restoreRelay1() {
  if (!relay1Down) return;
  relay1Down = false;
  console.log(`  restore: starting ${dockerRelay1} back up…`);
  await compose("start", dockerRelay1);
}
for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => { void restoreRelay1().finally(() => process.exit(130)); });
}

const fail = (msg) => { console.error(`✗ PARTITION WITNESS FAILED: ${msg}`); process.exitCode = 1; };

// ── baseline ──────────────────────────────────────────────────────────────────────────────────────
let base;
try { base = await readRelay2(); } catch (e) { fail(String(e.message)); process.exit(1); }
if (!base.carries) { fail(`relay-2 does not carry "${NEEDLE}" at baseline — bring the mesh up first`); process.exit(1); }
console.log(`  baseline: relay-2 carries "${NEEDLE}", pointer act=${short(base.pointer)}`);

// ── partition: cut relay-1 out ──────────────────────────────────────────────────────────────────────
console.log(`  partition: stopping ${dockerRelay1} (relay-2's only configured peer)…`);
if (!(await compose("stop", dockerRelay1))) { fail("could not stop the relay — restore the mesh by hand"); process.exit(1); }
relay1Down = true;   // arm the restore-on-exit guard

// THE STOP HAS LANDED (`compose stop` answers once the container left), so relay-1 serves no further pull. Read both
// ends here: every later act counts from these two readings.
let settled = base.pointer;
try { settled = (await readRelay2()).pointer; } catch { /* keep the baseline act */ }
let sourceAtStop;
try { sourceAtStop = (await readSource()).pointer; } catch (e) { await restoreRelay1(); fail(String(e.message)); process.exit(1); }
console.log(`  at the stop: relay-2 act=${short(settled)}, source act=${short(sourceAtStop)} (two fresh relay-2 acts past this prove a direct source pull)`);

// ── watch relay-2 and the source on their own logs: each line owes one verified reading of both ──
const watch = await watchPartition({
  follow: followLogs(["herm-relay-2", "herm-source"]),
  read: async () => ({ relay2: await orReason(readRelay2()), source: await orReason(readSource()) }),
  settled, sourceAtStop, log: (line) => console.log(line),
});
const advanced = watch.verdict === "direct";
const { last, stillCarries, lastReason } = watch;

// ── restore relay-1 regardless of verdict (the exit guard also covers an interrupt before this point) ──
await restoreRelay1();

// ── verdict ───────────────────────────────────────────────────────────────────────────────────────
if (advanced) {
  console.log(`✓ PARTITION WITNESS: with relay-1 cut, relay-2's pointer advanced twice, to act=${short(last)}`);
  console.log(`  while still carrying "${NEEDLE}" — it dials the source DIRECTLY through the learned dial.`);
  console.log(`  federation rides carried dials: the chain broke, the reach held.`);
} else if (watch.verdict === "incomplete") {
  fail(`the log follow of relay-2 and the source ended before a verdict (relay-2 showed ${watch.fresh} fresh act(s), the source ${watch.sourceFresh})${lastReason ? ` (${lastReason})` : ""} — the watch reads incomplete, never frozen.`);
} else if (stillCarries) {
  fail(`relay-2 still carries "${NEEDLE}" but its pointer FROZE at act=${short(settled)} while the source published ${watch.sourceFresh} fresh acts ` +
       `after relay-1 died — it served stale cache, never re-dialed the source directly. ` +
       `The self-peer-transitively claim reads UNPROVEN.`);
} else {
  fail(`relay-2 lost "${NEEDLE}" after relay-1 died${lastReason ? ` (${lastReason})` : ""} — no direct source reach.`);
}
}
