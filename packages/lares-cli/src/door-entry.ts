/**
 * door-entry — THE RECORD CALL'S OWN ENTRY (lar:///ha.ka.ba/lararium/api/lares-lararium-binding). The committed bin hands a
 * record call here (bin/lares.mjs: a call word heads the line, inside a container or on a host that names no house root),
 * so the call loads its door's own modules alone: the bridge, the call door and the relay, never the dispatcher's whole table
 * nor the engine's package index. The steps run as `runCli` runs them: the entry asks come off the argv, the bridge reads the
 * route (the vessel's own socket, the house door, or a refusal naming its cure), the call runs here, and a call a shim tagged
 * reports the standing as it leaves.
 */
import { stdout } from "node:process";
import { reportStanding, takeEntryAsks } from "./standing-report.js";
import { armAskBudget } from "./local-connector.js";
import { ASK_BUDGET_PARAM } from "./ask-budget.js";
import { bridge, crashReading, houseRootUnnamed, HOUSE_ABSENT_EXIT } from "./host-bridge.js";
import { cmdCall } from "./commands/call.js";
import { CALL_VERBS, bearingArgv, parseArgs, ArgsError } from "./parse-args.js";
import { exitAfterStreams, guardClosedStreams } from "./closed-stream.js";
import { releaseRelays } from "./vessel-dial.js";

/** The command names the bridge reads: the record family alone answers through this entry (an address heads a call too). */
const NAMES: readonly string[] = [...CALL_VERBS];

async function run(argvIn: readonly string[], budgetMs: number | null): Promise<number> {
  const forwarded = await bridge(budgetMs === null ? argvIn : [...argvIn, `${ASK_BUDGET_PARAM}=${budgetMs}`], NAMES);
  if (typeof forwarded === "number") return forwarded;
  const argv = forwarded === null ? argvIn : takeEntryAsks([...forwarded.dispatch]).argv;
  try { return await cmdCall(parseArgs(argv)); }
  catch (err) { if (err instanceof ArgsError) { console.error(`lares: ${err.message}`); return 2; } throw err; }
}

export function doorMain(): void {
  const { argv: given, budgetMs } = takeEntryAsks(process.argv.slice(2));
  const argv = bearingArgv(given);
  const disarm = armAskBudget(budgetMs);
  const pipes = guardClosedStreams([{ name: "stdout", stream: process.stdout }, { name: "stderr", stream: process.stderr }]);
  run(argv, budgetMs).then(
    async (code) => {
      releaseRelays();
      disarm?.();
      try { await new Promise<void>((resolve, reject) => { stdout.write("", (e?: Error | null) => (e ? reject(e) : resolve())); }); }
      catch (err) { if (pipes.closed() === null) console.error(err); process.exitCode = exitAfterStreams(pipes, 1); return; }
      process.exitCode = exitAfterStreams(pipes, code);
      await reportStanding(code);
    },
    (err) => {
      releaseRelays();
      disarm?.();
      if (houseRootUnnamed(err)) { console.error(crashReading(err)); process.exitCode = HOUSE_ABSENT_EXIT; return; }
      console.error(process.env["LARES_DEBUG"] === "1" ? err : `lares: ${err instanceof Error ? err.message : String(err)}`);
      process.exitCode = 1;
    },
  );
}
