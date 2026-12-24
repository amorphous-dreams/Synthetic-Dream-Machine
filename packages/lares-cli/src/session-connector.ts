import { dialRendezvous } from "./vessel-dial.js";
import { newRequestId } from "@lararium/mesh/verb-tiddler";
import { type SessionReceipt } from "@lararium/mesh/session-receipt";
import type { Hand } from "@lararium/mesh/session-contract";
import { harnessSeatMarked, OutcomeUnknown, UdsUnreachable, udsSocketPath } from "./local-connector.js";

export class SessionRefused extends Error {
  override readonly name = "SessionRefused";
  /** `words`: the vessel's own line for the refusal, where its door sent one (a dark face's cause and cure); it leads with the refusal's name. */
  constructor(readonly refusal: string, readonly closed = false, words?: string) { super(`local session refused: ${words ?? refusal}${closed ? " (the session closed)" : ""}`); }
}

/** A session act's answer and the request id it rode, which recovers its outcome when an answer goes with the socket. */
export interface SessionActResult {
  readonly requestId: string;
  readonly answer: Record<string, unknown>;
}

export interface LocalSession {
  call(verb: string, args: Record<string, unknown>, opts?: { requestId?: string; effectKey?: string }): Promise<Record<string, unknown>>;
  /**
   * Run one sealed act that acts as a face (`SESSION_ACTS`) as THIS session's face: the vessel's custody door runs it and
   * answers as an `act` frame does (`{ op, act, result }` or `{ status: "error", refusal }`), beside the request id the act
   * rode. THE CALLER OWNS THAT ID: it names one stable id per act (`opts.requestId`, else one mints here), so an answer
   * the socket lost recovers under it (`receipt`, on a session of the same face; a retry under it reads the act that ran).
   */
  act(act: string, args: Record<string, unknown>, opts?: { requestId?: string }): Promise<SessionActResult>;
  receipt(requestId: string): Promise<SessionReceipt>;
  cancel(requestId: string): Promise<SessionReceipt>;
  /**
   * Switch THIS session to the face `target` hints (`h<N>`), in place: the vessel runs its five-step fence and every
   * later call speaks under the face it answers. A switch the vessel could not commit closes the session, and the
   * refusal reads `closed`; the caller opens afresh.
   */
  switch(target: string): Promise<{ readonly outcome: "switched" | "unchanged"; readonly faceRef: string; readonly generation: number }>;
  /** The face this session wears now, as the vessel answered it. */
  readonly faceRef: string;
  /** The word that opens this same face again (`h<N>`), as the vessel answered it at the opening; null where it named none. */
  readonly face: string | null;
  close(): Promise<void>;
}

