/**
 * composed-relation — the relation a composition PROVED a composed face under, read through the same test the composed set reads
 * (`composedOrdinals`): the face's actor reads `lit` (composed), and a sibling's own place session stands. A sibling not yet up, a face closing
 * while its saves drain  answers no relation.
 */
export interface ComposedRelationReading {
  /** Each open face the composition holds: its ordinal, its relation, whether its own place session stands. */
  readonly siblings: Iterable<{ readonly ordinal: number; readonly relation: string | null; readonly session: boolean }>;
  /** Whether a face's actor stands composed (reads `lit`) now. */
  readonly composed: (ordinal: number) => boolean;
}

/** The relation `ordinal` stands proved and composed under now, else null. */
export function provedComposedRelation(ordinal: number, at: ComposedRelationReading): string | null {
  if (!at.composed(ordinal)) return null;
  for (const s of at.siblings) if (s.ordinal === ordinal && s.relation !== null && s.session) return s.relation;
  return null;
}
