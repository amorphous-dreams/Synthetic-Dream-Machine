/**
 * vessel-port — the page's one road to the vessel worker (lar:///ha.ka.ba/lares/docs/pono/browser-vessel-lift#/the-shape).
 *
 * The page builds the vessel worker and talks to it here alone: it hands the boot's public inputs over, feeds its life
 * signals and the person's events in, and takes phases, port traffic, asks and public status readings back. The
 * messages read in `vessel-protocol.ts`. Nothing here holds a key, a store or a ceremony.
 */
import type { GlassCallAnswer } from "@lararium/tw5/page";
import type { AddressRead, BrowserConnectionListener, BrowserConnectionSnapshot, HearthFloorRead, PageLife } from "@lararium/browser/page";
import type { WaitingFleetJoin } from "@lararium/browser";
import type { StandingWait } from "@lararium/mesh/nalu";
import type { PortTransportDoors } from "./port-transport.js";
import type { CeremonyAskKind } from "./ceremony-protocol.js";
import { protocolSkew, VESSEL_PROTOCOL } from "./vessel-protocol.js";
import { helloTabName } from "./page/tab-name.js";
import type {
  FaceBackupReply, FaceDevicesReply, FleetRootFacesReply, FleetRootFileReply, FleetSeatLandReply, WorkingLayerReadingReply, JoinAbandonReply, JoinAnswerReply, JoinOfferReply, PageToVessel, VesselBoot, VesselError, VesselStatus, VesselToPage,
} from "./vessel-protocol.js";

/** The vessel's own thread failed: its script never loaded, or threw. */
export const WORKER_FAILED = "vessel-worker-failed";

/** An ask as the page hears it: public words alone. The page opens the ceremony document for it and takes no answer. */
export interface VesselAsk { readonly askId: string; readonly kind: CeremonyAskKind; readonly act: string; readonly words: string; readonly face: string | null }

/** The worker's side the page reads: a message road, and the platform's own termination. */
export interface VesselWorkerLike {
  postMessage(msg: PageToVessel, transfer?: Transferable[]): void;
  addEventListener(type: "message", listener: (e: MessageEvent) => void): void;
  addEventListener(type: "error", listener: (e: Event) => void): void;
  terminate(): void;
}

/** A follower tab's road to the owner's vessel worker over the port the broker handed it. */
export function vesselWorkerOfPort(port: MessagePort): VesselWorkerLike {
  return {
    postMessage: (msg, transfer = []) => port.postMessage(msg, transfer),
    addEventListener: ((type: "message" | "error", listener: EventListener) => {
      if (type === "message") { port.addEventListener("message", listener); port.start(); }
      else port.addEventListener("messageerror", listener);
    }) as VesselWorkerLike["addEventListener"],
    terminate: () => port.close(),
  };
}

/** A refusal the vessel named, carried back across the port. */
export class VesselRefused extends Error {
  readonly refusal: string | undefined;
  constructor(error: VesselError) {
    super(error.message);
    this.name = error.name;
    this.refusal = error.refusal;
  }
}

export interface VesselPortHandlers {
  onPhase?(phase: string): void;
  /** The vessel's wait board as it stands: each wait a person may end with `vessel end <wait>` at the console door. */
  onWaits?(waits: readonly StandingWait[]): void;
  /** The person picked the daemon from the console's list: the page shows its pages, never the console's panes. */
  onHome?(): void;
  onPortMessage?(binding: string, islandKey: string, msg: unknown): void;
  onStatus?(status: VesselStatus): void;
  /** The vessel asks the person: the page opens the ceremony document, and the answer travels ceremony to vessel, never here. */
  onAsk?(ask: VesselAsk): void;
  /** The ask closed (answered, declined or refused): the page takes its notice down. */
  onAskSettled?(askId: string): void;
  onEnded?(why: string, stage: "custody" | "open", refusal?: string): void;
  /** The vessel opened this tab's session: its owner epoch and minted id (an earlier greeting it refused reads `refused`). */
  onGreeting?(greeting: VesselGreeting): void;
}

/** The session the vessel opened for this tab. The page trusts no earlier greeting: a respawned vessel mints afresh. */
export interface VesselGreeting { readonly ownerEpoch: string; readonly sessionId: string; readonly lifetimeLock: string; readonly refused?: string }

/** The Web Locks the page holds its session's lifetime lock on (`navigator.locks`). */
export interface PageLocks { request(name: string, callback: () => Promise<unknown>): Promise<unknown> }
/**
 * THE TAB'S OWN FACE SELECTION: the PersonaGroup this tab's session wears, kept in the tab's own `sessionStorage`, so a reload
 * wears it again and another tab selects its own. A public name; the face's own unlock admits the session.
 */
