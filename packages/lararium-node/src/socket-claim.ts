/**
 * socket-claim — the house's one OS-native primitive for "exactly one holder on a name, with no
 * lockfile and no pid file standing beside it."
 *
 * Extracted from `owned-store.ts`'s `claimStore`/`bindClaim` (where the doctrine is spelled out at
 * length) so every exclusive-holder-by-name claim in this house rides ONE implementation instead of
 * a parallel re-derivation — `owned-store.ts`'s own rendezvous socket, and `reality-tunnel/lock.ts`'s
 * settings.json write-lock (which carried a hand-rolled pid-file lock with a pid-reuse hole and a
 * pid-namespace hole — see M6) among them.
 *
 * THE RENDEZVOUS NAME IS THE CLAIM. A holder binds a private staging socket, then hard-links that
 * socket onto the claimed name (`link` refuses a name that already stands). A second claimant finds
 * the name answering and refuses by name; a name that stands but nobody answers reads as a corpse,
 * and exactly one claimant reaps it under a grave it holds as a claim of its own. No pid is ever read
 * and no clock decides absence: the kernel frees a dead holder's listener, so a connect refused names
 * the death and a held connection closing announces it. Neither pid reuse nor a pid namespace split
 * (a container on one kernel) can lie.
 *
 * Meme: lar:///ha.ka.ba/lararium/node/socket-claim
 */

import { createConnection, createServer, type Server, type Socket } from "node:net";
import { chmodSync, closeSync, existsSync, linkSync, lstatSync, mkdirSync, openSync, unlinkSync, watch, type Stats } from "node:fs";
import { randomUUID } from "node:crypto";
import { basename, dirname, join } from "node:path";

/** A claim on `path` that another holder answers for. The claim opened nothing and wrote nothing. */
export class NameHeld extends Error {}

/** A grave another claimant holds while it reaps a dead holder's name. A claimant that meets it waits on its release. */
export class NameReaping extends NameHeld {}

/** A name that cannot fit `sun_path` and has no anchor to shorten it. Never truncated, never a pid file. */
export class NameTooLong extends Error {}

/** Bytes of `sun_path` a claim's own path may use: 107 usable, less the staging suffix `.<pid>.<8 hex>.<uid>` bindName appends. */
const CLAIM_PATH_BUDGET = 107 - 24;

/**
 * Name `name` under `dir` through an open descriptor on `dir` — `/proc/self/fd/<fd>/<name>` — so a claim under
 * a deep directory fits `sun_path` (108 bytes): `listen`, `link` and `connect` all work through that spelling.
 * The descriptor stays open until `release()`; release the claim FIRST, then the anchor. Where `/proc/self/fd`
 * does not stand, the absolute path serves while it fits; past the budget this throws {@link NameTooLong}.
 */
export function anchoredName(dir: string, name: string): { path: string; release(): void } {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  let fd = -1;
  try { fd = openSync(dir, "r"); } catch { /* no anchor; the absolute path decides below */ }
  if (fd >= 0) {
    const via = `/proc/self/fd/${fd}`;
    if (existsSync(via)) {
      let closed = false;
      return { path: `${via}/${name}`, release() { if (!closed) { closed = true; try { closeSync(fd); } catch { /* gone */ } } } };
    }
    try { closeSync(fd); } catch { /* gone */ }
  }
  const abs = join(dir, name);
  if (Buffer.byteLength(abs) > CLAIM_PATH_BUDGET) {
    throw new NameTooLong(`${abs} is ${Buffer.byteLength(abs)} bytes; a socket name past ${CLAIM_PATH_BUDGET} cannot bind here and /proc/self/fd does not stand to shorten it`);
  }
  return { path: abs, release() { /* nothing opened */ } };
}

/** A held claim on a name. */
export interface ClaimedName {
  readonly path: string;
  /** The listening server bound at `path`. Attach connection handling before or after claiming;
   *  `onConnection` (if passed to {@link claimName}) is already wired by the time this resolves. */
  readonly server: Server;
  /** Free the name for the next holder: unlink it only while it still carries this holder's own
   *  inode, then close the server. Safe to call more than once (idempotent). */
  readonly release: () => Promise<void>;
}

/**
 * What a claimant says when it meets ANOTHER claimant's grave over the corpse it would reap. The grave's path
 * rides each word, so a hearer names what stands on disk.
 *   · `waits`: a live reaper answers at the grave; this claimant holds a connection to it until that
 *     connection closes (the reaper's release or its death).
 *   · `cleared`: the corpse moved while it waited; the earlier reaper finished, and this one steps back to
 *     claim again.
 *   · `took-over`: the grave stood and answered nobody (its reaper died mid-reap); this claimant reaped that
 *     grave, holds it now, and reaps next.
 */
