import { expect } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { type IslandToVesselMsg } from "@lararium/mesh/island-protocol";
import { AtomicMemoryStore } from "./atomic-memory-store.js";
import { hasRecordPort, type RecordPortOptions } from "../src/record-port-handler.js";
import type { IslandContext } from "../src/island-context.js";
import type { TW5Engine } from "../src/tw5-vm.js";
import { type PortMsg_Open, type PortMsg_Write, type PortMsg_Ask } from "@lararium/mesh/record-port";
import type { IslandCap } from "../src/island-caps.js";
import { IslandAdaptor, type WholeAct } from "../src/island-adaptor.js";
import { seatShore } from "../src/island-recipe.js";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";

/** The rig wiki's working layer, by its full address, as every house names a layer. */
export const WORKING = wikiSlotUri("wiki", "working");
import { bridgeWikiToAdaptor } from "../src/outbound-bridge.js";

/**
 * EVERY WRITE LEAVES BY A SHORE. An engine that stands a whole wiki gets the house's own; a stub engine gets the plainest one, which
 * writes the act to its layer as one change, so the port's own law (grants, answers) reads with no wiki beneath it.
 */
function shoreOver(engine: TW5Engine, composite: CompositeStore): () => Promise<void> {
  if (typeof (engine.$tw?.wiki as { addTiddler?: unknown } | undefined)?.addTiddler !== "function") {
    seatShore(engine, { boundary: async () => {}, awaitWikiDispatch: async () => {}, landWhole: async (act: WholeAct) => { await composite.writeFamily(act.puts.map((put) => ({ tiddler: put as { title: string } })), act.leaves.filter((title) => !act.retracts?.includes(title)),
      { kind: "tw-local", instanceId: "stub", act: act.act, ...(act.face !== undefined ? { face: act.face } : {}), ...(act.fence ? { fence: act.fence } : {}) },
      { bag: act.bag, ...(act.retracts ? { retracts: act.retracts } : {}), ...(act.base ? { base: act.base } : {}) }); } } as unknown as IslandAdaptor);
    return async () => {};
  }
  // The wiki's own slots, as a recipe seats them: a draft names no layer of its own here, so it rests in the working one.
  for (const slot of ["bag", "draft"]) engine.setTiddler({ title: `lar:///ha.ka.ba/lararium/config/current-wiki-${slot}`, text: composite.defaultWritableBagId() ?? "" });
  const adaptor = new IslandAdaptor(engine, composite, "wiki");
  adaptor.installLandingQueue();
  adaptor.start();
  const unbridge = bridgeWikiToAdaptor(engine, adaptor);
  seatShore(engine, adaptor);
  return async () => { unbridge(); await adaptor.stop(); };
}

export const pump = async () => { for (let i = 0; i < 20; i++) { await Promise.resolve(); await new Promise<void>((resolve) => setImmediate(resolve)); } };
export const open = { type: "port:open", portId: "p", wikiUri: "wiki", actor: "p", width: "full", edits: true,
  presence: false, renders: ["blocks"], maxBatchBytes: 8192 } as const;

async function stand(cap: IslandCap, given: unknown, extra: Partial<IslandContext>, tick: () => Promise<void>, beforeEa?: (composite: CompositeStore) => void) {
  const composite = new CompositeStore();
  const store = new AtomicMemoryStore(WORKING);
  composite.addLayer({ bagId: WORKING, store, writable: true });
  const messages: IslandToVesselMsg[] = [], engine = (given ?? {}) as TW5Engine;
  const ctx = { wikiUri: "wiki", composite, tw5: engine, handles: new Map(), recipe: { wikiSlug: "wiki" },
    post: (message: IslandToVesselMsg) => { messages.push(message); }, ...extra } as unknown as IslandContext;
  beforeEa?.(composite);
  const leaveShore = shoreOver(engine, ctx.composite);
  const cleanup = await cap.onEa?.(ctx);
  const send = async <T extends { type: string }>(message: T) => {
    expect(cap.onSignal?.(message.type, message, ctx)).toBe(true);
    await tick();
  };
  const close = async () => { if (typeof cleanup === "function") await cleanup(); await leaveShore(); };
  /** The vessel's word that a body came: every cap hears it and none claims it. */
  const arrived = () => { expect(cap.onSignal?.("cas:arrived", { type: "cas:arrived" }, ctx)).toBe(false); };
  return { composite, store, messages, ctx, send, arrived, close };
}

export async function realPort(options: RecordPortOptions = {}, engine?: TW5Engine, extra: Partial<IslandContext> = {}) {
  const r = await stand(hasRecordPort({ mayEdit: () => true, bagGrant: () => true, ...options }), engine, extra, pump);
  return { ...r, defaultStore: r.store };
}

export function ofType<T extends IslandToVesselMsg["type"]>(messages: IslandToVesselMsg[], type: T): Extract<IslandToVesselMsg, { type: T }>[] {
  return messages.filter((message): message is Extract<IslandToVesselMsg, { type: T }> => message.type === type);
}

