/**
 * memory-kinds — EACH RECORD CARRIES ITS TENSE (lar:///ha.ka.ba/lares/docs/pono/working-memory-stage#/kinds, wave
 * `memory-stage-profile-roots`).
 *
 * A record declares its kind in `memory-kind` (holding · working · log, as the schema's KIND lines name them); where it declares
 * none, the profile's KINDOF lines name the kind its stage carries. A declared value outside the schema, two KINDOF lines
 * claiming one record, or no claim at all reads as no kind: the record stays unclassified, and an unclassified record retains.
 * The existing `kind` field (design, research, build…) names a work's genre and stays apart from the tense.
 *
 * A LEAF: pure over the fields and filter answers a caller hands it.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/working-memory-stage
 */
import type { MemoryProfile, MemorySchema } from "./memory-profile.js";

/** The field a record declares its tense in. */
export const KIND_FIELD = "memory-kind";

export type KindSource = "declared" | "stage" | "declared-invalid" | "ambiguous" | "unclassified";

export interface KindRead {
  /** The kind, or null where none reads. */
  readonly kind: string | null;
  readonly source: KindSource;
}

type Fields = Readonly<Record<string, unknown>>;

/** Each title the profile's KINDOF filters answer, with every kind that claims it. */
export function kindIndex(profile: MemoryProfile, filter: (expr: string) => string[]): Map<string, Set<string>> {
  const index = new Map<string, Set<string>>();
  for (const line of profile.kindOf) {
    for (const title of filter(line.filter)) {
      let kinds = index.get(title);
      if (!kinds) index.set(title, kinds = new Set());
      kinds.add(line.kind);
    }
  }
  return index;
}

/** The kind one record carries: its declaration first, then its stage's single KINDOF claim. */
export function kindOf(title: string, fields: Fields | undefined, schema: MemorySchema, index: ReadonlyMap<string, ReadonlySet<string>>): KindRead {
  const declared = String(fields?.[KIND_FIELD] ?? "").trim();
  if (declared !== "") return schema.kinds.has(declared) ? { kind: declared, source: "declared" } : { kind: null, source: "declared-invalid" };
  const claims = index.get(title);
  if (!claims || claims.size === 0) return { kind: null, source: "unclassified" };
  if (claims.size > 1) return { kind: null, source: "ambiguous" };
  return { kind: [...claims][0]!, source: "stage" };
}

/** The cure that classifies an unkinded record. */
export const kindCure = (title: string, schema: MemorySchema): string =>
  `lares put title=${title} fields='{"${KIND_FIELD}":"<${[...schema.kinds.keys()].join("|")}>"}'`;
