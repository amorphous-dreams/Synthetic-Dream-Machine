/**
 * nexus-client-dial — the vessel's dial-out leg. A node answers on its sovereign gates (`gate-sync-server`); when a peer
 * sync URL rides the config, the vessel stands one `GateDial` for each home it names (`home-dials`), each under that
 * home's own hive key and presenting that home's own standing, at the peer's PINNED gate. The dial socket is the `ws`
 * client (`nodeDialSocket`), which holds the payload cap on the wire.
 *
 * INERT UNTIL CONFIGURED. `maybeStartNexusClientDial` returns null when no sync URL, pin or home rides the input: no
 * socket opens (off by default). The caller gates the whole thing.
 *
 * REAL CRYPTO, NEVER FORGED. The dial presents the face's own chain through `dialFaceGate`: a Noise IK flight to the
 * gate's PINNED transport key, the face's certificates, the session's signed finish, and the gate's signed verdict
 * (the pin comes from the pair index the caller injects, never from the wire or the environment). A refusal
 * ANERGIZES at the peer's gate and never syncs; the deny is load-bearing, not an incidental transport failure.
 * A dial with no pin in the index, or no presentation to make, stands INERT and says why by name.
 *
 * THE RETURN IS ARMED. A `find` that settled `unavailable` during a partition leaves nothing to re-offer.
 * `armDialReconnect` counts each dial's crossings: the first connects, every one after it RETURNS, and a return
 * re-folds through `onReconnect` and re-asks `docUrl`. A dial calls again on an edge alone (`represent`, `connect`).
 *
 * CLEAN LIFECYCLE. `stop()` stands each re-arm down and disconnects each dial, so no socket leaks past the vessel's close.
 *
 * Meme: lar:///ha.ka.ba/lararium/node/nexus-client-dial
 */

import { type GateDial, type GateDialOptions } from "@lararium/mesh/gate-dial";
import { homeDials, type HomeDialled, type HomeDials } from "@lararium/mesh/home-dials";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { nodeDialSocket } from "./node-dial-socket.js";

/** One home to dial from: its name in the vessel's hives, its seed and backend, what it presents, and whom it seeks. */
export interface NexusHome extends HomeDialled { readonly home: string }

/** The mounted dial-out: one dial per home, and a clean stop. */
export interface NexusClientDial {
  /** The dials, by home name; a caller stands a face that lights later, and darkens one that leaves. */
  readonly dials: HomeDials;
  /** Stand one home's dial and call. Answers the dial that stands. */
  stand(home: NexusHome): GateDial;
  /** Disconnect every dial (idempotent). Settles once each link has ended. */
  stop(): Promise<void>;
}

/** What the dial-out mounts with. */
export interface NexusClientDialConfig {
  /** The peer node's `/ws` URL (`ws://…/ws` or `wss://…/ws`) this vessel dials. */
  readonly syncUrl:    string;
  /** The pair index each dial reads its pin from, injected (hearth-gate-pins): the dial keeps no global. */
  readonly pins:       GateDialOptions["pins"];
  /** The hearth the dial reaches, by its true name, and the Nexus it stands at (hex of the AID's bytes). */
  readonly hearth:     string;
  readonly nexus:      string;
  /** The vessel's hives: darkening a home closes its dial first. */
  readonly hives:      { darken(key: string): Promise<void> };
  /** The homes to dial at once, the place's first where it holds a contract. */
  readonly homes:      readonly NexusHome[];
  /** The audience the dial names — the daemon bag, the gate's armed audience, where none is named. */
  readonly aud?:       string;
  /** OPTIONAL: an island/doc URL to `repo.find()` once mounted, asked anew at each return. */
  readonly repo?:      DialDocAsker;
  readonly docUrl?:    string | null;
  /** A log sink for the dial (defaults to a no-op). */
  readonly onLog?:     (line: string) => void;
  /** THE RETURN. Fires on every re-connect of a home's dial PAST THE FIRST. A caller re-folds the boards a partition staled. */
  readonly onReconnect?: () => Promise<void> | void;
}

