/**
 * THE FLOOR'S HOLD ON THE VERB SOCKET (`serveUdsFront`): it serves the vessel's store claim once, holds callers while no
 * composition sits, hands each line to the seated composition in arrival order, answers the holder probe at once from the
 * asks in flight, and refuses every caller by name once it stops.
 * Heleuma ha: see lararium/mesh/uds-channel-front.
 */

import { rmSync, writeFileSync } from "node:fs";
import type { Socket } from "node:net";
import { callStepOf } from "@lararium/mesh/call-touches";
import { PARK_LIMIT, type StoreClaim } from "../owned-store.js";
import type { UdsEarlyDoor, UdsFront, UdsSeat } from "./shapes.js";

export function serveUdsFront(a: {
  readonly claim: StoreClaim & { readonly holder: "vessel" };
  readonly onLog?: (line: string) => void;
  readonly onFrame?: (parsed: unknown, sock: Socket) => boolean;
  readonly holdLimit?: number;
}): UdsFront {
  type Held = { parsed: unknown; sock: Socket; onClose: () => void };
  const held: Held[] = [];
  let seat: UdsSeat | null = null;
  let early: UdsEarlyDoor | null = null;
  let stopped = false;
  // THE EARLY SIGN stands beside the socket while the early door does, so a relay knows a waking house answers a herm read.
  const sign = `${a.claim.socketPath.replace(/\.sock$/, "")}.early`;
  const liftSign = (): void => { try { rmSync(sign, { force: true }); } catch { /* the sign stays; its callers meet a refusal */ } };
  liftSign();
  const refusal = (sock: Socket) => {
    try { sock.end(JSON.stringify({ status: "error", errorMessage: "vessel-composing: the vessel recomposes — run again", refusal: { reason: "recomposing" } }) + "\n"); } catch { /* gone */ }
  };
  const hand = (parsed: unknown, sock: Socket): void => {
    if (stopped) return refusal(sock);
    if (a.onFrame?.(parsed, sock)) return;
    if (seat) return seat.handle(parsed, sock);
    offer(parsed, sock);
  };
  // THE EARLY DOOR (lar:///front.asks-the.herm-first): while no seat stands, one door may hold a frame and answer it. The door never
  // touches the socket: the front alone writes its answer, to a living socket. A null, now or later, or a fault, sends the frame on
  // as though no door stood, so no caller hears two answers.
  const offer = (parsed: unknown, sock: Socket): void => {
    let answer: ReturnType<UdsEarlyDoor> = null;
    try { answer = early?.(parsed) ?? null; } catch { /* declined */ }
    if (answer === null) return settle(parsed, sock);
    void answer.catch(() => null).then((line) => {
      if (sock.destroyed) return;
      if (line === null || stopped) return settle(parsed, sock);
      try { sock.end(JSON.stringify(line) + "\n"); } catch { /* gone */ }
    });
  };
  /** Where a frame no door answers goes: the seat where one stands, else the park. */
  const settle = (parsed: unknown, sock: Socket): void => {
    if (stopped) return refusal(sock);
    if (seat) return seat.handle(parsed, sock);
    // AN EARLY CALLER NEVER PARKS: its line carries `early`, and it hears an answer or this refusal at once.
    const ask = parsed as { early?: unknown; requestId?: unknown } | null;
    if (ask?.early === true) {
      try { sock.end(JSON.stringify({ status: "error", requestId: ask.requestId, errorMessage: "vessel-waking: the house wakes and its early door holds no answer for this ask — run again once it stands", refusal: { reason: "vessel-waking" } }) + "\n"); } catch { /* gone */ }
      return;
    }
    hold(parsed, sock);
  };
  /** The park: a frame waits here for the next seat, and leaves with its caller. */
  const hold = (parsed: unknown, sock: Socket): void => {
    const entry: Held = { parsed, sock, onClose: () => {
      const i = held.indexOf(entry);
      if (i !== -1) held.splice(i, 1);
    } };
    sock.once("close", entry.onClose);
    held.push(entry);
    if (held.length > (a.holdLimit ?? PARK_LIMIT)) {
      const oldest = held.shift()!;
      oldest.sock.off("close", oldest.onClose);
      refusal(oldest.sock);
    }
  };
  const refuseSession = (sock: Socket): void => {
    try { sock.end(JSON.stringify({ kind: "session:refused", refusal: "recomposing" }) + "\n"); } catch { /* gone */ }
  };
  /**
   * THE ASKS IN FLIGHT, oldest first, one entry per REQUEST (a one-shot line, or a session's act): an entry leaves when
   * the seat writes a frame that names its request id, or when its socket finishes or closes, so an idle session holds
   * none. The holder probe reads them: whether the asker's own id still stands held, how many stand, and the oldest.
   */
  const asks = new Map<string, { readonly verb: string; readonly sock: Socket }>();
  const asksOf = new Map<Socket, Set<string>>();
  const dropAsk = (requestId: string): void => {
    const ask = asks.get(requestId);
    if (ask === undefined) return;
    asks.delete(requestId);
    asksOf.get(ask.sock)?.delete(requestId);
  };
  /** Watch what the seat writes on one socket: each answer frame names its request id and settles that ask. */
  const watchAnswers = (sock: Socket): void => {
    const ids = new Set<string>();
    asksOf.set(sock, ids);
    let out = "";
    const hear = (chunk: unknown): void => {
      if (ids.size === 0) return;
      out += typeof chunk === "string" ? chunk : chunk instanceof Uint8Array ? Buffer.from(chunk).toString("utf8") : "";
      for (let nl = out.indexOf("\n"); nl !== -1; nl = out.indexOf("\n")) {
        const line = out.slice(0, nl);
        out = out.slice(nl + 1);
        try {
          const id = (JSON.parse(line) as { requestId?: unknown }).requestId;
          if (typeof id === "string") dropAsk(id);
        } catch { /* a line that reads as no frame settles nothing */ }
      }
    };
    const write = sock.write.bind(sock) as (...args: unknown[]) => boolean;
    const end = sock.end.bind(sock) as (...args: unknown[]) => Socket;
    (sock as unknown as { write: (...args: unknown[]) => boolean }).write = (...args: unknown[]) => { hear(args[0]); return write(...args); };
    (sock as unknown as { end: (...args: unknown[]) => Socket }).end = (...args: unknown[]) => { if (typeof args[0] !== "function") hear(args[0]); return end(...args); };
    const settle = (): void => { for (const id of [...ids]) dropAsk(id); asksOf.delete(sock); };
    sock.once("finish", settle);
    sock.once("close", settle);
  };
  const noteAsk = (parsed: unknown, sock: Socket): void => {
    if (!parsed || typeof parsed !== "object") return;
    const frame = parsed as { requestId?: unknown; verb?: unknown; act?: unknown; op?: unknown };
    if (typeof frame.requestId !== "string") return;
    if (frame.op !== undefined && frame.op !== "session:act" && frame.op !== "session:call") return;
    const verb = typeof frame.verb === "string" ? frame.verb : typeof frame.act === "string" ? frame.act : "?";
    if (!asksOf.has(sock)) watchAnswers(sock);
    asks.set(frame.requestId, { verb, sock });
    asksOf.get(sock)!.add(frame.requestId);
  };
  /**
   * THE HOLDER PROBE (`{holder:"?", requestId?}`) ANSWERS AT ONCE, from the front, whatever the seat is running: a seated
   * front reads `serving`; an unseated one (a recomposition) reads as held but not serving. It names the count in flight
   * and the oldest ask's verb, and the oldest's request id to its own asker alone; `held` answers whether the asker's
   * own id still stands in flight, so a caller learns its act went without a clock. `step` names, to the asker alone, the step
   * its own act runs now and how many it entered (`noteCallStep`), so its wait line names the work, never a silent queue.
   * The probe dispatches nothing.
   */
  const answerProbe = (sock: Socket, asker: string | null): void => {
    const first = asks.entries().next().value;
    const oldest = first === undefined ? null : { verb: first[1].verb, ...(first[0] === asker ? { requestId: first[0] } : {}) };
    const serving = seat !== null && !stopped;
    const step = asker !== null && asks.has(asker) ? callStepOf(asker) : null;
    const errorMessage = serving
      ? `the vessel (pid ${process.pid}) serves the store; ${asks.size} ask(s) in flight${oldest ? `, the oldest ${oldest.verb}${oldest.requestId ? ` (your request ${oldest.requestId})` : ""}` : ""}`
      : `a vessel (pid ${process.pid}) holds the store and recomposes; no seat serves verbs yet`;
    try {
      sock.end(JSON.stringify({ holder: "vessel", serving, pid: process.pid, inFlight: asks.size, oldest, ...(asker !== null ? { held: asks.has(asker) } : {}), ...(step !== null ? { step } : {}), errorMessage }) + "\n");
    } catch { /* gone */ }
  };
  a.claim.serve((sock: Socket) => {
    let buf = "";
    let read = true;
    let sessionMode = false;
    sock.setEncoding("utf8");
    sock.on("data", (chunk: string) => {
      if (!read) return;
      buf += chunk;
      let nl: number;
      while (read && (nl = buf.indexOf("\n")) !== -1) {
        const line = buf.slice(0, nl);
        buf = buf.slice(nl + 1);
        let parsed: unknown;
        try { parsed = JSON.parse(line); }
        catch { try { sock.end(JSON.stringify({ status: "error", errorMessage: "bad invocation json" }) + "\n"); } catch { /* gone */ } read = false; return; }
        if (!sessionMode) {
          if (!!parsed && typeof parsed === "object" && (parsed as { holder?: unknown }).holder === "?") {
            const asker = (parsed as { requestId?: unknown }).requestId;
            read = false; answerProbe(sock, typeof asker === "string" ? asker : null); return;
          }
          sessionMode = !!parsed && typeof parsed === "object" && (parsed as { op?: unknown }).op === "session:open";
          if (!sessionMode) read = false;
          noteAsk(parsed, sock);
          hand(parsed, sock);
        } else if (seat?.handleSessionFrame) { noteAsk(parsed, sock); seat.handleSessionFrame(parsed, sock); }
        else { read = false; refuseSession(sock); }
      }
    });
  });
  a.onLog?.(`uds verb-channel on ${a.claim.socketPath} (perms 0600)`);
  return {
    again: (from, parsed, sock) => {
      if (stopped) return refusal(sock);
      if (seat !== null && seat !== from) return seat.handle(parsed, sock);
      hold(parsed, sock);
    },
    attach: (next) => {
      if (stopped) throw new Error("UDS front is closed");
      if (seat) throw new Error("UDS front already has a seat");
      seat = next;
      early = null;   // the early door steps aside for good: the seat answers every frame from here
      liftSign();
      for (const entry of held.splice(0)) {
        entry.sock.off("close", entry.onClose);
        if (!entry.sock.destroyed) next.handle(entry.parsed, entry.sock);
      }
    },
    early: (door) => {
      if (stopped || seat) return () => {};
      early = door;
      try { writeFileSync(sign, ""); } catch { /* no sign: a relay reads the house as waking and refuses */ }
      // A CALLER WHO CAME AHEAD OF THE DOOR waits in the park: the door sees each one now, in arrival order.
      for (const entry of held.splice(0)) {
        entry.sock.off("close", entry.onClose);
        offer(entry.parsed, entry.sock);
      }
      return () => { if (early === door) { early = null; liftSign(); } };
    },
    detach: async () => {
      const old = seat;
      seat = null;
      await old?.close();
    },
    close: async () => {
      if (stopped) return;
      stopped = true;
      liftSign();
      const closing = seat?.close();
      seat = null;
      for (const entry of held.splice(0)) {
        entry.sock.off("close", entry.onClose);
        refusal(entry.sock);
      }
      a.claim.refuse(`vessel-stops: the vessel (pid ${process.pid}) on this store stops — run again once it has gone`);
      await closing;
    },
  };
}
