/**
 * browserWorkerHandle — wrap a Web Worker as a platform-blind VesselWorkerHandle
 * (mesh). Shared by the daemon VM wrapper and the island pool.
 */

import type { VesselWorkerHandle } from "@lararium/mesh/vessel-host";
import { holdOpfsChild } from "./opfs-hold.js";

export function browserWorkerHandle(w: Worker): VesselWorkerHandle {
  // A browser Worker gives no exit event: the exit this handle names is the one its own terminate makes.
  const exits = new Set<(why: string) => void>();
  // The island reads the origin's OPFS: a reset's release asks it to let go before this realm answers (`opfs-hold.ts`).
  const forget = holdOpfsChild(w);
  return {
    post: (msg, transfer) => w.postMessage(msg, (transfer ?? []) as Transferable[]),
    listen: (cb) => {
      const fn = (e: MessageEvent): void => cb(e.data);
      w.addEventListener("message", fn);
      return () => w.removeEventListener("message", fn);
    },
    onError: (cb) => {
      const fn = (e: Event): void => {
        const ev = e as ErrorEvent;
        // Heard here, it stops here: an error left standing climbs to the page, which would read one failed island as the whole vessel.
        e.preventDefault();
        // Surface the real worker throw on the MAIN console (the worker's own console
        // doesn't bubble reliably; ErrorEvent.message is often empty for module workers).
        console.error("[worker-handle] worker error:", ev.message, "@", ev.filename, ev.lineno, ev.error);
        cb(new Error(ev.message || (ev.error instanceof Error ? ev.error.message : "") || "[browser-worker] error"));
      };
      w.addEventListener("error", fn);
      return () => w.removeEventListener("error", fn);
    },
    onExit: (cb) => { exits.add(cb); return () => { exits.delete(cb); }; },
    terminate: () => {
      forget();
      w.terminate();
      const heard = [...exits]; exits.clear();
      for (const cb of heard) cb("the island exited (terminated)");
    },
  };
}

/** The browser island-host parts shared by the daemon VM and the pool: a global MessageChannel
 *  port pair, and a module-Worker spawned + wrapped as a VesselWorkerHandle. */
export function browserNewSyncChannel(): { mainPort: MessagePort; syncPort: MessagePort } {
  const { port1, port2 } = new MessageChannel();
  return { mainPort: port1, syncPort: port2 };
}

export function browserSpawnWorker(url: string | URL, name?: string): VesselWorkerHandle {
  return browserWorkerHandle(new Worker(url, { type: "module", ...(name ? { name } : {}) }));
}
