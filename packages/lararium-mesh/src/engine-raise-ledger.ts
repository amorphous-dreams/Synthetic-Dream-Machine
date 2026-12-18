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
  | "seed-import"
  /** the storage shore's check of one stored chunk (`prototype-key-shore` `refuseChunk`): a clean chunk reads by its key column
   *  with no load; a chunk whose keys spell a prototype key loads whole, and every change of it decodes */
  | "shore-check";

/** One climb of the memory past the floor (`watchEngineSteps`), named by the call it crossed in, or by the next call where work
 *  the watch wraps no method of grew it. */
export interface EngineStepRaise {
  readonly seq: number;
  /** ms since the ledger was seated */
  readonly at: number;
  /** the engine method; `before <method>` names growth that stood already as that method began */
  readonly call: string;
  /** every byte grown since the step before it, so the steps sum to the climb whatever size each call's share takes */
  readonly raisedBytes: number;
  /** the share this call itself grew; the rest grew in smaller calls before it */
  readonly ownBytes: number;
  readonly engineBytes: number;
  /** the callers, nearest first */
  readonly stack: readonly string[];
}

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
  /** the climbs past `ENGINE_STEP_FLOOR_BYTES`, each by the call it crossed in, oldest first (`watchEngineSteps`) */
  readonly steps: readonly EngineStepRaise[];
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
  /** Note one climb; past `ENGINE_STEP_CAPACITY` a note is dropped, so the first climbs stay. */
  noteStep(call: string, raisedBytes: number, ownBytes: number, engineBytes: number, stack: readonly string[]): void;
  read(): EngineRaiseReading;
}

export const ENGINE_RAISE_CAPACITY = 2048;
/** The memory earns a step each time it has grown this many bytes since the last one. */
export const ENGINE_STEP_FLOOR_BYTES = 8 * 1024 * 1024;
/** One wasm32 memory holds 4 GiB, so a climb to its ceiling at the floor's stride fits whole. */
export const ENGINE_STEP_CAPACITY = 512;

const LEDGER = Symbol.for("lararium.engine-raise-ledger");
const clock = (): number => (typeof performance !== "undefined" ? performance.now() : Date.now());

