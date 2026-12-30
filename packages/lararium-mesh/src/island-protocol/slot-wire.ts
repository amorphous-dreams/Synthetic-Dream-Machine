/** Correlated slot availability follows the vessel's source-completion law; no elapsed span supplies a verdict. */
import type { Repo, AutomergeUrl } from "@automerge/automerge-repo";
export interface SlotAsk {
  readonly type: "slot:ask";
  readonly askId: string;
  readonly docUrl: string;
  readonly slot: string;
  readonly heads?: readonly string[];
}
export interface SlotAnswer {
  readonly type: "slot:answer";
  readonly askId: string;
  readonly docUrl: string;
  readonly verdict: "ready" | "absent" | "pending" | "refused";
  readonly code?: string;
}

/** The owner's record supplies private-source classification and the existing scoped-view permission. */
export function slotSourceAnswers(repo: Pick<Repo, "findWithProgress">, source: {
  privateSource(url: string): boolean;
  permits(url: string): boolean;
  post(answer: SlotAnswer): void;
}): { ask(ask: SlotAsk): void; close(): void } {
  const held = new Map<string, () => void>();
  let closed = false;
  return {
    ask(ask) {
      if (closed) return;
      held.get(ask.askId)?.();
      const send = (verdict: SlotAnswer["verdict"], code?: string) => {
        if (!closed) source.post({ type: "slot:answer", askId: ask.askId, docUrl: ask.docUrl, verdict, ...(code ? { code } : {}) });
      };
      if (!source.permits(ask.docUrl)) { send("refused", "beyond-facets"); return; }
      let off = () => {};
      let ended = false;
      const stop = () => { if (ended) return; ended = true; off(); held.delete(ask.askId); };
      held.set(ask.askId, stop);
      try {
        const q = repo.findWithProgress(ask.docUrl as AutomergeUrl);
        const see = (s: { state: string }) => {
          if (closed || ended) return;
          if (s.state === "ready") { send("ready"); stop(); }
          else if (s.state === "failed") { send("refused", "load-refused"); stop(); }
          else if (s.state === "unavailable") {
            if (source.privateSource(ask.docUrl)) { send("absent"); stop(); }
            else send("pending");
          }
        };
        off = q.subscribe(see);
        see(q.peek());
        void q.whenReady().then(() => see({ state: "ready" }), () => see(q.peek()));
        if (ended) off();
      } catch { send("refused", "query-refused"); stop(); }
    },
    close() { closed = true; for (const off of [...held.values()]) off(); held.clear(); },
  };
}
