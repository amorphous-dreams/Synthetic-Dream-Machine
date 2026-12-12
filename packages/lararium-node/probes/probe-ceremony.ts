/**
 * probe-ceremony — the shared harness every civic-protocol container probe runs on. Collapses the
 * volume-handshake boilerplate the burn / kahu-custody / kahu-recovery probes each re-rolled: a
 * pet-named-file ceremony over a shared volume, role-dispatched, verdict-by-exit-code.
 *
 * The harness IS the pattern-integrity triangle, made a test primitive: NAMELESS ENTITIES (the roles
 * carry no identity beyond the cap-role the env names) address each other ONLY through PET-NAMED FILES
 * in the shared volume (never a global registry), and each side reads its OWN local view of that volume
 * (NO GLOBAL NOW — a `waitFor` watches the island's own disk, never a clock). The volume is the
 * causal island's tideline; the marks are the only sync. Every file publishes WHOLE (written beside its name, then
 * renamed onto it), so a name that stands names complete bytes and its arrival reads as one event.
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync, watch } from "node:fs";
import { basename, dirname, join } from "node:path";

export const envOf = (k: string, d = ""): string => process.env[k] ?? d;

/** Publish `text` at `path` whole: write beside the name, then rename onto it. */
export function publishWhole(path: string, text: string): void {
  const part = `${path}.${process.pid}.part`;
  writeFileSync(part, text);
  renameSync(part, path);
}

/**
 * Wait for the file at `path` and answer its text. THE WATCH STANDS FIRST: the parent directory's watch opens before the
 * first read, so a file published between the read and the wait still wakes it; each directory event (a named one for this
 * file, or one the platform leaves unnamed) reads again. No attempt count and no clock ends the wait: a file that never
 * comes leaves it pending, and the harness owner's cancellation (`signal`, or the container's own stop) ends it by name.
 */
export function awaitFile(path: string, opts: { signal?: AbortSignal; onWait?: () => void } = {}): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const name = basename(path);
    const read = (): string | null => {
      if (!existsSync(path)) return null;
      try { return readFileSync(path, "utf8"); } catch { return null; }
    };
    let done = false;
    const settle = (act: () => void): void => {
      if (done) return;
      done = true;
      watcher.close();
      opts.signal?.removeEventListener("abort", onAbort);
      act();
    };
    const look = (): void => { const text = read(); if (text !== null) settle(() => resolve(text)); };
    const onAbort = (): void => settle(() => reject(new Error(`cancelled awaiting ${name}`)));
    const watcher = watch(dirname(path), (_event, changed) => { if (changed === null || String(changed) === name) look(); });
    watcher.on("error", (err) => settle(() => reject(err)));
    if (opts.signal?.aborted) { onAbort(); return; }
    opts.signal?.addEventListener("abort", onAbort, { once: true });
    look();
    if (!done) opts.onWait?.();
  });
}
export const b64 = (u: Uint8Array): string => Buffer.from(u).toString("base64");
export const unb64 = (s: string): Uint8Array => new Uint8Array(Buffer.from(s, "base64"));

/** The shared-volume handshake: put/read text + bytes, drop a mark, wait for a pet-named file to appear. */
export class ProbeVolume {
  constructor(private readonly dir: string, private readonly tag = "") {
    mkdirSync(dir, { recursive: true });
  }
  path(name: string): string { return join(this.dir, name); }
  has(name: string): boolean { return existsSync(this.path(name)); }
  mark(name: string): void { publishWhole(this.path(name), "ok"); }
  putText(name: string, text: string): void { publishWhole(this.path(name), text); }
  putBytes(name: string, bytes: Uint8Array): void { publishWhole(this.path(name), b64(bytes)); }
  readText(name: string): string { return readFileSync(this.path(name), "utf8"); }
  readBytes(name: string): Uint8Array { return unb64(readFileSync(this.path(name), "utf8")); }

  /** Wait on the volume's own events (no global now) for a pet-named file; answer its text. `signal` cancels by name. */
  waitFor(name: string, label: string, signal?: AbortSignal): Promise<string> {
    return awaitFile(this.path(name), {
      ...(signal ? { signal } : {}),
      onWait: () => console.log(`[probe]${this.tag ? ` (${this.tag})` : ""} awaiting ${label}…`),
    });
  }
}

/**
 * Dispatch a role-driven probe: the env names which cap-role this nameless entity picks up (default =
 * the first role). Runs the handler; a throw exits FATAL(1) — the verdict rides the exit code. Roles
 * that carry the verdict `process.exit(0)` themselves; a background role returns and the caller exits.
 */
export async function runProbeRole(roleEnv: string, roles: Record<string, () => Promise<void>>): Promise<void> {
  const role = envOf(roleEnv, Object.keys(roles)[0]!);
  const handler = roles[role];
  if (!handler) { console.error(`[probe] unknown role: ${role}`); process.exit(1); }
  try { await handler(); }
  catch (e) { console.error(`[probe] (${role}) ✗ FATAL:`, e); process.exit(1); }
}
