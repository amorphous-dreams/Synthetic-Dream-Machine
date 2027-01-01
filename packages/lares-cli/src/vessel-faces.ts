/**
 * vessel-faces — THE FACES THIS VESSEL HOLDS, as a door reads them: each face's handle index, pet-name, the face relation its
 * verified log pins, and whether it stands as the composition's daemon mount. Each read writes the face labels as it goes
 * (`./face-labels.ts`): the relation and the pet-name rest in plaintext outside the hearth, so a re-founding reads each face's
 * fork base off disk alone.
 */
import { listFaceOrdinals } from "@lararium/node";
import { readPersonaRoots, sealedPetnameStore } from "./sealed-records.js";
import { makeFleetPetnameStore } from "./daemon-persona-store.js";
import { storeFailure, storeVerb } from "./store-door.js";
import { writeFaceLabels } from "./face-labels.js";

/** One face this vessel holds, as the doors read it. */
export interface VesselFace {
  readonly handleIndex: number;
  readonly petname: string | null;
  /** The face relation F its private folders carry, read off its verified log; null where the log pins none. */
  readonly relation: string | null;
  /**
   * Whether this face stands as the composition's daemon mount (lit and proved). Absent where the door answered no such
   * reading (a direct holder).
   */
  readonly mounted?: boolean;
  /** Why the face's log would not read, where it would not. */
  readonly unread?: string;
}

/**
 * THE WORN FACE: the one face standing as the daemon mount, carrying a relation; where no door answered the mount reading (a
 * direct holder), the one face carrying a relation, else none.
 */
export function mountFaceOf(faces: readonly VesselFace[]): VesselFace | null {
  const mounted = faces.filter((f) => f.mounted === true && f.relation !== null);
  if (mounted.length === 1) return mounted[0]!;
  if (faces.some((f) => f.mounted !== undefined)) return null;
  const related = faces.filter((f) => f.relation !== null);
  return related.length === 1 ? related[0]! : null;
}

/** One face's relation read (`face-relation`) as the faces door takes it: its relation and whether it stands as the mount. */
export function faceRelationRead(output: Readonly<Record<string, unknown>>): Pick<VesselFace, "relation" | "mounted" | "unread"> {
  const relation = typeof output["relation"] === "string" ? output["relation"] : null;
  const mounted = typeof output["mounted"] === "boolean" ? { mounted: output["mounted"] } : {};
  return { relation, ...mounted, ...(typeof output["unread"] === "string" ? { unread: output["unread"] } : {}) };
}

/**
 * Every face this vessel holds, each read through the store door; the face labels follow the read. The floor's own index names them, since a
 * device that joined a face holds no root for it. A root the index does not name yet counts beside them.
 */
export async function liveFaces(): Promise<VesselFace[]> {
  const petnames = makeFleetPetnameStore(sealedPetnameStore());
  const out: VesselFace[] = [];
  for (const handleIndex of [...new Set([...(await readPersonaRoots()).roots.map((root) => root.handleIndex), ...listFaceOrdinals()])].sort((a, b) => a - b)) {
    let read: Pick<VesselFace, "relation" | "mounted" | "unread">;
    try { read = faceRelationRead((await storeVerb("face-relation", { face: handleIndex })).output); }
    catch (e) { read = { relation: null, unread: `${storeFailure(e).code}: ${e instanceof Error ? e.message : String(e)}` }; }
    out.push({ handleIndex, petname: (await petnames.get(handleIndex)) ?? null, ...read });
  }
  writeFaceLabels(out);
  return out;
}
