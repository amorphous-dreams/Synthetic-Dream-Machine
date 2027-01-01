/**
 * island-protocol/lifecycle — the island's lifecycle envelopes (ready, ea, breath, fault, event, teardown, hooanu) and the manifest courier.
 *
 * One cut of `island-protocol.ts`; the barrel re-exports it, so every importer keeps its address.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/island-protocol-lifecycle
 */

import type { IslandMsg_Manifest } from "./manifest.js";
import type { IslandGrants, IslandRestGrant } from "./storage-grants.js";
import type { IslandToVesselMsg } from "./unions.js";

/**
 * Cool the wiki slot from `wela` (hot) to `anu` (cold) — teardown; thread
 * terminates. Type literal `"hooanu"` — Hawaiian: hoʻoanu, "to cool."
 *
 * The verb rides a temperature register, never an organizational rank register (a
 * `"demote"`), which would conflict with the residency-model ACTION verb surface.
 * The two thermal states wear ʻōlelo Hawaiʻi: `wela` / `anu` (see
 * residency-tiers.md).
 *
 * Counterpart: `anu` → `wela` (hoʻowela, "to heat") happens at the vessel layer
 * via `vessel-island-pool.mountWiki` — a fresh worker boots and runs `ea` — not
 * via a worker-side signal. A `warm` middle tier (suspended-not-terminated,
 * resume by a hoʻomahana signal) stays out: a
 * suspended Worker still holds its heap, so it would not shed memory, and the
 * proven virtual-actor runtimes use two states. Reintroduce only behind a
 * measured resume-cost problem AND a memory-shedding suspend — reopening
 * condition in residency-tiers.md #warm-cut. No HooMahana signal type stands.
 */
export interface IslandMsg_HooAnu {
  type: "hooanu";
  wikiUri: string;
}

/**
 * Begin the GP-5 teardown handshake.
 * Island MUST complete in-flight reactions, cancel all live handles, export Repo doc bytes,
 * then respond with `teardown:ack` before the vessel calls worker.terminate().
 */
export interface IslandMsg_Teardown {
  type: "teardown";
}

/**
 * Emit a verse-event reaction to the vessel for cross-wiki routing.
 * GP-2: payload MUST contain only string | number | boolean values.
 */
export interface IslandMsg_Event {
  type: "event";
  wikiUri: string;
  listenable: string;
  payload: Record<string, string | number | boolean>;
}

/**
 * GP-5 handshake completion.
 * Sent after all in-flight reactions complete and all live handles cancelled.
 * Vessel calls worker.terminate() on receipt.
 */
export interface IslandMsg_TeardownAck {
  type: "teardown:ack";
}

/**
 * Sovereignty declaration — the island signals it breathes (`ea`): TW5 live, Repo synced, first frame ready.
 *
 * In Hawaiian: ea = sovereignty, breath, life. The island declares its own standing;
 * the vessel records the declaration and considers the island live.
 * See: lar:///ha.ka.ba/lares/api/pono/ea
 */
export interface IslandMsg_Ea {
  type: "ea";
  wikiUri: string;
}

/**
 * Mount-progress breath — the island signals it still breathes while mounting.
 *
 * The ea-breath law: a mounting island that still emits never reads dead,
 * however long the mount. Vessel watchdogs (daemon VM, island pool) re-arm
 * their silence window on each breath; silence alone times out. `phase`
 * names the mount stage underway, so a silence timeout can say where the
 * breathing stopped. Emission ends at settle (`ea` or `fault`).
 *
 * `progress` carries a monotonic work counter (slots resolved, stages
 * entered) — the progress-kick law: a breath whose (phase, progress) pair
 * freezes proves only that the event loop turns, not that mount advances;
 * watchdogs bound that state with a stall budget. (The embedded-systems
 * "timer-ISR kick" anti-pattern, guarded.)
 */
export interface IslandMsg_Breath {
  type: "breath";
  wikiUri: string;
  phase: string;
  progress: number;
}

/**
 * Island fault signal. Vessel MUST mark the slot as evicted.
 */
export interface IslandMsg_Fault {
  type: "fault";
  wikiUri: string;
  error: string;
}

