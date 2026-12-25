/**
 * iris — the messenger core: the pure frame machine that carries a client's MCP messages across its child's sleep.
 *
 * The capability: a seat that keeps breathing while the surface behind it restarts. The client speaks to the seat for its
 * session's whole life; the surface runs as a child the seat asks its binding to spawn again each time it falls. The core
 * runs as a pure frame machine behind two ports: client frames in, child frames in and child-state events in; frames out, plus
 * `spawn`, `kill` and `exit` intents. It names no host, opens no stream and reads no clock, so one core serves every vessel.
 *
 *   it never exits on a child's death      only the client's close ends it
 *   it answers from its cache              the child's handshake answer and its whole tool list, while no child stands
 *   it replays the handshake itself        each child reads discovery, or initialize followed by initialized
 *   a call after a child fell              answers the tool error `hearth-sleeps` at once; nothing waits in the seat
 *   a call while the first child rises     waits for that child, and its fall answers `hearth-sleeps`
 *   a call in flight at the death          answers the tool error `outcome-unknown: re-read before re-trying`; never sent again
 *   a new tool list                        draws one `notifications/tools/list_changed`; a mere respawn draws none
 *   it logs no payload and holds no key    a log names an event from `IrisLogEvent` and two counts, nothing of any frame
 *
 * IDEMPOTENT BY INTENT. The seat sends a client's request to one child, once. The handshake it replays reads as a pure
 * function of the client's `initialize` params, and the tool-list notice fires on a hash change alone.
 *
 * TWO ID SPACES. The seat issues its own ids toward the child (its handshake rides there beside the client's requests), and
 * its own ids toward the client for a request the child sends, so neither side's ids cross a respawn.
 *
 * RESPAWN PACING BELONGS TO THE BINDING. The core holds no clock: it emits `spawn` each time no child stands and the seat
 * stays open, and `standing` each time a child completes its handshake. A binding owns the timer between a `spawn` intent and
 * the spawn it performs, and reads `standing` as the sign to start its pacing over.
 *
 * THE SHELF. A seat starts with the greeting and tool list an earlier child gave (`IrisShelf`), so a new session reads both at
 * once, house standing or dark (rulings/the-doors-answer-at-once). Each child that answers otherwise draws one `shelf` effect
 * for the binding to keep, and a moved list draws the one `list_changed`.
 *
 * WITH NO CHILD AND NO CACHE the seat still answers: `initialize` reads a plain answer naming the seat itself, and the tool
 * list answers an error. The first real list then draws one `list_changed`. A request the seat cannot answer yet (an
 * `initialize`, `server/discover`, or `tools/list` with nothing shelved, and any `tools/call`) that arrives while the FIRST
 * spawn has neither stood nor fallen waits for that child; the child's fall ends the wait with the plain answers.
 */
import { MODERN_VERSION, VERSION_KEY, SUBSCRIPTION_KEY, subscriptionTable, modernMeta, cacheResult, completeResult, discoveryResult, legacyAnswer, legacyParams } from "./iris-frames.js";
import { canonicalJsonBytes, sha256HexBytesSync } from "./crypto.js";

/** One JSON-RPC message, already parsed: the binding owns the framing. */
export type IrisFrame = Record<string, unknown>;

export type IrisEvent =
  | { readonly type: "start" }
  | { readonly type: "client-frame"; readonly frame: unknown }
  | { readonly type: "client-closed" }
  /** The binding spawned a child and its streams stand open. */
  | { readonly type: "child-up" }
  | { readonly type: "child-frame"; readonly frame: unknown }
  /** The child fell, or a spawn failed: every frame it wrote has already arrived. */
  | { readonly type: "child-down" };

/** The whole vocabulary a log speaks. */
export type IrisLogEvent =
  | "start" | "child-up" | "child-standing" | "child-down" | "client-closed" | "frame-refused" | "answer-unowned"
  | "call-while-asleep" | "call-outcome-unknown" | "tools-changed" | "handshake-refused" | "vessel-locked" | "vessel-opened";

/** Where the seat stands: no child (`sleeps`), a child that takes calls (`standing`), or a child whose surface answers `vessel-locked` (`locked`). */
export type IrisState = "sleeps" | "standing" | "locked";

