/**
 * jalan ~ the one road every lares line walks (Indo-Malay: road, and to walk; jalankan, to run a program;
 * lar:///ha.ka.ba/shrine/spirit/yin-collapse): house acts ride the vessel under one key, hand acts load the dispatcher (the act
 * chooses the hand). The committed bin hands every line here, from
 * every seat (host, container, bench), and this entry loads what a call needs alone: the bridge, the call door and the relay. It
 * reads no seat and no environment to pick a road: a call (a call word, an address, a bearing, `-`) rides the vessel's socket under
 * one key (`verb-call.ts`), and `lares help <words>` renders the carriers your wiki holds. THE ONE SEAM: any other line (a door, a
 * keyword line, the bare line, the door list) and a call the vessel binds as a host door (`handler: host`, `commands/call.ts`) load
 * the dispatcher (`bin/lares.ts`), which runs what needs this machine.
 */
import { stdout } from "node:process";
import { reportStanding, takeEntryAsks } from "./standing-report.js";
import { armAskBudget } from "./local-connector.js";
import { ASK_BUDGET_PARAM } from "./ask-budget.js";
import { bridge, crashReading, houseRootUnnamed, HOUSE_ABSENT_EXIT, SHIM_VERBS } from "./host-bridge.js";
import { cmdCall } from "./commands/call.js";
import { CALL_VERBS, bearingArgv, isCallWord, parseArgs, ArgsError } from "./parse-args.js";
import { exitAfterStreams, guardClosedStreams } from "./closed-stream.js";
import { releaseRelays } from "./vessel-dial.js";

const HELP_ASK = (t: string): boolean => t === "help" || t.startsWith("help=") || t === "--help" || t === "-h";

/** Which hand this line walks with: "house" where the one road answers it, "hand" where the dispatcher runs it here. */
export function jalanOf(argv: readonly string[]): "house" | "hand" {
  const [head, ...rest] = argv;
  if (head === "help") return rest.length > 0 && !SHIM_VERBS.has(rest[0]!) && rest.every((t) => !t.includes("=") && !t.startsWith("-")) ? "house" : "hand";
  return head !== undefined && isCallWord(head) && !rest.some(HELP_ASK) ? "house" : "hand";
}

async function run(argvIn: readonly string[], budgetMs: number | null): Promise<number> {
  const forwarded = await bridge(budgetMs === null ? argvIn : [...argvIn, `${ASK_BUDGET_PARAM}=${budgetMs}`], CALL_VERBS);
  if (typeof forwarded === "number") return forwarded;
  const argv = forwarded === null ? argvIn : takeEntryAsks([...forwarded.dispatch]).argv;
  try { return await cmdCall(parseArgs(argv)); }
  catch (err) { if (err instanceof ArgsError) { console.error(`lares: ${err.message}`); return 2; } throw err; }
}

/** The seam: the dispatcher reads the process's own argv, so it takes the line whole. */
async function seam(): Promise<void> {
  (await import("./bin/lares.js")).runCli();
}

export async function main(): Promise<void> {
  const { argv: given, budgetMs } = takeEntryAsks(process.argv.slice(2));
  const argv = bearingArgv(given);
  if (jalanOf(argv) === "hand") return seam();
  // A help no carrier spells: the dispatcher names the cure (a shim verb's row, an unknown door).
  if (argv[0] === "help") {
    if (await (await import("./command-help.js")).renderCommandHelp(argv.slice(1))) return;
    return seam();
  }
  const disarm = armAskBudget(budgetMs);
  const pipes = guardClosedStreams([{ name: "stdout", stream: process.stdout }, { name: "stderr", stream: process.stderr }]);
  let code: number;
  try { code = await run(argv, budgetMs); }
  catch (err) {
    releaseRelays();
    disarm?.();
    if (houseRootUnnamed(err)) { console.error(crashReading(err)); process.exitCode = HOUSE_ABSENT_EXIT; return; }
    console.error(process.env["LARES_DEBUG"] === "1" ? err : `lares: ${err instanceof Error ? err.message : String(err)}`);
    process.exitCode = 1;
    return;
  }
  releaseRelays();
  disarm?.();
  try { await new Promise<void>((resolve, reject) => { stdout.write("", (e?: Error | null) => (e ? reject(e) : resolve())); }); }
  catch (err) { if (pipes.closed() === null) console.error(err); process.exitCode = exitAfterStreams(pipes, 1); return; }
  process.exitCode = exitAfterStreams(pipes, code);
  await reportStanding(code);
}
