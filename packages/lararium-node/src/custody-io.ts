/**
 * custody-io — THE PRODUCTION `CustodyIo`: the sealed writer's port over the real filesystem, spanning the three
 * homes one vessel's carriers rest in (identity, storage, seal).
 *
 * ── WHAT THE PORT PROMISES, AND HOW THIS ONE KEEPS IT ───────────────────────────────────────────
 *   `write`   — whole or not at all, durably: a sibling temp (mode 0600) → fsync the file → rename → fsync the
 *               directory. A fault removes the temp and rethrows; the prior bytes stand.
 *   `rename`  — one atomic `rename(2)`, then a directory fsync of the destination (and of the source's directory
 *               when it differs). A cross-device rename faults loudly (`EXDEV`), never copies: two files is not one
 *               atomic step.
 *   `remove`  — `rm -f`: nothing standing is no fault.
 *   `list`    — EVERY regular file under EVERY home, recursively, as absolute paths. The founding census and the
 *               rotation census read it, and both refuse on a S-sealed file no record names; a list that skipped a
 *               subtree would let a stray seal hide there. A symlink is not followed (it lists as nothing, and its
 *               target is never read through it); an absent home lists nothing.
 *   `exclusive` — the ONE custody holder, across processes. A queue serializes callers inside this process; a socket
 *               claim beside the slot tree (`<identity>/s-slots.claim`) serializes processes, containers included.
 *               Not reentrant.
 *
 * ── THE CLAIM READS NO CLOCK AND NO PID ─────────────────────────────────────────────────────────
 * The holder is a socket claim (`claimName`) on `<identity>/s-slots.claim`, spelled through an open descriptor on the
 * identity home so a deep home fits `sun_path`. The kernel's own listener state decides live vs dead, so a reused pid,
 * a pid namespace split (a container beside a host process on the same bind mount) and a SIGKILLed holder's corpse all
 * read true: a corpse is reaped by exactly one claimant, a live holder in any namespace is waited on. The holder keeps
 * each contender's connection open until it lets go, so a contender waits on that connection's close (the holder's
 * release, or its death: the kernel closes a dead holder's connections) and claims again. No look counts and no clock
 * bounds the wait: a holder that never lets go leaves the contender waiting, and its caller may interrupt it.
 *
 * A WAIT NAMES ITS HOLDER. The holder writes its mark (`<pid>.<start tick>`, `disk-projector/temp-name`) as one line on each
 * contender's connection, and a contender that starts waiting says ONE line naming that pid and start tick (or, from a holder
 * that writes no mark, the claim alone once the connection closes), so a wedged wait reads by name.
 *
 * The claim is a socket, not a carrier: `list()` takes regular files only, so the census never meets it.
 */

import { closeSync, fsyncSync, mkdirSync, openSync, readFileSync, readdirSync, renameSync, rmSync, writeSync } from "node:fs";
import { randomUUID } from "node:crypto";
import type { Socket } from "node:net";
import { dirname, join } from "node:path";
import type { CustodyIo } from "@lararium/mesh/sealed-writer";
import { createConnection } from "node:net";
import { anchoredName, claimName, NameHeld } from "./socket-claim.js";
import { projectorTempWriter } from "./disk-projector/temp-name.js";
import { vesselCustodyHomes, type CustodyHomes } from "./vault-carriers.js";

/** The claim's name, in the identity home beside the slot tree. */
export const CUSTODY_CLAIM_NAME = "s-slots.claim";

function syncDir(dir: string): void {
  try {
    const fd = openSync(dir, "r");
    try { fsyncSync(fd); } finally { closeSync(fd); }
  } catch { /* a platform without directory fsync lands the rename durably on its own */ }
}

/** The production port. Construct it over the vessel's homes; every method works on absolute paths. */
export class FsCustodyIo implements CustodyIo {
  private chain: Promise<unknown> = Promise.resolve();

  /** `say` hears the one line a contender writes as it starts waiting on another holder; the default writes it to stderr. */
  constructor(readonly homes: CustodyHomes, private readonly opts: { readonly say?: (line: string) => void } = {}) {}

  /** The claim this port's holder takes, spelled by absolute path (for reading; the claim itself rides an anchored spelling). */
  claimPath(): string { return join(this.homes.identity, CUSTODY_CLAIM_NAME); }

