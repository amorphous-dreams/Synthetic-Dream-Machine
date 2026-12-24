#!/usr/bin/env node
/*
 * PostToolUse on SubagentHandback (async: the landing runs past this hook, `outlive`): a tasked spirit's report arrives as the tool's `message`, and the
 * hook hums the return every fire hums (`lares spirit hum <pet> key=<session:agent>`, the report whole on stdin, the
 * strict guard over it). The door lands the record first, as residue under the pet, then names it on the summons edge where one
 * stands for that instance. Who returns reads off the report's filing line by the one table (`FILING`: `<pet> (Lares Spirit)`,
 * a pet by its grammar), else the agent's id; the landing keys idempotently by session and agent, so a repeated fire
 * lands once. It runs only inside the house, where a familiar wears the session (or one stands seated), and where the vessel
 * answers up. `lares spirit otakiage <pet>` burns the residue later, by hand. Any fault exits 0
 * (lar:///ha.ka.ba/memory/rulings/the-breath-om-ah-hum).
 */
import { readFileSync } from "node:fs";
import {
  FILING, handbackWho, hookInput, houseSession, landingStarts, outlive, petOf, readState, sessionCounter, sessionPet, shimRun, spiritArgv, vesselStands,
} from "./lares-spirit-core.mjs";

try {
  let raw = "";
  try { raw = readFileSync(0, "utf8"); } catch { /* An empty input lands nothing. */ }
  if (!landingStarts(process.argv)) { await outlive(import.meta.url, process.argv.slice(2), raw); process.exit(0); }
  const input = hookInput(raw);
  const message = typeof input.tool_input?.message === "string" ? input.tool_input.message : "";
  const worn = sessionPet(readState(sessionCounter(input)), petOf(process.argv));
  if (worn !== null && input.tool_name === "SubagentHandback" && message.trim() !== "" && houseSession(input, import.meta.url)) {
    const run = shimRun(import.meta.url);
    if (await vesselStands(run)) {
      const agent = String(input.agent_id ?? input.agent_type ?? "spirit");
      const who = handbackWho(message, agent);
      const key = `${String(input.session_id ?? "")}:${agent}`.replace(/[^A-Za-z0-9:_-]/g, "-");
      await run(spiritArgv(FILING.verb, who, `key=${key}`), message).done;
    }
  }
} catch { /* A return that cannot land stays in the transcript. */ }
process.exit(0);
