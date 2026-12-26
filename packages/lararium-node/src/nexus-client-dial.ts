/** Dial a pinned gate and feed its link into the vessel's backend. */
import { GateDial, type GateDialOptions, type GateDialState } from "@lararium/mesh/gate-dial";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { nodeDialSocket } from "./node-dial-socket.js";

export type DialFacePresentation = GateDialOptions["presentation"];
export interface DialCandidateSource {
  onState(hearer: (state: GateDialState) => void): () => void;
}
export interface NexusClientDial {
  readonly adapter: GateDial;
  stop(): void;
}
export interface NexusClientDialConfig {
  readonly syncUrl: string;
  readonly pins: GateDialOptions["pins"];
  readonly hearth: string;
  readonly nexus: string;
  readonly presentation: DialFacePresentation;
  readonly key: GateDialOptions["key"];
  readonly backend: GateDialOptions["backend"];
  readonly aud?: string;
  readonly onLog?: (line: string) => void;
  readonly onReconnect?: () => Promise<void> | void;
}

/** Hear each connection after the first and run the caller's refresh. */
export function armDialReconnect(input: { readonly adapter: DialCandidateSource; readonly onReconnect?: () => Promise<void> | void; readonly onLog?: (line: string) => void }): { stop(): void } {
  let connected = false;
  let stopped = false;
  const leave = input.adapter.onState((state) => {
    if (stopped || state.state !== "connected") return;
    if (!connected) { connected = true; return; }
    void Promise.resolve().then(() => input.onReconnect?.()).catch((error: unknown) => input.onLog?.(`nexus dial refresh failed: ${String(error)}`));
  });
  return { stop: () => { if (!stopped) { stopped = true; leave(); } } };
}

export function startNexusClientDial(cfg: NexusClientDialConfig): NexusClientDial {
  const adapter = new GateDial({
    url: cfg.syncUrl, pins: cfg.pins, hearth: cfg.hearth, nexus: cfg.nexus,
    presentation: cfg.presentation, audience: cfg.aud ?? DAEMON_BAG_ID,
    key: cfg.key, backend: cfg.backend, dialSocket: () => nodeDialSocket(cfg.syncUrl),
    ...(cfg.onLog ? { onLog: cfg.onLog } : {}),
  });
  const refresh = armDialReconnect({ adapter, ...(cfg.onReconnect ? { onReconnect: cfg.onReconnect } : {}), ...(cfg.onLog ? { onLog: cfg.onLog } : {}) });
  adapter.connect();
  return { adapter, stop: () => { refresh.stop(); adapter.disconnect(); } };
}

export interface NexusClientDialInput extends Omit<NexusClientDialConfig, "syncUrl" | "hearth" | "nexus" | "presentation"> {
  readonly syncUrl?: string | null;
  readonly hearth?: string | null;
  readonly nexus?: string | null;
  readonly presentation: DialFacePresentation | null;
}

export function maybeStartNexusClientDial(input: NexusClientDialInput): NexusClientDial | null {
  const syncUrl = input.syncUrl?.trim();
  if (!syncUrl) return null;
  const skip = (why: string): null => { input.onLog?.(`nexus dial skipped: ${why}`); return null; };
  if (!input.hearth || !input.nexus) return skip("pin key absent");
  if (!input.pins.get({ hearth: input.hearth, nexus: input.nexus, route: "/ws", tier: "sovereign" })) return skip("pin absent");
  if (!input.presentation) return skip("presentation absent");
  return startNexusClientDial({ ...input, syncUrl, hearth: input.hearth, nexus: input.nexus, presentation: input.presentation });
}
