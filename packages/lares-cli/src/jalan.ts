/**
 * jalan ~ the one road every lares line walks (Indo-Malay: road, and to walk; jalankan, to run a program;
 * lar:///ha.ka.ba/shrine/spirit/yin-collapse): house acts ride the vessel under one key, hand acts load the dispatcher (the act
 * chooses the hand). The committed bin hands every line here, from
 * every seat (host, container, bench), and this entry loads what a call needs alone: the bridge, the call door and the relay. It
 * reads no seat and no environment to pick a road: a call (a call word, an address, a bearing, `-`) rides the vessel's socket under
 * one key (`verb-call.ts`), `lares help <words>` renders the carriers the herm holds, and a render line (`lares wiki render`,
 * no `output=`) loads its own handler alone (`commands/wiki-render.ts`), as does the bare `lares surface check` every pool's
 * commit runs (`commands/surface-check.ts`). THE ONE SEAM: any other line (a door, a
 * keyword line, the bare line, the door list) and a call the vessel binds as a host door (`handler: host`, `commands/call.ts`) load
 * the dispatcher (`bin/lares.ts`), which runs what needs this machine.
 */
import { stdout } from "node:process";
import { reportStanding } from "./standing-report.js";
import { bridge, crashReading, houseRootUnnamed, HOUSE_ABSENT_EXIT, SHIM_VERBS } from "./host-bridge.js";
import { cmdCall } from "./commands/call.js";
import { CALL_VERBS, GLOBAL_PARAMS, bearingArgv, isCallWord, parseArgs, ArgsError } from "./parse-args.js";
import { exitAfterStreams, guardClosedStreams } from "./closed-stream.js";
import { releaseRelays } from "./vessel-dial.js";

const HELP_ASK = (t: string): boolean => t === "help" || t.startsWith("help=") || t === "--help" || t === "-h";

/** Which hand this line walks with: "house" where the one road answers it, "hand" where the dispatcher runs it here. */
export function jalanOf(argv: readonly string[]): "house" | "hand" {
  const [head, ...rest] = argv;
  if (head === "help") return rest.length > 0 && !SHIM_VERBS.has(rest[0]!) && rest.every((t) => !t.includes("=") && !t.startsWith("-")) ? "house" : "hand";
  return head !== undefined && isCallWord(head) && !rest.some(HELP_ASK) ? "house" : "hand";
}

/** True where a line renders through its own road: `wiki render` with a source, landing no files (`output=`) and asking no help. */
export function renderLine(argv: readonly string[]): boolean {
  return argv[0] === "wiki" && argv[1] === "render" && argv.length > 2 && !argv.slice(2).some((t) => HELP_ASK(t) || t.startsWith("output="));
}

/** True for the bare `surface check`, the line every pool's pre-commit hook runs. */
const checkLine = (argv: readonly string[]): boolean => argv.length === 2 && argv[0] === "surface" && argv[1] === "check";

async function run(argvIn: readonly string[], render: boolean, spirit: boolean): Promise<number> {
  // A RENDER LINE WALKS ITS OWN ROAD (`commands/wiki-render.ts`): the vessel renders in one ask, so the line loads the render's
  // handler alone and never the dispatcher's table.
  if (render) return await (await import("./commands/wiki-render.js")).runRenderLine(argvIn);
  // THE HOOK'S CHECK READS THIS DISK ALONE (`commands/surface-check.ts`), wherever it runs: no bridge, no dispatcher's table.
  if (checkLine(argvIn)) return await (await import("./commands/surface-check.js")).runCheckLine({ ...parseArgs(argvIn), positional: ["check"] });
  if (spirit) {
    const forwarded = await bridge([...argvIn], ["spirit"]);
    if (typeof forwarded === "number") return forwarded;
    let args;
    try { args = parseArgs(forwarded === null ? argvIn : [...forwarded.dispatch]); }
    catch (err) { if (err instanceof ArgsError) { console.error(`lares: ${err.message}`); return 2; } throw err; }
    const params: Record<string, unknown> = { ...args.flags, ...args.options };
    for (const name of [...GLOBAL_PARAMS, "face"]) delete params[name];
    const refused = await (await import("./line-bind.js")).bindLine(["spirit", ...args.positional], params, args.positional.length > 2);
    if (refused !== null) { console.error(`lares: ${refused.message}`); return 2; }
    return await (await import("./commands/spirit.js")).cmdSpirit(args);
  }
  const forwarded = await bridge([...argvIn], CALL_VERBS);
  if (typeof forwarded === "number") return forwarded;
  const argv = forwarded === null ? argvIn : [...forwarded.dispatch];
  try { return await cmdCall(parseArgs(argv)); }
  catch (err) { if (err instanceof ArgsError) { console.error(`lares: ${err.message}`); return 2; } throw err; }
}

/** The seam: the dispatcher reads the process's own argv, so it takes the line whole. */
async function seam(): Promise<void> {
  (await import("./bin/lares.js")).runCli();
}

export async function main(): Promise<void> {
  const argv = bearingArgv(process.argv.slice(2));
  const render = renderLine(argv);
  const spirit = argv[0] === "spirit" && ["om", "ah", "hum"].includes(argv[1] ?? "") && !argv.slice(2).some(HELP_ASK);
  if (!render && !spirit && !checkLine(argv) && jalanOf(argv) === "hand") return seam();
  // A help no carrier spells: the dispatcher names the cure (a shim verb's entry, an unknown door).
  if (argv[0] === "help") {
    if (await (await import("./command-help.js")).renderCommandHelp(argv.slice(1))) return;
    return seam();
  }
  const pipes = guardClosedStreams([{ name: "stdout", stream: process.stdout }, { name: "stderr", stream: process.stderr }]);
  let code: number;
  try { code = await run(argv, render, spirit); }
  catch (err) {
    releaseRelays();
    if (houseRootUnnamed(err)) { console.error(crashReading(err)); process.exitCode = HOUSE_ABSENT_EXIT; return; }
    console.error(process.env["LARES_DEBUG"] === "1" ? err : `lares: ${err instanceof Error ? err.message : String(err)}`);
    process.exitCode = 1;
    return;
  }
  releaseRelays();
  try { await new Promise<void>((resolve, reject) => { stdout.write("", (e?: Error | null) => (e ? reject(e) : resolve())); }); }
  catch (err) { if (pipes.closed() === null) console.error(err); process.exitCode = exitAfterStreams(pipes, 1); return; }
  process.exitCode = exitAfterStreams(pipes, code);
  await reportStanding(code);
}
