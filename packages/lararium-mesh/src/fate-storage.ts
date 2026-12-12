/**
 * fate-storage — one storage adapter over three homes, each document resting in the home its fate names.
 *
 * FATE FOLLOWS THE MIRROR, NEVER A BAG'S KIND (lar:///ha.ka.ba/lararium/mesh/fate-storage). `replica`: a resting layer with
 * a mirror holds the document, so the checkout and the projection trees can pour it back. `custody`: something names it and
 * no mirror holds it (the secret home, a face's persona planes and selves record): nothing rebuilds it, so it rests apart and backs up with the
 * identity. `transit`: nothing names it yet (an unsolicited peer push, a save that outran its naming); it waits in a home of
 * its own and moves home once a name arrives.
 *
 * EVERY KEY LEADS WITH ITS DOCUMENT. The installed automerge-repo `StorageSubsystem` (2.6.0-alpha.5) writes
 * `[documentId, "snapshot" | "incremental", hash]` for content, `[documentId, "sync-state", storageId]` for a remote
 * storage's sync state, and `["storage-adapter-id"]` for its own id (`wireIdentityOf` scopes that id as
 * `storage-adapter-id-<scope>` and the sync state's third term). So:
 *   - a one-term key (the store's id, scoped or not) rests in replica: a replica wipe mints a fresh id, and peers resync whole;
 *   - sync state rests in transit whatever its document's fate: heads re-derive on the next sync;
 *   - every other key routes on `key[0]`.
 *
 * FATE DECIDES AT FIRST SAVE; THE DIRECTORY RECORDS IT AFTER. A document already resting in a home stays there: a load looks
 * custody → replica → transit, and no index file stands beside the homes. A transit document that gains a name moves its
 * chunks home once and drops the transit copy (`settle`, idempotent); a save after the naming moves it first. A transit
 * document whose custody rest seals never moves raw: the seal layer above writes only the saves it sealed, so the clear
 * transit copy stays where it is and names itself stranded (`onStranded`). A custody document the seal layer rests clear
 * (`sealsInCustody` false) moves home like any other.
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/fate-storage
 */
import type { Chunk, StorageAdapterInterface, StorageKey } from "@automerge/automerge-repo";

/** The three homes. */
export type Fate = "custody" | "replica" | "transit";
/** A named document's home: custody or replica; null names nothing yet (the document waits in transit). */
export type NamedFate = Exclude<Fate, "transit">;

export interface FateHomes {
  readonly custody: StorageAdapterInterface;
  readonly replica: StorageAdapterInterface;
  readonly transit: StorageAdapterInterface;
}

export interface FateStorage extends StorageAdapterInterface {
  /** The home `documentId` rests in now (the directory's record), or null where no home holds a byte of it. */
  homeOf(documentId: string): Promise<Fate | null>;
  /** A caller names `documentId` before its bytes (a local open, a slot announcement): it rests in replica unless its fate
   *  reads custody. A transit document so named settles at its next save or `moved`. */
  name(documentId: string): void;
  /** Read `documentId`'s fate again and, where it now names a home, move its transit chunks there once. Answers its home. */
  settle(documentId: string): Promise<Fate | null>;
  /** The map moved (a catalog entry, a slot, a held home named a document): settle every transit document. Answers how many moved. */
  moved(): Promise<number>;
  /** Every document with content waiting in transit now (sync state alone does not count). */
  transitDocuments(): string[];
  /** Does `documentId`'s content wait in transit now? A save that landed there rested nowhere durable. */
  transits(documentId: string): boolean;
  /** Close every home once: a save that arrives after lands nowhere. */
  close(): Promise<void>;
}

const SYNC_STATE = "sync-state";
const keyOf = (key: StorageKey): string => key.join("\u0000");
const isSyncState = (key: StorageKey): boolean => key.length >= 2 && key[1] === SYNC_STATE;
const isStoreKey = (key: StorageKey): boolean => key.length === 1;
const withoutSyncState = (chunks: Chunk[]): Chunk[] => chunks.filter((c) => !isSyncState(c.key));

/**
 * Compose the three homes. `fateOf` reads a document's fate from what names it (the vessel's held homes for custody; the
 * catalog, the slot roster and a local open for replica); null: nothing names it yet.
 */