/** What a child last said of itself: the greeting on each road it spoke, and its whole tool list. */
export interface IrisShelf { readonly greeting: IrisFrame | null; readonly discovery: IrisFrame | null; readonly tools: readonly unknown[] }

/** Whether every tool in a list speaks for itself. A child standing over a sleeping house lists tools with no words. */
const worded = (tools: readonly unknown[]): boolean => tools.every((t) => object(t) && typeof t["description"] === "string" && t["description"] !== "");

/** A shelf read back from a store, or null where the bytes hold none, or hold tools with no words. */
export function readShelf(value: unknown): IrisShelf | null {
  if (!object(value) || !Array.isArray(value["tools"]) || value["tools"].length === 0 || !value["tools"].every((t) => object(t) && typeof t["name"] === "string") || !worded(value["tools"])) return null;
  const greeting = object(value["greeting"]) ? value["greeting"] : null, discovery = object(value["discovery"]) ? value["discovery"] : null;
  return greeting === null && discovery === null ? null : { greeting, discovery, tools: value["tools"] };
}

export type IrisEffect =
  | { readonly type: "to-client"; readonly frame: IrisFrame }
  | { readonly type: "to-child"; readonly frame: IrisFrame }
  /** A child stands wanted; the binding paces the spawn. */
  | { readonly type: "spawn" }
  | { readonly type: "kill" }
  /** A child said something the shelf does not hold; the binding keeps it for the next session. */
  | { readonly type: "shelf"; readonly shelf: IrisShelf }
  /** The child completed its handshake and takes calls. */
  | { readonly type: "standing" }
  /** The seat's state moved; a session reads `locked` as the sign to call the operator, `sleeps` as a sleep that mends itself. */
  | { readonly type: "state"; readonly state: IrisState }
  | { readonly type: "exit" }
  /** `generation` counts the children that came up; `pending` counts the client's requests in flight. */
  | { readonly type: "log"; readonly event: IrisLogEvent; readonly generation: number; readonly pending: number };

export interface Iris {
  step(event: IrisEvent): IrisEffect[];
  state(): IrisState;
  /** Whether the first child still rises, so a call waits on it. */
  rises(): boolean;
}

/** What a door says while the island behind it sleeps: `<island>-sleeps`, the island named as a person says it. */
export const sleepsWords = (island: string, named: string): string =>
  `${island}-sleeps: ${named} raises; your writes rest owed. Carry on with work that needs no read; the ewer hands you the standing message`;
export const HEARTH_SLEEPS = sleepsWords("hearth", "the house");
/** The name a surface leads a tool answer with while the vessel stays locked: `vessel-locked: run lares wear`. */
export const VESSEL_LOCKED = "vessel-locked";
export const OUTCOME_UNKNOWN = "outcome-unknown: re-read before re-trying";

const LIST_CHANGED = "notifications/tools/list_changed";
const IRIS_ERROR = -32000;

type Id = string | number;
type Owner =
  | { readonly kind: "client"; readonly id: Id; readonly method: string }
  | { readonly kind: "init" }
  | { readonly kind: "discover" }
  | { readonly kind: "subscription" }
  | { readonly kind: "list"; readonly acc: unknown[] };

const object = (x: unknown): x is IrisFrame => typeof x === "object" && x !== null && !Array.isArray(x);
const isId = (x: unknown): x is Id => typeof x === "string" || (typeof x === "number" && Number.isFinite(x));
const frameObjectModern = (params: unknown): boolean => object(params) && object(params["_meta"]) && params["_meta"][VERSION_KEY] === MODERN_VERSION;
const key = (id: Id): string => `${typeof id}:${String(id)}`;
const toolError = (id: Id, text: string, modern = false): IrisFrame => ({ jsonrpc: "2.0", id, result: { ...(modern ? { resultType: "complete" } : {}), content: [{ type: "text", text }], isError: true } });
/** Whether a child's answer to a call reads as the locked vessel's tool error. */
const lockedAnswer = (frame: IrisFrame): boolean => {
  const result = frame["result"];
  if (!object(result) || result["isError"] !== true || !Array.isArray(result["content"])) return false;
  const first: unknown = result["content"][0];
  return object(first) && typeof first["text"] === "string" && first["text"].startsWith(VESSEL_LOCKED);
};
const rpcError = (id: Id, message: string): IrisFrame => ({ jsonrpc: "2.0", id, error: { code: IRIS_ERROR, message } });

