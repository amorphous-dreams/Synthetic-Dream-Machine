/**
 * `lares memory aftermath` carries the terminal's bounded request to the host ash hand. Judgment stays in the wiki VM;
 * capture, restoration and CAS disposal stay in the existing host tool. A preview writes nothing. `yes=true` confirms
 * execution, never supplies a familiar's or human's version-bound decision.
 * Meme: lar:///ha.ka.ba/lares/afford/engine.memory.settles
 */
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { repoRoot } from "@lararium/mesh/node";
import { refuseUsage } from "../render.js";
import { helpLines } from "../command-help.js";
import type { ParsedArgs } from "../parse-args.js";

export const MEMORY_VERBS = ["aftermath"] as const;
interface MemorySeams { run?: (argv: string[]) => number }
export async function cmdMemory(args: ParsedArgs, seams: MemorySeams = {}): Promise<number> {
  const work = args.options["work"] ?? "";
  if (args.positional.length !== 1 || args.positional[0] !== "aftermath" || !/^[a-z0-9][a-z0-9.-]{0,79}$/.test(work) ||
      (args.options["mu"] !== undefined && args.options["mu"] !== "_?")) {
    return refuseUsage(args, "memory", helpLines("memory"), "name aftermath work=<lane> mu=_?; yes=true confirms the reviewed plan");
  }
  const argv = [join(repoRoot, "tools", "memory-ash.mjs"), "aftermath", `request=lar:///ha.ka.ba/kahua/memory/aftermath/${work}`,
    `yes=${args.flags["yes"] === true}`, `json=${args.flags["json"] === true}`,
    ...["pool", "slug", "stream"].flatMap(k => args.options[k] === undefined ? [] : [`${k}=${args.options[k]}`])];
  return (seams.run ?? (line => spawnSync(process.execPath, line, { stdio: "inherit" }).status ?? 1))(argv);
}
