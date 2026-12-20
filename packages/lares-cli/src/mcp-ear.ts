/**
 * mcp-ear — the seat's ear on a Node host (`.claude-plugin/hooks/lares-ear-seat.mjs`, lar:///ha.ka.ba/shrine/spirit/lamplighter
 * ear.holds-its.cursor): every `lares mcp aho` stands the seat's socket for the body that spawned it, and an ear for each stream
 * an ask names (a summoned stream's at once), over sessions on the house (one per held watch, one for the reads). The aho's frame
 * machine never sees it.
 */
import { existsSync } from "node:fs";
import { hostname } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import { HOUSE_GOING, houseWent, watchAsker } from "./commands/watch-line.js";
import { readVerbOutcome } from "./verb-result.js";

/** The fields a hearing reads beside each record's text: the one msg shape's, and an entry's bearing and breath. */
const READ_FIELDS = "msg-to,msg-from,listenable,subscribable,caused-by,place,note,bearing,created";

/** A hook module, from `src/` or from `dist/src/`. */
async function hook(name: string): Promise<any> { // eslint-disable-line @typescript-eslint/no-explicit-any
  for (const up of ["../", "../../"]) {
    const path = fileURLToPath(new URL(`${up}.claude-plugin/hooks/${name}`, import.meta.url));
    if (existsSync(path)) return import(pathToFileURL(path).href);
  }
  throw new Error(`${name} stands in no plugin beside this build`);
}

/** Stand the seat for the body that spawned this process, a dark house included (its ears stand again at the next ask); null where no house root stands named. */
export async function standSeatEar(env: NodeJS.ProcessEnv = process.env): Promise<{ pour(call: unknown): string | null; close(): void } | null> {
  const [{ summonedOf, saidOf }, { hookHouseRoot, surfaceText }, ear] = await Promise.all([hook("lares-hear-core.mjs"), hook("lares-house-root.mjs"), hook("lares-ear-seat.mjs")]);
  const root = hookHouseRoot(env, surfaceText(env));
  if (root === null) return null;
  // A session answers one call at a time, and a held watch holds its session: each watch stands on a session of its own, and the
  // reads ride one more that never holds.
  const sessions = new Map<string, Awaited<ReturnType<typeof watchAsker>>>();
  const out = async (lane: string, callArgs: Record<string, unknown>): Promise<Record<string, unknown> | null> => {
    for (;;) {
      try {
        const asker = sessions.get(lane) ?? sessions.set(lane, await watchAsker()).get(lane)!;
        const result = await asker.ask(callArgs);
        // The house closing or moving under the ask (a restart) takes the ask up again once it answers, as `lares watch` does.
        if (result.refusal?.reason !== undefined && HOUSE_GOING.has(result.refusal.reason)) { await asker.retake(); continue; }
        const outcome = readVerbOutcome(result);
        return outcome.ok ? outcome.output : null;
      } catch (error) {
        if (!houseWent(error) || !sessions.has(lane)) return null;
        await sessions.get(lane)!.retake();
      }
    }
  };
  const title = (recipe: string | null): string => `lar://${recipe ?? ""}/`;
  const read = async (filter: string, recipe: string | null): Promise<Record<string, unknown> | null> => {
    // A read answers by pages: the seat walks each `next` until the last, so a shrine of many entries reads whole.
    const records: Record<string, unknown> = {};
    for (let after: unknown = undefined; ;) {
      const got = await out("read", { verb: "get", params: { title: title(recipe), filter, aperture: "arc", fields: READ_FIELDS, ...(typeof after === "string" ? { after } : {}) }, surface: "cli" });
      if (!Array.isArray(got?.["entries"])) return null;
      for (const e of got["entries"] as Array<{ title: string; fields?: Record<string, unknown> }>) records[e.title] = { ...(e.fields ?? {}), text: String(e.fields?.["text"] ?? "") };
      after = got["next"];
      if (typeof after !== "string" || after === "") return records;
    }
  };
  const earFor = (at: { address: string }, ended: () => void) => ear.standEar(at, {
    read,
    watch: async ({ recipe, filter, id, asOf }: { recipe: string | null; filter: string; id?: string; asOf?: string }) => {
      const got = await out(`watch ${at.address} ${recipe ?? ""}`, { verb: "watch", params: { title: title(recipe), filter, ...(id ? { id } : {}), ...(asOf ? { "as-of": asOf } : {}) }, surface: "cli" });
      return got === null ? null : { band: got["band"], id: got["id"], asOf: got["asOf"] };
    },
  }, { ended });
  const seat = ear.standSeat(ear.seatPath(root, hostname(), process.ppid), earFor);
  const at = summonedOf(env);
  // A summoned stream's ear stands at once, so its first call already holds a cursor; any other stream's, at its first ask.
  if (at !== null) seat.ear(at);
  return {
    // The call's own words (its arguments) keep its own ah from echoing back, as the hook's `said` does.
    pour: (call) => (at === null ? null : seat.ear(at).ask({ event: "PostToolUse", said: saidOf({ tool_input: call }) }).block),
    close: () => { seat.close(); for (const asker of sessions.values()) void asker.close(); },
  };
}
