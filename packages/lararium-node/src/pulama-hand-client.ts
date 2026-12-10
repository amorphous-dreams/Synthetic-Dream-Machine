/**
 * pulama-hand-client — ONE FRAME TO THE PŪLAMA'S HAND DOOR, ONE ANSWER BACK.
 *
 * The hand door's socket rests inside the pūlama's own container (`LAR_PULAMA_HAND`), so only a process the operator runs
 * there reaches it: the hand verbs (`pulama-main`) and the founding ceremony (`lares vessel found` run inside the keeper).
 * The frame may carry a route; this client writes it once to the socket and keeps no copy.
 * Meme: lar:///ha.ka.ba/lares/docs/pono/the-worn-house#/the-pulama
 */
import { connect } from "node:net";
import type { PulamaHandAnswer } from "./pulama-hand.js";
import { socketPathFits } from "./pulama-socket.js";

/** The hand door this process reaches, or null where no `LAR_PULAMA_HAND` names one (the process stands outside a keeper). */
export function pulamaHandPath(env: NodeJS.ProcessEnv = process.env): string | null {
  const hand = env["LAR_PULAMA_HAND"]?.trim();
  return hand ? socketPathFits(hand) : null;
}

/** Send one frame to the hand door at `hand` and read its one answer. */
export function askPulamaHand(hand: string, frame: Readonly<Record<string, unknown>>): Promise<PulamaHandAnswer> {
  return new Promise((resolve, reject) => {
    const sock = connect(hand);
    let buffered = "";
    sock.setEncoding("utf8");
    sock.once("error", (err: NodeJS.ErrnoException) => reject(new Error(`no pūlama answers its hand door at ${hand} (${err.code ?? err.message})`)));
    sock.on("data", (chunk: string) => { buffered += chunk; });
    sock.on("end", () => { try { resolve(JSON.parse(buffered) as PulamaHandAnswer); } catch { reject(new Error("the hand door answered no frame")); } });
    sock.once("connect", () => sock.write(JSON.stringify(frame) + "\n"));
  });
}
