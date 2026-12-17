/**
 * engine-raise-ledger — WHAT RAISED THIS ISOLATE'S ENGINE, ACT BY ACT, AND WHAT RAISED IT BETWEEN THE ACTS IT NAMES
 * (lar:///ha.ka.ba/memory/finding/oom-root-2026-12-17, claim 6).
 *
 * The boot meter (`watchDocumentLoads`) bills each heavy load with the engine's whole raise since its previous high water: every
 * other act the isolate's ONE engine ran between two `doc-loaded` events (another document's load, a compaction's save, the
 * sealed road's whole-document side reads, sync) lands on the load that follows. This ledger splits that bill. A seated ledger
 * hears each act a caller wraps (`markEngineAct`, `markEngineActSync`): the engine's bytes as the act began and as it ended,
 * so each entry names the raise INSIDE the act and the raise in the GAP since the previous act ended (unwrapped work: sync,
 * renders, anything no seam names). A meter reading (`hearMeter`) lands beside them, so one boot's line reads against the
 * acts that preceded it.
 *
 * ONE LEDGER PER ISOLATE, seated under a global symbol as the engine meter's reader is (`publishEngineBytes`): a seam deep in
 * the sealed road marks its act without any port threaded to it, and an isolate with no ledger seated pays one symbol read.
 * Acts overlap where they await (a load's store read lets a sync land): each entry counts the acts in flight as it began, so
 * an overlapped raise reads as shared, never as the act's alone. Bounded: the oldest entries leave past `capacity`, and the
 * totals keep counting. A display: it decides nothing, and a fault inside it never breaks the act it wraps.
 */

// The engine meter's published reader (`publishEngineBytes`, island-repo), read here by its symbol so the deepest seam
// (`withLoaded`) imports nothing heavier than this module.
const ENGINE_BYTES = Symbol.for("lararium.engine-meter.wasm-bytes");
function engineBytesNow(): number | null {
  const read = (globalThis as unknown as Record<symbol, unknown>)[ENGINE_BYTES];
  if (typeof read !== "function") return null;
  try { const n = (read as () => unknown)(); return typeof n === "number" && Number.isFinite(n) ? n : null; } catch { return null; }
}

/** The acts the house's seams name. */
export type EngineAct =
  /** the Repo's own `storageSubsystem.loadDoc`: a stored history into the engine, the act the meter bills */
  | "load"
  /** the Repo's own `storageSubsystem.saveDoc`: an incremental save, or automerge-repo's own fold (`A.save`) */
  | "save"
  /** `compactingStorage`'s fold: one `A.save` of the live document, sealed and rested as a snapshot */
  | "compaction"
  /** `withLoaded`: a whole document loaded to read its heads or writers (the sealed road's `chunkActors`, `checkpointFrontierOf`) */
  | "side-load"
  /** an island's import of the vessel's rest (`seed-from-rest`) */
  | "seed-import";

export interface EngineRaiseEntry {
  readonly seq: number;
  readonly act: EngineAct;
  readonly documentId: string | null;
  /** ms since the ledger was seated */
  readonly at: number;
  readonly ms: number;
  /** the engine's bytes as the act began and ended; null where no meter publishes */
  readonly beganBytes: number | null;
  readonly endedBytes: number | null;
  /** how far the engine rose inside the act (zero where it stayed) */
  readonly raisedBytes: number | null;
  /** how far it rose since the previous act ended, before this one began: work no seam names */
  readonly gapBytes: number | null;
  /** how many other acts stood in flight as this one began: a raise they shared reads as shared */
  readonly overlapped: number;
  readonly failed?: true;
}

/** One meter line (`watchDocumentLoads`) as the ledger heard it. */
export interface EngineMeterHeard {
  readonly seq: number;
  readonly at: number;
  readonly documentId: string;
  readonly ops: number;
  readonly changes: number;
  readonly engineBytes: number | null;
  /** the meter's own bill: the raise past its high water at this event */
  readonly meterRaisedBytes: number | null;
}

export interface EngineRaiseTotals {
  readonly acts: number;
  readonly raisedBytes: number;
  readonly maxRaisedBytes: number;
}

export interface EngineRaiseReading {
  readonly seatedAt: string;
  readonly capacity: number;
  /** the engine's bytes as the ledger was seated, and now */
  readonly seatedBytes: number | null;
  readonly nowBytes: number | null;
  readonly entries: readonly EngineRaiseEntry[];
  readonly meter: readonly EngineMeterHeard[];
  /** every act's raise, by kind, since seating (entries past capacity still count) */
  readonly byAct: Readonly<Record<string, EngineRaiseTotals>>;
  /** every raise that fell between acts, since seating */
  readonly gapBytes: number;
  /** entries that left past capacity */
  readonly dropped: number;
}

export interface EngineRaiseLedger {
  begin(act: EngineAct, documentId: string | null): (failed?: boolean) => void;
  hearMeter(reading: { readonly documentId: string; readonly ops: number; readonly changes: number; readonly engineBytes: number | null; readonly raisedBytes: number | null }): void;
  read(): EngineRaiseReading;
}

export const ENGINE_RAISE_CAPACITY = 2048;

const LEDGER = Symbol.for("lararium.engine-raise-ledger");
const clock = (): number => (typeof performance !== "undefined" ? performance.now() : Date.now());

