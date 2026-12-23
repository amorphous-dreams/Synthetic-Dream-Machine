/** vessel-host.rig — one scene for the vessel-host suites: a host over a vessel that stands in, and the tabs that sit at it. */
import { bindFirstFaceSlot, lockFaceCustody } from "@lararium/browser";
import { standVesselHost, type VesselScope } from "../src/workers/vessel-host.js";
import { VESSEL_PROTOCOL } from "../src/vessel-protocol.js";
import type { PageToVessel, VesselBoot, VesselToPage } from "../src/vessel-protocol.js";

export const ROUTE = "this face keeps its own fire";

/** One tab: it hears every message, and its ceremony answers each ask with `route` down a fresh channel. */
export function tab(route: string) {
  const heard: VesselToPage[] = [];
  let receive: ((msg: PageToVessel) => void) | null = null;
  const scope: VesselScope = {
    postMessage(msg) {
      heard.push(msg);
      if (msg.t !== "ask") return;
      const channel = new MessageChannel();
      channel.port2.onmessage = (e: MessageEvent) => {
        const ask = e.data as { t: string; askId: string };
        if (ask.t !== "ask") return;
        const bytes = new TextEncoder().encode(route).buffer as ArrayBuffer;
        channel.port2.postMessage({ t: "answer", askId: ask.askId, answer: { kind: "passphrase", bytes } }, [bytes]);
      };
      queueMicrotask(() => receive?.({ t: "ceremony:port", askId: msg.askId, port: channel.port1 }));
    },
  };
  return { heard, scope, bind: (r: (msg: PageToVessel) => void) => { receive = r; }, asks: () => heard.filter((m): m is Extract<VesselToPage, { t: "ask" }> => m.t === "ask") };
}

export const boot = (idbName: string): VesselBoot => ({ idbName, hostId: "h", wikiId: "w", genesisSeed: "", genesisCasBaseUrl: "", daemonWorkerUrl: "about:blank", workerScriptUrl: "about:blank" } as unknown as VesselBoot);

/** The vessel a host lights, standing in for the real one; `log` hears its faces light and drop, and its close. */
export function fakeVessel(log: string[]) {
  return async (o: { idbName: string; face?: string | null }) => ({
    face: o.face ?? null,
    identity: { verifyingKey: "00".repeat(32) },
    connectionState: { getSnapshot: () => ({ status: "local" }), subscribe: () => () => undefined },
    activeWikiId: "w", wikiDocUrl: "automerge:w", floorDocUrl: "automerge:o",
    faceProviders: { lit: async (f: string) => { log.push(`lit ${f}`); }, drop: async (f: string, why: string) => { log.push(`drop ${f} ${why}`); } },
    pool: { waitRoad: () => [], onWaitsMoved: () => () => undefined },   // the wait board hears the lit vessel's island pool
    litFaces: () => (o.face ? [o.face] : []),
    siblingSeals: () => [],
    planeWaits: () => [], onPlaneWaitsMoved: () => () => undefined,
    flush: async () => undefined, close: async () => { log.push("down"); },
  });
}

/** Wait until `ok` reads true; ten seconds without it names what never came. */
export const until = async (what: string, ok: () => boolean): Promise<void> => {
  for (let i = 0; i < 400 && !ok(); i++) await new Promise((r) => setTimeout(r, 25));
  if (!ok()) throw new Error(`never: ${what}`);
};

export const stoodIn = (t: { heard: VesselToPage[] }): boolean => t.heard.some((m) => m.t === "status" && m.status.vessel !== undefined);

/** A face bound and locked, as a fresh worker finds it. */
export async function boundFace(idbName: string): Promise<string> {
  const face = `pg-host-${crypto.randomUUID()}`;
  await bindFirstFaceSlot(idbName, face, { kind: "passphrase", passphrase: ROUTE });
  lockFaceCustody(idbName, face);
  return face;
}

/** A host over `openVessel`; each call sits one tab at it by its hello, and answers what that tab hears, sends and calls. */
export function hostOver(idbName: string, openVessel: unknown, locks: unknown = navigator.locks) {
  const host = standVesselHost({ locks, openVessel } as never);
  return ({ face, finishJoin, route = ROUTE }: { face?: string; finishJoin?: string; route?: string } = {}) => {
    const t = tab(route), conn = host.connect(t.scope);
    t.bind(conn.receive);
    const send = (msg: Record<string, unknown>): void => conn.receive(msg as unknown as PageToVessel);
    const call = async (msg: Record<string, unknown>) => {
      const callId = crypto.randomUUID();
      send({ ...msg, callId });
      const reply = () => t.heard.find((m): m is Extract<VesselToPage, { t: "reply" }> => m.t === "reply" && m.callId === callId);
      await until(`the reply to ${JSON.stringify(msg).slice(0, 80)}`, () => reply() !== undefined);
      return reply()!;
    };
    send({ t: "hello", protocol: VESSEL_PROTOCOL, tabSession: crypto.randomUUID(), boot: { ...boot(idbName), ...(finishJoin ? { finishJoin } : {}) }, ...(face ? { face } : {}) });
    return { ...t, send, call };
  };
}
