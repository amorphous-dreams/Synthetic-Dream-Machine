/**
 * carriage-pull — the GATE-NATIVE pull a carriage is handed (`carriageCap` `pullFlow`): one dial per (peer, Nexus) on the
 * floor tier, at the floor pin the reader's own pair index holds for that peer at that Nexus, presenting what this vessel
 * stands as there, and verified against the publisher key the carried dial names.
 *
 * WHERE THE PIN COMES FROM. Never the wire and never the dial entry: the pair index, keyed (peer's key, Nexus hex,
 * "/flow", "floor"), filled only through an authenticated relation or a carried signed pin set (`place-floor-pin`). A peer
 * this vessel holds no pin for at any Nexus it stands in is not dialed at all (`pin-absent`): a stranger's crossroads, and
 * a crossroads of another Nexus, are never knocked on.
 *
 * WHAT IT PRESENTS. The caller's `presentationFor`: a face with its admit at that Nexus, or a place with its carriage
 * contract there. A Nexus at which this vessel can present nothing is skipped by name, never dialed bare.
 *
 * WHAT WAKES IT. A verified channel's moved head, and the vessel's membership refold (`moved`): a carry taken on a running
 * vessel files the pin its first pull lacked, and the refold that filed it asks the carriage to pull again.
 *
 * Feed-or-fade: the first verified pull wins; every Nexus is tried at most once per pull; nothing throws.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/carriage-pull
 */
import type { DialPinKey } from "./admit-gate-pin.js";
import { hex, utf8Bytes } from "./crypto.js";
import type { DialSocket } from "./face-dial.js";
import type { GateBundlePin } from "./gate-bundle.js";
import type { FacePresentation } from "./lar-ws-client-adapter.js";
import {
  FLOW_SOCKET_ROUTE, pullAndVerifyFlow,
  type FlowPullResult, type PlaceFlowPresentation,
} from "./flow-read-client.js";

export interface GateNativeCarriagePullDeps {
  /** The vessel's pair index. */
  readonly pins:            { get(key: DialPinKey): GateBundlePin | null };
  /** The Nexuses (AID text) this vessel stands in, read fresh at each pull. */
  readonly nexuses:         () => readonly string[] | Promise<readonly string[]>;
  /** What this vessel presents at `nexus`'s floor gate under `pin`, or null where it can present nothing there. */
  readonly presentationFor: (nexus: string, pin: GateBundlePin) => Promise<FacePresentation | PlaceFlowPresentation | null>;
  readonly audience:        string;
  /** Runs once before each pull: where the vessel files the pins its boards carried since the last one. */
  readonly refresh?:        () => Promise<void>;
  /**
   * The vessel's membership event: it fires each time the vessel refolds the Nexuses it stands in and the boards that carry
   * their pins. A carry taken after the carriage first breathed files a pin no open channel announces, so this event, and
   * no clock, owes the carriage its next pull.
   */
  readonly moved?:          (listener: () => void) => () => void;
  readonly dialSocket?:     (url: string) => DialSocket;
  readonly onLog?:          (line: string) => void;
}

/** The reason a pull names when this vessel holds no floor pin for the peer at any Nexus it stands in. */
export const CARRIAGE_PIN_ABSENT = "pin-absent: this vessel holds no floor pin for the peer at any Nexus it stands in, so it knocks nowhere";

/** Stand the pull. */
export function gateNativeCarriagePull<T = unknown>(deps: GateNativeCarriagePullDeps): ((peer: string, publisherKey: string, signal?: AbortSignal) => Promise<FlowPullResult<T>>) & { onChange(listener: () => void): () => void } {
  const listeners = new Set<() => void>();
  const channels = new Map<string, () => void>();
  // The asker's signal withdraws each dial it reaches (`pullAndVerifyFlow`): a gate that stays silent holds no pull past it.
  const pull = async (peer: string, publisherKey: string, signal?: AbortSignal): Promise<FlowPullResult<T>> => {
    try { await deps.refresh?.(); } catch { /* a refresh that fails files nothing new; the held pins still answer */ }
    const hearth = publisherKey.toLowerCase();
    let last: FlowPullResult<T> | null = null;
    let nexuses: readonly string[];
    try { nexuses = await deps.nexuses(); } catch { nexuses = []; }
    for (const nexus of new Set(nexuses)) {
      const nexusHex = hex(utf8Bytes(nexus));
      let pin: GateBundlePin | null;
      try { pin = deps.pins.get({ hearth, nexus: nexusHex, route: FLOW_SOCKET_ROUTE, tier: "floor" }); } catch { pin = null; }
      if (pin === null) continue;
      let presentation: FacePresentation | PlaceFlowPresentation | null;
      try { presentation = await deps.presentationFor(nexus, pin); } catch { presentation = null; }
      if (presentation === null) {
        deps.onLog?.(`carriage: no presentation at ${nexus.slice(0, 18)}… for ${hearth.slice(0, 12)}… — this vessel dials nothing there`);
        last = { ok: false, reason: "presentation-absent: this vessel presents nothing at that Nexus" };
        continue;
      }
      const read = await pullAndVerifyFlow<T>(peer, {
        pins: deps.pins, hearth, nexus: nexusHex, presentation, audience: deps.audience,
        verifyingKey: hearth,
        follow: {
          own: close => { channels.get(peer)?.(); if (listeners.size) channels.set(peer, close); else close(); },
          moved: () => { for (const l of listeners) l(); },
        }, ...(deps.dialSocket ? { dialSocket: deps.dialSocket } : {}), ...(signal ? { signal } : {}),
      });
      if (read.ok) return read;
      last = read;
      if (signal?.aborted) return read;
    }
    return last ?? { ok: false, reason: CARRIAGE_PIN_ABSENT };
  };
  return Object.assign(pull, {
    onChange(listener: () => void): () => void {
      listeners.add(listener);
      const offMoved = deps.moved?.(listener);
      return () => {
        offMoved?.();
        listeners.delete(listener);
        if (listeners.size === 0) { for (const close of channels.values()) close(); channels.clear(); }
      };
    },
  });
}
