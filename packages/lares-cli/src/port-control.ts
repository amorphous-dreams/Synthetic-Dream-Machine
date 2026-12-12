/**
 * port-control — idempotent single-instance reconcile primitives for the dev/test
 * loop.
 *
 * Web3-pono shape: the **port is the single-instance capability** (binding it = being
 * the instance), and the **OS port-table is the live authority** for who holds it —
 * never a stale PID file (ambient mutable state = the confused-deputy trap). We read
 * the authoritative live table, signal the holder's own graceful shutdown, and poll
 * the port (not a `sleep`).
 *
 * NEVER A FORCED KILL, NEVER A CLOCK'S VERDICT. The store underneath a held port persists through a
 * crash-atomic adapter whose whole guarantee is "a save that dies mid-chunk leaves no
 * torn chunk" — but that guarantee covers a crash, not a SIGKILL this door chose to
 * send into a flush it decided had taken too long. A graceful SIGTERM may legitimately
 * take as long as a durable flush or a corpus replay needs, so this door waits on the SAME
 * signal's own effect — the holder's real exit — and never decides from elapsed time that
 * the holder hung. It NAMES the signalled pids once, at the signal, and the caller, a person
 * or a spirit, may interrupt the wait.
 */

import { createConnection } from "node:net";
import { execFileSync }     from "node:child_process";
import { recheckAfter }     from "./recheck-cadence.js";

/** True iff something accepts a TCP connection on the port (the port-free probe). */
export function probePort(port: number, host = "127.0.0.1"): Promise<boolean> {
  return new Promise((res) => {
    const sock = createConnection({ port, host });
    const done = (open: boolean): void => { sock.removeAllListeners(); sock.destroy(); res(open); };
    // The connect, the refusal or the close answers; no clock rides here.
    sock.once("connect", () => done(true));
    sock.once("error",   () => done(false));
    sock.once("close",   () => done(false));
  });
}

/**
 * PIDs holding (LISTENing on) the port, read from the OS port-table — the live
 * authority, not a file we keep. `lsof` first (mac + linux), `ss` fallback (linux),
 * `netstat -ano` on Windows (no lsof/ss there). Excludes our own PID. Empty = no
 * owner found (foreign listener / no tool / perms).
 */
