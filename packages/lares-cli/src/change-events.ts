/**
 * change-events — one latched wake-up for "something this wait reads may have changed", fed by events alone.
 *
 * A wait that reads a log, a socket's presence or a child's exit asks `changed()` between reads: it resolves at the next
 * file-watch event on a watched directory (a log line appended, a socket file created) or at the child's exit, and
 * resolves at once where an event landed since the last ask, so no event slips between a read and the next ask. A
 * spurious wake costs one extra read and decides nothing. No clock rides here: a node that never writes and never exits
 * leaves the wait open, and the caller (a person or a spirit) may interrupt it. The watch holds the process open until
 * `close()`, so every caller closes it once its wait ends.
 */
import { watch, type FSWatcher } from "node:fs";
import { dirname } from "node:path";

/** What a child process offers a wait: one exit event. */
export interface ExitEvents { once(event: "exit", listener: () => void): unknown }

export interface ChangeEvents {
  /** Resolves at the next change event (at once where one landed since the last ask). */
  readonly changed: () => Promise<void>;
  /** Wake the wait by hand (a caller's own event: a socket's close, a promise's settle). */
  readonly notify: () => void;
  /** Stop watching. */
  readonly close: () => void;
}

/** Watch each path's directory (so a file created after the watch starts still wakes the wait) and the optional child's exit. */
export function watchChanges(paths: readonly string[], child?: ExitEvents): ChangeEvents {
  let latched = false;
  let waiter: (() => void) | null = null;
  const notify = (): void => {
    if (waiter !== null) { const w = waiter; waiter = null; w(); } else latched = true;
  };
  const watchers: FSWatcher[] = [];
  for (const dir of new Set(paths.map((p) => dirname(p)))) {
    // PERSISTENT: the watch holds the process open while a wait stands. The caller's child rides unref'd, so with an
    // unpersistent watch an open wait held no handle, the loop drained and the process ended 0 with nothing printed.
    try { watchers.push(watch(dir, { persistent: true }, notify)); } catch { /* an absent directory raises no events; the reads still run on every other event */ }
  }
  child?.once("exit", notify);
  return {
    changed: () => new Promise<void>((resolve) => {
      if (latched) { latched = false; resolve(); return; }
      waiter = resolve;
    }),
    notify,
    close: () => { for (const w of watchers) { try { w.close(); } catch { /* closed */ } } },
  };
}
