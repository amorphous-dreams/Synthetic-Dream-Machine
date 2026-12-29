/**
 * moving-port — a wiki that outlives its vessel keeps its documents, and joins the next vessel as the same peer.
 *
 * A page stands its own Repo over a port (`backend-port`). When the tab that held the vessel closes, another vessel stands over the same
 * store and hands the page a fresh port. The Repo hears none of that: it speaks to one port of its own, and this relay carries its asks
 * to whichever vessel stands. A move sends again, in order, what no flush has yet seen rest, then every ask still unanswered: an opening
 * reads whole again, and records the vessel already holds land as nothing new.
 *
 * With no vessel standing the asks wait here. No clock ends that wait.
 */
import { readsAsAsk, type Ask } from "./backend-port.js";

/** A store the vessel took and no flush has vouched for yet. */
interface Taken { readonly at: number; readonly id: string; readonly records: NonNullable<Ask["records"]> }

export interface MovingPort {
  /** The port the Repo speaks to for its whole life. */
  readonly port: MessagePort;
  /** Speak to this vessel from here on. */
  moveTo(vessel: MessagePort): void;
  close(): void;
}

export function movingPort(): MovingPort {
  const { port1: own, port2: port } = new MessageChannel();
  /** Every unanswered ask, in the order it came. An opening stays until its session ends. */
  const waiting = new Map<number, { readonly at: number; readonly ask: Ask }>();
  let taken: Taken[] = [];
  let turn = 0, again = 0;
  let vessel: MessagePort | null = null;

  const fromVessel = ({ data }: MessageEvent): void => {
    const word = data as { docs?: unknown; n?: unknown; fault?: unknown } | null;
    if (word?.docs !== "event" && word?.docs !== "answer") return;
    // This relay's own second sends wear numbers below zero; the Repo asked none of them.
    if (typeof word.n === "number" && word.n < 0) return;
    if (word.docs === "answer") {
      const held = waiting.get(word.n as number);
      waiting.delete(word.n as number);
      if (held && word.fault === undefined) {
        const { at, ask } = held;
        if (ask.act === "store") taken.push({ at, id: ask.id!, records: ask.records! });
        // A flush vouches for what was sent ahead of it, over the documents it named.
        if (ask.act === "flush") taken = taken.filter((one) => one.at > at || (ask.ids !== undefined && !ask.ids.includes(one.id)));
      }
    }
    own.postMessage(data);
  };
  const leave = (): void => { vessel?.removeEventListener("message", fromVessel); vessel?.close(); vessel = null; };

  own.addEventListener("message", ({ data }: MessageEvent) => {
    if (!readsAsAsk(data)) return;
    if (data.act === "shut") waiting.delete(data.n); else waiting.set(data.n, { at: ++turn, ask: data });
    vessel?.postMessage(data);
  });
  own.start();
  return {
    port,
    moveTo(next) {
      leave();
      vessel = next;
      next.addEventListener("message", fromVessel);
      next.start();
      for (const { id, records } of taken) next.postMessage({ docs: "ask", n: --again, act: "store", id, records } satisfies Ask);
      for (const { ask } of waiting.values()) next.postMessage(ask);
    },
    close() { leave(); own.close(); },
  };
}