export function portHolderPids(port: number): number[] {
  const self = process.pid;
  const uniq = (ns: number[]): number[] => [...new Set(ns)].filter((n) => n > 0 && n !== self);

  if (process.platform === "win32") {
    // Windows ships neither lsof nor ss; `netstat -ano` is always present and prints
    // the owning PID in the last column of each entry. LISTENING entries carry 5 columns
    // (Proto, Local, Foreign, State, PID) — UDP entries lack State, so the State filter
    // excludes them. Match the port at the tail of the Local Address (IPv4 0.0.0.0:p
    // and IPv6 [::]:p both end ":p").
    try {
      const out = execFileSync("netstat", ["-ano"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
      const pids: number[] = [];
      for (const raw of out.split(/\r?\n/)) {
        const parts = raw.trim().split(/\s+/);
        if (parts.length < 5 || parts[0] !== "TCP" || parts[3] !== "LISTENING") continue;
        const local = parts[1];
        if (!local) continue;
        const colon = local.lastIndexOf(":");
        if (colon < 0 || Number(local.slice(colon + 1)) !== port) continue;
        pids.push(Number(parts[parts.length - 1]));
      }
      return uniq(pids);
    } catch { return []; }
  }

  try {
    const out = execFileSync("lsof", ["-ti", `tcp:${port}`, "-sTCP:LISTEN"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    const pids = uniq([...out.matchAll(/(\d+)/g)].map((m) => Number(m[1])));
    if (pids.length) return pids;
  } catch { /* lsof absent or no match — try ss */ }
  try {
    const out = execFileSync("ss", ["-ltnHp", `sport = :${port}`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    return uniq([...out.matchAll(/pid=(\d+)/g)].map((m) => Number(m[1])));
  } catch { return []; }
}


/** No `forced` field: this door never forces a stop, so a reader that branched on one would be dead
 *  code pretending to be a decision. */
export interface StopResult { stopped: boolean }

/**
 * THE HOST HOLDS THE ENGINE (`LAR_ENGINE=host`, the container image's setting). Inside a container the daemon runs
 * as the container's main process, so no CLI door there stops it, signals it or spawns another: the host shim
 * stops, stands and restarts the container. Every door that would act on the daemon asks this first.
 */
export function engineHeldByHost(env: Readonly<Record<string, string | undefined>> = process.env): boolean {
  return env["LAR_ENGINE"] === "host";
}

/** The refusal a door raises where the host holds the engine. */
export class EngineHeldByHost extends Error {
  override readonly name = "EngineHeldByHost";
  constructor(act: string) {
    super(`${act} — the host holds the engine: use the host shim (lares-container.sh vessel stand | vessel stop | down)`);
  }
}

export interface StopIncumbentOpts {
  readonly pollMs?:  number;
  /**
   * Called once, right after the SIGTERM lands, with the pids this door signalled. The wait that follows ends only on the
   * holder's real exit; this report names who is being waited on and decides nothing.
   */
  readonly onSignalled?: (heldPids: readonly number[]) => void;
  /**
   * `cut=true`: this call IS the operator's own SECOND signal. A first stop closed the listener (the first step of the
   * vessel's own shutdown) and still waits for the holder; the operator, reading that wait, runs the stop again with `cut=true`,
   * and this call sends the holder ONE SIGTERM (never a ladder, never a SIGKILL), which the vessel's own shutdown reads as
   * the event that cuts a hung teardown (`main.ts` exits 75 on it). The holder is read through `cutPids` (the socket's holder),
   * since the port already reads free. No clock sends it: the operator's act does.
   */
  readonly cut?: boolean;
  /** The pids that hold the vessel's own store claim (the rendezvous socket's holder), read where the port names none. */
  readonly cutPids?: () => readonly number[];
  /**
   * Reads true while the REAL HOLDER still stands — never the port alone (H5). `main.ts`'s own
   * shutdown closes the http listener (which frees this port) as its very FIRST step, well before
   * main-flush, the wiki islands, or the daemon island ever ack their own teardown — so a caller that
   * declared "stopped" the instant the port freed would report `stopped: true` over a vessel that keeps
   * running for seconds afterward. A caller that knows the store (`commands/read.ts`'s `cmdStop`) wires
   * this to the UDS rendezvous liveness check (`udsAlive`/`whoHolds`, the vessel's own claim on its
   * store, released only with the process) so `stopped: true` prints only once that claim lets go.
   * Omitted, this door falls back to the port-probe reading alone — but see `pidAlive`'s FLOOR
   * below, which always applies regardless.
   */
  readonly holderAlive?: (pids: readonly number[]) => Promise<boolean>;
  /** Test seams — default to the real probe/table/signal. */
  readonly probe?:      (port: number) => Promise<boolean>;
  readonly holderPids?: (port: number) => number[];
  readonly kill?:       (pid: number, signal: NodeJS.Signals) => void;
}

/** True while `pid` still answers a signal-0 probe — a process that has truly exited never does, no
 *  matter what a store's own socket or port currently reads. This is the unconditional FLOOR under
 *  `holderAlive`: the signalled pids' own liveness, so a holder-check that flakes "gone" mid-teardown
 *  (a socket briefly quiet while the process itself still runs) can never read `stopped: true` early. */
function pidAlive(pid: number): boolean {
  try { process.kill(pid, 0); return true; } catch { return false; }
}

/**
 * Free the port by reconciling to "no incumbent": no-op if already free
 * (idempotent); else read the holder from the OS table, SIGTERM it (its own
 * graceful handler), and re-read until the port actually frees and the holder exits. This door
 * waits on the SAME SIGTERM's own effect and never escalates; `onSignalled` names the signalled
 * pids once so a caller can say who it waits on. A held port with NO
 * discoverable owner FAILS LOUD before any signal sends — never guess (the
 * confused-deputy guard).
 */
export async function stopIncumbent(
  port: number,
  opts: StopIncumbentOpts = {},
): Promise<StopResult> {
  if (engineHeldByHost()) throw new EngineHeldByHost(`this door would stop the daemon on :${port}`);
  const pollMs  = opts.pollMs  ?? 200;
  const probe       = opts.probe      ?? probePort;
  const holderPidsOf = opts.holderPids ?? portHolderPids;
  const kill        = opts.kill       ?? ((pid: number, signal: NodeJS.Signals) => process.kill(pid, signal));

  const portHeld = await probe(port);
  // THE SECOND SIGNAL reaches a holder whose listener already closed: the port reads free, the store claim still stands.
  const cutReach = opts.cut === true && !portHeld ? [...(opts.cutPids?.() ?? [])].filter((n) => n > 0 && n !== process.pid) : [];
  if (!portHeld && cutReach.length === 0) return { stopped: false };   // already free

  const pids = portHeld ? holderPidsOf(port) : cutReach;
  if (pids.length === 0) {
    throw new Error(
      `port ${port} is in use but no owning PID found via the OS port table ` +
      `(lsof/ss on POSIX, netstat on Windows) — refusing to guess a target ` +
      `(no silent misroute). Free it manually, or install lsof/ss.`,
    );
  }
  for (const pid of pids) { try { kill(pid, "SIGTERM"); } catch { /* already gone */ } }
  opts.onSignalled?.(pids.filter(pidAlive));

  // THE DAEMON'S REAL EXIT, NEVER FORCED, NEVER TIMED. A delayed flush keeps this pending: no SIGKILL, which could tear a
  // save the crash-atomic adapter's own guarantee never promised to survive a deliberate kill. The re-read cadence spaces
  // the reads (`recheck-cadence.ts`); the holder's exit alone ends the wait.
  for (;;) {
    // THE HOLDER, NEVER THE PORT ALONE (H5). `pids.some(pidAlive)` is the unconditional floor: while
    // any signalled pid still answers a signal-0 probe, this never reads "gone", whatever a store
    // check or the port itself says. Past that floor, `holderAlive` (when the caller wired one — the
    // vessel's own UDS claim) decides; with none wired, the port probe decides.
    const stillHeld = pids.some(pidAlive) || (opts.holderAlive ? await opts.holderAlive(pids) : await probe(port));
    if (!stillHeld) return { stopped: true };
    await recheckAfter(pollMs);
  }
}

/**
 * Wait until `probe` reads true or `until` does, re-reading `observe` (a caller's own side reading: a holder probe, a boot-log
 * tail) at each pass. No budget rides the wait and no clock ends it: the resource's own answer, `until`, or the caller's own
 * interrupt does (unknown means wait). The re-read cadence spaces the reads (`recheck-cadence.ts`).
 */
export async function waitForResource(
  opts: {
    observe: () => Promise<void>;
    probe: () => Promise<boolean>;
    pollMs?: number;
    until?: () => boolean;
  },
): Promise<void> {
  const pollMs = opts.pollMs ?? 200;
  for (;;) {
    if (opts.until?.()) return;
    if (await opts.probe()) return;
    await opts.observe();
    await recheckAfter(pollMs);
  }
}
