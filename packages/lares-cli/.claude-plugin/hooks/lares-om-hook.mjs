#!/usr/bin/env node
/*
 * SessionStart, EVERY HAND (lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens/hooks.serve.every-hand): one wake for Claude, Codex
 * and Copilot alike, the host read off its stdin's shape and answered in its own shape (`lares-host-core.mjs`). The Codex-only
 * twin burned into this one script: a Codex familiar, a Claude body it launches and the reverse all wake alike.
 *
 * A SUMMONED BODY WAKES ITS STREAM. Where the launch's mark stands (`LARES_SUMMONED=<pet>[@<stream address>]`, any host), the
 * body's own CLI hand reads `lares spirit om <pet> stream=<address>` and hands its fold back as context, the stream's own words
 * beneath it (lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens/lar.reads.its-realm: the fold names the orders' read and nothing
 * more, so the hook runs that read on the same hand). A forge body carries no LARES_HOUSE, so the checkout's container shim
 * stands no road there; the CLI reaches the vessel on its own socket. Both reads share one deadline inside the item's 14 s.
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
 * under its lock (lar:///ha.ka.ba/memory/rulings/the-breath-om-ah-hum). Any fault exits 0.
 */
import { readFileSync } from "node:fs";
import { contextAnswer, hostOf, sessionOf } from "./lares-host-core.mjs";
import {
  OM_BUDGET_MS, digestsOf, holdsPet, hookInput, houseSession, omContext, omDownLine, omOwedLine, omSourceOf, ordersArgvOf, ordersContext, parseAnswer, petOf,
  readState, sessionCounter, settle, shimRun, spiritArgv, summonedWake, updateState, vesselReading, titleCarriesSlot, wakePet,
} from "./lares-spirit-core.mjs";
import { spawnRead } from "./lares-wake-core.mjs";

/** A summoned wake's om budget; a timed-out om skips the orders, so with its TERM grace (2 s) it ends inside the item's 14 s. */
const SUMMONED_OM_BUDGET_MS = 7_000;
/** The deadline a summoned wake's two reads share: the orders take what the om left, so the pair plus one grace ends inside 14 s. */
const SUMMONED_WAKE_DEADLINE_MS = 9_500;
/** The least an orders read runs on; less than this left, the fold rides alone. */
const ORDERS_FLOOR_MS = 500;

/** A summoned body wakes its stream on its own CLI hand: the fold, then the stream's own words where the orders' read answers. */
async function summonedFold(wake, input) {
  const by = `lares spirit om ${wake.pet}${wake.stream === null ? "" : ` stream=${wake.stream}`}`;
  try {
    const session = sessionOf(input);
    const instance = session === null ? [] : [`instance=${session}`];
    const stream = wake.stream === null ? [] : [`stream=${wake.stream}`];
    const began = Date.now();
    const result = await settle(spawnRead("lares", spiritArgv("om", wake.pet, ...stream, `source=${omSourceOf(input.source)}`, ...instance)), SUMMONED_OM_BUDGET_MS);
    const fold = omContext(wake.pet, result, null).replace(`read it by hand: lares spirit om ${wake.pet}`, `read it by hand: ${by}`);
    const orders = parseAnswer(result?.stdout)?.ok === true ? ordersArgvOf(fold) : null;
    const left = SUMMONED_WAKE_DEADLINE_MS - (Date.now() - began);
    const words = orders === null || left < ORDERS_FLOOR_MS ? null : ordersContext(await settle(spawnRead("lares", orders), left));
    return words === null ? fold : `${fold}\n\n${words}`;
  } catch (err) {
    return `Lares spirit om: the wake faulted (${err?.message ?? err}); read it by hand: ${by}`;
  }
}

let raw = "";
try { raw = readFileSync(0, "utf8"); } catch { /* An empty input reads as a startup. */ }
const input = hookInput(raw);
const host = hostOf(input);
const say = (context) => process.stdout.write(`${contextAnswer(host, "SessionStart", context)}\n`);
const wake = summonedWake(process.env);
if (wake !== null) say(await summonedFold(wake, input));
else try {
  const title = typeof input.session_title === "string" && input.session_title.trim() !== "" ? input.session_title : null;
  const path = sessionCounter(input);
  const source = omSourceOf(input.source);
  const state = readState(path);
  const held = state.pet;
  const pet = wakePet({ source, held, seated: petOf(process.argv), title, offer: state.offer });
  if (pet !== null && houseSession(input, import.meta.url)) {
    const run = shimRun(import.meta.url);
    const reading = await vesselReading(run);
    if (reading === "down") say(omDownLine(pet));
    else if (reading === "owed") say(omOwedLine(pet));
    else {
      const instance = typeof input.session_id === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(input.session_id) ? [`instance=${input.session_id}`] : [];
      const result = await settle(run(spiritArgv("om", pet, `source=${source}`, ...instance, ...(holdsPet({ source, held }, pet) ? ["held=true"] : []), ...(title !== null && !titleCarriesSlot(title) ? [`title=${title}`] : []))), OM_BUDGET_MS);
      const answer = parseAnswer(result?.stdout);
      // Only an answer the door gave whole names the pet this session wears; a timeout or a refusal records nothing, and a
      // starter (an offer, no record yet) records no pet until a record stands.
      if (answer?.ok === true) {
        const worn = answer.data?.starter === true && answer.data?.founded !== true ? null : typeof answer.data?.pet === "string" ? answer.data.pet : pet;
        updateState(path, (cur) => ({
          ...cur, ...(worn !== null ? { pet: worn, offer: null } : { offer: typeof answer.data?.pet === "string" ? answer.data.pet : pet }), ...(title !== null ? { title } : {}),
          ...(Number.isSafeInteger(answer.data?.every) ? { every: answer.data.every } : {}),
          ...(answer.data?.digests && typeof answer.data.digests === "object" ? { digests: digestsOf(answer.data.digests) } : {}),
        }));
      }
      say(omContext(pet, result, null));
    }
  }
} catch (err) {
  say(`Lares spirit om: the wake faulted (${err?.message ?? err}); read it by hand: lares spirit om <pet>`);
}
process.exit(0);