export interface ReapWord {
  readonly kind: "waits" | "cleared" | "took-over";
  readonly grave: string;
}

export interface ClaimNameOptions {
  /** Handle each connection reaching this holder. Default: accept and end at once (a pure presence
   *  lock — the use `reality-tunnel/lock.ts`'s settings.json write-lock makes of this primitive). */
  readonly onConnection?: (sock: Socket) => void;
  /** Build the refusal thrown when another holder answers. Default names `path` alone. */
  readonly refuse?: () => NameHeld;
  /** Wait out the current holder rather than refusing: the claim tries again when the holder's held connection closes
   *  (its release or its death) or the name itself moves in its directory (an unlink, a fresh link), forever. A holder
   *  that hangs up on every caller and then dies without unlinking gives this platform nothing to observe: that wait
   *  stays held until the caller's `signal` ends it. No clock retries. Default false (refuse at once). */
  readonly await?: boolean;
  /** Hears each reading this claim takes of another claimant's grave ({@link ReapWord}). A hearer that throws
   *  changes nothing of the claim. */
  readonly onReap?: (word: ReapWord) => void;
  /** Under `await`: an aborted signal ends the wait with the refusal. The caller names the bound (a LIVENESS span for
   *  a holder wedged alive); the claim reads no clock. */
  readonly signal?: AbortSignal;
}

const uidOf = (): number => process.getuid?.() ?? 0;

/**
 * Whether something answers at `path`. Only a refused or absent socket reads as no answer — a
 * corpse, never a holder; any other connect fault (a listener's full backlog) reads as a holder,
 * so no claimant reaps a live name.
 */
export function answers(path: string): Promise<boolean> {
  return new Promise((resolve) => {
    const sock = createConnection(path);
    sock.once("connect", () => { sock.destroy(); resolve(true); });
    sock.once("error", (err: NodeJS.ErrnoException) => resolve(!(err.code === "ECONNREFUSED" || err.code === "ENOENT")));
  });
}

/** Resolve once the holder at `path` lets go: its release closes the connection, and so does its death. */
export function letGo(path: string, stop?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const sock = createConnection(path);
    sock.once("error", () => resolve());
    sock.once("close", () => resolve());
    // A look that ended another way drops its connection, so a long wait leaves none standing.
    stop?.addEventListener("abort", () => { sock.destroy(); resolve(); }, { once: true });
  });
}

function listen(server: Server, path: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const onError = (err: Error): void => { server.off("listening", onListening); reject(err); };
    const onListening = (): void => { server.off("error", onError); resolve(); };
    server.once("error", onError);
    server.once("listening", onListening);
    server.listen(path);
  });
}

const statOf = (path: string): Stats | null => {
  try { return lstatSync(path); } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw err;
  }
};
const sameInode = (a: Stats | null, b: Stats | null): boolean => a !== null && b !== null && a.ino === b.ino && a.dev === b.dev;
const unlinkIfPresent = (path: string): void => {
  try { unlinkSync(path); } catch (err) { if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err; }
};

/** A grave holds every caller's connection open: the reaper's release closes it, and so does the reaper's death. */
const holdOpen = (): void => { /* the release or the death closes it */ };

/**
 * Reap the corpse `seen` standing at `path`, as the one claimant that reaps that inode. THE GRAVE IS A CLAIM OF ITS OWN:
 * its name derives from the corpse's inode, so every claimant racing this corpse contends for ONE grave, and the reaper
 * holds that grave as a listening socket (`bindName`) for the reap's length. Only the grave's holder unlinks `path`, and
 * only while `path` still carries the corpse's inode.
 *
 * A REAPER'S DEATH ARRIVES AS AN EVENT. A claimant that meets a grave a live reaper answers at connects to it and waits;
 * the kernel closes that connection when the reaper releases or dies, never a patience reading. A grave that stands and
 * answers nobody names a reaper that died mid-reap: it reads as a corpse of its own, and the next claim on it reaps it
 * by this same law (the grave's grave), so no grave ever strands a name.
 */
