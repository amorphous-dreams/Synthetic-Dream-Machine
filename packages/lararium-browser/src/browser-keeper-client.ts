/**
 * browser-keeper-client — THE VESSEL WORKER'S SIDE of the browser keeper: it dials the keeper worker over the port the page
 * handed it and seats it for its store (`keeper-seat.ts`), so the custody doors on this thread hold no key.
 *
 * ── TWO DOORS OVER ONE PORT ──────────────────────────────────────────────────────────────────────
 * The page hands this worker one end of a fresh `MessageChannel` and the keeper the other (`browser-keeper-host.ts`): the ACT
 * DOOR. The first message names the store and this vessel's life (`open`); then each act rides as `act{id, name, args}` and its
 * answer as `done{id, ok, v | err, mirror}`, and the keeper pushes its mirror (`mirror`) whenever its place or a face key
 * moves. Each SESSION rides a channel of its own, which this side mints and hands the keeper over the act door (`dial`): the
 * keeper's one session server (`@lararium/mesh/keeper-serve`) reads its hello and serves it under the lit-set law, across the
 * same codec a node's pūlama speaks (`keeperPortChannel`).
 *
 * ── THE SESSION FOLLOWS THE KEEPER ───────────────────────────────────────────────────────────────
 * A hello the keeper holds pending (its place rests locked) seats no session: the record doors then run on this thread, which
 * holds no key. The held hello passes once the keeper unlocks, and its session frame seats the session. A face the keeper names
 * anew (an act moved its face index) stands outside the lit set an older session carries, so the next record door dials afresh;
 * a session whose channel drops dials afresh the same way. The keeper's keys never cross: a record's plaintext crosses as its
 * reading, as on node.
 *
 * ── ROUTES REST AT THE KEEPER ───────────────────────────────────────────────────────────────────
 * A ceremony's port crosses the act door (`route`): the keeper reads the person's answer and keeps the decoded route under a
 * ticket. This side holds the ticket object; when no reference to it stays, the keeper drops the route (`drop`), as the route
 * object itself would have left this thread's heap. A newer vessel's open drops every ticket an older one held.
 *
 * ── THE LIFE ─────────────────────────────────────────────────────────────────────────────────────
 * This vessel worker's life: 32 lower hex, minted where it stands its house. A restarted vessel worker mints another and the
 * keeper names that one as holding the store, so a close waiting on the ended life clears.
 * Meme: lar:///ha.ka.ba/lararium/browser/browser-custody
 */
import { KEEPER_PROTOCOL, PulamaRefused, keeperPortChannel, unpackRefusal, type KeeperChannel, type KeeperFrame, type KeeperPort, type PackedRefusal, type RefusalTable } from "@lararium/mesh/keeper-wire";
import { keeperActs } from "@lararium/mesh/keeper-acts";
import { WardRefused } from "@lararium/mesh/ward-slots";
import { BrowserCustodyRefused, BrowserWardRefused, tellPlaceStanding, type BrowserCustodyRefusalReading } from "./browser-custody.js";
import { FaceCustodyRefused, tellFaceSeats, type FaceCustodyRefusalReading } from "./browser-face-custody.js";
import { seatKeeper, type KeeperMirror, type KeeperRoute, type KeeperSeat, type KeeperSessionDoor } from "./keeper-seat.js";

/** The act door's port: a `MessagePort` end, on a worker thread. */
export interface KeeperActPort {
  postMessage(message: unknown, transfer?: Transferable[]): void;
  addEventListener(type: "message", listener: (event: MessageEvent) => void): void;
  start?(): void;
  close(): void;
}

/** What the act door carries, keeper → vessel. */
export type KeeperToVessel =
  | { readonly t: "done"; readonly id: number; readonly ok: true; readonly v: unknown; readonly mirror: KeeperMirrorWire }
  | { readonly t: "done"; readonly id: number; readonly ok: false; readonly err: ActRefusal; readonly mirror: KeeperMirrorWire }
  | { readonly t: "mirror"; readonly mirror: KeeperMirrorWire }
  /** The keeper could not open the store: its one answer to this door's open. */
  | { readonly t: "unopened"; readonly err: ActRefusal };
