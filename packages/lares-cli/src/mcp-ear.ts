/**
 * mcp-ear — the seat's ear on a Node host (`.claude-plugin/hooks/lares-ear-seat.mjs`, lar:///ha.ka.ba/shrine/spirit/lamplighter
 * ear.asks-the.seat): where the seat serves a summoned stream (`LARES_SUMMONED`), `lares mcp aho` stands the ear's sessions on
 * the house (one per held watch, one for its reads) and hands the ear its two doors over them. The aho's frame machine never sees it.
 */
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { houseAsk } from "./house-door.js";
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

/** Stand the ear for this process's summoned stream; null where it serves none, names no house root, or no house answers. */
export async function standSeatEar(env: NodeJS.ProcessEnv = process.env): Promise<{ pour(call: unknown): string | null; close(): void } | null> {
  const [{ summonedOf, saidOf }, { hookHouseRoot, surfaceText }, ear] = await Promise.all([hook("lares-hear-core.mjs"), hook("lares-house-root.mjs"), hook("lares-ear-seat.mjs")]);
  const at = summonedOf(env);
  const root = hookHouseRoot(env, surfaceText(env));
  if (at === null || root === null || (await houseAsk()) === null) return null;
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
  const seat = ear.standEar(at, ear.earSocketPath(root, at.address), {
    watch: async ({ recipe, filter, id, asOf }: { recipe: string | null; filter: string; id?: string; asOf?: string }) => {
      const got = await out(`watch ${recipe ?? ""}`, { verb: "watch", params: { title: title(recipe), filter, ...(id ? { id } : {}), ...(asOf ? { "as-of": asOf } : {}) }, surface: "cli" });
      return got === null ? null : { band: got["band"], id: got["id"], asOf: got["asOf"] };
    },
    read: async (filter: string, recipe: string | null) => {
      // A read answers by pages: the seat walks each `next` until the last, so a shrine of many entries reads whole.
      const records: Record<string, unknown> = {};
      for (let after: unknown = undefined; ;) {
        const got = await out("read", { verb: "get", params: { title: title(recipe), filter, aperture: "arc", fields: READ_FIELDS, ...(typeof after === "string" ? { after } : {}) }, surface: "cli" });
        if (!Array.isArray(got?.["entries"])) return null;
        for (const e of got["entries"] as Array<{ title: string; fields?: Record<string, unknown> }>) records[e.title] = { ...(e.fields ?? {}), text: String(e.fields?.["text"] ?? "") };
        after = got["next"];
        if (typeof after !== "string" || after === "") return records;
      }
    },
  });
  return {
    // The call's own words (its arguments) keep its own ah from echoing back, as the hook's `said` does.
    pour: (call) => seat.ask({ event: "PostToolUse", said: saidOf({ tool_input: call }) }).block,
    close: () => { seat.close(); for (const asker of sessions.values()) void asker.close(); },
  };
}
