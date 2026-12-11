/**
 * gate-withdrawal-store — where a gate's withdrawal memory RESTS: records of the gate's own vessel store.
 *
 * A gate that forgets a denial admits the withdrawn vessel again, so what a sovereign gate learned of a
 * face's withdrawals outlives a restart. This module keeps that memory in records a vessel's store hands it,
 * one record per face key, and reads it back through the withdrawal fold alone.
 *
 * The invariants:
 *   · A RECORD HOLDS SIGNED EVENTS AND NOTHING ELSE. Each record carries the withdrawal events one face key
 *     signed, in one canonical encoding. No certificate, no vessel's key, no time and no count rides it.
 *   · EVERY EVENT VERIFIES AGAIN AT LOAD. A record passes the fold before the gate believes it. A record that STANDS
 *     and does not fold (one event the face key never signed, one event of another face, a record past its bound,
 *     bytes that read as no list) REFUSES by name (`GateMemoryRecordTorn`), and `onTorn` hears its name. It never
 *     loads as nothing: a gate that read a standing record as unlearned would start a fresh memory over it and
 *     admit a vessel the record once denied. The asking gate falls silent, no keep writes over the record, and a
 *     person repairs it by hand. Only a record with nothing at its name reads as nothing learned. The record proves
 *     who signed each event and never how the event arrived.
 *   · ONE RECORD PER FACE KEY, NAMED BY A DIGEST. The name binds one face key to one Nexus
 *     (`faceProofSubjectRef`). The store reads one record for one presenter and offers no walk of its records.
 *   · IT ONLY ACCRETES. A keep joins what the record holds with what arrives, under one writer per record, and
 *     writes only where the join holds an event the record lacked. An older view never replaces a later one:
 *     where the vessel's door refuses a write, this store drops its view of that record and verifies it again.
 *     Every adapter over one set of records shares that one writer; across processes the vessel's one store
 *     door keeps one holder (lar:///ha.ka.ba/lararium/mesh/harbor).
 *   · A RECORD HOLDS AT MOST 1024 EVENTS. A join that would pass the bound writes nothing, and the record keeps
 *     what it held.
 *   · NO FENCE AGAINST A ROLLBACK. Every event of an older copy still verifies, so a hand that restores one
 *     makes the gate forget what it learned since. The law names that; nothing here cures it.
 *
 * WHERE THE RECORDS REST belongs to the vessel: sealed under the vessel key, behind its one store door, and on
 * no board another operator reads. A sovereign gate alone asks this store; a locked vessel opens no record, and
 * a floor gate asks none. This module reads and writes bytes through `GateMemoryRecords` and seals nothing.
 *
 * It compiles no registry (lar:///ha.ka.ba/lares/api/pono/registry-filter#/the-test): every event stands
 * authored by its subject's own hand, the gate reads it as of its own last learning, and nothing enumerates.
 *
 * Called by the node vessel's sovereign gate (`open-node-vessel`, over `gate-memory-records`); the package barrel names it.
 *
 * Canon: lar:///ha.ka.ba/lares/api/pono/face-proof#/the-withdrawal-proof
 */
import { canonicalJsonBytes } from "./crypto.js";
import { foldWithdrawals, heldWithdrawals, isWithdrawalMemory, learnWithdrawals, type WithdrawalMemory } from "./face-authority.js";
import type { GateWithdrawalMemory } from "./face-gate.js";
import { faceProofSubjectRef, own, type FaceScope } from "./face-proof-subjects.js";

/** The vessel store's door for a gate's memory: one record of bytes per name. The vessel seals what rests. */
export interface GateMemoryRecords {
  read(name: string): Uint8Array | null | Promise<Uint8Array | null>;
  write(name: string, bytes: Uint8Array): void | Promise<void>;
}

/** The most bytes one record may hold: 1024 events, each under a kilobyte. A longer record refuses as torn. */
export const GATE_MEMORY_RECORD_MAX_BYTES = 1 << 20;

/** A record that stands and does not fold whole. The gate that asked falls silent; nothing writes over the record. */
export class GateMemoryRecordTorn extends Error {
  override readonly name = "GateMemoryRecordTorn";
  constructor(readonly record: string) {
    super(`the gate memory record ${record} stands and does not fold whole, so the gate reads nothing off it and writes nothing over it`);
  }
}

