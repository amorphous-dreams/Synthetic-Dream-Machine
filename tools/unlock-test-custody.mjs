#!/usr/bin/env node
// unlock-test-custody — a TEST HARNESS door: unlock the custody of a STAGED vessel that stands, by sending its
// daemon the unlock frame with the published test route. The product has no such door: `lares wear`
// gathers a credential on a TTY alone, and no flag, env var or pipe carries one.
//
// THE MARKER. The root must carry `.lar-test-scratch` (`tools/test-scratch-marker.mjs` writes it at stage time and
// refuses a root already holding custody). A root without it refuses by name (TestDoorRefusal), rc 2, and NOTHING
// is sent: no socket opens. So this door reaches only a vessel a harness staged and founded under the test route.
//
// The frame rides the vessel's owner-only verb socket as `{op:"unlock"}`, the custody door ahead of every verb: it
// never becomes an invocation, so no receipt, outcome or log line carries the credential.
//
// Usage: node tools/unlock-test-custody.mjs <LAR_ROOT> [--lock | --status]
//   rc 0  the vessel key opened (or already stood open) · the lock landed · the status printed
//   rc 1  the daemon answered anything else, a key that opened over a composition that refused among them
//         (the answer prints as JSON on stdout)
//   rc 2  the root carries no marker · bad usage
//   rc 3  no daemon answers at the root's rendezvous name
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { hasMarker, MARKER_NAME } from "./test-scratch-marker.mjs";
import { TEST_PASSPHRASE } from "./test-custody-route.mjs";

const here = new URL(".", import.meta.url).pathname;

function refuseUnmarked(dir) {
  if (hasMarker(dir)) return;
  const err = new Error(`TestDoorRefusal: ${dir} carries no ${MARKER_NAME} marker — the test door acts only on a root a harness staged (node tools/test-scratch-marker.mjs <root>)`);
  err.name = "TestDoorRefusal";
  throw err;
}

/**
 * Send one custody frame to the STAGED vessel standing at `root`; resolves its answer, or null when nothing
 * answers. Refuses an unmarked root before any socket opens, whatever the frame.
 */
export async function sendCustodyFrame(root, frame) {
  refuseUnmarked(resolve(root));
  const prior = process.env.LAR_ROOT;
  process.env.LAR_ROOT = root;
  let socketPath;
  try {
    const node = await import(pathToFileURL(resolve(here, "../packages/lararium-node/dist/src/index.js")).href);
    const mesh = await import(pathToFileURL(resolve(here, "../packages/lararium-mesh/dist/rendezvous-path.js")).href);
    socketPath = mesh.rendezvousPath({ root: node.larDataDir(), uid: process.getuid?.() ?? 0 });
  } finally {
    if (prior === undefined) delete process.env.LAR_ROOT; else process.env.LAR_ROOT = prior;
  }
  // One hand asks every one-line question of the vessel: the built asker, as the node package is reached (a refused dial, a close or a bad line reads null).
  const { askLine } = await import(pathToFileURL(resolve(here, "../packages/lares-cli/dist/src/vessel-ask.js")).href);
  const asked = await askLine(socketPath, frame);
  const line = asked.kind === "line" ? asked.line : asked.kind === "closed" ? asked.partial : "";
  try { if (line) return JSON.parse(line); } catch { /* the line names itself below */ }
  console.error(`unlock-test-custody: ${frame.op}${frame.face === undefined ? "" : ` h${frame.face}`} got no answer (${asked.kind}): ${JSON.stringify(asked).slice(0, 300)}`);
  return null;
}

/** The door's whole act, exported so a harness drives it in-process: refuses an unmarked root before any socket opens. */
export async function unlockTestCustody(root, act = "unlock", face = undefined) {
  const dir = resolve(root);
  // A lock that names a face locks that face alone (its actor closes first, then its key); a lock naming none locks the vessel.
  const lockOne = act === "lock" && face !== undefined ? face : undefined;
  // A staged vessel mounts its founding face, h0, for the life of the unlock when it holds one: the unlock NAMES the face the composition mounts.
  if (face === undefined && existsSync(join(dir, "hearth", "identity", "face-index.json"))) face = 0;
  refuseUnmarked(dir);
  const frame = act === "lock" ? { op: "lock", ...(lockOne !== undefined ? { face: lockOne } : {}) }
    : act === "status" ? { op: "custody" }
    : { op: "unlock", credentials: [{ kind: "passphrase", passphrase: TEST_PASSPHRASE }], all: true, ...(face !== undefined ? { face } : {}) };
  const answer = await sendCustodyFrame(dir, frame);
  // A switch the vessel refused answers `held` and wears the face it left: its reason prints here, so no caller loses it.
  if (typeof answer?.switchRefused === "string") console.error(`unlock-test-custody: h${answer.face} did not stand (${answer.switchRefused}); h${answer.wornAgain} worn again`);
  return answer;
}

/**
 * Whether the daemon's answer says the act LANDED. An unlock lands when the key opened AND the vessel holds it: an
 * answer that reads `opens` with `held: false` names a sovereign composition that refused, after which the vessel
 * dropped the key and stands at the floor. That reads as a refusal here, as `lares wear` reads it, and so does a switch
 * the vessel answers by standing the other face (`switchRefused`).
 */
export function custodyActLanded(act, answer) {
  if (!answer || typeof answer !== "object") return false;
  if (act === "unlock" && answer.switchRefused !== undefined) return false;
  if (act === "unlock") return (answer.reading === "opens" && answer.held !== false) || answer.reading === "already-unlocked";
  if (act === "lock") return answer.locked === true;
  return typeof answer.unlocked === "boolean";
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) {
  const root = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "";
  const act = process.argv.includes("--lock") ? "lock" : process.argv.includes("--status") ? "status" : "unlock";
  if (!root) { console.error("usage: unlock-test-custody.mjs <LAR_ROOT> [--lock | --status]"); process.exit(2); }
  let answer;
  try { answer = await unlockTestCustody(root, act); }
  catch (e) {
    if (e?.name === "TestDoorRefusal") { console.error(e.message); process.exit(2); }
    throw e;
  }
  if (answer === null) { console.error(`unlock-test-custody: no daemon answers at ${resolve(root)}'s rendezvous name`); process.exit(3); }
  console.log(JSON.stringify(answer));
  process.exit(custodyActLanded(act, answer) ? 0 : 1);
}
