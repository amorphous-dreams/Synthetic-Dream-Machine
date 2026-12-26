/**
 * clean-hive — a face's hive stood again from its living key Documents and groups alone.
 *
 * Keyhive deletes no Document, so each one a face ever minted rides every archive and every start. This stands a second
 * hive of the same identity (its seed, its prekey secrets) and hands it the events the living need. The hive it reads
 * stays as it stood, and the caller keeps that hive's archive whole: a Document missing from `documents` lives on there.
 *
 * WHAT AN EVENT SERVES reads off its own bytes. Keyhive names a subject on a delegation and a revocation alone, an event a
 * sibling handed over rests with no island, and a hive lists only the Documents it reaches: a label would leave events
 * unsorted, and a list of the dead would miss a sibling's own.
 */
import { hex, sha256HexBytesSync } from "@lararium/mesh/crypto";
import { InMemoryEventStore } from "./event-store.js";
import { KeyhiveProvider } from "./keyhive-provider.js";

const bare = (id: string): string => id.replace(/^0x/, "").toLowerCase();

/** The five event kinds by their leading byte, as Keyhive serializes them; the first two carry one person's prekeys and name no Document. */
const PREKEYS = new Set([0, 1]), KINDS = 5;

/** Whether the living need this event: a prekey's, or one whose bytes carry a living id. An unknown kind refuses, since nothing here can weigh it. */
export function servesLiving(bytes: Uint8Array, living: ReadonlySet<string>): boolean {
  const kind = bytes[0] ?? KINDS;
  if (kind >= KINDS) throw new CleanHiveRefused(`an event of unknown kind ${kind}`);
  if (PREKEYS.has(kind)) return true;
  const text = hex(bytes);
  for (let at = 0; at + 64 <= text.length; at += 2) if (living.has(text.slice(at, at + 64))) return true;
  return false;
}

/** The clean hive could not stand for the source hive, by name. The source hive stands untouched. */
export class CleanHiveRefused extends Error {
  override readonly name = "CleanHiveRefused";
  constructor(readonly why: string) { super(`[clean-hive] refused: ${why}; the hive it read stands as it stood`); }
}

export interface CleanHive {
  readonly hive: KeyhiveProvider;
  /** Its events, as its own store holds them. */
  readonly events: InMemoryEventStore;
  readonly took: number;
  readonly left: number;
}

/**
 * Stand the clean hive and hold it against the source hive: every living Document and group reads the same members at the same
 * access, or nothing stands (`CleanHiveRefused`). Whether each seal opens stays the caller's to ask, who holds the seals.
 */
export async function cleanHive({ old, seed, events, documents, groups }: {
  readonly old: KeyhiveProvider;
  readonly seed: Uint8Array;
  /** The face's whole event log. A hive's own answer (`eventsForPeer` of itself) leaves out Documents a sibling shared. */
  readonly events: readonly Uint8Array[];
  readonly documents: readonly string[];
  readonly groups: readonly string[];
}): Promise<CleanHive> {
  const living = new Set([...documents, ...groups].map(bare));
  const secrets = await old.prekeySecrets();
  const stand = async (offered: readonly Uint8Array[]): Promise<{ hive: KeyhiveProvider; store: InMemoryEventStore; waiting: readonly Uint8Array[] }> => {
    const hive = new KeyhiveProvider(), store = new InMemoryEventStore();
    await hive.init({ seed, eventStore: store });
    await hive.takePrekeySecrets(secrets);
    return { hive, store, waiting: await hive.ingestAll(offered) };
  };
  let offered = events.filter((bytes) => servesLiving(bytes, living));
  let clean = await stand(offered);
  // A GRANT OF A DEAD DOCUMENT TO A LIVING GROUP names the group, so it passes the first sort; its Document never arrives, and
  // it waits. A hive that keeps it would weigh it again at every ingest, so the hive stands once more without what waited.
  if (clean.waiting.length > 0) {
    const waits = new Set(clean.waiting.map((bytes) => sha256HexBytesSync(bytes)));
    offered = offered.filter((bytes) => !waits.has(sha256HexBytesSync(bytes)));
    await clean.hive.dispose();
    clean = await stand(offered);
  }
  try {
    for (const id of documents) {
      const was = await old.documentMembers(id), now = await clean.hive.documentMembers(id);
      if (was !== null && was.join() !== now?.join()) throw new CleanHiveRefused(`document ${bare(id).slice(0, 12)}… reads ${now?.length ?? 0} member(s) where the old hive reads ${was.length}`);
    }
    for (const id of groups) {
      const was = [...await old.groupMembers(id)].sort(), now = [...await clean.hive.groupMembers(id).catch(() => [])].sort();
      if (was.join() !== now.join()) throw new CleanHiveRefused(`group ${bare(id).slice(0, 12)}… reads ${now.length} member(s) where the old hive reads ${was.length}`);
    }
    await clean.hive.settleEvents();
  } catch (error) { await clean.hive.dispose(); throw error; }
  return { hive: clean.hive, events: clean.store, took: offered.length, left: events.length - offered.length };
}
