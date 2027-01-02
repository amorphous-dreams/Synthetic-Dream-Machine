/**
 * vessel-faces — THE FACES THIS VESSEL HOLDS, as a door reads them: each face's handle index, pet-name, the face relation its
 * verified log pins, and whether it stands as the composition's daemon mount. Each read writes the face labels as it goes
 * (`./face-labels.ts`): the relation and the pet-name rest in plaintext outside the hearth, so a re-founding reads each face's
 * fork base off disk alone.
 */
import { litFacesOf, wearInside } from "@lararium/mesh/lit-faces";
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

/** THE WORN FACE among those that carry a relation, by the one picker (`wearInside`); null where it picks none. */
export function wornFaceOf(faces: readonly VesselFace[]): VesselFace | null {
  const set = litFacesOf(faces.filter((f) => f.relation !== null).map((f) => f.handleIndex));
  const pick = set.ok ? wearInside(set.faces, null, faces.find((f) => f.mounted === true)?.handleIndex ?? null) : null;
  return pick?.ok ? faces.find((f) => f.handleIndex === pick.face.ordinal) ?? null : null;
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