/** What the act door carries, vessel → keeper. */
export type VesselToKeeper =
  | { readonly t: "open"; readonly idbName: string; readonly life: string }
  | { readonly t: "act"; readonly id: number; readonly name: string; readonly args: readonly unknown[] }
  | { readonly t: "dial" }
  | { readonly t: "route"; readonly id: number; readonly ask: unknown }
  | { readonly t: "drop"; readonly ticket: string };

/** The mirror as it crosses: the face index's write count rides beside it, so a session older than the index dials afresh. */
export interface KeeperMirrorWire extends KeeperMirror { readonly index: number }

/** An act's refusal as it crosses: its class, its message, and each field its class carries. */
export interface ActRefusal { readonly name: string; readonly message: string; readonly reading?: string; readonly record?: string; readonly attemptsLeft?: number }

export const EMPTY_MIRROR: KeeperMirrorWire = { place: false, slot: null, faces: [], index: 0 };

/** A refusal raised by the class it named, carrying its own message, so a caller's `instanceof` and `.reading` read true. */
export function actRefusalError(idbName: string, e: ActRefusal): Error {
  const made = e.name === "BrowserCustodyRefused" ? new BrowserCustodyRefused((e.reading ?? "record-unopened") as BrowserCustodyRefusalReading, idbName, e.record)
    : e.name === "FaceCustodyRefused" ? new FaceCustodyRefused((e.reading ?? "face-locked") as FaceCustodyRefusalReading, e.record)
    : e.name === "BrowserWardRefused" ? new BrowserWardRefused(e.reading ?? "ward-refused", e.message, e.attemptsLeft)
    : e.name === "WardRefused" ? new WardRefused(e.reading ?? "ward-refused", e.message, e.attemptsLeft)
    : e.name === "PulamaRefused" ? new PulamaRefused(e.reading ?? "refused")
    : Object.assign(new Error(e.message), { name: e.name, ...(e.reading !== undefined ? { reading: e.reading } : {}) });
  made.message = e.message;
  return made;
}

/** The refusal classes a session's answers raise on this vessel kind (`unpackRefusal`). */
function sessionRefusals(idbName: string): RefusalTable {
  const of = (p: Partial<PackedRefusal>): ActRefusal => ({ name: p.name ?? "Error", message: p.message ?? "", ...(p.reading ? { reading: p.reading } : {}), ...(p.file ? { record: p.file } : {}) });
  return {
    BrowserCustodyRefused: (p) => actRefusalError(idbName, of(p)),
    FaceCustodyRefused: (p) => actRefusalError(idbName, of(p)),
    BrowserWardRefused: (p) => actRefusalError(idbName, of(p)),
  };
}