/** The adapter shape the re-arm reads — its own `peer-candidate` event and nothing else. Named as a
 *  SHAPE rather than the concrete adapter so the arm constructs no socket and a witness can drive it. */
export interface DialCandidateSource {
  on(event: "peer-candidate", listener: (payload: { peerId: string }) => void): unknown;
  off?(event: "peer-candidate", listener: (payload: { peerId: string }) => void): unknown;
  removeListener?(event: "peer-candidate", listener: (payload: { peerId: string }) => void): unknown;
}

/** The one Repo reading the re-arm performs. */
export interface DialDocAsker { find(url: string): Promise<unknown>; }

/**
 * ARM THE RETURN on Socket A.
 *
 * The inherited `WebSocketClientAdapter` re-dials on its own and nothing above it hears, so a peer that
 * comes back from a partition re-attaches at the transport and NOTHING re-asks: `CollectionSynchronizer`
 * re-offers only the docs a live query already registered, and a `find` that settled `unavailable` during
 * the cut left no query to re-offer — so that document never crosses again, silently. Beside it, the
 * boards the cut staled (membership · posture · realm registrations) stay stale, and the Repo caches its
 * share verdict per (doc, peer) until something asks it to read anew.
 *
 * The adapter announces each successful gate crossing as `peer-candidate`. The FIRST is the connect; every
 * one after it is a RETURN. On a return the arm re-folds through `onReconnect` and then re-asks `docUrl`.
 *
 * FAIL-SOFT BOTH WAYS, and the order carries it: a torn re-fold MUST NOT cost the re-ask (the doc is the
 * thing the operator notices), and a down peer's rejected re-ask must cost the next return and never the
 * process. Both are caught here, and both are logged.
 */
export function armDialReconnect(input: {
  readonly adapter:      DialCandidateSource;
  readonly repo:         DialDocAsker;
  readonly docUrl?:      string | null;
  readonly onReconnect?: () => Promise<void> | void;
  readonly onLog?:       (line: string) => void;
}): { stop(): void } {
  const log = input.onLog ?? ((): void => { /* quiet */ });
  let crossings = 0;
  let stopped = false;
  const onCandidate = ({ peerId }: { peerId: string }): void => {
    crossings += 1;
    if (stopped || crossings < 2) return;                    // the first crossing is the CONNECT
    void (async () => {
      log(`nexus dial-out RE-connected at peer ${peerId} — re-folding the boards and re-asking the peer doc`);
      try { await input.onReconnect?.(); }
      catch (err: unknown) { log(`nexus dial-out re-fold failed (the re-ask follows anyway): ${String(err)}`); }
      if (stopped || !input.docUrl) return;
      try { await input.repo.find(input.docUrl); log(`nexus dial-out re-asked peer doc ${input.docUrl}`); }
      catch (err: unknown) { log(`nexus dial-out could not re-ask peer doc ${input.docUrl}: ${String(err)}`); }
    })();
  };
  input.adapter.on("peer-candidate", onCandidate);
  return {
    stop(): void {
      if (stopped) return;
      stopped = true;
      const drop = input.adapter.off ?? input.adapter.removeListener;
      try { drop?.call(input.adapter, "peer-candidate", onCandidate); } catch { /* an adapter that drops nothing keeps a listener that now returns early */ }
    },
  };
}

/**
 * Stand the dial-out: one `GateDial` per named home, each connecting at once. Where a `repo` and a `docUrl` ride the
 * config, ask for that document. `stop()` disconnects every dial.
 */
