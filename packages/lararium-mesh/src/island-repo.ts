/**
 * island-repo — a wiki's worker opens its Repo over the port its vessel handed it.
 *
 * The worker keeps no store, holds no key and meets no peer: the vessel's one backend rests, seals and carries every document
 * (`backend-port`), and `reach` says which ones a worker may open. A save the worker flushed rests at the vessel.
 */
import { getHeads } from "@automerge/automerge";
import { backendOf, documentIdAt, openRepo, type Repo } from "./automerge-repo.js";
import { portBackend, serveBackend, type PortAct } from "./backend-port.js";

/** The worker's side: its Repo over the port. */
export function makeIslandRepo({ docsPort }: { readonly docsPort: MessagePort }): Repo {
  return openRepo({ backend: portBackend(docsPort) });
}

/** The vessel's side: serve one worker the documents beneath `repo`. `reach` hears each document by the id its url writes. Answers its stop. */
export function serveIsland(repo: Repo, port: MessagePort, reach: (act: PortAct, documentId: string | null) => boolean): () => void {
  return serveBackend(backendOf(repo), port, (act, address) => reach(act, address === null ? null : documentIdAt(address)));
}

/** The heads a replica holds of one document, as hex change hashes; empty while the document has not loaded. */
export function replicaHeads(handle: { doc(): unknown }): string[] {
  try {
    const doc = handle.doc();
    return doc ? [...getHeads(doc as Parameters<typeof getHeads>[0])] : [];
  } catch { return []; }
}

// ONE LOAD SETS AN ENGINE'S MEMORY: loading a document costs near 124 bytes for each operation its history ever held, the peak
// frees for the next load, and a linear memory never shrinks. The armed meter (`engine-meter`) reads it out here.

/** The key the isolate's armed engine meter publishes its reader under; the meter (`engine-meter.ts`) seats it. */
const ENGINE_BYTES = Symbol.for("lararium.engine-meter.wasm-bytes");

/** Seat (or, with null, clear) this isolate's engine-memory reader: the armed engine meter's call. */
export function publishEngineBytes(read: (() => number | null) | null): void {
  const global = globalThis as unknown as Record<symbol, unknown>;
  if (read === null) delete global[ENGINE_BYTES];
  else global[ENGINE_BYTES] = read;
}

/** This isolate's engine linear memory in bytes, or null where no armed meter publishes one (or its read faults). */
export function engineBytesNow(): number | null {
  const read = (globalThis as unknown as Record<symbol, unknown>)[ENGINE_BYTES];
  if (typeof read !== "function") return null;
  try { const n = (read as () => unknown)(); return typeof n === "number" && Number.isFinite(n) ? n : null; } catch { return null; }
}