/**
 * A gate's withdrawal memory over a vessel's records. `onTorn` hears the name of a record that stands and refused to
 * load: the vessel's own log may say so; the wire never does.
 */
export function storedWithdrawals(records: GateMemoryRecords, opts: { readonly onTorn?: (name: string) => void } = {}): GateWithdrawalMemory {
  // Two adapters over one set of records share one writer queue and one verified view: a second adapter never
  // joins against a record the first already moved.
  let shared = SHARED.get(records);
  if (shared === undefined) { shared = { verified: new Map(), writing: new Map(), dropped: new Map() }; SHARED.set(records, shared); }
  /** What this process already verified, by record name: a record verifies once per process, and again after a restart. */
  const { verified, writing, dropped } = shared;

  async function load(scope: FaceScope): Promise<WithdrawalMemory | null> {
    const name = faceProofSubjectRef(scope);
    const known = verified.get(name);
    if (known !== undefined) return known;
    // A read that began before a refused write dropped this record's view may hold bytes the record has since dropped:
    // it answers its own caller and seats nothing.
    const drops = dropped.get(name) ?? 0;
    const bytes = await records.read(name);
    if (bytes === null) return null;
    // A STANDING RECORD THAT DOES NOT FOLD REFUSES. It reports its name and throws: the read answers nobody, and a
    // keep that reads first writes nothing over what the record holds.
    const torn = (): never => { try { opts.onTorn?.(name); } catch { /* a log never decides */ } throw new GateMemoryRecordTorn(name); };
    if (!(bytes instanceof Uint8Array) || bytes.length > GATE_MEMORY_RECORD_MAX_BYTES) return torn();
    let events: unknown;
    try { events = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)); } catch { return torn(); }
    // The fold reads every event through the withdrawal's own reader and holds each to this scope.
    const fold = foldWithdrawals(scope, events);
    if (!own(fold, "memory")) return torn();
    if ((dropped.get(name) ?? 0) === drops) verified.set(name, fold.memory);
    return fold.memory;
  }

  return {
    read: (scope) => load(scope),
    keep(memory) {
      if (!isWithdrawalMemory(memory)) return;
      const name = faceProofSubjectRef(memory.scope);
      const turn = (writing.get(name) ?? Promise.resolve()).then(async () => {
        const standing = await load(memory.scope);
        const joined = standing === null ? { memory } : learnWithdrawals(standing, heldWithdrawals(memory));
        // A join past the bound refuses: the record keeps what it held.
        if (!own(joined, "memory")) return;
        const held = heldWithdrawals(joined.memory);
        if (standing !== null && held.length === heldWithdrawals(standing).length) return;      // nothing new: nothing to write
        if (held.length === 0) return;
        // A write the vessel's door refuses (another writer moved the record since this view verified it) drops the
        // view: the next read verifies the record again, and never answers from bytes the record has dropped.
        try { await records.write(name, canonicalJsonBytes(held)); }
        catch (refused) { verified.delete(name); dropped.set(name, (dropped.get(name) ?? 0) + 1); throw refused; }
        verified.set(name, joined.memory);
      });
      const settled = turn.catch(() => undefined);
      writing.set(name, settled);
      void settled.then(() => { if (writing.get(name) === settled) writing.delete(name); });
      return turn;
    },
  };
}

/** What every adapter over one set of records shares: one writer per record, and what this process verified of each. */
const SHARED = new WeakMap<GateMemoryRecords, { verified: Map<string, WithdrawalMemory>; writing: Map<string, Promise<void>>; dropped: Map<string, number> }>();

/**
 * Records kept in this process alone: a stand-in for a vessel's store, for suites and for nothing else.
 * `reopen` answers a new door over the same bytes, as a restarted process opens its store again.
 */
export interface MemoryRecords extends GateMemoryRecords {
  names(): string[];
  peek(name: string): Uint8Array | null;
  reopen(): MemoryRecords;
  readonly writes: number;
}
export function memoryRecords(held: Map<string, Uint8Array> = new Map()): MemoryRecords {
  let writes = 0;
  return {
    read: (name) => { const bytes = held.get(name); return bytes === undefined ? null : Uint8Array.from(bytes); },
    write: (name, bytes) => { writes++; held.set(name, Uint8Array.from(bytes)); },
    names: () => [...held.keys()].sort(),
    peek: (name) => held.get(name) ?? null,
    reopen: () => memoryRecords(held),
    get writes() { return writes; },
  };
}
