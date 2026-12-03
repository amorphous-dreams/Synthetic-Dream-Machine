/**
 * `lares lar:///engine.work.reads seat=<work slug | session> | branch=<pushed branch> [path=<file>] [against=<ref>] [max-bytes=<n>]`
 * — the read-only work door (carrier lar:///ha.ka.ba/lares/afford/engine.work.reads; ruling lar:///ha.ka.ba/kahua/memory/work/work-door).
 * It rides its address through the call door and holds no front-door verb: the bin seats it as a host door (`workHostDoor`).
 *
 * A reader on the lanai sees the writer's code: a seat's bench diff against its base, or one file's content at a path; a pushed
 * branch reads through the library mirror. The door writes nothing and refuses any write-shaped arg by name (`work-door.ts`).
 * The MCP seat's `act(address="lar:///engine.work.reads")` runs this same address and carries its `json=true` body.
 */
import { emit, exitFor, proseFirst } from "../render.js";
import { GLOBAL_PARAMS, type ParsedArgs } from "../parse-args.js";
import { askOf, readWork, WorkRefusal, type WorkPorts } from "../work-door.js";
import { liveWorkPorts, SEAT_MIRROR_FILTER } from "../work-door-live.js";
import { actArgsOf, type HostDoor } from "./act.js";
import { guardDoor, runDoor } from "./door-call.js";

/** The work door's address: the call door binds it against the carrier's #/takes and answers `handler/host`. */
export const WORK_READS = "lar:///engine.work.reads";

/** The exit a refusal's code reads as: a malformed or write-shaped ask is usage; an absent subject is nothing found. */
const exitOf = (code: string): number => (/-(absent|unknown)$/.test(code) ? exitFor("not-found") : exitFor("usage"));

/** The named params a line carries: options and the true/false flags, minus the terminal's own. */
export function paramsOf(args: ParsedArgs): Record<string, unknown> {
  const flags = Object.fromEntries(Object.entries(args.flags).filter(([k]) => !GLOBAL_PARAMS.includes(k)));
  return { ...args.options, ...flags };
}

async function seatTexts(args: ParsedArgs): Promise<string[]> {
  const out: string[] = [];
  for (let after: string | null = null; ;) {
    const page = await runDoor(args, "work read", { verb: "wiki-filter", args: { recipe: "default", filter: SEAT_MIRROR_FILTER, fields: ["text"], ...(after ? { after } : {}) } });
    if (!page.ok) throw new WorkRefusal("work-door-seats-unread", "the memory stage's seat mirrors could not be read through the vessel. Nothing read.");
    for (const row of (page.output["rows"] as Array<{ fields?: Record<string, string> }> | undefined) ?? []) if (typeof row.fields?.["text"] === "string") out.push(row.fields["text"]);
    const next = page.output["next"];
    if (typeof next !== "string" || next === "" || next === after) return out;
    after = next;
  }
}

/**
 * THE WORK DOOR AS A HOST DOOR: the vessel's bound params reach the read as the line's own (the panel's `mu` and `recipe`
 * stay behind), so a write-shaped param the vessel bound refuses by name here too. It walks no dry path.
 */
export function workHostDoor(ports?: WorkPorts): HostDoor {
  return { dry: false, run: async (args, params) => await cmdWork(actArgsOf(args, null, params, null), ports) };
}

export async function cmdWork(args: ParsedArgs, ports?: WorkPorts): Promise<number> {
  return guardDoor(args, "work read", async () => {
    try {
      const ask = askOf(paramsOf(args));
      const answer = await readWork(ask, ports ?? liveWorkPorts(() => seatTexts(args)));
      emit(proseFirst(args), {
        ok: true, data: { ...answer },
        human: () => {
          console.error(`${answer.kind} · ${answer.via} · ${answer.branch} · ${answer.base} ${answer.baseSha.slice(0, 9)} -> ${answer.headSha.slice(0, 9)}${answer.path ? ` · ${answer.path}` : ""}${answer.truncated ? ` · truncated at ${answer.text.length} of ${answer.bytes} bytes` : ""}`);
          if (answer.untracked && answer.untracked.length > 0) console.error(`untracked: ${answer.untracked.join(" ")}`);
          process.stdout.write(answer.text);
        },
      });
      return 0;
    } catch (e) {
      if (!(e instanceof WorkRefusal)) throw e;
      emit(args, { ok: false, error: { code: e.code, message: e.message }, human: () => console.error(`lares ${WORK_READS}: ${e.message}`) });
      return exitOf(e.code);
    }
  });
}