/** A tool list's hash, blind to the order the child lists in. */
export function toolListHash(tools: readonly unknown[]): string {
  return sha256HexBytesSync(canonicalJsonBytes(tools.map((t) => sha256HexBytesSync(canonicalJsonBytes(t))).sort()));
}

export function iris(shelf: IrisShelf | null = null): Iris {
  let closed = false, generation = 0, nextId = 0;
  let child: "none" | "up" | "standing" = "none";
  let handshaking = false;
  let state: IrisState = "sleeps";
  /** Whether any spawn has fallen: before the first fall, the first child may still stand. */
  let fell = false;
  /** The client's own `initialize` params, replayed to every child. */
  let clientInit: unknown | undefined;
  let clientHasInit = false, clientReady = false;
  let modern = false, childModern = false, legacyClient = false;
  let childSubscription: number | undefined;
  const subscriptions = subscriptionTable();
  let discoveryParams: unknown;
  let discoverResult: IrisFrame | null = shelf?.discovery ?? (shelf?.greeting ? discoveryResult({ capabilities: shelf.greeting["capabilities"] }) : null);
  let initResult: IrisFrame | null = shelf?.greeting ?? null;
  let listErrorSeen = false;
  let tools: { readonly list: readonly unknown[]; readonly hash: string } | null = shelf === null ? null : { list: shelf.tools, hash: toolListHash(shelf.tools) };
  /** The shelf as the store holds it, and the greeting each road's child gave (never one this seat derived). */
  let shelved = shelf === null ? "" : sha256HexBytesSync(canonicalJsonBytes(shelf));
  let greeted = false, greeting = shelf?.greeting ?? null, discovery = shelf?.discovery ?? null;
  const owners = new Map<number, Owner>();
  /** A client request's id -> the id it rides under toward the child. */
  const clientIds = new Map<string, number>();
  /** The seat's id toward the client -> the child's own id for a request it sent, and the reverse. */
  const childAsks = new Map<string, Id>(), askIds = new Map<string, string>();
  const initWaiters: Id[] = [], discoverWaiters: Id[] = [], listWaiters: Id[] = [];
  /** The client's requests that arrived while the first child rises, in order. */
  const callWaiters: IrisFrame[] = [];
  const rises = (): boolean => !fell && !closed && clientHasInit && child !== "standing";

  let out: IrisEffect[] = [];
  const pending = (): number => [...owners.values()].filter((o) => o.kind === "client").length;
  const log = (event: IrisLogEvent): void => { out.push({ type: "log", event, generation, pending: pending() }); };
  const move = (next: IrisState): void => {
    if (state === next) return;
    state = next;
    out.push({ type: "state", state });
    if (next === "locked") log("vessel-locked");
  };
  const client = (frame: IrisFrame): void => { out.push({ type: "to-client", frame }); };
  const send = (frame: IrisFrame): void => { out.push({ type: "to-child", frame }); };
  const ask = (owner: Owner, method: string, params?: unknown): number => {
    const id = nextId++;
    owners.set(id, owner);
    send({ jsonrpc: "2.0", id, method, ...(params === undefined ? {} : { params }) });
    return id;
  };

  /** The answer the client reads for `initialize`: the child's own, with the seat's vow to send `list_changed` added. */
  const initAnswer = (): IrisFrame => {
    // A shelved greeting names the protocol an earlier client asked for; this client reads its own until the child answers.
    const asked = object(clientInit) && typeof clientInit["protocolVersion"] === "string" ? { protocolVersion: clientInit["protocolVersion"] } : {};
    return legacyAnswer(initResult !== null && !greeted ? { ...initResult, ...asked } : initResult, clientInit);
  };
  const answerList = (id: Id): void => {
    tools ??= { list: [], hash: toolListHash([]) };
    client({ jsonrpc: "2.0", id, result: modern ? cacheResult({ tools: tools.list }) : { tools: tools.list } });
  };
  const handshake = (): void => {
    handshaking = true;
    if (modern) ask({ kind: "discover" }, "server/discover", discoveryParams);
    else ask({ kind: "init" }, "initialize", clientInit);
  };
  const listed = (given: readonly unknown[]): void => {
    // A wordless list never takes the place of one that speaks: the seat keeps what it holds until the child finds its words.
    const prior = tools, list = prior !== null && !worded(given) && worded(prior.list) ? prior.list : given, hash = toolListHash(list);
    tools = { list, hash };
    if (child === "up") { child = "standing"; handshaking = false; log("child-standing"); out.push({ type: "standing" }); move("standing"); }
    for (const id of listWaiters.splice(0)) answerList(id);
    const next: IrisShelf = { greeting, discovery, tools: list };
    const hashed = sha256HexBytesSync(canonicalJsonBytes(next));
    if (list.length > 0 && hashed !== shelved) { shelved = hashed; out.push({ type: "shelf", shelf: next }); }
    for (const frame of callWaiters.splice(0)) fromClient(frame);
    if ((prior !== null && prior.hash !== hash) || (prior === null && listErrorSeen)) {
      listErrorSeen = false;
      log("tools-changed");
      if (clientReady) {
        if (!modern) client({ jsonrpc: "2.0", method: LIST_CHANGED });
        else for (const sub of subscriptions.values()) if (sub.tools) client({ jsonrpc: "2.0", method: LIST_CHANGED, params: { _meta: { [SUBSCRIPTION_KEY]: sub.id } } });
      }
    }
  };

  function fromClient(frame: unknown): void {
    if (!object(frame)) { log("frame-refused"); return; }
    const method = frame["method"], id = frame["id"];
    if (typeof method !== "string") {
      // An answer to a request the child sent: it returns to that child alone.
      if (!isId(id)) { log("frame-refused"); return; }
      const childId = childAsks.get(key(id));
      if (childId === undefined || child === "none") { log("answer-unowned"); return; }
      childAsks.delete(key(id)); askIds.delete(key(childId));
      send({ ...frame, id: childId });
      return;
    }
    if (!isId(id)) {
      if (id !== undefined) { log("frame-refused"); return; }
      if (method === "notifications/initialized") { clientReady = true; return; }
      if (method === "notifications/cancelled" && object(frame["params"]) && isId(frame["params"]["requestId"]) && subscriptions.delete(key(frame["params"]["requestId"]))) return;
      if (method === "notifications/cancelled" && object(frame["params"])) {
        const at = callWaiters.findIndex((w) => w["id"] === (frame["params"] as IrisFrame)["requestId"]);
        if (at !== -1) { callWaiters.splice(at, 1); return; }
      }
      if (child !== "standing") return;
      if (method === "notifications/cancelled" && object(frame["params"]) && isId(frame["params"]["requestId"])) {
        const rides = clientIds.get(key(frame["params"]["requestId"]));
        if (rides !== undefined) send({ ...frame, params: { ...frame["params"], requestId: rides } });
        return;
      }
      send(frame);
      return;
    }
    if (modern && frame["jsonrpc"] === "2.0") clientReady = true;
    if (method === "server/discover") {
      modern = !legacyClient; clientReady = true; clientHasInit = true; discoveryParams = frame["params"];
      if (child === "standing") {
        const rides = nextId++; owners.set(rides, { kind: "client", id, method }); clientIds.set(key(id), rides); send({ ...frame, id: rides }); return;
      }
      if (discoverResult !== null || (child === "none" && fell)) { client({ jsonrpc: "2.0", id, result: discoverResult ?? discoveryResult() }); if (child === "up" && !handshaking) handshake(); return; }
      discoverWaiters.push(id);
      if (child !== "none" && !handshaking) handshake();
      return;
    }
    if (!clientHasInit && frameObjectModern(frame["params"])) { modern = true; clientReady = true; clientHasInit = true; discoveryParams = frame["params"]; if (child !== "none" && !handshaking) handshake(); }
    if (method === "ping") { client({ jsonrpc: "2.0", id, result: modern ? completeResult({}) : {} }); return; }
    if (method === "initialize") {
      modern = false; legacyClient = true; clientReady = false;
      clientInit = frame["params"]; clientHasInit = true;
      if (initResult !== null || discoverResult !== null || (child === "none" && fell)) { client({ jsonrpc: "2.0", id, result: initAnswer() }); if (child === "up" && !handshaking) handshake(); return; }
      initWaiters.push(id);
      if (child !== "none" && !handshaking) handshake();
      return;
    }
    if (method === "subscriptions/listen" && modern) {
      const requested = object(frame["params"]) && object(frame["params"]["notifications"]) ? frame["params"]["notifications"] : {};
      const sub = { id, tools: requested["toolsListChanged"] === true };
      subscriptions.set(key(id), sub);
      client({ jsonrpc: "2.0", method: "notifications/subscriptions/acknowledged", params: { _meta: { [SUBSCRIPTION_KEY]: id }, notifications: sub.tools ? { toolsListChanged: true } : {} } });
      return;
    }
    if (method === "tools/list") {
      // A list asked while the FIRST spawn has neither stood nor fallen waits for that child, as `initialize` waits: a
      // client that reads the list once (a headless body) would otherwise keep the empty list and never hear the change.
      if (tools !== null) { answerList(id); return; }
      if (child === "none" && fell) { listErrorSeen = true; client(rpcError(id, HEARTH_SLEEPS)); return; }
      listWaiters.push(id);
      if (child !== "none" && !handshaking) handshake();
      return;
    }
    if (rises()) { callWaiters.push(frame); return; }
    if (child !== "standing") {
      log("call-while-asleep");
      client(method === "tools/call" ? toolError(id, HEARTH_SLEEPS, modern) : rpcError(id, HEARTH_SLEEPS));
      return;
    }
    const rides = nextId++;
    owners.set(rides, { kind: "client", id, method });
    clientIds.set(key(id), rides);
    send({ ...enveloped(frame), id: rides });
  }

  // A child serving the 2026 road reads its envelope off every request. A client that discovered and then fell back to
  // `initialize` sends none, so the seat lends the session's own envelope and keeps every key the call already carried.
  function enveloped(frame: IrisFrame): IrisFrame {
    if (!childModern || frameObjectModern(frame["params"])) return frame;
    const params = object(frame["params"]) ? frame["params"] : {};
    const own = object(params["_meta"]) ? params["_meta"] : {};
    return { ...frame, params: { ...params, _meta: { ...modernMeta(discoveryParams), ...own } } };
  }

  function fromChild(frame: unknown): void {
    if (child === "none") return;
    if (!object(frame)) { log("frame-refused"); return; }
    const method = frame["method"], id = frame["id"];
    if (typeof method === "string") {
      if (isId(id)) {
        // A request the child sends the client rides under the seat's own id, so a later child's ids never meet it.
        const outward = `iris-${nextId++}`;
        childAsks.set(key(outward), id); askIds.set(key(id), outward);
        client({ ...frame, id: outward });
        return;
      }
      if (childSubscription !== undefined && method === "notifications/subscriptions/acknowledged" && object(frame["params"]) && object(frame["params"]["_meta"]) && frame["params"]["_meta"][SUBSCRIPTION_KEY] === childSubscription) return;
      if (method === LIST_CHANGED) { if (child === "standing") ask({ kind: "list", acc: [] }, "tools/list", childModern ? { _meta: modernMeta(discoveryParams) } : undefined); return; }
      if (method === "notifications/cancelled" && object(frame["params"]) && isId(frame["params"]["requestId"])) {
        const outward = askIds.get(key(frame["params"]["requestId"]));
        if (outward !== undefined) client({ ...frame, params: { ...frame["params"], requestId: outward } });
        return;
      }
      client(frame);
      return;
    }
    const owner = typeof id === "number" ? owners.get(id) : undefined;
    if (owner === undefined) { log("answer-unowned"); return; }
    owners.delete(id as number);
    if (owner.kind === "client") {
      clientIds.delete(key(owner.id));
      if (owner.method === "tools/call" && child === "standing") {
        if (lockedAnswer(frame)) move("locked");
        else if (state === "locked") { move("standing"); log("vessel-opened"); }
      }
      if (modern && object(frame["result"])) {
        if (owner.method === "server/discover") discoverResult = frame["result"];
        const result = owner.method === "server/discover" ? frame["result"] : ["resources/list", "resources/templates/list", "prompts/list"].includes(owner.method) && (frame["result"]["resultType"] === undefined || frame["result"]["resultType"] === "complete") ? cacheResult(frame["result"]) : completeResult(frame["result"]);
        client({ ...frame, id: owner.id, result });
      } else client({ ...frame, id: owner.id });
      return;
    }
    if (owner.kind === "subscription") { childSubscription = undefined; return; }
    if (owner.kind === "discover") {
      if (!object(frame["result"])) {
        childModern = false;
        if (!legacyClient) clientInit = legacyParams(discoveryParams);
        ask({ kind: "init" }, "initialize", clientInit); return;
      }
      childModern = true; discoverResult = discovery = frame["result"];
      for (const waiter of discoverWaiters.splice(0)) client({ jsonrpc: "2.0", id: waiter, result: discoverResult });
      for (const waiter of initWaiters.splice(0)) client({ jsonrpc: "2.0", id: waiter, result: initAnswer() });
      childSubscription = ask({ kind: "subscription" }, "subscriptions/listen", { _meta: modernMeta(discoveryParams), notifications: { toolsListChanged: true } });
      ask({ kind: "list", acc: [] }, "tools/list", { _meta: modernMeta(discoveryParams) }); return;
    }
    if (owner.kind === "init") {
      if (!object(frame["result"])) { log("handshake-refused"); out.push({ type: "kill" }); return; }
      initResult = greeting = frame["result"]; greeted = true;
      if (modern || discoverWaiters.length > 0) {
        discoverResult = discoveryResult({ capabilities: initResult["capabilities"] });
        for (const waiter of discoverWaiters.splice(0)) client({ jsonrpc: "2.0", id: waiter, result: discoverResult });
      }
      for (const waiter of initWaiters.splice(0)) client({ jsonrpc: "2.0", id: waiter, result: initAnswer() });
      send({ jsonrpc: "2.0", method: "notifications/initialized" });
      ask({ kind: "list", acc: [] }, "tools/list");
      return;
    }
    if (object(frame["error"])) {
      const message = typeof frame["error"]["message"] === "string" ? frame["error"]["message"] : HEARTH_SLEEPS;
      for (const waiter of listWaiters.splice(0)) { listErrorSeen = true; client(rpcError(waiter, message)); }
      if (child !== "standing") out.push({ type: "kill" });
      return;
    }
    const result = object(frame["result"]) ? frame["result"] : {};
    if (Array.isArray(result["tools"])) owner.acc.push(...result["tools"]);
    if (typeof result["nextCursor"] === "string" && result["nextCursor"].length > 0) { ask(owner, "tools/list", { cursor: result["nextCursor"], ...(childModern ? { _meta: modernMeta(discoveryParams) } : {}) }); return; }
    listed(owner.acc);
  }

  function childDown(): void {
    for (const owner of owners.values()) {
      if (owner.kind !== "client") continue;
      client(owner.method === "tools/call" ? toolError(owner.id, OUTCOME_UNKNOWN, modern) : rpcError(owner.id, OUTCOME_UNKNOWN));
      log("call-outcome-unknown");
    }
    owners.clear(); clientIds.clear(); childAsks.clear(); askIds.clear();
    child = "none"; childModern = false; childSubscription = undefined; handshaking = false; fell = true;
    move("sleeps");
    for (const waiter of initWaiters.splice(0)) client({ jsonrpc: "2.0", id: waiter, result: initAnswer() });
    for (const waiter of discoverWaiters.splice(0)) client({ jsonrpc: "2.0", id: waiter, result: discoverResult ?? discoveryResult() });
    for (const waiter of listWaiters.splice(0)) {
      if (tools === null) { listErrorSeen = true; client(rpcError(waiter, HEARTH_SLEEPS)); }
      else answerList(waiter);
    }
    for (const waiting of callWaiters.splice(0)) fromClient(waiting);
    log("child-down");
    if (!closed) out.push({ type: "spawn" });
  }

  return {
    state: () => state,
    rises,
    step(event) {
      out = [];
      switch (event.type) {
        case "start": log("start"); out.push({ type: "spawn" }); break;
        case "client-frame": if (!closed) fromClient(event.frame); break;
        case "child-frame": if (!closed) fromChild(event.frame); break;
        case "child-up":
          if (closed) { out.push({ type: "kill" }); break; }
          generation++; child = "up"; handshaking = false;
          log("child-up");
          if (clientHasInit) handshake();
          break;
        case "child-down": childDown(); break;
        case "client-closed":
          closed = true;
          log("client-closed");
          out.push({ type: "kill" }, { type: "exit" });
          break;
      }
      return out;
    },
  };
}
