#!/usr/bin/env node
/*
 * PostCompact lands the carry (async: the landing runs past this hook, `outlive`). The harness hands it
 * `compact_summary`; inside the house, for the pet this session wears, and only where the vessel answers up, the hook pipes
 * the summary whole on stdin to `lares spirit hum <pet> end=compaction` (a compaction hums; stdin, the one road a breath's words ride), bearing the instance; its
 * instance keys its own lineage. The door guards it (strict, uncut) and lands it with its lineage; hooks never write the card's
 * slots: the carry's own lineage holds the path. A landing that never ran (the vessel dark, the door silent) or that the door
 * refused rests whole in the ONE outbox (lar:///iris.keeps.an-outbox): the next lares call pours it, a refusal holds there with
 * its words for a hand, and the next wake names an outbox that still holds entries.
 * A SUMMONED BODY (`--summoned` as the first argument, never a pet name, the seat a checkout's repo item names: `claude.hum-compaction`) lands the
 * summary as its own stream's carry through its own CLI hand (`lares-hum-core.mjs`); the plugin's seat keeps the familiar's road.
 * Any fault exits 0 (lar:///ha.ka.ba/memory/rulings/the-breath-om-ah-hum).
 */
import { readFileSync } from "node:fs";
import { summonedHumDeps } from "./lares-hum-run.mjs";
import { humSummoned } from "./lares-hum-core.mjs";
import { eventOf } from "./lares-host-core.mjs";
import { familiarStream } from "./lares-hear-core.mjs";
import {
  hookInput, houseSession, landingStarts, liveArmWake, outlive, summonedEnv, parseAnswer, petOf, readState, restInOutbox, sessionCounter, sessionPet, shimRun,
  spiritArgv, vesselStands,
} from "./lares-spirit-core.mjs";

if (process.argv[2] === "--summoned") {
  try {
    let raw = "";
    try { raw = readFileSync(0, "utf8"); } catch { /* An empty input lands nothing. */ }
    // The event: the host's own name (Claude, Codex `PostCompact`), else the argv's after `--summoned` (Copilot: `preCompact`).
    const input = hookInput(raw);
    humSummoned(input, summonedEnv(input, process.env, liveArmWake()), eventOf(input, process.argv[3] ?? "PostCompact") ?? "PostCompact", summonedHumDeps("hum-compaction"));
  } catch { /* the summary stays in the transcript */ }
  process.exit(0);
}
try {
  let raw = "";
  try { raw = readFileSync(0, "utf8"); } catch { /* An empty input lands nothing. */ }
  if (!landingStarts(process.argv)) { await outlive(import.meta.url, process.argv.slice(2), raw); process.exit(0); }
  const input = hookInput(raw);
  const path = sessionCounter(input);
  const state = readState(path);
  const pet = sessionPet(state, petOf(process.argv));
  const summary = typeof input.compact_summary === "string" ? input.compact_summary : "";
  if (pet !== null && summary.trim() !== "" && houseSession(input, import.meta.url)) {
    const run = shimRun(import.meta.url);
    const instance = typeof input.session_id === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(input.session_id) ? [`instance=${input.session_id}`] : [];
    const stream = familiarStream(input.session_title) ?? familiarStream(state.title);
    const serves = stream !== null && stream.pet === pet ? [`bearing=${stream.bearing}`] : [];
    const argv = spiritArgv("hum", pet, "end=compaction", ...serves, ...instance);
    let unlanded;
    if (!(await vesselStands(run))) unlanded = "the vessel answered no up";
    else {
      const answer = parseAnswer((await run(argv, summary).done).stdout);
      unlanded = answer?.ok !== true ? String(answer?.error?.message ?? "the door answered nothing") : null;
    }
    if (unlanded !== null) await restInOutbox(argv.filter((a) => a !== "json=true"), summary, unlanded);
  }
} catch { /* A landing that cannot run or rest leaves the summary in the transcript. */ }
process.exit(0);
