/**
 * port-reopen — a port that went under a standing page opens again, and what waited goes out again.
 *
 * The page's engine holds one record port. Three things take that port away while the engine stands: the island says so
 * (`port:gone`: it cooled, reloaded, remounted or failed), the vessel refuses a placement (`transport:refused`: it holds no such
 * port any more), or the tab's vessel itself changed (`transport:rebound`: this tab took the floor from a tab that closed, or
 * booted its vessel again). The port adaptor already knows one cure, the island's own `port:reset`: it marks every write still
 * in flight for re-sending, asks the port open again, and reconciles against the fresh snapshot. So this module turns each of
 * the three into that one message, paced, and says so to the page.
 *
 * PACING. A port that keeps refusing gets asked again after each delay in turn; a snapshot arriving proves the port open and
 * starts the count afresh. Past the last delay the module gives up by name and asks no more until the vessel rebinds, so a
 * surface can offer the person a reload while their unsent words still stand in the page.
 */

export type RoadMessage = Record<string, unknown> & { readonly type: string };

export type RoadTrouble =
  /** The port went and the page asks it open again; `attempt` counts from 1. */
  | { readonly kind: "reopening"; readonly reason: string; readonly attempt: number }
  /** A snapshot arrived on the reopened port. */
  | { readonly kind: "reopened" }
  /** Every paced ask met a refusal. */
  | { readonly kind: "gave-up"; readonly reason: string };

export interface PortReopenOptions {
  readonly portId: string;
  /** The adaptor's ear. */
  readonly forward: (message: RoadMessage) => void;
  readonly trouble?: (trouble: RoadTrouble) => void;
  /** Milliseconds before each ask in turn; the first ask of a run of refusals goes at the first delay. */
  readonly delays?: readonly number[];
  readonly later?: (run: () => void, ms: number) => unknown;
}

export const REOPEN_DELAYS: readonly number[] = [0, 500, 2000, 5000];

/** The page's ear once its engine stands: every message passes to the adaptor, and a lost port becomes a paced `port:reset`. */
export function reopeningEar(options: PortReopenOptions): (message: RoadMessage) => void {
  const delays = options.delays ?? REOPEN_DELAYS;
  const later = options.later ?? ((run, ms) => setTimeout(run, ms));
  let attempt = 0;
  let waiting = false;
  let gaveUp = false;
  const ask = (reason: string): void => {
    if (waiting || gaveUp) return;
    if (attempt >= delays.length) { gaveUp = true; options.trouble?.({ kind: "gave-up", reason }); return; }
    waiting = true;
    const mine = ++attempt;
    later(() => {
      waiting = false;
      options.trouble?.({ kind: "reopening", reason, attempt: mine });
      options.forward({ type: "port:reset", portId: options.portId, reason });
    }, delays[mine - 1]!);
  };
  return (message) => {
    if (message.type === "transport:rebound") {
      // Another vessel stands under the tab: the count starts afresh and the ask goes at once.
      attempt = 0; gaveUp = false;
      ask(String(message["reason"] ?? "vessel-rebound"));
      return;
    }
    // A refusal that names another port (one an earlier stand held) says nothing of this one.
    if (message.type === "transport:refused" && typeof message["portId"] === "string" && message["portId"] !== options.portId) return;
    if (message.type === "transport:refused") { ask(String(message["reason"] ?? "transport-refused")); return; }
    if (message.type === "port:gone") {
      if (message["portId"] === undefined || message["portId"] === options.portId) ask(String(message["reason"] ?? "port-gone"));
      return;
    }
    if (message.type === "port:snapshot" && attempt > 0 && !waiting) { attempt = 0; options.trouble?.({ kind: "reopened" }); }
    options.forward(message);
  };
}
