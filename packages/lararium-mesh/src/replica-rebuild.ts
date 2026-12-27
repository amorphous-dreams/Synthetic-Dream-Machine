/**
 * replica-rebuild — the narrow rebuild's own precondition.
 *
 * THE RITE BY DIRECTORY (lar:///ha.ka.ba/lararium/mesh/fate-storage-rebuild). The narrow rebuild flushes every replica
 * document's mirror to owed-zero (`lares shore flush`), then an operator's hand removes `hearth/vessel/replica/`, and the
 * next boot pours the checkout's `bags/` and the projection trees back. Custody and identity stay; nothing in them rebuilds.
 *
 * So the rebuild reads its own precondition first and refuses while any mirror owes words, naming each owing layer and its
 * cure: flush the shore, or light the face and project it. A layer with no plaintext twin (its words rest in the CRDT
 * alone) owes until it projects, or until the record accepts its loss (`<face>:<layer>` on the accepted list).
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/fate-storage-rebuild
 * Sketch: lar:///ha.ka.ba/lararium/mesh/fate-storage-rebuild · awaits carrier-act
 */

/** One layer whose mirror owes words. */
export interface ReplicaOwedEntry {
  /** The layer (bag) whose mirror owes. */
  readonly layer: string;
  /** The face whose layer it is (`(floor)` for none). */
  readonly face: string;
  /** How many records the mirror owes now. */
  readonly owes: number;
  /** True where the layer holds words with no plaintext twin at all (no mirror ever wrote them). */
  readonly twinless?: boolean;
}

export type ReplicaRebuildReading =
  | { readonly ok: true }
  | { readonly ok: false; readonly refusal: "replica-owed"; readonly entries: readonly ReplicaOwedEntry[]; readonly cure: string };

/** The cure the refusal names. */
export const REPLICA_OWED_CURE =
  "run `lares shore flush` and read `lares shore` empty, or light the face that owns each layer and project it; a layer whose words have no plaintext twin stays owed until it projects or the record accepts its loss";

/** Read whether the replica home may go: every owing entry refuses, except those the record accepted lost. */
export function replicaRebuildReading(input: { readonly owed: readonly ReplicaOwedEntry[]; readonly acceptedLost: readonly string[] }): ReplicaRebuildReading {
  const accepted = new Set(input.acceptedLost);
  const entries = input.owed.filter((entry) => (entry.owes > 0 || entry.twinless === true) && !accepted.has(`${entry.face}:${entry.layer}`));
  return entries.length === 0 ? { ok: true } : { ok: false, refusal: "replica-owed", entries, cure: REPLICA_OWED_CURE };
}
