/**
 * page-ward — A SHARED KEEPER BORROWS A PAGE TO START A WARD ACT'S WORKER.
 *
 * A keeper every tab shares runs in a `SharedWorker`, and Chromium offers that scope no `Worker`. A ward act still wants a worker
 * of its own, fresh for one act (`browser-ward.ts`). So the keeper asks a page that stands at its door: the page starts the
 * worker and hands it the act's port unread. The request, the typed route and the answer cross that port between the keeper and
 * the worker alone.
 *
 * WHO LEARNS THAT A PAGE LEFT: a page holds one Web Lock for its life and tells the keeper its name. The keeper waits for that
 * lock; once it answers, the page left, and each act the page carried refuses `ward-worker-failed`. No clock reads here.
 *
 * Both halves stand in this one module, so the words they say to each other rest in one place. It imports nothing at evaluation.
 */
import type { WardWorkerHandle, WardWorkerSpawn } from "./browser-ward.js";
export type { WardWorkerHandle, WardWorkerSpawn };

/** Either end of a page's door to the keeper: a tab's port, as the keeper or the page holds it. */
export interface WardDoor {
  postMessage(message: unknown, transfer?: Transferable[]): void;
  addEventListener(type: "message", listener: (event: MessageEvent) => void): void;
}
/** Start one act's worker from a scope that offers `Worker`: a page, or the keeper one page holds to itself. */
export const startWardWorker: WardWorkerSpawn = () => new Worker(new URL("./ward.worker.js", import.meta.url), { type: "module" });

type WardSaid =
  | { readonly t: "ward:page"; readonly lock: string }      // page to keeper: this lock stands while the page does
  | { readonly t: "ward:start"; readonly act: number }      // keeper to page, with the act's port
  | { readonly t: "ward:end"; readonly act: number }        // keeper to page: end that worker
  | { readonly t: "ward:failed"; readonly act: number };    // page to keeper: that worker failed to load or threw
export interface WardLocks { request(name: string, held: () => unknown): Promise<unknown> }

/** THE PAGE'S HALF: start and end the workers the keeper asks for, for this document's life. */
export function servePageWards(door: WardDoor, { locks, name, spawn = startWardWorker }: { readonly locks: WardLocks; readonly name: string; readonly spawn?: WardWorkerSpawn }): void {
  const workers = new Map<number, WardWorkerHandle>();
  const say = (said: WardSaid): void => door.postMessage(said);
  const end = (act: number): void => { workers.get(act)?.terminate(); workers.delete(act); };
  door.addEventListener("message", (event) => {
    const said = event.data as WardSaid | null;
    if (said?.t === "ward:end") { end(said.act); return; }
    const port = event.ports[0];
    if (said?.t !== "ward:start" || !port) return;
    const { act } = said;
    try {
      const worker = spawn();
      workers.set(act, worker);
      worker.onerror = () => { end(act); say({ t: "ward:failed", act }); };
      worker.postMessage(null, [port]);
    } catch { end(act); say({ t: "ward:failed", act }); }
  });
  // The page names its lock only once it holds it: a lock named sooner could reach the keeper's hand first and read as a page that left.
  void locks.request(name, () => { say({ t: "ward:page", lock: name }); return new Promise(() => {}); }).catch(() => {});
}

/** THE KEEPER'S HALF: the pages that stand at its door, and a spawn that runs each act's worker through the newest of them. */
export function pageWards(locks: WardLocks): { attach(door: WardDoor): void; readonly spawn: WardWorkerSpawn } {
  const pages = new Set<WardDoor>();
  const acts = new Map<number, { readonly page: WardDoor | null; readonly handle: WardWorkerHandle }>();
  let next = 1;
  const fail = (act: number): void => { const one = acts.get(act); acts.delete(act); one?.handle.onerror?.({} as ErrorEvent); };
  return {
    attach(door) {
      pages.add(door);
      door.addEventListener("message", (event) => {
        const said = event.data as WardSaid | null;
        if (said?.t === "ward:failed") { fail(said.act); return; }
        if (said?.t !== "ward:page") return;
        void locks.request(said.lock, () => undefined).then(() => {
          pages.delete(door);
          for (const [act, one] of [...acts]) if (one.page === door) fail(act);
        }).catch(() => {});
      });
    },
    spawn: () => {
      const page = [...pages].at(-1) ?? null, act = next++;
      const handle: WardWorkerHandle = {
        postMessage: (_first, transfer) => { if (page) page.postMessage({ t: "ward:start", act } satisfies WardSaid, transfer); else fail(act); },
        terminate: () => { if (acts.delete(act)) page?.postMessage({ t: "ward:end", act } satisfies WardSaid); },
        onerror: null,
      };
      acts.set(act, { page, handle });
      return handle;
    },
  };
}