/** Mint a vessel life: 32 lower hex. */
export function mintVesselLife(): string {
  return [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

type SessionState =
  | { readonly kind: "dialing"; readonly ready: Promise<void> }
  | { readonly kind: "live"; readonly door: KeeperSessionDoor; readonly index: number; readonly channel: KeeperChannel }
  | { readonly kind: "pending"; readonly channel: KeeperChannel; readonly index: number; readonly moved: Promise<void> }
  | { readonly kind: "none" };

export interface BrowserKeeperClient extends KeeperSeat {
  /** This vessel's life, as its hellos name it. */
  readonly life: string;
  /** Settles once the keeper answered this door's open with its first mirror (the face last worn rides it, `KeeperMirror.worn`);
   *  rejects with the keeper's reason where the store did not open. */
  readonly opened: Promise<void>;
  /** Leave the keeper: the session closes, the seat leaves, and the custody doors on this thread run on their own (keyless). */
  dispose(): void;
}

/** Dial the keeper over the act door `port` for store `idbName`, and seat it. */
export function dialBrowserKeeper(a: { readonly idbName: string; readonly port: KeeperActPort; readonly life?: string }): BrowserKeeperClient {
  const { idbName, port } = a;
  const life = a.life ?? mintVesselLife();
  let mirror: KeeperMirrorWire = EMPTY_MIRROR;
  let state: SessionState = { kind: "none" };
  let refusal: string | null = null;
  let disposed = false;
  let nextAct = 1;
  const acts = new Map<number, { resolve(v: unknown): void; reject(e: unknown): void }>();
  const table = sessionRefusals(idbName);
  const floorListeners = new Set<() => void>();
  const setMirror = (next: KeeperMirrorWire): void => {
    const before = mirror;
    mirror = next;
    tellPlaceStanding(idbName, before, next);
    tellFaceSeats(idbName, before, next);
    if (JSON.stringify(before.floors ?? null) !== JSON.stringify(next.floors ?? null)) for (const listener of [...floorListeners]) listener();
  };
  const post = (msg: VesselToKeeper, transfer: Transferable[] = []): void => port.postMessage(msg, transfer);

  let answered!: () => void, shut!: (why: Error) => void, unopened: Error | null = null;
  const opened = new Promise<void>((resolve, reject) => { answered = resolve; shut = reject; });
  opened.catch(() => {});   // whoever waits hears it; a door nobody waits on raises nothing
  port.addEventListener("message", (event: MessageEvent) => {
    const msg = event.data as KeeperToVessel | null;
    if (!msg || typeof msg !== "object") return;
    if (msg.t === "mirror") { setMirror(msg.mirror); answered(); return; }
    if (msg.t === "unopened") {
      // No act behind this open can land, so each one waiting, and each one after, answers the same reason.
      unopened = actRefusalError(idbName, msg.err);
      for (const held of acts.values()) held.reject(unopened);
      acts.clear();
      shut(unopened);
      return;
    }
    if (msg.t !== "done") return;
    const held = acts.get(msg.id);
    if (!held) return;
    acts.delete(msg.id);
    setMirror(msg.mirror);
    if (msg.ok) held.resolve(msg.v); else held.reject(actRefusalError(idbName, msg.err));
  });
  port.start?.();
  post({ t: "open", idbName, life });

  /** One session: a fresh channel handed over the act door, its hello, and the first frame the keeper answers. */
  const dial = (): Promise<void> => {
    const { port1, port2 } = new MessageChannel();
    post({ t: "dial" }, [port2]);
    const channel = keeperPortChannel(port1 as unknown as KeeperPort);
    const index = mirror.index;
    let nextReq = 1;
    const reqs = new Map<number, { resolve(v: unknown): void; reject(e: unknown): void }>();
    const door: KeeperSessionDoor = {
      ask: (op, args) => new Promise((resolve, reject) => {
        if (state.kind !== "live" || state.channel !== channel) { reject(new PulamaRefused("pulama-session-dropped", "the keeper's session dropped before this operation")); return; }
        const id = nextReq++;
        reqs.set(id, { resolve, reject });
        channel.send({ t: "req", id, op, a: args });
      }),
    };
    let first!: () => void;
    const ready = new Promise<void>((resolve) => { first = resolve; });
    // A HELD HELLO MOVES once the keeper answers it (the unlock passed it, or it refused, or the channel closed).
    let moved!: () => void;
    const movedOnce = new Promise<void>((resolve) => { moved = resolve; });
    state = { kind: "dialing", ready };
    refusal = null;
    channel.onFrame((f: KeeperFrame) => {
      if (f.t === "session") { state = { kind: "live", door, index, channel }; first(); moved(); return; }
      if (f.t === "pending") { state = { kind: "pending", channel, index, moved: movedOnce }; first(); return; }
      if (f.t === "refused") { refusal = [f["reading"], f["why"]].filter(Boolean).join(": "); state = { kind: "none" }; first(); moved(); return; }
      if (f.t === "closing" && typeof f["custodyId"] === "string" && (f["opening"] === null || typeof f["opening"] === "string")) { void closeFace(channel, door, f["custodyId"], f["opening"]); return; }
      if (f.t === "res") {
        const held = reqs.get(f["id"] as number);
        if (!held) return;
        reqs.delete(f["id"] as number);
        if (f["ok"] === true) held.resolve(f["v"]); else held.reject(unpackRefusal(f["err"], table));
      }
    });
    channel.onClose(() => {
      for (const held of reqs.values()) held.reject(new PulamaRefused("pulama-session-dropped", "the keeper's session dropped before it answered"));
      reqs.clear();
      if ((state.kind === "live" || state.kind === "pending") && state.channel === channel) { state = { kind: "none" }; }
      first();
      moved();
    });
    channel.send({ t: "hello", protocol: KEEPER_PROTOCOL, offer: {}, life: { id: life } });
    return ready;
  };

  /** The keeper named a lit face closing on `channel`: every listener stops serving it, then this session answers `face.closed`
   *  with the opening the keeper named, unless that session dropped meanwhile (the keeper then reads the drop). */
  const closingListeners = new Set<(custodyId: string) => Promise<void> | void>();
  const closeFace = async (channel: KeeperChannel, door: KeeperSessionDoor, custodyId: string, opening: string | null): Promise<void> => {
    await Promise.allSettled([...closingListeners].map(async (l) => { await l(custodyId); }));
    if (state.kind !== "live" || state.channel !== channel) return;
    try { await door.ask("face.closed", { custodyId, opening }); }
    catch (e) { console.warn(`[keeper-client] the keeper refused face.closed: ${e instanceof Error ? e.message : String(e)}`); }
  };

  const session = async (): Promise<KeeperSessionDoor | null> => {
    for (;;) {
      if (disposed) return null;
      const s = state;
      if (s.kind === "dialing") { await s.ready; continue; }
      // A SESSION OLDER THAN THE FACE INDEX carries a lit set that misses the face an act just named: dial afresh.
      if ((s.kind === "live" || s.kind === "pending") && s.index !== mirror.index) { state = { kind: "none" }; s.channel.close(); continue; }
      if (s.kind === "live") return s.door;
      // THE MIRROR READS THE PLACE OPEN while the hello still stands held: the keeper's answer is on its way, so wait for it.
      if (s.kind === "pending") { if (!mirror.place) return null; await s.moved; continue; }
      await dial();
      const after = state as SessionState;
      if (after.kind === "none") return null;
    }
  };

  const signing = keeperActs(async (op, args) => {
    const door = await session();
    if (door === null) throw new PulamaRefused("keeper-dark", "no session of this store's keeper stands, so no lit face signs here");
    return door.ask(op, args);
  });

  const act = <T>(name: string, args: readonly unknown[]): Promise<T> => new Promise<T>((resolve, reject) => {
    if (disposed) { reject(new PulamaRefused("pulama-keeper-left", "this vessel left its keeper")); return; }
    if (unopened) { reject(unopened); return; }
    const id = nextAct++;
    acts.set(id, { resolve: resolve as (v: unknown) => void, reject });
    post({ t: "act", id, name, args });
  });

  // A TICKET THIS THREAD CANNOT REACH drops its route at the keeper.
  const tickets = new FinalizationRegistry<string>((ticket) => { if (!disposed) post({ t: "drop", ticket }); });
  const route = (ask: unknown, ceremony: MessagePort): Promise<KeeperRoute | null> => new Promise<KeeperRoute | null>((resolve, reject) => {
    if (disposed) { ceremony.close(); reject(new PulamaRefused("pulama-keeper-left", "this vessel left its keeper")); return; }
    if (unopened) { ceremony.close(); reject(unopened); return; }
    const id = nextAct++;
    acts.set(id, {
      resolve: (v) => {
        if (v === null) { resolve(null); return; }
        const held = v as KeeperRoute;
        const ticket: KeeperRoute = { kind: held.kind, store: idbName, ticket: held.ticket };
        tickets.register(ticket, held.ticket);
        resolve(ticket);
      },
      reject,
    });
    post({ t: "route", id, ask }, [ceremony]);
  });

  const client: BrowserKeeperClient = {
    life,
    opened,
    session,
    faceActs: (group) => signing.of(group),
    awaited: () => signing.awaited(),
    refusal: () => refusal,
    act,
    actNow: (name, args, next) => {
      setMirror({ ...(mirror.floors ? { floors: mirror.floors } : {}), ...next(mirror), index: mirror.index });
      void act(name, args).catch((e: unknown) => console.warn(`[keeper-client] the keeper refused ${name}:`, e instanceof Error ? e.message : e));
    },
    mirror: () => mirror,
    route,
    onClosing: (listener) => { closingListeners.add(listener); return () => { closingListeners.delete(listener); }; },
    onFloors: (listener) => { floorListeners.add(listener); return () => { floorListeners.delete(listener); }; },
    dispose: () => {
      if (disposed) return;
      disposed = true;
      unseat();
      const s = state;
      state = { kind: "none" };
      if (s.kind === "live" || s.kind === "pending") s.channel.close();
      for (const held of acts.values()) held.reject(new PulamaRefused("pulama-keeper-left", "this vessel left its keeper"));
      acts.clear();
      closingListeners.clear();
      floorListeners.clear();
      setMirror(EMPTY_MIRROR);
      answered();
      try { port.close(); } catch { /* already closed */ }
    },
  };
  const unseat = seatKeeper(idbName, client);
  return client;
}