/** What the last write came to: "applied", or the reason of the first title it turned down. */
export const verdict = (r: { messages: IslandToVesselMsg[] }): string =>
  ofType(r.messages, "port:written").at(-1)!.records.find((record) => record.refused !== undefined)?.refused ?? "applied";

export const settle = async () => { for (let i = 0; i < 24; i++) await Promise.resolve(); };
export const ioSettle = async () => { for (let turn = 0; turn < 50; turn++) { await new Promise<void>((resolve) => setImmediate(resolve)); await settle(); } };
/** Send an ask and pump macrotask turns, a bounded run, until it posts one more answer. */
export const sendAwait = async (r: { messages: unknown[]; send(msg: { type: string }): Promise<void> }, msg: { type: string }): Promise<void> => {
  const count = () => r.messages.filter((m) => (m as { type?: string }).type === "port:answer").length;
  const before = count();
  await r.send(msg);
  for (let turn = 0; turn < 5000 && count() <= before; turn++) await new Promise<void>((resolve) => setImmediate(resolve));
};
export const openMsg = (portId = "p", overrides: Partial<PortMsg_Open> = {}): PortMsg_Open => ({
  type: "port:open", portId, wikiUri: "wiki", actor: portId, width: "full",
  edits: true, presence: true, maxBatchBytes: 8192, ...overrides,
});
export const writeMsg = (title: string, fields: Record<string, string> = { text: "body" }): PortMsg_Write => ({
  type: "port:write", portId: "p", records: [{ title, fields }],
});
export const askMsg = (kind: PortMsg_Ask["kind"], overrides: Partial<PortMsg_Ask> & { args?: Record<string, string> } = {}): PortMsg_Ask & { args?: Record<string, string> } => ({
  type: "port:ask", portId: "p", askId: kind, kind, ...overrides,
});

export async function rig(options: Parameters<typeof hasRecordPort>[0] = {}, cap: IslandCap = hasRecordPort({ mayEdit: () => true, bagGrant: () => true, ...options }), beforeEa?: (composite: CompositeStore) => void, extra: Partial<IslandContext> = {}) {
  const wikiListeners = new Set<() => void>();
  let invoked = 0;
  const tw5 = { $tw: { Tiddler: class {
    constructor(private readonly fields: Record<string, unknown>) {}
    getFieldStrings(): Record<string, string> {
      return Object.fromEntries(Object.entries(this.fields).map(([key, value]) => [key, String(value)]));
    }
  }, config: { preferences: { jsonSpaces: 2 } }, wiki: {
    filterTiddlers: () => ["Ordinary", "$:/StoryList"],
    parseFilter: () => [], getFilterRunPrefixes: () => ({}), getTiddler: () => undefined,
    makeTranscludeWidget: (_title: string, options: { document: { createTextNode: (text: string) => unknown; createElement: (tag: string) => { addEventListener: (type: string, listener: () => void) => void } } }) => {
      let heldContainer: { appendChild: (node: unknown) => void; removeChild: (node: unknown) => void } | undefined;
      let heldButton: ReturnType<typeof options.document.createElement> | undefined;
      const button = () => {
        const next = options.document.createElement("button");
        next.addEventListener("click", () => { invoked++; });
        return next;
      };
      return {
      render: (container: { appendChild: (node: unknown) => void; removeChild: (node: unknown) => void }) => {
        heldContainer = container;
        container.appendChild(options.document.createTextNode("rendered"));
        heldButton = button();
        container.appendChild(heldButton);
      }, refresh: () => {
        if (heldContainer && heldButton) heldContainer.removeChild(heldButton);
        heldButton = button();
        heldContainer?.appendChild(heldButton);
      }, domNodes: [],
    }; },
    addEventListener: (type: string, listener: () => void) => { if (type === "change") wikiListeners.add(listener); },
    removeEventListener: (type: string, listener: () => void) => { if (type === "change") wikiListeners.delete(listener); },
  },
    rootWidget: { invokeActionString: () => { invoked++; } } } };
  const r = await stand(cap, tw5, extra, settle, beforeEa);
  return { ...r, wikiChange: () => { for (const listener of wikiListeners) listener(); },
    get wikiListenerCount() { return wikiListeners.size; }, get invoked() { return invoked; } };
}

export function addBag(r: { composite: CompositeStore }, bagId: string): AtomicMemoryStore {
  const store = new AtomicMemoryStore(bagId);
  r.composite.addLayer({ bagId, store, writable: true, defaultWritable: false });
  return store;
}

export async function renderButton(r: Awaited<ReturnType<typeof rig>>) {
  await r.send(openMsg("p", { renders: ["blocks"] }));
  await r.send(askMsg("render", { subject: "Ordinary", form: "blocks" }));
  const answer = ofType(r.messages, "port:answer").at(-1);
  expect(answer?.status).toBe("answered");
  const result = answer?.result as { renderCursor: string; value: { children: { affordances: { id: string }[] }[] } };
  return { renderCursor: result.renderCursor, affordanceId: result.value.children.flatMap(child => child.affordances)[0]!.id };
}

