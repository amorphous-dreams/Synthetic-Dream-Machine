/**
 * landing-laws — the laws a landing learned, held once for the wave's two merge doors (tools/bench-hand.mjs merges heads onto
 * the wave; tools/door.mjs merges develop into the proved head). Each law stands as one export; a door calls the ones its merge needs.
 */

import { mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

/** The paths the build itself writes (every landing re-bakes them, so every later head conflicts on them): the only conflicts a merge may resolve. */
export const GENERATED = [
  /^genesis\//,
  /^packages\/lararium-tw5\/affordance-pack\.json$/,
  /^packages\/lararium-tw5\/plugins\/lares-lararium\.json$/,
  /^packages\/lararium-tw5\/plugins\/lares-memetic-wikitext\.json$/,
  /^packages\/lararium-tw5\/plugins\/standalone\/[^/]+\.attestation\.json$/,
  /^packages\/lararium-tw5\/plugins\/standalone\/[^/]+\.tid$/,
  /^packages\/lararium-tw5\/src\/plugin-tiddler\.generated\.ts$/,
  /^bags\/lararium\/ha\.ka\.ba\/lararium\/mesh\/.*\.mem$/,
];
export const isGenerated = (p) => GENERATED.some((re) => re.test(p));

/**
 * LAW 1, genesis whole: a conflict under genesis/ takes the target's tree whole (`side`: HEAD where develop stands as the merge's
 * ours, develop's sha where it stands as theirs) and the bake regenerates it. `git(args)` answers `{ status }`. Answers the
 * conflicted paths outside genesis/ (still owed a resolution), or null where the genesis checkout or its add refused.
 */
export function takeGenesisWhole(git, conflicted, side) {
  if (!conflicted.some((p) => p.startsWith("genesis/"))) return conflicted;
  if (git(["checkout", side, "--", "genesis"]).status !== 0) return null;
  if (git(["add", "-A", "genesis"]).status !== 0) return null;
  return conflicted.filter((p) => !p.startsWith("genesis/"));
}

/** LAW 2, no renames: content-addressed blobs (genesis/cas, the plugin packs) never rename, so a merge pairs no two of them; every landing merge carries this config. */
export const MERGE_CONFIG = Object.freeze(["-c", "merge.renames=false"]);

/**
 * LAW 5, resolve by stage: each conflicted build-written blob takes its stage (theirs where stage 3 stands, else ours where stage 2
 * stands, else the path leaves: both sides deleted it). `git(args)` answers `{ status }`. Answers null where every path resolved,
 * else the first refusal's words.
 */
export function resolveByStage(git, files) {
  for (const f of files) {
    const has = (stage) => git(["cat-file", "-e", `:${stage}:${f}`]).status === 0;
    const step = has(3) ? [["checkout", "--theirs", "--", f], ["add", "--", f]] : has(2) ? [["checkout", "--ours", "--", f], ["add", "--", f]] : [["rm", "-q", "--", f]];
    for (const args of step) if (git(args).status !== 0) return `git ${args.join(" ")} refused over ${f}`;
  }
  return null;
}

/**
 * LAW 6, one landing at a time: the landing worktree and its wave ref belong to one landing until it closes; a second landing
 * waits its turn (resetting the worktree under a building landing drops that landing's merge). `file` holds `{ pid, holder }`
 * by exclusive create; a holder whose pid no longer lives forfeits it. Answers the release; throws naming the holder where the
 * wait outlasts `waitMs`. `sleep`, `now` and `alive` ride in for tests.
 */
export function takeLanding(file, holder, { alive = defaultAlive, sleep = defaultSleep, now = Date.now, waitMs = 30 * 60 * 1000, pollMs = 2000 } = {}) {
  const deadline = now() + waitMs;
  for (;;) {
    try {
      mkdirSync(dirname(file), { recursive: true });
      const mine = JSON.stringify({ pid: process.pid, holder });
      writeFileSync(file, mine, { flag: "wx" });
      return () => { try { if (readFileSync(file, "utf8") === mine) unlinkSync(file); } catch { /* already gone */ } };
    } catch (e) {
      if (e.code !== "EEXIST") throw e;
    }
    let held = null;
    try { held = JSON.parse(readFileSync(file, "utf8")); } catch { /* unreadable or gone: the next pass retakes */ }
    if (held && !alive(held.pid)) { try { unlinkSync(file); } catch { /* another landing cleared it */ } continue; }
    if (now() >= deadline) throw new Error(`a landing runs already: ${held?.holder ?? "unread"} (pid ${held?.pid ?? "unread"}); wait for it to close, or read ${file} (cure: its holder lands or dies, then retry)`);
    sleep(pollMs);
  }
}
const defaultAlive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === "EPERM"; } };
const defaultSleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