async function reapCorpse(path: string, seen: Stats, refuse: () => NameHeld, onReap?: (word: ReapWord) => void): Promise<void> {
  const grave = `${path}.${seen.ino}.reap`;
  const say = (kind: ReapWord["kind"]): void => { try { onReap?.({ kind, grave }); } catch { /* a hearer never moves the claim */ } };
  const live = (): NameReaping => new NameReaping(`${grave} has a live reaper answering — it reaps ${path}`);
  let held: ClaimedName;
  for (;;) {
    if (!sameInode(statOf(path), seen)) return;
    if (await answers(path)) throw refuse();
    const deadGrave = statOf(grave) !== null && !(await answers(grave));
    try {
      held = await bindName(grave, { onConnection: holdOpen }, live);
      if (deadGrave) say("took-over");
      break;
    } catch (err) {
      if (!(err instanceof NameReaping)) throw err;
      say("waits");
      await letGo(grave);
      if (!sameInode(statOf(path), seen)) { say("cleared"); return; }
    }
  }
  try {
    if (sameInode(statOf(path), seen)) unlinkIfPresent(path);
  } finally { await held.release(); }
}

/**
 * Resolve once the name at `path` moves in its directory (an unlink, a link, a rename over it). The watch stands before
 * the caller reads the name again, so a move between the read and the wait still wakes it. A directory the platform will
 * not watch leaves this pending: the caller's other events, or its signal, end the wait.
 */
export function nameMoved(path: string, stop: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const name = basename(path);
    try {
      const watcher = watch(dirname(path), (_event, changed) => { if (changed === null || String(changed) === name) { watcher.close(); resolve(); } });
      watcher.on("error", () => { watcher.close(); });
      stop.addEventListener("abort", () => { watcher.close(); resolve(); }, { once: true });
    } catch { /* no observation here: the wait stays held */ }
  });
}

/**
 * Claim `path`: bind it exclusively, or refuse by name when a holder already answers there (or,
 * with `opts.await`, wait out that holder and retry). A socket file nobody answers at reads as a
 * corpse, and exactly one racing claimant replaces it.
 */
export async function claimName(path: string, opts: ClaimNameOptions = {}): Promise<ClaimedName> {
  const refuse = opts.refuse ?? (() => new NameHeld(`${path} already has a holder answering — nothing claimed`));
  for (;;) {
    try { return await bindName(path, opts, refuse); }
    catch (err) {
      if (!(err instanceof NameHeld) || !opts.await) throw err;
      if (opts.signal?.aborted) throw refuse();
      const look = new AbortController();
      try {
        // SUBSCRIBE, THEN READ: the watch on the name stands before this look asks whether the holder still answers.
        const moved = nameMoved(path, look.signal);
        const aborted = new Promise<void>((r) => { if (opts.signal?.aborted) r(); else opts.signal?.addEventListener("abort", () => r(), { once: true }); });
        // The holder let go between the bind and this look: claim again.
        if (!(await answers(path))) continue;
        await Promise.race([letGo(path, look.signal), moved, aborted]);
        if (opts.signal?.aborted) throw refuse();
        // A HANG-UP ALONE SAYS NOTHING. A holder that ends every caller closed this connection and still answers: the
        // look waits on the name's own move, and never dials again while the holder works.
        if (await answers(path)) await Promise.race([moved, aborted]);
        if (opts.signal?.aborted) throw refuse();
      } finally { look.abort(); }
    }
  }
}

async function bindName(path: string, opts: ClaimNameOptions, refuse: () => NameHeld): Promise<ClaimedName> {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const server = createServer(opts.onConnection ?? ((sock) => { try { sock.end(); } catch { /* gone */ } }));
  const open = new Set<Socket>();
  server.on("connection", (sock) => { open.add(sock); sock.on("close", () => open.delete(sock)); });

  const staging = `${path}.${process.pid}.${randomUUID().slice(0, 8)}.${uidOf()}`;
  await listen(server, staging);
  const close = (): Promise<void> => new Promise((resolve) => {
    for (const sock of open) sock.destroy();
    server.close(() => resolve());
  });
  let own: Stats | null;
  try {
    try { chmodSync(staging, 0o600); } catch { /* best-effort */ }
    own = statOf(staging);
    for (;;) {
      try { linkSync(staging, path); break; }
      catch (err) { if ((err as NodeJS.ErrnoException).code !== "EEXIST") throw err; }
      const seen = statOf(path);
      if (seen === null) continue;
      if (await answers(path)) throw refuse();
      await reapCorpse(path, seen, refuse, opts.onReap);
    }
  } catch (err) {
    await close();
    throw err;
  } finally {
    unlinkIfPresent(staging);
  }

  const dropIfOurs = (): void => {
    try { if (sameInode(statOf(path), own)) unlinkSync(path); } catch { /* gone already */ }
  };
  process.once("exit", dropIfOurs);
  let released: Promise<void> | null = null;
  return {
    path,
    server,
    release: () => {
      released ??= (async () => {
        process.off("exit", dropIfOurs);
        dropIfOurs();
        await close();
      })();
      return released;
    },
  };
}