/**
 * Worker readiness signal — the island's message handler is registered and the Worker
 * is ready to receive the manifest. The vessel MUST NOT send the manifest (with
 * transferred docsPort) until it receives this signal.
 *
 * This is required for ES module Workers that load WASM at startup (top-level await).
 * Messages sent before the listener is registered are dropped in browser Workers.
 * Inversion of control: the Worker initiates; the vessel waits.
 */
export interface IslandMsg_Ready {
  type: "ready";
}

/** The prefix an island's teardown fault carries (`answerTeardown`): the one fault that answers a teardown. */
export const TEARDOWN_FAULT = "teardown-fault:";

/** True for the island's named answer to its teardown, never for another fault (a late slot fault) that crosses meanwhile. */
export function isTeardownFault(v: IslandToVesselMsg): boolean {
  return v.type === "fault" && typeof (v as { error?: unknown }).error === "string" && (v as { error: string }).error.startsWith(TEARDOWN_FAULT);
}

export function mkTeardown(): IslandMsg_Teardown {
  return { type: "teardown" };
}

export function mkTeardownAck(): IslandMsg_TeardownAck {
  return { type: "teardown:ack" };
}

/**
 * Build a manifest delivery message — the courier packet the vessel sends to a causal island.
 *
 * TRANSFER: caller MUST include `docsPort` in the `postMessage` transfer list:
 *   `worker.postMessage(msg, [msg.docsPort])`
 *
 * The manifest carries the WikiRecipe (slot structure) + IslandGrants (typed
 * structural capabilities). The island wires granted slots to doc handles and
 * resolves library bags from the catalog registry itself (boot = first reconcile).
 *
 * No blob bytes travel in the manifest — TW5 core bytes and plugin tiddlers live in
 * the lararium CRDT doc. Islands read them from the CRDT after `handle.whenReady()`.
 */
export function mkManifest(
  wikiUri:  string,
  docsPort: MessagePort,
  recipe:   import("../wiki-recipe.js").WikiRecipe,
  grants:   IslandGrants,
  coreHash: string | null = null,
  opts?: {
    rest?:           IslandRestGrant;
    diskMirrors?:    readonly { bagId: string; mirrorRoot: string; scope: string; tempLayer?: boolean }[];
    daemonAuth?:      IslandMsg_Manifest["daemonAuth"];
    pluginCids?:     readonly string[];
    aside?:          readonly string[];
    floorCid?:       string | null;
    hearth?:         string | null;
    view?:           true;
    resolved?:       Readonly<Record<string, string>>;
    nexus?:          string;
  },
): IslandMsg_Manifest {
  const msg: IslandMsg_Manifest = {
    type: "manifest",
    wikiUri,
    coreHash,
    recipe,
    grants,
    docsPort,
  };
  if (opts?.rest)                msg.rest        = opts.rest;
  if (opts?.diskMirrors?.length) msg.diskMirrors = opts.diskMirrors;
  if (opts?.daemonAuth)           msg.daemonAuth   = opts.daemonAuth;
  if (opts?.pluginCids?.length)  msg.pluginCids  = opts.pluginCids;
  if (opts?.aside?.length)       msg.aside       = opts.aside;
  if (opts?.floorCid)            msg.floorCid    = opts.floorCid;
  if (opts?.hearth)              msg.hearth      = opts.hearth;
  if (opts?.view)                msg.view        = opts.view;
  if (opts?.resolved)            msg.resolved    = opts.resolved;
  if (opts?.nexus)               msg.nexus       = opts.nexus;
  return msg;
}

/** Ready signal — Worker has registered its message listener, vessel may now send the manifest. */
export function mkReady(): IslandMsg_Ready {
  return { type: "ready" };
}

/** Build an ea sovereignty declaration — the island signals it breathes and stands ready. */
export function mkEa(wikiUri: string): IslandMsg_Ea {
  return { type: "ea", wikiUri };
}

/** Build a mount-progress breath — `phase` names the stage, `progress` the monotonic work counter. */
export function mkBreath(wikiUri: string, phase: string, progress = 0): IslandMsg_Breath {
  return { type: "breath", wikiUri, phase, progress };
}

export function mkFault(wikiUri: string, error: string): IslandMsg_Fault {
  return { type: "fault", wikiUri, error };
}
