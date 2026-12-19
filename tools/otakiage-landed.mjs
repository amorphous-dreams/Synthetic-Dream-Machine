#!/usr/bin/env node
// otakiage-landed — THE HOST'S HAND FOR `lares spirit otakiage scope=landed` (forge-hand.landing.hums-its-lane): the vessel
// holds no git, so it judges no lane landed. This hand holds the checkout's git: it reads the lane candidates through the door
// (`memory/{seat,lane-head}/…`), judges which sit inside origin/develop (packages/lares-cli/src/landed-read.ts `landedReadIn`),
// and hands the landed set to the vessel as data (`landed=<lane,…>`). Every other word passes through to the rite unchanged.
// A dry run reads the local refs and names how stale they read; a real run fetches first. No clock decides: git ancestry does.
//
//   node tools/otakiage-landed.mjs dry=true      # name what each landed lane would shed; writes nothing
//   node tools/otakiage-landed.mjs [pool=<dir>]  # fetch, then shed each landed lane through the rite

import { execFile, spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { LANE_CANDIDATES_FILTER, candidatesOf, landedReadIn } from "../packages/lares-cli/src/landed-read.ts";

const exec = promisify(execFile);
/** The checkout whose git this hand reads. */
export const CHECKOUT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** Whether the passed words ask a dry run. Pure. */
export const dryOf = (words) => words.some((w) => /^dry=(true|yes|1)$/i.test(w));

/** The rite's line for a landed set, every passed word riding after it. Null where no lane landed. Pure. */
export function riteLineOf(lanes, words) {
  if (lanes.length === 0) return null;
  return ["spirit", "otakiage", "scope=landed", `landed=${lanes.join(",")}`, ...words.filter((w) => !/^(scope|landed)=/.test(w))];
}

/**
 * The hand: `listed()` -> the candidate records `[{ title, fields }]` (the door), `read(candidates, { fetch })` -> git's verdict,
 * `rite(argv)` -> the rite's exit. Answers `{ lanes, staleness, exit }`; no lane landed runs no rite.
 */
export async function handLanded(words, { listed, read, rite, say = (line) => console.log(line) }) {
  const dry = dryOf(words);
  const candidates = candidatesOf(await listed());
  const verdict = await read(candidates, { fetch: !dry });
  say(`otakiage-landed: ${candidates.length} candidate lane(s), ${verdict.lanes.length} landed; ${verdict.staleness}`);
  const line = riteLineOf(verdict.lanes, words);
  if (line === null) return { ...verdict, exit: 0 };
  say(`  lares ${line.join(" ")}`);
  return { ...verdict, exit: await rite(line) };
}

/** The door's candidate read: every record under the lane families, with its `about`. */
export async function doorListed() {
  const { stdout } = await exec("lares", ["get", `filter=${LANE_CANDIDATES_FILTER}`, "fields=title,about", "all=true", "json=true"], { maxBuffer: 64 * 1024 * 1024 });
  const answer = JSON.parse(stdout);
  if (answer?.ok === false) throw new Error(`the door refused the lane candidates: ${JSON.stringify(answer.error)}`);
  return (answer?.data?.entries ?? []).map((e) => ({ title: String(e.title), fields: e.fields ?? {} }));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const words = process.argv.slice(2);
  const out = await handLanded(words, {
    listed: doorListed,
    read: landedReadIn(CHECKOUT),
    rite: async (argv) => spawnSync("lares", argv, { stdio: "inherit" }).status ?? 1,
  });
  process.exit(out.exit);
}
