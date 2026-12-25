/**
 * face-name — one face's pet-name by its handle index, read light. The vessel keeps each face's label in plaintext outside the
 * hearth (`config/face-labels/<F>.json`); a wake reads its name there and loads no store. Where no label, or more than one,
 * carries the index, the store's own read (`liveFaces`) answers, loaded then and never at import.
 */
import { labelledFaceName } from "@lararium/node/door";

/** The face's pet-name, off its label, else off the store. Null where neither reads. */
export async function faceNameOf(handleIndex: number): Promise<string | null> {
  try { const name = labelledFaceName(handleIndex); if (name !== null) return name; } catch { /* an unnamed root holds no label */ }
  try { return (await (await import("./vessel-faces.js")).liveFaces()).find((face) => face.handleIndex === handleIndex)?.petname ?? null; } catch { return null; }
}
