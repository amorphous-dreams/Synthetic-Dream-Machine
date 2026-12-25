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
 * NO CLOCK PACES IT. An ask goes at once, and the next move waits on an EVENT: the answer to that ask (a snapshot, or a
 * refusal). A refusal spends one of a run's attempts and the next ask goes on the following microtask, so the burst one
 * refused open sends (`transport:refused`, then `port:gone`) reads as one answer. Past the run's last attempt the module gives
 * up by name, so a surface can offer the person a reload while their unsent words still stand in the page. A new run starts
 * on the next event that comes from outside this module's own asks: the vessel rebinds, or a later placement gets refused
 * (the person wrote again).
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
  /** How many asks one run of refusals gets before the module gives up. */
  readonly attempts?: number;
  /** Runs `step` once the messages of the current burst passed; a test hands its own. */
  readonly settle?: (step: () => void) => void;
}

export const REOPEN_ATTEMPTS = 4;

/** The page's ear once its engine stands: every message passes to the adaptor, and a lost port becomes the adaptor's `port:reset`. */
export function reopeningEar(options: PortReopenOptions): (message: RoadMessage) => void {
  const attempts = options.attempts ?? REOPEN_ATTEMPTS;
  const settle = options.settle ?? ((step) => queueMicrotask(step));
  let attempt = 0;
  /** An ask went out and no answer came yet. */
  let asked = false;
  /** A refusal arrived and its burst still passes: the next step runs once it has. */
  let settling = false;
  let gaveUp = false;
  const ask = (reason: string): void => {
    asked = true; gaveUp = false;
    const mine = ++attempt;
    options.trouble?.({ kind: "reopening", reason, attempt: mine });
    options.forward({ type: "port:reset", portId: options.portId, reason });
  };
  /** The port refused: an answer to this module's own ask where one stands, fresh trouble otherwise. */
  const refused = (reason: string): void => {
    if (settling) return;
    // Fresh trouble after a run gave up (the person wrote again): a new run.
    if (!asked && gaveUp) attempt = 0;
    asked = false; settling = true;
    settle(() => {
      settling = false;
      if (attempt < attempts) ask(reason);
      else if (!gaveUp) { gaveUp = true; options.trouble?.({ kind: "gave-up", reason }); }
    });
  };
  return (message) => {
    if (message.type === "transport:rebound") {
      // Another vessel stands under the tab: a new run, and the ask goes at once.
      attempt = 0; settling = false;
      ask(String(message["reason"] ?? "vessel-rebound"));
      return;
    }
    // A refusal that names another port (one an earlier stand held) says nothing of this one.
    if (message.type === "transport:refused" && typeof message["portId"] === "string" && message["portId"] !== options.portId) return;
    if (message.type === "transport:refused") { refused(String(message["reason"] ?? "transport-refused")); return; }
    if (message.type === "port:gone") {
      if (message["portId"] === undefined || message["portId"] === options.portId) refused(String(message["reason"] ?? "port-gone"));
      return;
    }
    if (message.type === "port:snapshot" && attempt > 0 && !settling) { attempt = 0; asked = false; gaveUp = false; options.trouble?.({ kind: "reopened" }); }
    options.forward(message);
  };
}
