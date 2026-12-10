/**
 * opfs-hold — this realm's own OPFS handles, counted, and the owner's word that it let them go
 * (lar:///ha.ka.ba/lares/docs/pono/browser-vessel-lift#/the-reset; clockless pattern E, the owner speaks).
 *
 * A worker that dies holds its open OPFS handles until the engine finishes tearing its thread down, and that lands after
 * `terminate()` returns and after the worker's Web Locks free: a burn that removes `cas/` in that gap refuses
 * (NoModificationAllowedError). So no reset terminates an OPFS holder cold. The page asks its vessel worker to RELEASE first:
 * each realm shuts its gate (an open after the word refuses `opfs-released`), lets every handle in flight close, asks each
 * worker it spawned to do the same, and only then answers. The page terminates the worker after that answer, so no handle
 * rides the teardown, and the ceremony's burn reads the files free.
 *
 * Every OPFS span in this package (a sync read handle, a writable) runs inside `holdOpfs`. A span opens and closes within one
 * call, so the count reaches zero on its own once the gate shuts: nothing waits on a clock.
 */

/** The word every realm's release rides, a reply port beside it. */
export const OPFS_RELEASE = "opfs:release" as const;
/** The answer a realm sends on that reply port once it holds no OPFS handle and opens no more. */
export const OPFS_RELEASED = "opfs:released" as const;

/** An open asked after the realm released its OPFS. */
export class OpfsReleased extends Error {
  override readonly name = "OpfsReleased";
  readonly refusal = "opfs-released";
  constructor() { super("opfs-released: this realm let go of the origin's files for a reset; it opens no more"); }
}

let inFlight = 0;
let released = false;
const drained: (() => void)[] = [];
/** The workers this realm spawned and has not ended: each answers the release before this realm does. */
const children = new Set<{ postMessage(msg: unknown, transfer: Transferable[]): void }>();

/** Run one OPFS span (open a handle, use it, close it) under this realm's count; refuses once the realm released. */
export async function holdOpfs<T>(span: () => Promise<T>): Promise<T> {
  if (released) throw new OpfsReleased();
  inFlight++;
  try { return await span(); } finally {
    inFlight--;
    if (released && inFlight === 0) for (const settle of drained.splice(0)) settle();
  }
}

/** Name a worker this realm spawned, so its release precedes this realm's answer; answers the call that forgets it. */
export function holdOpfsChild(worker: { postMessage(msg: unknown, transfer: Transferable[]): void }): () => void {
  children.add(worker);
  return () => { children.delete(worker); };
}

/** Ask one worker to release, and settle on its answer. A worker that never answers holds the release open, as it holds the files. */
function releaseChild(worker: { postMessage(msg: unknown, transfer: Transferable[]): void }): Promise<void> {
  const { port1, port2 } = new MessageChannel();
  const answered = new Promise<void>((resolve) => { port1.onmessage = () => { port1.close(); resolve(); }; });
  worker.postMessage({ t: OPFS_RELEASE }, [port2]);
  return answered;
}

/** Shut this realm's gate, let every span in flight close, and release every worker it spawned; settles when none holds a handle. */
export async function releaseOpfs(): Promise<void> {
  released = true;
  const own = inFlight === 0 ? Promise.resolve() : new Promise<void>((resolve) => { drained.push(resolve); });
  await Promise.all([own, ...[...children].map(releaseChild)]);
}

/** Whether this realm released: a span that opened its handle across the word closes it unread (`OpfsReleased`). */
export function opfsReleased(): boolean { return released; }

/** Whether a message names the release word. */
export function isOpfsRelease(data: unknown): boolean {
  return (data as { t?: unknown } | null)?.t === OPFS_RELEASE;
}

/**
 * Answer the release on this worker's own port: the first listener a worker entry stands, so the word never reaches the body's
 * own handlers. It releases this realm (and its children) and answers on the reply port the word carried.
 */
export function answerOpfsRelease(scope: { addEventListener(type: "message", l: (e: MessageEvent) => void): void }): void {
  scope.addEventListener("message", (e: MessageEvent) => {
    if (!isOpfsRelease(e.data)) return;
    e.stopImmediatePropagation();
    const reply = e.ports[0];
    void releaseOpfs().then(() => reply?.postMessage({ t: OPFS_RELEASED }));
  });
}