export function startNexusClientDial(cfg: NexusClientDialConfig): NexusClientDial {
  const log = cfg.onLog ?? ((): void => { /* quiet */ });
  const dials = homeDials(cfg.hives, {
    url: cfg.syncUrl, pins: cfg.pins, hearth: cfg.hearth, nexus: cfg.nexus, audience: cfg.aud ?? DAEMON_BAG_ID,
    dialSocket: () => nodeDialSocket(cfg.syncUrl), onLog: (line) => console.warn(line),
  });
  const arms = new Map<GateDial, { stop(): void }>();

  /** THE RETURN. Without this a dial is connect-once to the documents a partition left unavailable. */
  const arm = (dial: GateDial): { stop(): void } => {
    let unhear = (): void => {};
    const rearm = armDialReconnect({
      adapter: {
        on: (_event, listener) => { unhear = dial.onState((state) => { if (state.state === "connected") listener({ peerId: state.peer }); }); },
        off: () => { unhear(); },
      },
      repo: { find: async (url) => cfg.repo?.find(url) },
      ...(cfg.repo && cfg.docUrl ? { docUrl: cfg.docUrl } : {}),
      ...(cfg.onReconnect ? { onReconnect: cfg.onReconnect } : {}),
      onLog: log,
    });
    return rearm;
  };

  const stand = ({ home, ...dialled }: NexusHome): GateDial => {
    const dial = dials.stand(home, dialled)!;
    if (!arms.has(dial)) arms.set(dial, arm(dial));
    dial.connect();
    return dial;
  };
  for (const home of cfg.homes) stand(home);
  log(`nexus dial-out up → ${cfg.syncUrl} (aud=${cfg.aud ?? DAEMON_BAG_ID}, ${cfg.homes.length} home(s))`);

  // Pull the peer's named doc, when one rides the config. A denial reads as "never resolved", so the find just never
  // settles. Fire-and-forget with a caught rejection so a down peer never blocks or crashes the boot.
  if (cfg.repo && cfg.docUrl) {
    log(`nexus dial-out asks peer doc ${cfg.docUrl}`);
    void cfg.repo.find(cfg.docUrl).then(
      () => log(`nexus dial-out synced peer doc ${cfg.docUrl}`),
      (err: unknown) => log(`nexus dial-out could not resolve peer doc ${cfg.docUrl}: ${String(err)}`),
    );
  }

  let stopped: Promise<void> | null = null;
  return {
    dials,
    stand,
    stop(): Promise<void> {
      if (stopped) return stopped;
      for (const rearm of arms.values()) rearm.stop();
      stopped = dials.close().then(() => { log(`nexus dial-out down → ${cfg.syncUrl}`); });
      return stopped;
    },
  };
}

/** The dial-out input — a sync URL, a pin and a home all present, else null (inert). */
export interface NexusClientDialInput extends Omit<NexusClientDialConfig, "syncUrl" | "hearth" | "nexus"> {
  readonly syncUrl?:    string | null;
  readonly hearth?:     string | null;
  readonly nexus?:      string | null;
}

/**
 * The INERT gate: stand the dial-out ONLY when a sync URL, a hearth and Nexus, the pin the index holds for them and at
 * least one home that presents something all ride the input; otherwise return null — no socket, zero behaviour change —
 * and say which is missing by name. A dial with no pin cannot reach any gate, so it fails CLOSED to inert.
 */
export function maybeStartNexusClientDial(input: NexusClientDialInput): NexusClientDial | null {
  const syncUrl = input.syncUrl?.trim();
  if (!syncUrl) return null;                       // no peer configured → the leaf carries only what it pulls
  const skip = (why: string): null => { input.onLog?.(`nexus dial-out SKIPPED — a sync URL (${syncUrl}) rides the config but ${why} (fail-closed to inert)`); return null; };
  if (!input.hearth || !input.nexus) return skip("no hearth or Nexus names the pin to dial (pin-key-absent)");
  if (input.pins.get({ hearth: input.hearth, nexus: input.nexus, route: "/ws", tier: "sovereign" }) === null) {
    return skip("the pair index holds no sovereign pin for that hearth and Nexus (pin-absent)");
  }
  if (input.homes.length === 0) return skip("no home of this vessel holds a presentation to make (presentation-absent)");
  return startNexusClientDial({ ...input, syncUrl, hearth: input.hearth, nexus: input.nexus });
}