const TAB_FACE_KEY = "lares:tab-face";
const tabFace = (): string | null => { try { return sessionStorage.getItem(TAB_FACE_KEY); } catch { return null; } };
export const selectTabFace = (face: string): void => { try { sessionStorage.setItem(TAB_FACE_KEY, face); } catch { /* a tab that withholds storage names no face, and wears the store's one face */ } };
/** Drop the tab's face selection, so the next load's hello names none. The person's own press alone calls it. */
export const forgetTabFace = (): void => { try { sessionStorage.removeItem(TAB_FACE_KEY); } catch { /* a tab that withholds storage keeps no face to drop */ } };
/** THE VESSEL NAMES A FACE TO WEAR (`status.wearNext`): where the tab keeps another, the tab selects it and reloads. */
export function turnTabFace(status: VesselStatus, reload: () => void): void {
  if (!status.wearNext || status.wearNext === tabFace()) return;
  selectTabFace(status.wearNext);
  reload();
}

const ambientPageLocks = (): PageLocks | null => {
  const locks = (globalThis as { navigator?: { locks?: LockManager } }).navigator?.locks;
  return locks ? { request: (name, callback) => locks.request(name, callback) } : null;
};

export function standVesselPort(worker: VesselWorkerLike, handlers: VesselPortHandlers, opts: { readonly locks?: PageLocks | null } = {}) {
  const mints = new Map<string, (port: MessagePort | null) => void>();
  const calls = new Map<string, { resolve(v: unknown): void; reject(e: unknown): void }>();
  let connection: BrowserConnectionSnapshot | null = null;
  let greeting: VesselGreeting | null = null;
  /** The face this session wears and the joins that wait in this browser, as the vessel last said each. */
  let face: string | null = null, joins: readonly WaitingFleetJoin[] = [];
  /** The vessel named another face for this tab to wear: the session's own face reads after that and selects nothing. */
  let turning = false;
  const wantsAwaitingGreeting: Array<() => void> = [];
  let endLife: (() => void) | null = null;
  const locks = opts.locks === undefined ? ambientPageLocks() : opts.locks;
  const connectionListeners = new Set<BrowserConnectionListener>();
  const post = (msg: PageToVessel, transfer: Transferable[] = []): void => worker.postMessage(msg, transfer);
  const call = <T>(make: (callId: string) => PageToVessel, transfer: Transferable[] = []): Promise<T> => new Promise<T>((resolve, reject) => {
    const callId = crypto.randomUUID();
    calls.set(callId, { resolve: resolve as (v: unknown) => void, reject });
    post(make(callId), transfer);
  });

  // A CALL STILL OPEN WHEN ITS VESSEL GOES may have run, and asked twice it could write twice: it refuses by name, and no later vessel hears it.
  const openCalls = new Set<string>();
  let gone = false;
  const movedAnswer = (detail: string): GlassCallAnswer => ({ status: "refused", reason: "vessel-moved", detail });
  const go = (): void => {
    gone = true;
    for (const callId of [...openCalls]) {
      const open = calls.get(callId);
      calls.delete(callId);
      open?.resolve(movedAnswer("the vessel that heard this call left before it answered. It may have run: look before you press again"));
    }
  };

  worker.addEventListener("message", (e: MessageEvent) => {
    const msg = e.data as VesselToPage;
    switch (msg.t) {
      case "port:minted": {
        const resolve = mints.get(msg.wantId);
        mints.delete(msg.wantId);
        resolve?.(msg.port ?? null);
        return;
      }
      case "greeting": {
        // A VESSEL FROM ANOTHER BUILD (its greeting names another message table, or none): the page keeps no session with it,
        // arms no lock and lets the road go; the refusal's words carry the cure.
        const skew = protocolSkew(msg.protocol);
        if (skew) { handlers.onEnded?.(skew.why, "open", skew.refusal); worker.terminate(); return; }
        greeting = { ownerEpoch: msg.ownerEpoch, sessionId: msg.sessionId, lifetimeLock: msg.lifetimeLock, ...(msg.refused ? { refused: msg.refused } : {}) };
        handlers.onGreeting?.(greeting);
        for (const want of wantsAwaitingGreeting.splice(0)) want();
        // THE TAB HOLDS ITS SESSION'S LIFETIME LOCK FOR ITS LIFE: once held, the vessel queues on it, and the platform hands it
        // over when this page's context goes, with or without a close.
        const sessionId = msg.sessionId;
        if (locks) void locks.request(msg.lifetimeLock, () => new Promise<void>((resolve) => { endLife = resolve; post({ t: "session:armed", sessionId }); })).catch(() => undefined);
        return;
      }
      case "ping": post({ t: "pong", n: msg.n }); return;
      case "phase": handlers.onPhase?.(msg.phase); return;
      case "waits": handlers.onWaits?.(msg.waits); return;
      case "home": handlers.onHome?.(); return;
      case "coherence": return;
      case "port-msg": handlers.onPortMessage?.(msg.binding, msg.islandKey, msg.msg); return;
      case "port:refused":
        // A placement the vessel refused reads as the transport's own refusal would have.
        handlers.onPortMessage?.(msg.binding, "", { type: "transport:refused", reason: msg.reason, opening: msg.opening, binding: msg.binding, ...(msg.portId ? { portId: msg.portId } : {}) });
        return;
      case "ask": handlers.onAsk?.({ askId: msg.askId, kind: msg.kind, act: msg.act, words: msg.words, face: msg.face }); return;
      case "ask:settled": handlers.onAskSettled?.(msg.askId); return;
      case "status":
        if (msg.status.wearNext && msg.status.wearNext !== tabFace()) turning = true;
        if (msg.status.face && !turning) selectTabFace(msg.status.face);
        if (msg.status.face) face = msg.status.face;
        if (msg.status.joins) joins = msg.status.joins;
        if (msg.status.connection) { connection = msg.status.connection; for (const l of connectionListeners) l(connection); }
        handlers.onStatus?.(msg.status);
        return;
      case "reply": {
        const pending = calls.get(msg.callId);
        calls.delete(msg.callId);
        if (!pending) return;
        if (msg.ok) pending.resolve(msg.value); else pending.reject(new VesselRefused(msg.error));
        return;
      }
      case "ended": go(); handlers.onEnded?.(msg.why, msg.stage, msg.refusal); return;
    }
  });
  worker.addEventListener("error", (e: Event) => handlers.onEnded?.(`the vessel worker failed: ${(e as ErrorEvent).message ?? "error"}`, "open", WORKER_FAILED));

  return {
    mintPort(wantId: string, tabSession: string): Promise<MessagePort | null> {
      // A want that reaches a vessel not yet greeting this page would meet no session: it waits for the greeting, then crosses.
      return new Promise((resolve) => {
        mints.set(wantId, resolve);
        const want = (): void => post({ t: "port:want", wantId, tabSession });
        if (greeting) want(); else wantsAwaitingGreeting.push(want);
      });
    },
    /** Open this tab's session; `resume` names an earlier greeting, which a respawned vessel refuses by name. */
    hello(boot: VesselBoot, resume?: { readonly ownerEpoch: string; readonly sessionId: string }): void {
      const face = tabFace();
      // THE TAB'S ONE NAME (`page/tab-name.ts`): a reload sends it, a duplicate of a living tab sends its own.
      const send = (tabSession: string): void => post({ t: "hello", protocol: VESSEL_PROTOCOL, tabSession, boot, ...(face ? { face } : {}), ...(resume ? { resume } : {}) });
      const name = helloTabName();
      if (typeof name === "string") send(name); else void name.then(send);
    },
    /** The session the vessel greeted this tab with, or null before its greeting. */
    greeting: (): VesselGreeting | null => greeting,
    /** What a join asks of the session: the face it wears, and every join that waits in this browser. */
    session: (): { readonly face: string | null; readonly joins: readonly WaitingFleetJoin[] } => ({ face, joins }),
    pageLife(life: PageLife): void { post({ t: "page:life", life }); },
    /** One end of a ceremony's channel, transferred to the vessel unread; the page keeps neither end. */
    ceremonyPort(askId: string, port: MessagePort): void { post({ t: "ceremony:port", askId, port }, [port]); },
    /** The page could not open the ceremony for this ask: the vessel's ask rejects with the name. */
    ceremonyRefused(askId: string, refusal: string): void { post({ t: "ceremony:refused", askId, refusal }); },
    reconnect(): void { post({ t: "relay-connect" }); },
    /** A page's port road: a placement crosses at once, and a refusal returns as the binding's own message. */
    ports: {
      place(surface: string, binding: string, msg: unknown) { post({ t: "port:place", surface, binding, msg }); return { ok: true as const }; },
      close(binding: string) { post({ t: "port:close", binding }); },
    } satisfies PortTransportDoors,
    /** Stand this tab's own wiki on the page: the vessel takes one end of its island's channel. */
    standWiki: (surface: string, port: MessagePort) => call<void>((callId) => ({ t: "wiki:stand", callId, surface, port }), [port]),
    /** Run one call as this tab's face, wherever its words lead. */
    callWiki: async (surface: string, subject: string, args: Readonly<Record<string, unknown>>): Promise<GlassCallAnswer> => {
      if (gone) return movedAnswer("no vessel stands for this page now. Nothing ran: press again once one stands");
      let mine = "";
      try { return await call<GlassCallAnswer>((callId) => { openCalls.add(mine = callId); return { t: "wiki:call", callId, surface, subject, args }; }); }
      finally { openCalls.delete(mine); }
    },
    openWiki: (surface: string) => call<string | null>((callId) => ({ t: "open-wiki", callId, surface })),
    readAddress: (address: string) => call<AddressRead>((callId) => ({ t: "read:address", callId, address })),
    readFloor: (baseUrl: string) => call<HearthFloorRead>((callId) => ({ t: "read:floor", callId, baseUrl })),
    joinOffer: (text: string, name?: string) => call<JoinOfferReply>((callId) => ({ t: "join:offer", callId, text, ...(name !== undefined ? { name } : {}) })),
    joinAnswer: (text: string) => call<JoinAnswerReply>((callId) => ({ t: "join:answer", callId, text })),
    returnFace: (file: Uint8Array, name?: string) => call<JoinAnswerReply>((callId) => ({ t: "face:return", callId, file, ...(name !== undefined ? { name } : {}) })),
    joinAbandon: (face: string) => call<JoinAbandonReply>((callId) => ({ t: "join:abandon", callId, face })),
    backUpFace: async (personaGroup: string) => { const { file, people } = await call<FaceBackupReply>((callId) => ({ t: "face:backup", callId, personaGroup })); return { file, people }; },
    faceDevices: (personaGroup: string) => call<FaceDevicesReply>((callId) => ({ t: "face:devices", callId, personaGroup })),
    nameDevice: (personaGroup: string, device: string, name: string) => call<FaceDevicesReply>((callId) => ({ t: "face:name-device", callId, personaGroup, device, name })),
    endDevice: (personaGroup: string, device: string) => call<FaceDevicesReply>((callId) => ({ t: "face:end-device", callId, personaGroup, device })),
    // ── leaf-fleet (Leaf-Wright): the root holder's three verbs (`fleet/fleet-root-door` `FleetRootPort`) ──
    fleetRoot: {
      faces: async () => (await call<FleetRootFacesReply>((callId) => ({ t: "fleet-root:faces", callId }))).faces,
      offer: async (personaGroup: string) => (await call<FleetRootFileReply>((callId) => ({ t: "fleet-root:offer", callId, personaGroup }))).text,
      answer: async (personaGroup: string, text: string) => (await call<FleetRootFileReply>((callId) => ({ t: "fleet-root:answer", callId, personaGroup, text }))).text,
      /** The grant waits on the face's intent door; `signal` is the person's end, which asks the vessel to stop that wait by name. */
      seat: async (text: string, signal?: AbortSignal) => {
        let seatCall = "";
        const answered = call<FleetRootFileReply>((callId) => { seatCall = callId; return { t: "fleet-root:seat", callId, text }; });
        const end = (): void => post({ t: "fleet-root:seat-end", callId: seatCall });
        if (signal?.aborted) end(); else signal?.addEventListener("abort", end, { once: true });
        try { return (await answered).text; } finally { signal?.removeEventListener("abort", end); }
      },
    },
    fleetSeat: {
      faces: async () => (await call<FleetRootFacesReply>((callId) => ({ t: "fleet-seat:faces", callId }))).faces,
      request: async (personaGroup: string) => (await call<FleetRootFileReply>((callId) => ({ t: "fleet-seat:request", callId, personaGroup }))).text,
      land: async (text: string) => (await call<FleetSeatLandReply>((callId) => ({ t: "fleet-seat:land", callId, text }))).face,
      workingLayer: async () => { const { slug, bagId, documentUrl } = await call<WorkingLayerReadingReply>((callId) => ({ t: "fleet-seat:working-layer", callId })); return { slug, bagId, documentUrl }; },
    },
    // ── /leaf-fleet ──
    /** The console door's road: one held verb's argv path to the vessel's own table; a refusal rejects by name (`VesselRefused`). */
    verb: (argv: readonly string[], readFace: string) => call<unknown>((callId) => ({ t: "verb", callId, argv: [...argv], readFace })),
    /** A harness-only door (the walk build): the vessel says `ended` to this page by its own post. */
    walkEnd(why: string): void { post({ t: "walk:end", why }); },
    /** A harness-only door (the walk build): one ward act over `bytes`, its passphrase asked through the ceremony. */
    walkWardAct: (bytes: Uint8Array) => call<{ key: string; signature: string }>((callId) => ({ t: "walk:ward", callId, bytes })),
    /** The crossing as the vessel last reported it. */
    connectionState: {
      getSnapshot(): BrowserConnectionSnapshot { return connection ?? { status: "local" }; },
      subscribe(listener: BrowserConnectionListener): () => void { connectionListeners.add(listener); return () => { connectionListeners.delete(listener); }; },
    },
    terminate(): void { go(); endLife?.(); endLife = null; worker.terminate(); },
  };
}

export type VesselPort = ReturnType<typeof standVesselPort>;
