#!/usr/bin/env node
// hum-heads — THE HOST'S HAND FOR A BARE `lares spirit hum <pet>` (forge-hand.hum.heads-arrive-as.data): the vessel holds no git,
// so it reads no branch head. This hand holds the checkout's git: it reads the shas every `bench/<pet>/<bearing>` arm stands at
// (packages/lares-cli/src/landed-read.ts `headsReadIn`) and hands them to the hum as data (`heads=<sha,…>`), so a continuing
// round reads unlanded until its lane-head fact names the latest head. An arm-less lane names none, and the hum reads the fact's
// own heads. Every other word passes through to the hum unchanged. No clock decides: the refs do.
//
//   node tools/hum-heads.mjs <pet> [aperture=… span=… pool=…]

import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { headsReadIn } from "../packages/lares-cli/src/landed-read.ts";

/** The checkout whose git this hand reads. */
export const CHECKOUT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** The hum's line for a pet and its heads, every passed word riding after it (a passed `heads=` yields to git's). Pure. */
export function humLineOf(pet, heads, words) {
  return ["spirit", "hum", pet, ...(heads.length === 0 ? [] : [`heads=${heads.join(",")}`]), ...words.filter((w) => !/^heads=/.test(w))];
}

/** The hand: `heads(pet)` -> the arms' shas (git, on the host), `hum(argv)` -> the hum's exit. Answers `{ heads, exit }`. */
export async function handHeads(pet, words, { heads, hum, say = (line) => console.log(line) }) {
  const read = await heads(pet);
  const line = humLineOf(pet, read, words);
  say(`hum-heads: ${pet} stands at ${read.length} arm head(s)${read.length === 0 ? "; the lane-head fact's own heads stand" : ""}`);
  return { heads: read, exit: await hum(line) };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [pet, ...words] = process.argv.slice(2);
  if (pet === undefined || pet.includes("=")) { console.error("usage: node tools/hum-heads.mjs <pet> [words…]"); process.exit(2); }
  const out = await handHeads(pet, words, {
    heads: async (lane) => headsReadIn(CHECKOUT)(lane),
    hum: async (argv) => spawnSync("lares", argv, { stdio: "inherit" }).status ?? 1,
  });
  process.exit(out.exit);
}
