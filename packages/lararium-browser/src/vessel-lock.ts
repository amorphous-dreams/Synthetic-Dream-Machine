/**
 * vessel-lock — the single-owner law lit in the browser, on the Web Locks API.
 *
 * ── THE COLLISION THIS EXISTS TO STOP ────────────────────────────────────────────────────────────
 * Two tabs on one origin each open the vessel's IndexedDB store and its OPFS CAS. Each stands a whole
 * holder — its own repo, its own keyhive provider, its own islands — over ONE store. That is the shape
 * `vessel-island-pool-core` refuses inside a page ("one activation runs per grain at a time") and
 * `palace-path` refuses on disk ("one physical palace, one spelling, one holder"); across tabs nothing
 * refused it, so the second holder wrote beside the first in silence.
 *
 * The Web Locks API states the same law: one exclusive holder per name. So the vessel open asks for the
 * lock `lares:vessel:<idbName>` with `ifAvailable` and holds it for its own life — the page's life; the
 * browser releases a lock when its holder goes away, which is the one release a crashed tab can make.
 *
 * ── WHAT NEVER PASSES ────────────────────────────────────────────────────────────────────────────
 * `steal`. The platform offers it and the house law forbids it: a stolen lock hands the store to a second
 * holder by force while the first still runs, which is the collision with an extra step. A refused open
 * says which client holds the store and stops there; the person closes that tab.
 *
 * ── THE FLOOR ────────────────────────────────────────────────────────────────────────────────────
 * An engine without `navigator.locks` refuses to open the store. A missing platform cap cannot prove the
 * one-holder law, so it cannot authorize a holder.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/device-capabilities-2026#/pattern-integrity-rhymes
 */

/** One lock the platform reports as held. */
export interface HeldLockInfo {
  readonly name:     string;
  readonly mode:     string;
  readonly clientId: string;
}

/** The lock surface the door reads — injected so a test drives a host that has none. */
export interface LockHost {
  request(
    name: string,
    options: { ifAvailable?: true; mode?: "shared" | "exclusive" },
    callback: (lock: { name: string } | null) => Promise<unknown> | unknown,
  ): Promise<unknown>;
  query?(): Promise<{ held?: ReadonlyArray<HeldLockInfo> }>;
}

/** Read `navigator.locks`, or null where the engine offers none. */
export function ambientLocks(): LockHost | null {
  return (globalThis as unknown as { navigator?: { locks?: LockHost } }).navigator?.locks ?? null;
}

/**
 * THE FOUR LOCK NAMES, ONE HOME. Two builds of this site exclude each other from one store only while both ask the SAME
 * names, so a rename lets two generations open one store. `tests/vessel-lock-names.test.ts` pins each name to its bytes; a
 * rename moves that witness in the same change, where a reader sees it.
 */
/** The lock name a vessel store answers to — one per store, per origin. */
export function vesselLockName(idbName: string): string {
  return `lares:vessel:${idbName}`;
}
/** The lock that chooses the one tab whose vessel worker owns the store (`floor-tab.ts`). */
export function vesselLeaderLockName(idbName: string): string {
  return `${vesselLockName(idbName)}:leader`;
}
/** The lock the vessel house holds for its life over one store (`vessel-sessions.ts`). */
export function vesselOwnerLockName(idbName: string): string {
  return `lares:vessel-owner:${idbName}`;
}
/** The lock a tab holds for its session's life; the vessel hears a lost tab when the platform hands it over. */
export function vesselSessionLockName(sessionId: string): string {
  return `lares:vessel-session:${sessionId}`;
}

export interface VesselLockHold {
  readonly name: string;
  /** True once the platform granted the lock. */
  readonly held: boolean;
  /** Give the lock back; resolves once the platform has let go. The browser also releases it when the
   *  holder's page goes away. */
  release(): Promise<void>;
}

/**
 * Hold the vessel store's lock for the caller's life, or refuse loud with the holder named.
 *
 * `ifAvailable` answers at once: the callback receives the lock, or null when another client holds it.
 * The callback's promise stays pending until `release()`, which is what keeps the lock held — the
 * platform releases a lock the moment its callback settles.
 */
export async function holdVesselLock(
  idbName: string,
  host: LockHost | null = ambientLocks(),
): Promise<VesselLockHold> {
  const name = vesselLockName(idbName);
  if (!host || typeof host.request !== "function") {
    throw new Error(
      `[vessel] cannot open store "${idbName}": this engine offers no Web Locks; one holder per store cannot be enforced.`,
    );
  }

  let endLife: () => void = () => {};
  const life = new Promise<void>((resolve) => { endLife = resolve; });
  let settled: Promise<unknown> = Promise.resolve();
  const granted = new Promise<boolean>((resolve, reject) => {
    settled = host.request(name, { ifAvailable: true }, (lock) => {
      resolve(lock !== null);
      // A granted lock rides the pending promise; a refused one settles the callback at once.
      return lock === null ? undefined : life;
    }).catch(reject);
  });

  let lockGranted: boolean;
  try {
    lockGranted = await granted;
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`[vessel] cannot acquire Web Lock for store "${idbName}" ("${name}"): ${detail}`);
  }
  if (lockGranted) {
    // Release settles the callback, and the platform lets go once the request promise resolves.
    return { name, held: true, release: async () => { endLife(); await settled; } };
  }

  const holder = await describeHolder(host, name);
  throw new Error(
    `[vessel] the store "${idbName}" is already held — lock "${name}" held by ${holder}. One holder per vessel ` +
    `store on this origin; close the other tab (or worker) before opening this vessel here.`,
  );
}

/** Name the client the platform reports holding the lock; "another client on this origin" when it cannot. */
async function describeHolder(host: LockHost, name: string): Promise<string> {
  if (typeof host.query !== "function") return "another client on this origin";
  try {
    const held = (await host.query()).held ?? [];
    const match = held.find((h) => h.name === name);
    return match ? `client ${match.clientId} (${match.mode})` : "another client on this origin";
  } catch {
    return "another client on this origin";
  }
}
