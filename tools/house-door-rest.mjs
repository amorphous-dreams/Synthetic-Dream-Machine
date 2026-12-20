/** Node socket-watch adapter for the isomorphic house wait. */
import { existsSync, watch } from 'node:fs';
import { dirname } from 'node:path';
import { udsSocketPath } from '../packages/lares-cli/dist/src/local-connector.js';

export function restOnDoor(pace) {
  let dir = '';
  try { dir = dirname(udsSocketPath()); } catch { /* no host-visible socket */ }
  return new Promise(resolve => {
    let watcher, timer;
    const done = () => { clearTimeout(timer); watcher?.close(); resolve(); };
    try { if (dir && existsSync(dir)) watcher = watch(dir, done); } catch { /* fallback pace */ }
    // clockless: P — the timer paces probes when no socket event reaches this process.
    timer = setTimeout(done, pace);
  });
}
