/** A slot keeps its query until content arrives, its owner answers absent/refused, or its port closes. */
import type { SlotAsk, SlotAnswer } from "@lararium/mesh/island-protocol";
export interface SlotWaitDeps<H> {
  readonly askId: string;
  readonly slot: string;
  readonly docUrl: string;
  readonly query: () => {
    subscribe(listener: (state: { state: string; handle?: H }) => void): () => void;
    peek(): { state: string; handle?: H };
    whenReady(): Promise<H>;
  };
  readonly post: (ask: SlotAsk) => void;
  readonly subscribe: (listener: (answer: SlotAnswer) => void) => () => void;
  readonly signal: AbortSignal;
}
export type SlotWaitOutcome<H> =
  | { readonly outcome: "ready"; readonly handle: H }
  | { readonly outcome: "absent" }
  | { readonly outcome: "refused"; readonly why: string };

export function waitForSlotDocument<H>(deps: SlotWaitDeps<H>): Promise<SlotWaitOutcome<H>> {
  return new Promise(resolve => {
    let ended = false;
    let offAnswer = () => {};
    let offQuery = () => {};
    const done = (outcome: SlotWaitOutcome<H>) => {
      if (ended) return;
      ended = true; offAnswer(); offQuery(); deps.signal.removeEventListener("abort", close); resolve(outcome);
    };
    const close = () => done({ outcome: "refused", why: "slot-channel-closed" });
    const query = () => {
      offQuery();
      try {
        const q = deps.query();
        const see = (s: { state: string; handle?: H }) => { if (s.state === "ready" && s.handle) done({ outcome: "ready", handle: s.handle }); };
        offQuery = q.subscribe(see);
        see(q.peek());
        void q.whenReady().then(h => done({ outcome: "ready", handle: h }), () => { /* only the owner's correlated answer supplies absence */ });
        if (ended) offQuery();
      } catch (error) { done({ outcome: "refused", why: String(error) }); }
    };
    offAnswer = deps.subscribe(answer => {
      if (answer.askId !== deps.askId || answer.docUrl !== deps.docUrl || ended) return;
      if (answer.verdict === "absent") done({ outcome: "absent" });
      else if (answer.verdict === "refused") done({ outcome: "refused", why: answer.code ?? "slot-refused" });
      else if (answer.verdict === "ready") query();
    });
    deps.signal.addEventListener("abort", close, { once: true });
    if (deps.signal.aborted) { close(); return; }
    query();
    if (!ended) try { deps.post({ type: "slot:ask", askId: deps.askId, slot: deps.slot, docUrl: deps.docUrl }); }
    catch { close(); }
    if (ended) offAnswer();
  });
}
