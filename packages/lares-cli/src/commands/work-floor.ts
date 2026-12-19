/**
 * `lares floor [ledger|run|stop]` — the machine's work floor (lar:///engine.floor.paces). The kernel's
 * flock holds the floor and the herm keeps each run's verdict (`../floor-gate.ts`). `run` takes everything after a bare `--` as
 * the command, as written; `stop key=<key>` asks a held run to stop; bare (or `ledger`) it reads the ledger. The door holds no verb table: the step rides
 * as its first positional param, as `lares ddate` takes its format.
 *
 * `lares vessel floor` (`./floor.ts`, lar:///engine.floor.pins) names another thing: the vessel's pin on its Nexus floor.
 */
import { join } from "node:path";
import { repoRoot } from "@lararium/mesh/node";
import { floorLedger, floorLineOf, floorRun, floorStop, liveHouse } from "../floor-gate.js";
import { helpLines } from "../command-help.js";
import { summonedStream } from "../summoned-stream.js";
import { refuseUsage } from "../render.js";
import type { ParsedArgs } from "../parse-args.js";

/** The checkout this CLI runs from: a `ref=` bench adds its worktree there and provisions it with the floor's own tool. */
const CHECKOUT = repoRoot;

/** The verbs the floor door answers: the ledger it reads, a run it admits and meters, a stop of a held run. */
export const FLOOR_VERBS = ["ledger", "run", "stop"] as const;

export async function cmdWorkFloor(args: ParsedArgs): Promise<number> {
  let line;
  // A SUMMONED RUN HOLDS AS ITS SPIRIT: a process a summons started (`LARES_SUMMONED`) holds the floor under its pet; a hand's
  // run holds as the user.
  const holder = args.positional[0] === "run" && args.options["holder"] === undefined ? summonedStream(process.env) : null;
  try { line = floorLineOf(args.positional, args.options, undefined, holder); }
  catch (err) { return refuseUsage(args, "floor", helpLines("floor"), (err as Error).message); }
  const house = liveHouse();
  if (line.step === "ledger") return await floorLedger(house);
  if (line.step === "stop") return await floorStop(line.key);
  return await floorRun(line, { house, root: CHECKOUT, provisioner: join(CHECKOUT, "tools", "provision-worktree.mjs") });
}
