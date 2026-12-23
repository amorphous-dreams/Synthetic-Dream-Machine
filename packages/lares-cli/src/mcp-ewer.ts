/**
 * mcp-ewer — the seat's ewer on a Node host (`.claude-plugin/hooks/lares-ewer-seat.mjs`, lar:///ha.ka.ba/course/the-ear-hears-in-wikitext):
 * every `lares mcp aho` stands the seat's socket for the body that spawned it and forwards each ask to the house's `ewer-pour`
 * door, one call per wiki the stream's pins rest in. The marks rest in those wikis, never here. The aho's frame machine never sees it.
 */
import { existsSync } from "node:fs";
import { hostname } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readVerbOutcome } from "./verb-result.js";

/** A hook module, from `src/` or from `dist/src/`. */
async function hook(name: string): Promise<any> { // eslint-disable-line @typescript-eslint/no-explicit-any
  for (const up of ["../", "../../"]) {
    const path = fileURLToPath(new URL(`${up}.claude-plugin/hooks/${name}`, import.meta.url));
    if (existsSync(path)) return import(pathToFileURL(path).href);
  }
  throw new Error(`${name} stands in no plugin beside this build`);
}

/** One hearing in one wiki, through the house's `ewer-pour` door: `{ heard, pending }`, or null where no house answers or it refused. */
async function ewerPour({ recipe, key, params, count }: { recipe: string | null; key: string; params: Record<string, string>; count: boolean }): Promise<Record<string, unknown> | null> {
  // The door loads at the first hearing, never while the seat still owes its client a greeting.
  const { houseAsk, seatHouseAsk } = await import("./house-door.js");
  const ask = await houseAsk();
  if (ask === null) return null;
  try {
    const outcome = readVerbOutcome(await ask("ewer-pour", { ...(recipe === null ? {} : { recipe }), key, params, ...(count ? { count: true } : {}) }));
    return outcome.ok ? (outcome.output as Record<string, unknown>) : null;
  } catch {
    // A house that went (a restart): the next ask knocks again, and the marks it left still stand in the wiki.
    seatHouseAsk(null);
    return null;
  }
}

/** Stand the seat for the body that spawned this process; null where no house root stands named. */
export async function standSeatEwer(env: NodeJS.ProcessEnv = process.env): Promise<{ pour(call: unknown): Promise<string | null>; close(): void } | null> {
  const [{ summonedOf, saidOf }, { hookHouseRoot, surfaceText }, seats] = await Promise.all([hook("lares-hear-core.mjs"), hook("lares-house-root.mjs"), hook("lares-ewer-seat.mjs")]);
  const root = hookHouseRoot(env, surfaceText(env));
  if (root === null) return null;
  const hear = (at: unknown, asked: { event: string; said?: string }) => seats.hearOf(at, ewerPour, asked);
  const seat = seats.standSeat(seats.seatPath(root, hostname(), process.ppid), hear);
  const at = summonedOf(env);
  return {
    // The call's own words (its arguments) keep its own ah from echoing back, as the hook's `said` does.
    pour: async (call) => (at === null ? null : (await hear(at, { event: "PostToolUse", said: saidOf({ tool_input: call }) })).block),
    close: () => seat.close(),
  };
}