export async function openLocalSession(opts: { faceRef: string; hand?: Hand; dataDir?: string | null; signal?: AbortSignal }): Promise<LocalSession> {
  const sock = dialRendezvous(udsSocketPath(opts.dataDir));
  const abort = (): void => { sock.destroy(); };
  opts.signal?.addEventListener("abort", abort, { once: true });
  sock.once("close", () => opts.signal?.removeEventListener("abort", abort));
  if (opts.signal?.aborted) abort();
  sock.setEncoding("utf8");
  let buffer = "";
  let closed = false;
  /** The vessel closed this session (a switch it could not commit): later asks refuse here, never wait. */
  let sessionClosed = false;
  let envelope: { ownerEpoch: string; sessionId: string; generation: number; faceRef: string } | null = null;
  const pending = new Map<string, Array<{ resolve: (answer: Record<string, unknown>) => void; reject: (error: Error) => void }>>();
  const failAll = (error: Error): void => {
    if (closed) return;
    closed = true;
    for (const waiters of pending.values()) for (const waiter of waiters) waiter.reject(error);
    pending.clear();
  };
  sock.on("data", (chunk: string) => {
    buffer += chunk;
    let end: number;
    while ((end = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, end);
      buffer = buffer.slice(end + 1);
      let answer: Record<string, unknown>;
      try { answer = JSON.parse(line) as Record<string, unknown>; }
      catch { failAll(new Error("bad session json from local channel")); sock.destroy(); return; }
      const id = typeof answer.requestId === "string" ? answer.requestId : undefined;
      const waiters = id === undefined ? undefined : pending.get(id);
      const waiter = waiters?.shift();
      if (id !== undefined && waiters?.length === 0) pending.delete(id);
      if (answer.kind === "session:refused" && answer.closed === true) sessionClosed = true;
      if (!waiter) continue;
      if (answer.kind === "session:refused") waiter.reject(new SessionRefused(String(answer.refusal), answer.closed === true, typeof answer.message === "string" && answer.message ? answer.message : undefined));
      else waiter.resolve(answer);
    }
  });
  sock.on("error", (error: NodeJS.ErrnoException) => {
    failAll(error.code === "ENOENT" || error.code === "ECONNREFUSED" ? new UdsUnreachable(error.message) : error);
  });
  sock.on("close", () => failAll(new UdsUnreachable("local session socket closed")));
  const send = (frame: Record<string, unknown>, requestId: string): Promise<Record<string, unknown>> => {
    if (sessionClosed) return Promise.reject(new SessionRefused("session-closed", true));
    if (closed) return Promise.reject(new UdsUnreachable("local session socket closed"));
    return new Promise((resolve, reject) => {
      const waiters = pending.get(requestId) ?? [];
      waiters.push({ resolve, reject });
      pending.set(requestId, waiters);
      sock.write(JSON.stringify({ ...frame, requestId }) + "\n");
    });
  };
  const openingId = newRequestId();
  let opened: Record<string, unknown>;
  // THE SEAT MARK OPENS AS THE SEAT (hitl-reads-a-hand): a run under a harness's mark (a host forward carries the host chain
  // across the container wall as that mark) opens its session with the seat's hand, whatever hand its caller names, so a
  // hand-only call it places refuses at the socket as a seat's does.
  const hand: Hand = harnessSeatMarked(process.env) ? "seat" : opts.hand ?? "cli";
  try { opened = await send({ op: "session:open", faceRef: opts.faceRef, hand }, openingId); }
  catch (error) { sock.destroy(); throw error; }
  if (opened.kind !== "session:opened" || typeof opened.ownerEpoch !== "string" ||
      typeof opened.sessionId !== "string" || typeof opened.generation !== "number" || typeof opened.faceRef !== "string") {
    sock.destroy();
    throw new Error("malformed session opening from local channel");
  }
  envelope = { ownerEpoch: opened.ownerEpoch, sessionId: opened.sessionId, generation: opened.generation, faceRef: opened.faceRef };
  const bound = () => envelope!;
  const query = async (op: "session:receipt" | "session:cancel", requestId: string): Promise<SessionReceipt> => {
    const answer = await send({ op, ...bound() }, requestId);
    if (answer.kind !== "session:receipt" || !answer.receipt || typeof answer.receipt !== "object") throw new Error("malformed session receipt");
    return answer.receipt as SessionReceipt;
  };
  return {
    async call(verb, args, callOpts = {}) {
      const requestId = callOpts.requestId ?? newRequestId();
      // A frame that left and met a close rather than the vessel's answer names no verdict: the outcome stays unknown.
      const leaves = !closed && !sessionClosed;
      const answer = await send({ op: "session:call", ...bound(), verb, args,
        ...(callOpts.effectKey !== undefined && { effectKey: callOpts.effectKey }) }, requestId)
        .catch((error: unknown) => { throw !leaves || error instanceof SessionRefused ? error : new OutcomeUnknown(verb, requestId, bound().faceRef); });
      if (answer.kind !== "session:result") throw new Error("malformed session result");
      return answer;
    },
    async act(act, args, actOpts = {}) {
      const requestId = actOpts.requestId ?? newRequestId();
      const answer = await send({ op: "session:act", ...bound(), act, args }, requestId);
      if (answer.kind !== "session:act-result" || !answer.answer || typeof answer.answer !== "object") throw new Error("malformed act result from local channel");
      return { requestId, answer: answer.answer as Record<string, unknown> };
    },
    receipt: (requestId) => query("session:receipt", requestId),
    async switch(target) {
      const at = bound();
      const answer = await send({ op: "session:switch", ...at, expectedGeneration: at.generation, target }, newRequestId());
      if (answer.kind !== "session:switch-result" || typeof answer.generation !== "number" || typeof answer.faceRef !== "string" ||
          (answer.outcome !== "switched" && answer.outcome !== "unchanged")) throw new Error("malformed switch result from local channel");
      envelope = { ...at, generation: answer.generation, faceRef: answer.faceRef };
      return { outcome: answer.outcome, faceRef: answer.faceRef, generation: answer.generation };
    },
    get faceRef() { return bound().faceRef; },
    face: typeof opened.face === "string" ? opened.face : null,
    cancel: (requestId) => query("session:cancel", requestId),
    async close() {
      if (closed) return;
      sock.end(JSON.stringify({ op: "session:close", ...bound() }) + "\n");
      await new Promise<void>((resolve) => sock.once("close", resolve));
    },
  };
}
