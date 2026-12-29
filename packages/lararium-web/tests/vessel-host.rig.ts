/** vessel-host.rig — one scene for the vessel-host suites: a host over a vessel that stands in, and the tabs that sit at it. */
import { bindFirstFaceSlot, idbPut, lockFaceCustody, openVesselIdb } from "@lararium/browser";
import { standVesselHost, type VesselScope } from "../src/workers/vessel-host.js";
import { VESSEL_PROTOCOL } from "../src/vessel-protocol.js";
import type { PageToVessel, VesselBoot, VesselToPage } from "../src/vessel-protocol.js";

export const ROUTE = "this face keeps its own fire";

type Told<T extends VesselToPage["t"]> = Extract<VesselToPage, { t: T }>;

/** Answer the ask that stands at `port`'s far end with `route`, as the ceremony document would. */
export function answerAt(port: MessagePort, route: string): void {
  port.onmessage = (e: MessageEvent) => {
    const ask = e.data as { t: string; askId: string };
    if (ask.t !== "ask") return;
    const bytes = new TextEncoder().encode(route).buffer as ArrayBuffer;
    port.postMessage({ t: "answer", askId: ask.askId, answer: { kind: "passphrase", bytes } }, [bytes]);
  };
}

/** One tab: it hears every message, and its ceremony answers each ask with `route` down a fresh channel (null leaves asks standing). */
export function tab(route: string | null) {
  const heard: VesselToPage[] = [];
  let receive: ((msg: PageToVessel) => void) | null = null;
  const scope: VesselScope = {
    postMessage(msg) {
      heard.push(msg);
      if (msg.t !== "ask" || route === null) return;
      const channel = new MessageChannel();
      answerAt(channel.port2, route);
      queueMicrotask(() => receive?.({ t: "ceremony:port", askId: msg.askId, port: channel.port1 }));
    },
  };
  const all = <T extends VesselToPage["t"]>(t: T): Told<T>[] => heard.filter((m): m is Told<T> => m.t === t);
  return { heard, scope, all, bind: (r: (msg: PageToVessel) => void) => { receive = r; }, asks: () => all("ask"), admitted: () => stoodIn({ heard }) };
}

export const boot = (idbName: string): VesselBoot => ({ idbName, hostId: "h", wikiId: "w", genesisSeed: "", genesisCasBaseUrl: "", daemonWorkerUrl: "about:blank", workerScriptUrl: "about:blank" } as unknown as VesselBoot);

/** The vessel a host lights, standing in for the real one; `log` hears its faces light and drop, and its close. */
export function fakeVessel(log: string[] = []) {
  return async (o: { idbName: string; face?: string | null }) => ({
    face: o.face ?? null,
    identity: { verifyingKey: "00".repeat(32) },
    connectionState: { getSnapshot: () => ({ status: "local" }), subscribe: () => () => undefined },
    /** Each lit face's own surface: it hands every act to the scene's own doors, with the asking face named last. */
    surfaceOf(face: string | null) {
      const v = this as Record<string, any>;
      if (face !== v["face"] && !v["litFaces"]().includes(face)) return null;
      return {
        presenter: () => (face === v["face"] ? null : { requestedBy: `0x${face}`, ordinal: 1 }),
        trailKey: () => (face === null ? null : face === v["face"] ? "0123456789ab" : `trail of ${face}`),
        place: (surface: string, binding: string, msg: unknown) => v["ports"].place(surface, binding, msg, face), wake: (surface: string, binding: string) => v["ports"].wake(surface, binding, face),
        mirrorInputs: async (surface: string) => v["mirrorInputs"]?.(surface, face) ?? null, openWiki: async (slug: string) => v["openWiki"]?.(slug, face) ?? null, readAddress: (address: string) => v["readAddress"]?.(address, face),
        sendControlEvent: (surface: string, ev: unknown) => v["sendControlEvent"]?.(surface, ev, face), resend: (surface: string) => v["resend"]?.(surface, face),
        activeSurface: () => v["activeSurface"]?.(face) ?? "daemon", setActiveSurface: (surface: string) => v["setActiveSurface"]?.(surface, face),
      };
    },
    closePort(binding: string) { (this as Record<string, any>)["ports"]?.close(binding); },
    activeWikiId: "w", wikiDocUrl: "automerge:w", floorDocUrl: "automerge:o",
    faceProviders: { lit: async (f: string) => { log.push(`lit ${f}`); }, drop: async (f: string, why: string) => { log.push(`drop ${f} ${why}`); } },
    pool: { waitRoad: () => [], onWaitsMoved: () => () => undefined },   // the wait board hears the lit vessel's island pool
    litFaces: () => (o.face ? [o.face] : []),
    siblingSeals: () => [],
    floorStatus: async () => ({ ok: false, refusal: "floor-no-nexus", detail: "no Nexus AID is known for this hearth" }),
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
export async function boundFace(idbName: string, passphrase = ROUTE): Promise<string> {
  const face = `pg-host-${crypto.randomUUID()}`;
  await bindFirstFaceSlot(idbName, face, { kind: "passphrase", passphrase });
  lockFaceCustody(idbName, face);
  return face;
}

/** A host over `openVessel`; each call sits one tab at it by its hello, and answers what that tab hears, sends and calls. */
export function hostOver(idbName: string, openVessel: unknown, env: Record<string, unknown> = {}) {
  const host = standVesselHost({ locks: navigator.locks, openVessel, ...env } as never);
  return ({ face, finishJoin, route = ROUTE, hello = {} }: { face?: string; finishJoin?: string; route?: string | null; hello?: Record<string, unknown> } = {}) => {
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
    send({ t: "hello", protocol: VESSEL_PROTOCOL, tabSession: crypto.randomUUID(), boot: { ...boot(idbName), ...(finishJoin ? { finishJoin } : {}) }, ...(face ? { face } : {}), ...hello });
    return { ...t, send, call };
  };
}

/** Name `faces` in the scratch store's boot record, as each face's founding does. */
export async function nameFaces(idbName: string, faces: readonly string[]): Promise<void> {
  const db = await openVesselIdb(idbName);
  try { await idbPut(db, "bootstrap", "social-bootstrap", { faces: Object.fromEntries(faces.map((f) => [f, { personaGroupId: f }])) }); }
  finally { db.close(); }
}
