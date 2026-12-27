/** A slot keeps its query until content arrives, its owner answers absent/refused, or its port closes. */
import type { SlotAsk, SlotAnswer } from "@lararium/mesh/island-protocol";
/** A document search as the Repo answers it: only `ready` carries content, and only the owner's correlated answer supplies absence. */
export interface SlotQueryState<H> { readonly status: string; readonly handle?: H; readonly error?: Error }
export interface SlotWaitDeps<H> {
  readonly askId: string;
  readonly slot: string;
  readonly docUrl: string;
  readonly query: () => {
    subscribe(listener: (state: SlotQueryState<H>) => void): () => void;
    state(): SlotQueryState<H>;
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
      ended = true; offAnswer(); offQuery(); offAnswer = offQuery = () => {}; deps.signal.removeEventListener("abort", close); resolve(outcome);
    };
    const close = () => done({ outcome: "refused", why: "slot-channel-closed" });
    const query = () => {
      offQuery();
      try {
        const q = deps.query();
        const see = (s: SlotQueryState<H>) => {
          if (s.status === "ready" && s.handle) done({ outcome: "ready", handle: s.handle });
          else if (s.status === "failed") done({ outcome: "refused", why: String(s.error ?? "slot-failed") });
        };
        offQuery = q.subscribe(see);
        see(q.state());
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