export function fateStorage(input: {
  readonly homes: FateHomes;
  readonly fateOf: (documentId: string) => NamedFate | null | Promise<NamedFate | null>;
  /** A transit document whose fate reads custody and whose custody rest seals: it stays in transit, clear, and never moves
   *  raw into custody. */
  readonly onStranded?: (documentId: string) => void;
  /** Does custody seal this document (the vessel's held key)? A custody document the seal layer rests clear (a persona plane,
   *  a selves record) moves home raw like any other. Absent: every custody document seals. */
  readonly sealsInCustody?: (documentId: string) => boolean;
}): FateStorage {
  const { homes } = input;
  /** The directory's record, read once per document per process: the home that holds it. */
  const placed = new Map<string, Fate>();
  /** Documents a caller named before their bytes. */
  const named = new Set<string>();
  /** Documents with content in transit (the bookkeeping `moved` walks). */
  const inTransit = new Set<string>();
  /** One settle per document at a time. */
  const settling = new Map<string, Promise<Fate | null>>();
  const strandedTold = new Set<string>();

  const fateOf = async (documentId: string): Promise<NamedFate | null> => {
    let fate: NamedFate | null = null;
    try { fate = (await input.fateOf(documentId)) ?? null; } catch { fate = null; }
    if (fate === null && named.has(documentId)) return "replica";
    return fate;
  };

  /** The home that holds a byte of the document's content now: the record, else a look custody → replica → transit. */
  const restingHome = async (documentId: string): Promise<Fate | null> => {
    const known = placed.get(documentId);
    if (known !== undefined && known !== "transit") return known;
    for (const fate of ["custody", "replica"] as const) {
      if (withoutSyncState(await homes[fate].loadRange([documentId])).length > 0) { placed.set(documentId, fate); return fate; }
    }
    if (inTransit.has(documentId) || withoutSyncState(await homes.transit.loadRange([documentId])).length > 0) {
      placed.set(documentId, "transit"); inTransit.add(documentId); return "transit";
    }
    return null;
  };

  const moveHome = async (documentId: string, to: NamedFate): Promise<void> => {
    const chunks = withoutSyncState(await homes.transit.loadRange([documentId]));
    for (const chunk of chunks) if (chunk.data !== undefined) await homes[to].save(chunk.key, chunk.data);
    for (const chunk of chunks) await homes.transit.remove(chunk.key);
    placed.set(documentId, to);
    inTransit.delete(documentId);
  };

  const settle = (documentId: string): Promise<Fate | null> => {
    const running = settling.get(documentId);
    if (running !== undefined) return running;
    const run = (async (): Promise<Fate | null> => {
      const home = await restingHome(documentId);
      if (home !== "transit") return home;
      const fate = await fateOf(documentId);
      if (fate === null) return "transit";
      if (fate === "custody" && (input.sealsInCustody?.(documentId) ?? true)) {
        if (!strandedTold.has(documentId)) { strandedTold.add(documentId); try { input.onStranded?.(documentId); } catch { /* a listener's fault never moves a byte */ } }
        return "transit";
      }
      await moveHome(documentId, fate);
      return fate;
    })().finally(() => { settling.delete(documentId); });
    settling.set(documentId, run);
    return run;
  };

  /** The home a save of `documentId` lands in: where it rests, else its fate at this first save, else transit. */
  const saveHome = async (documentId: string): Promise<Fate> => {
    const home = await settle(documentId);
    if (home !== null) return home;
    const fate = await fateOf(documentId);
    const chosen: Fate = fate ?? "transit";
    placed.set(documentId, chosen);
    if (chosen === "transit") inTransit.add(documentId);
    return chosen;
  };

  const homeForKey = async (key: StorageKey): Promise<StorageAdapterInterface> => {
    if (isStoreKey(key)) return homes.replica;
    if (isSyncState(key)) return homes.transit;
    return homes[await saveHome(key[0]!)];
  };

  const everyHome = [homes.custody, homes.replica, homes.transit] as const;

  return {
    async save(key, data) { await (await homeForKey(key)).save(key, data); },
    async load(key) {
      if (isStoreKey(key)) return homes.replica.load(key);
      if (isSyncState(key)) return homes.transit.load(key);
      const home = await restingHome(key[0]!);
      return home === null ? undefined : homes[home].load(key);
    },
    async remove(key) {
      if (isStoreKey(key)) { await homes.replica.remove(key); return; }
      for (const home of everyHome) await home.remove(key);
    },
    async loadRange(prefix) {
      if (prefix.length === 0) return (await Promise.all(everyHome.map((h) => h.loadRange([])))).flat();
      if (isStoreKey(prefix) && prefix[0]!.startsWith("storage-adapter-id")) return homes.replica.loadRange(prefix);
      if (isSyncState(prefix)) return homes.transit.loadRange(prefix);
      const documentId = prefix[0]!;
      const home = await restingHome(documentId);
      // transit holds the document's content and its sync state alike
      if (home === "transit" || home === null) return homes.transit.loadRange(prefix);
      const content = withoutSyncState(await homes[home].loadRange(prefix));
      // a whole-document range carries its sync state too, which rests in transit for every fate
      const sync = prefix.length === 1 ? (await homes.transit.loadRange(prefix)).filter((c) => isSyncState(c.key)) : [];
      return [...content, ...sync];
    },
    async removeRange(prefix) {
      for (const home of everyHome) await home.removeRange(prefix);
      if (prefix.length === 0) { placed.clear(); inTransit.clear(); return; }
      if (prefix.length === 1 && typeof prefix[0] === "string") { placed.delete(prefix[0]); inTransit.delete(prefix[0]); }
    },
    async close() {
      for (const home of everyHome) await home.close?.();
    },
    homeOf: (documentId) => restingHome(documentId),
    name(documentId) { named.add(documentId); },
    settle,
    async moved() {
      let n = 0;
      for (const documentId of [...inTransit]) {
        const home = await settle(documentId);
        if (home !== null && home !== "transit") n++;
      }
      return n;
    },
    transitDocuments: () => [...inTransit],
    transits: (documentId) => inTransit.has(documentId),
  };
}

/** A home that rests in this process's memory alone (the transit home; a test's custody and replica). */
export function memoryStorage(): StorageAdapterInterface {
  const chunks = new Map<string, Chunk>();
  const under = (prefix: StorageKey): Chunk[] => [...chunks.values()].filter((c) => prefix.every((term, i) => c.key[i] === term));
  return {
    async load(key) { return chunks.get(keyOf(key))?.data; },
    async save(key, data) { chunks.set(keyOf(key), { key: [...key], data: Uint8Array.from(data) }); },
    async remove(key) { chunks.delete(keyOf(key)); },
    async loadRange(prefix) { return under(prefix).map((c) => ({ key: [...c.key], data: c.data })); },
    async removeRange(prefix) { for (const c of under(prefix)) chunks.delete(keyOf(c.key)); },
  };
}
