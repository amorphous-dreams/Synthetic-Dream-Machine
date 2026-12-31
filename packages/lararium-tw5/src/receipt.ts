/**
 * receipt — an act that writes answers `applied` only once its words rest.
 *
 * The island's Repo hands every record to the vessel's one backend, so its own `flush` ends when the vessel's store holds them and
 * throws where the store refused. An act begins a hold, names the bags it wrote at its end, and its verdict follows that flush.
 *
 * Teardown waits for `idle`, then closes; a close refuses every act still out, so none reads `applied` over a lost write.
 *
 * Canon: lar:///ha.ka.ba/lares/docs/pono/dreamdom#/what-a-sink-keeps
 */
import { onlyWaits } from "@lararium/mesh/document-backend";
export interface ReceiptCapabilityDeps {
  /** The island's Repo: ends once these documents' records rest at the vessel, and throws where they did not. */
  readonly flush: (documentIds: readonly string[]) => Promise<void>;
  /** The island's documents by bag, read live. */
  readonly handles: () => ReadonlyMap<string, { readonly documentId: string }>;
}

/** What an act names at its end beside its bags: the titles it wrote, and whether one of them already refused. */
export interface ReceiptActEnd { readonly titles?: readonly string[]; readonly refused?: boolean }

/** A begun act's hold. `done` answers the act's verdict: true once its writes rest, or where it wrote nothing; `waits` where the vessel keeps them sealed until the disk takes them. */
export interface ReceiptHold { done(slots: readonly string[] | null, end?: ReceiptActEnd): Promise<boolean | "waits"> }

export interface ReceiptCapability {
  /** An act that writes begins here, in the turn of its dispatch. */
  begin(): ReceiptHold;
  /** The joint verdict of every act still out, or null when none waits. */
  held(): Promise<boolean> | null;
  /** The titles whose act met a refusal and no later act or save has rested. */
  unrested(): string[];
  /** A later save of this title rests, so an act's refusal over it says nothing more. */
  rested?(title: string): void;
  /** Resolves once no act waits. */
  idle(): Promise<void>;
  /** Resolves once these bags' documents rest, and throws the reason where they do not. */
  ack(slots: readonly string[]): Promise<void>;
  /** True when this island holds the bag's document; any other bag belongs to the vessel alone. */
  holds(slot: string): boolean;
  close(): void;
}

/** A durable acknowledgement the island requires, asked where no receipt capability stands. */
export class ReceiptCapabilityUnavailable extends Error {
  override readonly name = "ReceiptCapabilityUnavailable";
  constructor() { super("ReceiptCapabilityUnavailable: required durable acknowledgement has no receipt capability"); }
}

/** The store's own reasons, once each. A flush over several documents gathers them under one word that names none. */
function reasonsOf(error: unknown): string[] {
  const inner = error instanceof AggregateError ? error.errors : error instanceof Error && error.cause instanceof Error ? [error.cause] : [];
  return inner.length > 0 ? [...new Set(inner.flatMap(reasonsOf))] : [error instanceof Error ? error.message : String(error)];
}

export function makeReceiptCapability(deps: ReceiptCapabilityDeps): ReceiptCapability {
  const waiting = new Map<Promise<boolean>, (ok: boolean) => void>();
  const unrested = new Set<string>();
  let closed = false;
  const ack = async (slots: readonly string[]): Promise<void> => {
    if (closed) throw new Error("the receipt capability closed");
    const held = deps.handles(), ids = new Set<string>();
    for (const slot of slots) {
      const handle = held.get(slot);
      if (!handle) throw new Error(`this island holds no document for ${slot}`);
      ids.add(handle.documentId);
    }
    if (ids.size > 0) await deps.flush([...ids]).catch((error: unknown) => { throw new Error(reasonsOf(error).join("; "), { cause: error }); });
  };
  return {
    begin() {
      let settle!: (ok: boolean) => void;
      const wait = new Promise<boolean>((resolve) => { settle = resolve; });
      // The first word stands: a close that refused the act keeps its refusal when `done` arrives later.
      const release = (ok: boolean): void => { waiting.delete(wait); settle(ok); };
      if (closed) release(false); else waiting.set(wait, release);
      return {
        done(slots, end) {
          let sealed = false;   // refused as "waits": the vessel keeps the words past this wiki, so a close owes nothing for them
          void ack(slots ?? []).then(() => release(end?.refused !== true), (error: unknown) => {
            if (!closed) console.warn(`[receipt] an act's writes did not rest: ${String(error)}`);
            sealed = onlyWaits(error);
            release(false);
          });
          return wait.then((ok) => {
            for (const title of end?.titles ?? []) { if (ok || sealed) unrested.delete(title); else unrested.add(title); }
            return ok || !sealed ? ok : "waits";
          });
        },
      };
    },
    held: () => waiting.size === 0 ? null : Promise.all(waiting.keys()).then((verdicts) => verdicts.every(Boolean)),
    unrested: () => [...unrested],
    rested: (title) => { unrested.delete(title); },
    async idle() { while (waiting.size > 0) await Promise.all(waiting.keys()); },
    ack,
    holds: (slot) => deps.handles().has(slot),
    close() { closed = true; for (const release of [...waiting.values()]) release(false); },
  };
}
