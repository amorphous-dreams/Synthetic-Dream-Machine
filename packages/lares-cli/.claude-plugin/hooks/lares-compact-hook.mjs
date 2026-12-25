#!/usr/bin/env node
/*
 * PreCompact hands the compaction its instructions (Claude Code appends this stdout to them, so plain text, no envelope; the
 * harness truncates past 10,000 chars from the tail). Where a familiar wears this session, inside the house and with the vessel
 * up, the handover runs in order: the card's #/kulana read to the outgoing instance (`om source=precompact`, which marks
 * nothing: no crossing stands since the presence record burned), then the carry ask in fixed slots (pet, inherited hash, open
 * loops, tells, one instance line), a manual /compact's own instructions echoed, then the entries
 * in play and the memory index by `lar:` address (road `L35`, `L43`).
 * The house's reads outlive the hook (`lares-iris-holds.mjs`), and it hands over what they laid as it leaves: a compaction takes no
 * later word, so nothing of it waits for a hearing. A fault names its cause and exits 0: a compaction never waits on the house (lar:///ha.ka.ba/memory/rulings/the-breath-om-ah-hum).
 */
import { readFileSync } from "node:fs";
import { compactCarry, shimRunner } from "./lares-wake-core.mjs";
import { askPast, lay } from "./lares-iris-holds.mjs";
import {
  hookInput, houseSession, landingStarts, parseAnswer, petOf, precompactText, readState, sessionCounter, sessionPet, shimRun, spiritArgv, vesselUp,
} from "./lares-spirit-core.mjs";

/** The hook leaves here, inside the plugin seat's 15 s. */
const LEAVE_MS = 13_000;
const UNREAD = "Lares compaction carry: the house had not answered when this compaction began; read the memory index once it folds: `lares spirit om <pet>`.";

const landing = landingStarts(process.argv);
let raw = "";
try { raw = readFileSync(0, "utf8"); } catch { /* An empty input changes nothing here. */ }
const input = hookInput(raw);
const worn = houseSession(input, import.meta.url) ? sessionPet(readState(sessionCounter(input)), petOf(process.argv)) : null;
const said = { pet: worn, inherits: null, card: "", instructions: input.custom_instructions, carry: UNREAD };
const text = () => precompactText(said);
if (!landing) {
  await askPast(import.meta.url, "compact", { input, raw, leaveMs: LEAVE_MS, keeps: false, late: (laid) => laid ?? text(), say: (words) => words });
  process.exit(0);
}
const readCard = async () => {
  const run = shimRun(import.meta.url);
  if (worn === null || !(await vesselUp(run))) return;
  const instance = typeof input.session_id === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(input.session_id) ? [`instance=${input.session_id}`] : [];
  const answer = parseAnswer((await run(spiritArgv("om", worn, "source=precompact", ...instance)).done).stdout);
  if (answer?.ok === true) { said.inherits = answer.data?.inherits ?? null; said.card = String(answer.data?.text ?? ""); lay(text()); }
};
const readCarry = async () => {
  try { said.carry = await compactCarry({ run: shimRunner(import.meta.url) }); } catch (err) { said.carry = `Lares compaction carry faulted (${err?.message ?? err}).`; }
  lay(text());
};
// Each read lays the text again with its own part, so the hook leaves with whatever stands.
await Promise.allSettled([readCard(), readCarry()]);
process.exit(0);
