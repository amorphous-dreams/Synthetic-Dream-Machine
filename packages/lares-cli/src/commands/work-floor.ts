/**
 * `lares floor [ledger|run|stop]` — the machine's work floor (lar:///ha.ka.ba/lares/afford/engine.floor.paces). The wiki judges;
 * this door hands the host's facts in and holds the body (`../floor-gate.ts`). `run` takes everything after a bare `--` as
 * the command, as written; `stop key=<key>` asks a held run to stop; bare (or `ledger`) it reads the ledger. The door holds no verb table: the step rides
 * as its first positional param, as `lares ddate` takes its format.
 *
 * `lares vessel floor` (`./floor.ts`, lar:///engine.floor.pins) names another thing: the vessel's pin on its Nexus floor.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { envValue, surfaceEnvPath } from "../surface-env.js";
import { repoRoot } from "@lararium/mesh/node";
import { floorLedger, floorLineOf, floorRun, floorStop, liveHouse } from "../floor-gate.js";
import { helpLines } from "../command-help.js";
import { seatHere, seatStamp } from "../seat-card.js";
import { refuseUsage } from "../render.js";
import type { ParsedArgs } from "../parse-args.js";

/** The checkout this CLI runs from: a `ref=` bench adds its worktree there and provisions it with the floor's own tool. */
const CHECKOUT = repoRoot;

/** The house root a dark run projects its record under, where one stands named: LAR_ROOT, else LARES_HOUSE from the
 *  environment or the operator's surface env file (a container house's root, read on the host). */
function houseRoot(): string | null {
  const lar = process.env["LAR_ROOT"]?.trim();
  if (lar) return lar;
  const file = surfaceEnvPath(process.env);
  let text: string | null = null;
  try { text = file ? readFileSync(file, "utf8") : null; } catch { /* no surface file */ }
  return envValue("LARES_HOUSE", process.env, text) || null;
}

/** The verbs the floor door answers: the ledger it reads, a run it admits and meters, a stop of a held run. */
export const FLOOR_VERBS = ["ledger", "run", "stop"] as const;

export async function cmdWorkFloor(args: ParsedArgs): Promise<number> {
  let line;
  // THE BENCH CARRIES THE SEAT: a run inside a seated bench holds as its seat; outside any bench it holds as the user, and says so.
  let stamp: ReturnType<typeof seatStamp> | null = null;
  if (args.positional[0] === "run" && args.options["holder"] === undefined) {
    try { stamp = seatStamp(seatHere(process.cwd()), process.cwd()); }
    catch (error) { console.error(`floor: ${(error as Error).message}`); return 2; }
  }
  if (stamp !== null && "nobody" in stamp) console.error(`floor: ${stamp.nobody}; the run holds as the user`);
  try { line = floorLineOf(args.positional, args.options, undefined, stamp !== null && "holder" in stamp ? stamp.holder : null); }
  catch (err) { return refuseUsage(args, "floor", helpLines("floor"), (err as Error).message); }
  const house = liveHouse();
  if (line.step === "ledger") return await floorLedger(house);
  if (line.step === "stop") return await floorStop(line.key, house);
  return await floorRun(line, { house, houseRoot: houseRoot(), root: CHECKOUT, provisioner: join(CHECKOUT, "tools", "provision-worktree.mjs") });
}
