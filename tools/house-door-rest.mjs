/** Node socket-watch adapter for the isomorphic house wait. */
import { existsSync, watch } from 'node:fs';
import { dirname } from 'node:path';

// THE BUILD LOADS AT THE REST, never at the module's load: the forge's launcher imports this file before any build stands, and a
// missing dist once ended every start (2026-12-20). With no build the paced fallback alone carries the wait.
export async function restOnDoor(pace) {
  let dir = '';
  try { dir = dirname((await import('../packages/lares-cli/dist/src/local-connector.js')).udsSocketPath()); } catch { /* no build, or no host-visible socket */ }
  return new Promise(resolve => {
    let watcher, timer;
    const done = () => { clearTimeout(timer); watcher?.close(); resolve(); };
    try { if (dir && existsSync(dir)) watcher = watch(dir, done); } catch { /* fallback pace */ }
    // clockless: P — the timer paces probes when no socket event reaches this process.
    timer = setTimeout(done, pace);
  });
}