/** Make a ledger over `engineBytes` (the isolate's published reader by default). Unseated: `seatEngineRaiseLedger` seats it. */
export function makeEngineRaiseLedger(opts: {
  engineBytes?: () => number | null; capacity?: number;
  /** hears each step the ledger kept: an isolate no door reads (the daemon island) logs its steps through it */
  onStep?: (step: EngineStepRaise) => void;
} = {}): EngineRaiseLedger {
  const engine = opts.engineBytes ?? engineBytesNow;
  const capacity = opts.capacity ?? ENGINE_RAISE_CAPACITY;
  const t0 = clock();
  const seatedAt = new Date().toISOString();
  const seatedBytes = engine();
  const entries: EngineRaiseEntry[] = [];
  const meter: EngineMeterHeard[] = [];
  const steps: EngineStepRaise[] = [];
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
    noteStep(call, raisedBytes, ownBytes, bytes, stack) {
      if (steps.length >= ENGINE_STEP_CAPACITY) return;
      const step: EngineStepRaise = { seq: ++seq, at: Math.round(clock() - t0), call, raisedBytes, ownBytes, engineBytes: bytes, stack: [...stack] };
      steps.push(step);
      try { opts.onStep?.(step); } catch { /* a display never breaks the call */ }
    },
    read() {
      return {
        seatedAt, capacity, seatedBytes, nowBytes: engine(),
        entries: [...entries], meter: [...meter], steps: [...steps],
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

/** The engine handle inside a document (`@automerge/automerge` keeps it under this registered symbol). */
const ENGINE_STATE = Symbol.for("_am_meta");

/** The caller's lines of a stack, the engine's own and this module's left out. */
function callersOf(stack: string | undefined): string[] {
  return (stack ?? "").split("\n").slice(1).map((l) => l.trim().replace(/^at /, ""))
    .filter((l) => !/engine-raise-ledger\.[jt]s|@automerge\/automerge\/dist/.test(l)).slice(0, 8)
    .map((l) => l.replace(/\(?(?:file:\/\/)?\/\S*\/((?:packages|node_modules)\/\S+?)\)?$/, "$1"));
}

/**
 * WHICH CALL GREW THE ENGINE. The acts above name only what a seam wraps, and a raise between them reads as a gap with no name.
 * This wraps every method of the engine's document handle (`doc`: any document of this isolate's engine names the class), reads
 * the memory's size before and after, and notes a step with its callers each time the memory stands `floorBytes` past the last
 * step: a climb of many small calls lands sampled at that stride, never unseen. Growth that stood already as a call began (a
 * load, which no handle carries) notes as `before <method>`: the next call over the loaded document runs inside the same
 * caller, so its stack names it. A size read costs one property read. Display only: it changes no
 * argument, answer or throw. Answers the unwatch; a second watch of one class answers a no-op.
 */
export function watchEngineSteps(doc: unknown, opts: { engineBytes?: () => number | null; floorBytes?: number } = {}): () => void {
  const engine = opts.engineBytes ?? engineBytesNow;
  const floor = opts.floorBytes ?? ENGINE_STEP_FLOOR_BYTES;
  const handle = (doc as Record<symbol, { handle?: object } | undefined>)[ENGINE_STATE]?.handle;
  const proto = handle === undefined ? null : Object.getPrototypeOf(handle) as Record<PropertyKey, unknown>;
  if (proto === null || Object.prototype.hasOwnProperty.call(proto, WATCHED)) return () => {};
  const held: Array<[string, (...args: unknown[]) => unknown]> = [];
  // The engine as the last step stood, and as the last call ended. A meter arming late seats both at its first answer.
  let noted = engine(), last = noted;
  const note = (call: string, from: number | null, to: number | null): void => {
    if (noted === null) noted = to;
    if (from === null || to === null || noted === null || to - noted < floor) return;
    const raised = to - noted;
    noted = to;
    // The engine's own frames stand nearest, so a stack of the default ten lines may end before the house's caller.
    const limit = Error.stackTraceLimit;
    try { Error.stackTraceLimit = 40; engineRaiseLedger()?.noteStep(call, raised, to - from, to, callersOf(new Error().stack)); }
    catch { /* a display never breaks the call */ } finally { Error.stackTraceLimit = limit; }
  };
  for (const name of Object.getOwnPropertyNames(proto)) {
    const method = Object.getOwnPropertyDescriptor(proto, name);
    if (name === "constructor" || name === "free" || name.startsWith("__") || typeof method?.value !== "function" || method.writable !== true) continue;
    const original = method.value as (...args: unknown[]) => unknown;
    held.push([name, original]);
    proto[name] = function (this: unknown, ...args: unknown[]): unknown {
      const began = engine();
      note(`before ${name}`, last, began);
      last = began ?? last;
      try { return original.apply(this, args); }
      finally {
        const ended = engine();
        note(name, last, ended);
        last = ended ?? last;
      }
    };
  }
  proto[WATCHED] = true;
  return () => { for (const [name, original] of held) proto[name] = original; delete proto[WATCHED]; };
}
const WATCHED = Symbol.for("lararium.engine-steps-watched");

/** The step log speaks once for each this many bytes climbed; the ledger keeps every step. */
export const ENGINE_STEP_LOG_STRIDE_BYTES = 64 * 1024 * 1024;

/** A hearer that gathers steps and logs one line per `strideBytes` climbed: the engine's size, then each road's share, largest
 *  first, a road read as its call and nearest callers. */
export function engineStepLog(log: (line: string) => void, strideBytes = ENGINE_STEP_LOG_STRIDE_BYTES): (step: EngineStepRaise) => void {
  const mb = (n: number): string => `${Math.round(n / 1048576)}MB`;
  const roads = new Map<string, { steps: number; bytes: number }>();
  let climbed = 0;
  return (step) => {
    const road = `${step.call} < ${step.stack.slice(0, 5).join(" < ") || "no house frame"}`;
    const held = roads.get(road) ?? { steps: 0, bytes: 0 };
    roads.set(road, { steps: held.steps + 1, bytes: held.bytes + step.raisedBytes });
    climbed += step.raisedBytes;
    if (climbed < strideBytes) return;
    const line = `engine climbed +${mb(climbed)} to ${mb(step.engineBytes)}: `
      + [...roads].sort((a, b) => b[1].bytes - a[1].bytes).map(([name, r]) => `+${mb(r.bytes)} in ${r.steps} by ${name}`).join("; ");
    roads.clear();
    climbed = 0;
    log(line);
  };
}

/**
 * SEAT AN ISOLATE'S LEDGER AND WATCH ITS ENGINE (`doc`: any document of that engine, read for its class alone), logging the
 * climb (`engineStepLog`): a worker isolate no door reads still names the calls that grew it, and a boot log keeps the names
 * past the process. A ledger already seated keeps its seat.
 */
export function seatEngineStepWatch(doc: unknown, log: (line: string) => void): void {
  if (engineRaiseLedger() === null) seatEngineRaiseLedger(makeEngineRaiseLedger({ onStep: engineStepLog(log) }));
  watchEngineSteps(doc);
}
