#!/usr/bin/env node
/*
 * SessionStart, EVERY HAND (lar:///ha.ka.ba/memory/rulings/spirit-streams-hold-parity): one wake for Claude, Codex
 * and Copilot alike, the host read off its stdin's shape and answered in its own shape (`lares-host-core.mjs`). A Codex
 * familiar, a Claude body it launches and the reverse all wake alike.
 *
 * A SUMMONED BODY WAKES ITS STREAM. Where the launch's mark stands (`LARES_SUMMONED=<pet>[@<stream address>]`, any host), the
 * body's own CLI hand reads `lares spirit om <pet> stream=<address>` and hands its fold back as context: the fold leads with the
 * waking card (lar:///ha.ka.ba/lares/templates/waking-card), which carries the stream's orders, its words and the breath it owes,
 * the same card every seat reads (`summonedFold`, the one fold an arm wakes by too: lares-arm-hook.mjs). A forge body carries no LARES_HOUSE, so the checkout's container shim stands no road there; the
 * CLI reaches the vessel on its own socket.
 *
 * ELSE THE FAMILIAR WAKES FROM ITS CARD. Its group stands first in the event's list, so its context leads (Claude Code runs an
 * event's matching hooks in parallel; the order names the context's order). It acts only inside the house (the checkout or a
 * bound workspace) and only where the vessel answers up (a shim verb with no vessel would run offline).
 *
 * EACH FAMILIAR ITS OWN. The wake asks once for the pet this session already holds (any source but a startup keeps it, and the
 * door hears `held=true`, so a retitle reads as its rename), else the seated familiar (a default), else the title's slug. The door
 * reads the title beside it (`om title=`): a fresh session's title wakes its own familiar where a record stands, or offers its
 * starter (recording no pet here until a record stands). Many instances may wear one pet. `om` reads by source
 * (no record orders instances: the presence record burned whole); the counter keeps the pet, the cadence and the title, merged
 * under its lock (lar:///ha.ka.ba/memory/rulings/the-breath-om-ah-hum). THE WAKE OUTLIVES THE HOOK (`lares-iris-holds.mjs`): a card the
 * house answers late reaches the session with its next hearing. Any fault exits 0.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { contextAnswer, hostOf } from "./lares-host-core.mjs";
import { familiarStream } from "./lares-hear-core.mjs";
import { askPast, lay } from "./lares-iris-holds.mjs";
import {
  landingStarts, omLateLine, omSeatOf, digestsOf, holdsPet, hookInput, houseSession, omContext, omDownLine, omOwedLine, omSourceOf, parseAnswer, petOf,
  outboxLine, readState, sessionCounter, shimRun, spiritArgv, summonedFold, summonedWake, updateState, vesselReading, titleCarriesSlot, wakePet,
} from "./lares-spirit-core.mjs";
import { spawnRead } from "./lares-wake-core.mjs";

/** The hook leaves here, inside the item's 14 s; the card it asked for comes on by itself (`askPast`). */
const LEAVE_MS = 12_000;

const landing = landingStarts(process.argv);
let raw = "";
try { raw = readFileSync(0, "utf8"); } catch { /* An empty input reads as a startup. */ }
const input = hookInput(raw);
const host = hostOf(input);
// THE OUTBOX LEADS. Where the one outbox still holds entries (a carry a dark vessel or a refusing door left: iris.keeps.an-outbox),
// the familiar wake inside the house names it, whatever the vessel answers; the next lares call pours it.
let owes = [];
let said = false;
const say = (context) => { said = true; lay([...owes, context].join("\n")); };
const projectSettings = (() => {
  const dir = process.env.CLAUDE_PROJECT_DIR;
  if (typeof dir !== "string" || dir === "") return null;
  try { return readFileSync(join(dir, ".claude", "settings.json"), "utf8"); } catch { return null; }
})();
const seat = omSeatOf({ argv: process.argv, env: process.env, host, projectSettings });
const wake = summonedWake(process.env);
if (seat !== "summoned" && seat !== "familiar") process.exit(0);
if (!landing) {
  // The two seats of one event ask apart, so neither takes the other's place.
  const pet = wake?.pet ?? petOf(process.argv) ?? "<pet>";
  await askPast(import.meta.url, `om-${seat}`, { input, raw, leaveMs: LEAVE_MS, late: (said) => said ?? omLateLine(pet), say: (card) => contextAnswer(host, "SessionStart", card) });
  process.exit(0);
}
if (seat === "summoned" && wake !== null) say(await summonedFold(wake, input, (argv) => spawnRead("lares", argv)));
else if (seat === "familiar") try {
  const title = typeof input.session_title === "string" && input.session_title.trim() !== "" ? input.session_title : null;
  const path = sessionCounter(input);
  const source = omSourceOf(input.source);
  const state = readState(path);
  const held = state.pet;
  // THE FRAME CROSSES THE FOLD: past a compaction the wake opens with the session's own last yield, its `to` still open for the next aim.
  if (houseSession(input, import.meta.url)) owes = [source === "compact" ? state.yielded : null, await outboxLine()].filter((line) => line !== null);
  const pet = wakePet({ source, held, seated: petOf(process.argv), title, offer: state.offer });
  if (pet !== null && houseSession(input, import.meta.url)) {
    const run = shimRun(import.meta.url);
    const reading = await vesselReading(run);
    if (reading === "down") say(omDownLine(pet));
    else if (reading === "owed") say(omOwedLine(pet));
    else {
      const instance = typeof input.session_id === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(input.session_id) ? [`instance=${input.session_id}`] : [];
      const result = await run(spiritArgv("om", pet, ...(familiarStream(title) === null ? [] : [`bearing=${familiarStream(title).bearing}`]), `source=${source}`, ...instance, ...(holdsPet({ source, held }, pet) ? ["held=true"] : []), ...(title !== null && !titleCarriesSlot(title) ? [`title=${title}`] : []))).done;
      const answer = parseAnswer(result.stdout);
      // Only an answer the door gave whole names the pet this session wears; a refusal (a pet whose shrine holds no
      // #/intent refuses, naming the om that seeds it) records nothing, and a starter (a title's offer) records no pet until a record stands.
      if (answer?.ok === true) {
        const worn = answer.data?.starter === true ? null : typeof answer.data?.pet === "string" ? answer.data.pet : pet;
        updateState(path, (cur) => ({
          ...cur, ...(worn !== null ? { pet: worn, offer: null } : { offer: typeof answer.data?.pet === "string" ? answer.data.pet : pet }), ...(title !== null ? { title } : {}),
          ...(Number.isSafeInteger(answer.data?.every) ? { every: answer.data.every } : {}),
          ...(answer.data?.digests && typeof answer.data.digests === "object" ? { digests: digestsOf(answer.data.digests) } : {}),
        }));
      }
      say(omContext(pet, result, null));
    }
  }
  if (!said && owes.length > 0) { const all = owes; owes = []; say(all.join("\n")); }
} catch (err) {
  say(`Lares spirit om: the wake faulted (${err?.message ?? err}); read it by hand: lares spirit om <pet>`);
}
process.exit(0);
