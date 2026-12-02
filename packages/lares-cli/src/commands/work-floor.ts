/**
 * `lares floor [ledger|run|stop]` — the machine's work floor (lar:///ha.ka.ba/lares/afford/engine.floor.paces). The wiki judges;
 * this door hands the host's facts in and holds the body (`../floor-gate.ts`). `run` takes everything after a bare `--` as
 * the command, as written; `stop key=<key>` asks a held run to stop; bare (or `ledger`) it reads the ledger. The door holds no verb table: the step rides
 * as its first positional param, as `lares ddate` takes its format.
 *
 * `lares vessel floor` (`./floor.ts`, lar:///engine.floor.pins) names another thing: the vessel's pin on its Nexus floor.
 */
import { join } from "node:path";
import { repoRoot } from "@lararium/mesh/node";
import { floorLedger, floorLineOf, floorRun, floorStop, liveHouse } from "../floor-gate.js";
import { helpLines } from "../command-help.js";
import { refuseUsage } from "../render.js";
import type { ParsedArgs } from "../parse-args.js";

/** The checkout this CLI runs from: a `ref=` bench adds its worktree there and provisions it with the floor's own tool. */
const CHECKOUT = repoRoot;

/** The house root a dark run projects its record under, where one stands named. */
function houseRoot(): string | null {
  return process.env["LAR_ROOT"]?.trim() || process.env["LARES_HOUSE"]?.trim() || null;
}

export async function cmdWorkFloor(args: ParsedArgs): Promise<number> {
  let line;
  try { line = floorLineOf(args.positional, args.options); }
  catch (err) { return refuseUsage(args, "floor", helpLines("floor"), (err as Error).message); }
  const house = liveHouse();
  if (line.step === "ledger") return await floorLedger(house);
  if (line.step === "stop") return await floorStop(line.key, house);
  return await floorRun(line, { house, houseRoot: houseRoot(), root: CHECKOUT, provisioner: join(CHECKOUT, "tools", "provision-worktree.mjs") });
}
