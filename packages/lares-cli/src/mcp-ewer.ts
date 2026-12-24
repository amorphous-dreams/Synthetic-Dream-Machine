/**
 * mcp-ewer — the seat's ewer on a Node host (`.claude-plugin/hooks/lares-ewer-seat.mjs`, lar:///ha.ka.ba/course/the-ewer-pours-in-wikitext):
 * every `lares mcp aho` stands the seat's socket for the body that spawned it and forwards each ask to the house's `ewer-pour`
 * door, one call per wiki the stream's pins rest in. The marks rest in those wikis, never here. One held watch per spirit and wiki
 * (`watched`) tells the seat when an ask would hear anything. The aho's frame machine never sees it.
 */
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { hostname } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { LocalSession } from "./session-connector.js";
import { readVerbOutcome, type SubmitResult } from "./verb-result.js";

/** A hook module, from `src/` or from `dist/src/`. */
async function hook(name: string): Promise<any> { // eslint-disable-line @typescript-eslint/no-explicit-any
  for (const up of ["../", "../../"]) {
    const path = fileURLToPath(new URL(`${up}.claude-plugin/hooks/${name}`, import.meta.url));
    if (existsSync(path)) return import(pathToFileURL(path).href);
  }
  throw new Error(`${name} stands in no plugin beside this build`);
}

/** One hearing in one wiki, through the house's `ewer-pour` door: `{ heard, pending, offer }`, or `{ unpoured }`, the reason, where no house answers or it refused. */
async function ewerPour({ recipe, key, params, count }: { recipe: string | null; key: string; params: Record<string, string>; count: boolean }): Promise<Record<string, unknown>> {
  // The door loads at the first hearing, never while the seat still owes its client a greeting.
  const { houseAsk, seatHouseAsk } = await import("./house-door.js");
  const ask = await houseAsk();
  if (ask === null) return { unpoured: "no house answers at this seat's door" };
  try {
    const outcome = readVerbOutcome(await ask("ewer-pour", { ...(recipe === null ? {} : { recipe }), key, params, ...(count ? { count: true } : {}) }));
    // A face that turned mid-ask answers what landed and no words: nothing got heard.
    if (outcome.ok) return "pending" in (outcome.output as object) ? outcome.output as Record<string, unknown> : { unpoured: "the worn face turned while the house answered" };
    // A door opened to an earlier standing of the house may refuse where a fresh one hears: the next ask knocks again.
    seatHouseAsk(null);
    return { unpoured: outcome.error };
  } catch (why) {
    // A house that went (a restart): the next ask knocks again, and the marks it left still stand in the wiki.
    seatHouseAsk(null);
    return { unpoured: why instanceof Error ? why.message : String(why) };
  }
}

/**
 * One watch: a session of the worn face holding `lar:///engine.filter.watches` call after call, each from the last answer's digest,
 * so no change between two calls goes unheard. The first call names a digest no watch reads, so it answers at once and the seat
 * knows the watch stands. Answers `refused` where the house refused the watch itself, `gone` where the house or the session went.
 */
async function holdWatch({ recipe, filter, moved }: { recipe: string | null; filter: string; moved: () => void }, held: Set<LocalSession>): Promise<"refused" | "gone"> {
  const [{ openLocalSession }, { houseWent }] = await Promise.all([import("./session-connector.js"), import("./commands/watch-line.js")]);
  let session: LocalSession | null = null;
  try {
    session = await openLocalSession({ faceRef: "worn", hand: "seat" });
    held.add(session);
    const id = `ewer-${randomBytes(8).toString("hex")}`;
    for (let asOf = "none"; ;) {
      const { kind: _kind, ...rest } = await session.call("filter-watch", { ...(recipe === null ? {} : { recipe }), filter, id, asOf });
      const outcome = readVerbOutcome(rest as unknown as SubmitResult);
      if (!outcome.ok) return "refused";
      const said = outcome.output as { band?: unknown; asOf?: unknown };
      if (said.band !== "changed" || typeof said.asOf !== "string") return "gone";
      asOf = said.asOf;
      moved();
    }
  } catch (why) {
    return houseWent(why) ? "gone" : "refused";
  } finally {
    if (session !== null) { held.delete(session); void session.close().catch(() => { /* the socket already went */ }); }
  }
}

/** Stand the seat for the body that spawned this process; null where no house root stands named. */
export async function standSeatEwer(env: NodeJS.ProcessEnv = process.env): Promise<{ pour(call: unknown): Promise<string | null>; close(): void } | null> {
  const [{ summonedOf, saidOf }, { hookHouseRoot, surfaceText }, seats, { unpouredLine }] = await Promise.all(["lares-hear-core.mjs", "lares-house-root.mjs", "lares-ewer-seat.mjs", "lares-hear-hook.mjs"].map(hook));
  const root = hookHouseRoot(env, surfaceText(env));
  if (root === null) return null;
  const held = new Set<LocalSession>();
  const door = seats.watched(seats.receipted(ewerPour), (watch: Parameters<typeof holdWatch>[0]) => holdWatch(watch, held));
  const hear = seats.hearing(door) as (at: unknown, asked: { event: string; said?: string; fresh?: boolean }) => Promise<{ block: string | null; unpoured: string | null }>;
  const seat = seats.standSeat(seats.seatPath(root, hostname(), process.ppid), hear);
  const at = summonedOf(env);
  return {
    // A client with no hook names no turn, and its call reaches the house anyway, so each one asks fresh.
    // The call's own words (its arguments) keep its own ah from echoing back, as the hook's `said` does.
    pour: async (call) => {
      if (at === null) return null;
      const { block, unpoured } = await hear(at, { event: "PostToolUse", said: saidOf({ tool_input: call }), fresh: true });
      return [block, unpoured === null ? null : unpouredLine(at, unpoured)].filter((w) => w !== null).join("\n") || null;
    },
    close: () => { seat.close(); for (const session of held) void session.close().catch(() => { /* the socket already went */ }); },
  };
}