  async read(path: string): Promise<Uint8Array | null> {
    try { return new Uint8Array(readFileSync(path)); }
    catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw err;   // an unreadable file is a fault to name, never an absence to write over
    }
  }

  async write(path: string, bytes: Uint8Array): Promise<void> {
    const dir = dirname(path);
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    const tmp = `${path}.${process.pid}.${randomUUID()}.io-tmp`;
    try {
      const fd = openSync(tmp, "wx", 0o600);
      try { writeFileSyncAll(fd, bytes); fsyncSync(fd); } finally { closeSync(fd); }
      renameSync(tmp, path);
      syncDir(dir);
    } catch (err) {
      try { rmSync(tmp, { force: true }); } catch { /* the write's error is the one owed */ }
      throw err;
    }
  }

  async rename(from: string, to: string): Promise<void> {
    renameSync(from, to);
    syncDir(dirname(to));
    if (dirname(from) !== dirname(to)) syncDir(dirname(from));
  }

  async remove(path: string): Promise<void> {
    rmSync(path, { force: true });
    syncDir(dirname(path));
  }

  async list(): Promise<readonly string[]> {
    const out: string[] = [];
    const walk = (dir: string): void => {
      let entries;
      try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
      for (const e of entries) {
        const p = join(dir, e.name);
        if (e.isFile()) out.push(p);
        else if (e.isDirectory()) walk(p);
      }
    };
    for (const home of new Set([this.homes.identity, this.homes.storage, this.homes.seal])) walk(home);
    return out.sort();
  }

  exclusive<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.chain.then(() => this.underFileLock(fn));
    this.chain = run.catch(() => undefined);
    return run;
  }

  private async underFileLock<T>(fn: () => Promise<T>): Promise<T> {
    const anchor = anchoredName(this.homes.identity, CUSTODY_CLAIM_NAME);
    try {
      const claim = await this.acquire(anchor.path);
      try { return await fn(); } finally { await claim.release(); }
    } finally { anchor.release(); }
  }

  /**
   * Claim the name, or wait on the holder that keeps it: the holder holds each contender's connection open until its
   * release closes it, and a dead holder's connection closes with it, so the close names the moment the name falls
   * free. A name that stands with no holder answering reads as a corpse: the connect refuses at once, and the next
   * claim reaps it.
   */
  private async acquire(path: string) {
    let told = false;
    const tell = (mark: string | null): void => {
      if (told) return;
      told = true;
      const holder = mark === null ? "names no holder mark" : `holder pid ${mark.split(".")[0]}, start tick ${mark.split(".")[1] ?? "unread"}`;
      (this.opts.say ?? ((line: string) => process.stderr.write(`${line}\n`)))(`[custody] waits on the claim at ${this.claimPath()}: ${holder}`);
    };
    for (;;) {
      try { return await claimName(path, { onConnection: holdUntilRelease }); }
      catch (err) {
        if (!(err instanceof NameHeld)) throw err;
        await waitOnHolder(path, tell);
      }
    }
  }
}

/** A contender's connection stays open while this holder keeps the claim; the claim's release closes it. The holder names
 *  itself first: its mark, one line. */
function holdUntilRelease(sock: Socket): void {
  sock.on("error", () => { /* a contender that hung up first */ });
  sock.write(`${projectorTempWriter()}\n`);
}

/** Resolve once the holder at `path` lets go (its release or its death closes the connection). The holder's mark line, or
 *  the close of a connection that stood where none came, reaches `tell`. */
function waitOnHolder(path: string, tell: (mark: string | null) => void): Promise<void> {
  return new Promise((resolve) => {
    const sock = createConnection(path);
    let heard = "";
    sock.on("data", (chunk: Buffer) => {
      heard += chunk.toString("utf8");
      const end = heard.indexOf("\n");
      if (end >= 0 && /^\d+(?:\.\d+)?$/.test(heard.slice(0, end))) tell(heard.slice(0, end));
    });
    // Only a connection that stood names a holder: a refused connect met no holder (a corpse mid-reap), so it tells nothing.
    let stood = false;
    sock.once("connect", () => { stood = true; });
    sock.once("error", () => resolve());
    sock.once("close", () => { if (stood) tell(null); resolve(); });
  });
}

function writeFileSyncAll(fd: number, bytes: Uint8Array): void {
  let off = 0;
  while (off < bytes.length) off += writeSync(fd, bytes, off, bytes.length - off);
}

/** The port over the running vessel's own homes. */
export function vesselCustodyIo(): FsCustodyIo {
  return new FsCustodyIo(vesselCustodyHomes());
}
