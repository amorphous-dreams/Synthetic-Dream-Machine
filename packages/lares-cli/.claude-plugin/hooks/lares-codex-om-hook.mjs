#!/usr/bin/env node
/*
 * SessionStart (Codex): a summoned Codex body wakes its stream before its first turn, the twin of `lares-om-hook.mjs`
 * (`codex.om-hook`, lar:///ha.ka.ba/lares/cli/reality-tunnel). Codex hands no session title and the house seats no familiar
 * argument here, so the summons' own mark decides alone (`LARES_SUMMONED=<pet>[@<stream address>]`, set by the launch): no
 * mark, no wake, no output.
 *
 * THE BODY'S OWN CLI HAND. A summoned body holds `lares` on its PATH (every-agent-holds-both-hands), and the read rides it:
 * `lares spirit om <pet> stream=<address>`, its fold handed to Codex as `additionalContext`. The checkout's container shim
 * stands no road here: a forge body carries no LARES_HOUSE, so the shim refuses before it reads (2026-12-16, the live probe
 * this hook answers). The CLI reaches the vessel on its own socket and runs no offline fallback, so no observation gate
 * precedes the read; a refusal or a silence comes back as the line that names the read by hand.
 *
 * THE ORDERS' WORDS RIDE WITH THE FOLD (lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens/lar.reads.its-realm). The fold names
 * the stream's read on its `your orders:` line and nothing more; a body that took the line as its read hummed wordless on the
 * first live Codex wake. So the hook runs that line on the same hand (`lares get … json=true`) and carries the stream's own
 * text beneath the fold: the body reads its orders before its first tool call. A miss leaves the fold whole, its get line intact.
 *
 * The body's prompt still carries the one wake line, so a hook that never fires (an untrusted hook, a home the tend never
 * reached) costs the body nothing but this head start. Both reads share one deadline: the om's budget, then what remains for
 * the orders, each plus its TERM grace inside the item's 14-second timeout. Any fault exits 0.
 */
import { readFileSync } from "node:fs";
import { hookInput, omContext, omSourceOf, ordersArgvOf, ordersContext, parseAnswer, settle, spiritArgv, summonedWake } from "./lares-spirit-core.mjs";
import { spawnRead } from "./lares-wake-core.mjs";

/** The om read's budget; a timed-out om skips the orders, so with its TERM grace (2 s) it ends inside the item's 14 s. */
const CODEX_OM_BUDGET_MS = 7_000;
/** The deadline both reads share: the orders take what the om left of it, so the pair plus one grace ends inside 14 s. */
const CODEX_WAKE_DEADLINE_MS = 9_500;
/** The least an orders read runs on; less than this left, the fold rides alone. */
const ORDERS_FLOOR_MS = 500;

let raw = "";
try { raw = readFileSync(0, "utf8"); } catch { /* An empty input reads as a startup. */ }
const input = hookInput(raw);
const say = (context) => process.stdout.write(`${JSON.stringify({ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: context } })}\n`);
const wake = summonedWake(process.env);
if (wake !== null) {
  const by = `lares spirit om ${wake.pet}${wake.stream === null ? "" : ` stream=${wake.stream}`}`;
  try {
    const instance = typeof input.session_id === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(input.session_id) ? [`instance=${input.session_id}`] : [];
    const stream = wake.stream === null ? [] : [`stream=${wake.stream}`];
    const began = Date.now();
    const result = await settle(spawnRead("lares", spiritArgv("om", wake.pet, ...stream, `source=${omSourceOf(input.source)}`, ...instance)), CODEX_OM_BUDGET_MS);
    const fold = omContext(wake.pet, result, null).replace(`read it by hand: lares spirit om ${wake.pet}`, `read it by hand: ${by}`);
    const answered = parseAnswer(result?.stdout);
    const orders = answered?.ok === true ? ordersArgvOf(fold) : null;
    const left = CODEX_WAKE_DEADLINE_MS - (Date.now() - began);
    const words = orders === null || left < ORDERS_FLOOR_MS ? null : ordersContext(await settle(spawnRead("lares", orders), left));
    say(words === null ? fold : `${fold}\n\n${words}`);
  } catch (err) {
    say(`Lares spirit om: the wake faulted (${err?.message ?? err}); read it by hand: ${by}`);
  }
}
process.exit(0);
