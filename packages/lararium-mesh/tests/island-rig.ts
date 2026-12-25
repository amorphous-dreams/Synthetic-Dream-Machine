/**
 * island-rig — a host whose islands follow a script, for every suite over the island pool. Each island answers its manifest,
 * its teardown and its calls at once; a kind named in `held` waits for the test's own word. The order rides those answers alone.
 */
import type { VesselIslandHost, VesselWorkerHandle } from "../src/vessel-host.js";
import type { WikiMountSpec } from "../src/wiki-recipe.js";

type Msg = { readonly type: string; readonly [field: string]: unknown };
type Held = "manifest" | "teardown" | "wiki:place-verb" | "wiki:stand-again";
export interface ScriptedIsland {
  readonly posted: Msg[];
  /** Every message of one kind the vessel posted here. */
  heard(type: string): Msg[];
  /** What the island booted on. */
  readonly grants: Record<string, unknown>;
  terminated: number;
  say(msg: unknown): void;
  /** Answer everything of one kind still held here. */
  answer(kind: Held): void;
  exit(): void;
}

export function islandRig(script: { held?: Held[]; failMounts?: number[]; awaitReady?: boolean } = {}) {
  const islands: ScriptedIsland[] = [];
  const held = new Set<Held>(script.held);
  const spawnWorker = (): VesselWorkerHandle => {
    const hears = new Set<(raw: unknown) => void>(), exits = new Set<(why: string) => void>();
    const owed: Msg[] = [], fails = script.failMounts?.includes(islands.length);
    const say = (msg: unknown): void => { for (const hear of [...hears]) hear(msg); };
    const reply = (m: Msg): void => {
      if (m.type === "manifest") say(fails ? { type: "fault", wikiUri: m["wikiUri"], error: "planted" } : { type: "ea", wikiUri: m["wikiUri"] });
      else if (m.type === "teardown") say({ type: "teardown:ack" });
      else if (m.type === "wiki:place-verb" || m.type === "wiki:stand-again") say({ type: "wiki:verb-result", requestId: m["requestId"], result: { landed: true } });
    };
    const island: ScriptedIsland = {
      posted: [], terminated: 0, say, heard: (type) => island.posted.filter((m) => m.type === type),
      get grants() { return (island.heard("manifest")[0]?.["grants"] ?? {}) as Record<string, unknown>; },
      answer: (kind) => { for (const m of owed.splice(0)) if (m.type === kind) reply(m); else owed.push(m); },
      exit: () => { for (const hear of [...exits]) hear("late"); },
    };
    islands.push(island);
    return {
      post: (raw) => { const m = raw as Msg; island.posted.push(m); if (held.has(m.type as Held)) owed.push(m); else queueMicrotask(() => reply(m)); },
      listen: (hear) => { hears.add(hear); return () => { hears.delete(hear); }; },
      onError: () => () => {},
      onExit: (hear) => { exits.add(hear); return () => { exits.delete(hear); }; },
      terminate: () => { island.terminated++; },
    };
  };
  const host: VesselIslandHost = {
    ...(script.awaitReady ? { awaitReady: true } : {}), spawnWorker,
    newSyncChannel: () => { const { port1, port2 } = new MessageChannel(); return { mainPort: port1, syncPort: port2 }; },
  };
  return { host, islands, held };
}

export const NO_PLUGINS = async () => ({ ok: true as const, pluginCids: [] as string[] });
export const mountSpec = (grants: Partial<WikiMountSpec["grants"]> = {}, slug = "garden"): WikiMountSpec =>
  ({ coreHash: null, recipe: { wikiSlug: slug }, grants: { islandUrl: "automerge:island", wikiUrl: "automerge:canon", ...grants } });
/** Let every turn already queued run: whatever would settle without the island's answer settles here. */
export const turns = async (): Promise<void> => { for (let i = 0; i < 40; i++) await Promise.resolve(); };
export const words = (settling: Promise<unknown>): Promise<unknown> => settling.catch((err: Error) => err.message);