/** Make a ledger over `engineBytes` (the isolate's published reader by default). Unseated: `seatEngineRaiseLedger` seats it. */
export function makeEngineRaiseLedger(opts: { engineBytes?: () => number | null; capacity?: number } = {}): EngineRaiseLedger {
  const engine = opts.engineBytes ?? engineBytesNow;
  const capacity = opts.capacity ?? ENGINE_RAISE_CAPACITY;
  const t0 = clock();
  const seatedAt = new Date().toISOString();
  const seatedBytes = engine();
  const entries: EngineRaiseEntry[] = [];
  const meter: EngineMeterHeard[] = [];
  const byAct = new Map<string, { acts: number; raisedBytes: number; maxRaisedBytes: number }>();
  let gapTotal = 0, dropped = 0, seq = 0, inFlight = 0;
  // The engine as the latest act ended: the gap before the next act reads against it.
  let lastEnded: number | null = seatedBytes;
  const push = <T>(list: T[], item: T): void => { list.push(item); if (list.length > capacity) { list.shift(); dropped++; } };

  return {
    begin(act, documentId) {
      const began = engine();
      const beganAt = clock();
      const overlapped = inFlight++;
      const gap = began === null || lastEnded === null ? null : Math.max(0, began - lastEnded);
      let done = false;
      return (failed) => {
        if (done) return;
        done = true;
        inFlight = Math.max(0, inFlight - 1);
        try {
          const ended = engine();
          const raised = began === null || ended === null ? null : Math.max(0, ended - began);
          if (gap !== null) gapTotal += gap;
          const t = byAct.get(act) ?? { acts: 0, raisedBytes: 0, maxRaisedBytes: 0 };
          t.acts++;
          if (raised !== null) { t.raisedBytes += raised; t.maxRaisedBytes = Math.max(t.maxRaisedBytes, raised); }
          byAct.set(act, t);
          push(entries, {
            seq: ++seq, act, documentId, at: Math.round(beganAt - t0), ms: Math.round(clock() - beganAt),
            beganBytes: began, endedBytes: ended, raisedBytes: raised, gapBytes: gap, overlapped,
            ...(failed ? { failed: true as const } : {}),
          });
          if (ended !== null) lastEnded = ended;
        } catch { /* a display never breaks the act */ }
      };
    },
    hearMeter(r) {
      try {
        push(meter, { seq: ++seq, at: Math.round(clock() - t0), documentId: r.documentId, ops: r.ops, changes: r.changes, engineBytes: r.engineBytes, meterRaisedBytes: r.raisedBytes });
      } catch { /* a display never breaks the meter */ }
    },
    read() {
      return {
        seatedAt, capacity, seatedBytes, nowBytes: engine(),
        entries: [...entries], meter: [...meter],
        byAct: Object.fromEntries([...byAct].map(([k, v]) => [k, { ...v }])),
        gapBytes: gapTotal, dropped,
      };
    },
  };
}

/** Seat (or, with null, clear) this isolate's ledger. */
export function seatEngineRaiseLedger(ledger: EngineRaiseLedger | null): void {
  const global = globalThis as unknown as Record<symbol, unknown>;
  if (ledger === null) delete global[LEDGER];
  else global[LEDGER] = ledger;
}

/** This isolate's seated ledger, or null. */
export function engineRaiseLedger(): EngineRaiseLedger | null {
  const l = (globalThis as unknown as Record<symbol, unknown>)[LEDGER];
  return l && typeof (l as EngineRaiseLedger).begin === "function" ? l as EngineRaiseLedger : null;
}

/** Run one async act under the seated ledger (a passthrough where none stands). */
export async function markEngineAct<T>(act: EngineAct, documentId: string | null, run: () => Promise<T>): Promise<T> {
  const ledger = engineRaiseLedger();
  if (ledger === null) return run();
  const end = ledger.begin(act, documentId);
  try { const out = await run(); end(); return out; } catch (error) { end(true); throw error; }
}

/** Run one sync act under the seated ledger (a passthrough where none stands). */
export function markEngineActSync<T>(act: EngineAct, documentId: string | null, run: () => T): T {
  const ledger = engineRaiseLedger();
  if (ledger === null) return run();
  const end = ledger.begin(act, documentId);
  try { const out = run(); end(); return out; } catch (error) { end(true); throw error; }
}

/**
 * Mark a Repo's own storage acts: each `storageSubsystem.loadDoc` and `saveDoc` runs under the seated ledger. The Repo's
 * storage source calls these methods on the subsystem instance, so the instance's own methods take the mark. Answers the
 * unmark; a store-less Repo marks nothing.
 */
export function markRepoStorageActs(repo: { storageSubsystem?: unknown }): () => void {
  const sub = repo.storageSubsystem as { loadDoc?: (id: string) => Promise<unknown>; saveDoc?: (id: string, doc: unknown) => Promise<void> } | undefined;
  if (!sub || typeof sub.loadDoc !== "function" || typeof sub.saveDoc !== "function") return () => {};
  const load = sub.loadDoc, save = sub.saveDoc;
  sub.loadDoc = (id) => markEngineAct("load", id, () => load.call(sub, id));
  sub.saveDoc = (id, doc) => markEngineAct("save", id, () => save.call(sub, id, doc));
  return () => { sub.loadDoc = load; sub.saveDoc = save; };
}
