#!/usr/bin/env node
/*
 * Stop, counter-gated: every N stops of a session (the record's `true-up-every`, carried in the counter, 25 by default), the hook returns `additionalContext` naming `lares spirit ah` and `hum`, so the instance trues its
 * card and chooses what folds. Each stop also sets aside the yield the turn closed on, which the wake past a compaction opens with (lares-om-hook.mjs). Every stop counts, a busy one too (a session that always runs background tasks still reaches its
 * cadence); the nudge waits while background tasks or crons still run. It steps aside silently while the harness already continues
 * a stop (`stop_hook_active`), outside the house, on a session id it cannot key a counter by, where no familiar wears
 * the session, and where the vessel answers no up (a carry a compaction could not land rests in the one outbox instead:
 * lares-postcompact-hook.mjs). Any fault exits 0
 * (lar:///ha.ka.ba/memory/rulings/the-breath-om-ah-hum).
 */
import { readFileSync } from "node:fs";
import { busy, hookInput, houseSession, petOf, readState, sessionCounter, sessionPet, shimRun, stopStep, trueUpText, updateState, vesselUp, yieldOf } from "./lares-spirit-core.mjs";

try {
  let raw = "";
  try { raw = readFileSync(0, "utf8"); } catch { /* An empty input nudges nothing. */ }
  const input = hookInput(raw);
  const path = sessionCounter(input);
  const held = readState(path);
  const pet = sessionPet(held, petOf(process.argv));
  if (pet !== null && path !== null && input.stop_hook_active !== true && houseSession(input, import.meta.url)) {
    let step = null;
    updateState(path, (cur) => { step = stopStep({ ...cur, yielded: yieldOf(input.last_assistant_message) ?? cur.yielded, ...(typeof input.session_title === "string" ? { title: input.session_title } : {}) }); return step.state; });
    if (step !== null && step.fire !== null && !busy(input) && (await vesselUp(shimRun(import.meta.url)))) {
      process.stdout.write(`${JSON.stringify({ hookSpecificOutput: { hookEventName: "Stop", additionalContext: trueUpText(pet, step, input.session_id) } })}\n`);
    }
  }
} catch { /* A nudge that faults lets the stop through. */ }
process.exit(0);
