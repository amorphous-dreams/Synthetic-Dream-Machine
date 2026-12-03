/**
 * `lares get work=<work slug | session> [path=<file>] [against=<ref>] [max-bytes=<n>]` or `lares get work= branch=<pushed branch>` — the
 * read-only work door (carrier lar:///ha.ka.ba/lares/afford/engine.work.reads; ruling lar:///ha.ka.ba/kahua/memory/work/work-door).
 *
 * A reader on the lanai sees the writer's code: a seat's bench diff against its base, or one file's content at a path; a pushed
 * branch reads through the library mirror. The door writes nothing and refuses any write-shaped arg by name (`work-door.ts`).
 * The read rides `get` (no top-level `work` verb stands): the call door hands a line naming `work=` to `cmdWorkRead` below, since
 * git and the bench live on the host. The MCP seat's `act(address="lar:///engine.work.reads")` runs this same line and carries its
 * `json=true` body.
 */
import { emit, exitFor, proseFirst } from "../render.js";
import { GLOBAL_PARAMS, type ParsedArgs } from "../parse-args.js";
import { askOf, readWork, WorkRefusal, type WorkPorts } from "../work-door.js";
import { liveWorkPorts, SEAT_MIRROR_FILTER } from "../work-door-live.js";
import { guardDoor, runDoor } from "./door-call.js";

/** The exit a refusal's code reads as: a malformed or write-shaped ask is usage; an absent subject is nothing found. */
const exitOf = (code: string): number => (/-(absent|unknown)$/.test(code) ? exitFor("not-found") : exitFor("usage"));

/**
 * The params a `get work=…` line carries as the door's ask: `work=` names the seat (an empty `work=` names none, so `branch=`
 * leads), the other call params ride as written, and the true/false flags join minus the terminal's own.
 */
export function paramsOf(given: Readonly<Record<string, string>>, flags: Readonly<Record<string, boolean>>): Record<string, unknown> {
  const { work, ...rest } = given;
  const own = Object.fromEntries(Object.entries(flags).filter(([k]) => !GLOBAL_PARAMS.includes(k)));
  return { ...(work === undefined || work === "" ? {} : { seat: work }), ...rest, ...own };
}

async function seatTexts(args: ParsedArgs): Promise<string[]> {
  const out: string[] = [];
  for (let after: string | null = null; ;) {
    const page = await runDoor(args, "get work", { verb: "wiki-filter", args: { recipe: "default", filter: SEAT_MIRROR_FILTER, fields: ["text"], ...(after ? { after } : {}) } });
    if (!page.ok) throw new WorkRefusal("work-door-seats-unread", "the memory stage's seat mirrors could not be read through the vessel. Nothing read.");
    for (const row of (page.output["rows"] as Array<{ fields?: Record<string, string> }> | undefined) ?? []) if (typeof row.fields?.["text"] === "string") out.push(row.fields["text"]);
    const next = page.output["next"];
    if (typeof next !== "string" || next === "" || next === after) return out;
    after = next;
  }
}

/** The read a `get work=…` line asks: its params already split by the call door. */
export async function cmdWorkRead(args: ParsedArgs, given: Readonly<Record<string, string>>, ports?: WorkPorts): Promise<number> {
  return guardDoor(args, "get work", async () => {
    try {
      const ask = askOf(paramsOf(given, args.flags));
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
      emit(args, { ok: false, error: { code: e.code, message: e.message }, human: () => console.error(`lares get work=: ${e.message}`) });
      return exitOf(e.code);
    }
  });
}
