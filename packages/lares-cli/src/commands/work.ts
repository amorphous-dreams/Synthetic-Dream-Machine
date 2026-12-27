/**
 * `lares get work=<pushed branch> [path=<file>] [against=<ref>] [repo=<name>] [max-bytes=<n>]` — the read-only work door (carrier
 * lar:///engine.work.reads).
 *
 * A reader on the lanai sees the writer's code: a pushed branch's diff against its base, or one file's content at a path, read
 * through the forge mirror. The door writes nothing and refuses every name but its own (`work-door.ts`). The read rides
 * `get` (no top-level `work` verb stands): the call door hands a line naming `work=` to `cmdWorkRead` below, since git and the
 * mirror live on the host. The MCP seat's `act(address="lar:///engine.work.reads")` runs this same line and carries its
 * `json=true` body.
 */
import { emit, exitFor } from "../render.js";
import { GLOBAL_PARAMS, type ParsedArgs } from "../parse-args.js";
import { askOf, readWork, WorkRefusal, type WorkPorts } from "../work-door.js";
import { liveWorkPorts } from "../work-door-live.js";
import { guardDoor } from "./door-call.js";

/** The exit a refusal's code reads as: a malformed ask, or a word the door does not take, is usage; an absent subject is nothing found. */
const exitOf = (code: string): number => (/-absent$/.test(code) ? exitFor("not-found") : exitFor("usage"));

/**
 * The params a `get work=…` line carries as the door's ask: `work=` names the pushed branch, the other call params ride as
 * written, and the true/false flags join minus the terminal's own.
 */
export function paramsOf(given: Readonly<Record<string, string>>, flags: Readonly<Record<string, boolean>>): Record<string, unknown> {
  const { work, ...rest } = given;
  const own = Object.fromEntries(Object.entries(flags).filter(([k]) => !GLOBAL_PARAMS.includes(k)));
  return { ...(work === undefined || work === "" ? {} : { branch: work }), ...rest, ...own };
}

/** The read a `get work=…` line asks: its params already split by the call door. */
export async function cmdWorkRead(args: ParsedArgs, given: Readonly<Record<string, string>>, ports?: WorkPorts): Promise<number> {
  return guardDoor(args, "get work", async () => {
    try {
      const ask = askOf(paramsOf(given, args.flags));
      const answer = await readWork(ask, ports ?? liveWorkPorts());
      emit(args, {
        ok: true, data: { ...answer },
        human: () => {
          console.error(`${answer.kind} · ${answer.via} · ${answer.branch} · ${answer.base} ${answer.baseSha.slice(0, 9)} -> ${answer.headSha.slice(0, 9)}${answer.path ? ` · ${answer.path}` : ""}${answer.truncated ? ` · truncated at ${answer.text.length} of ${answer.bytes} bytes` : ""}`);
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
