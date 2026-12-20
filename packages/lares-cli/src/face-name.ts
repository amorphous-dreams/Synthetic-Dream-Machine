/**
 * face-name — one face's pet-name by its handle index, read light. The vessel keeps each face's label in plaintext outside the
 * hearth (`config/face-labels/<F>.json`); a wake reads its name there and loads no store. Where no label, or more than one,
 * carries the index, the store's own read (`liveFaces`) answers, loaded then and never at import.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { FACE_LABELS_DIR, FACE_LABEL_SCHEMA } from "@lararium/mesh/face-label";
import { larHouseRoot } from "@lararium/node/door";

/** The one pet-name the labels under `root` carry for `handleIndex`; null where none stands, or two disagree. */
export function labelledFaceName(handleIndex: number, root: string): string | null {
  const dir = join(root, "config", FACE_LABELS_DIR);
  const names = new Set<string>();
  let files: string[];
  try { files = readdirSync(dir); } catch { return null; }
  for (const file of files) {
    if (!file.endsWith(".json") || file.endsWith(".bases.json")) continue;
    try {
      const label = JSON.parse(readFileSync(join(dir, file), "utf8")) as Record<string, unknown>;
      if (label["schema"] === FACE_LABEL_SCHEMA && label["handleIndex"] === handleIndex && typeof label["petname"] === "string" && label["petname"] !== "") names.add(label["petname"]);
    } catch { /* a torn label names nothing; the store read answers */ }
  }
  return names.size === 1 ? [...names][0]! : null;
}

/** The face's pet-name, off its label, else off the store. Null where neither reads. */
export async function faceNameOf(handleIndex: number): Promise<string | null> {
  try { const name = labelledFaceName(handleIndex, larHouseRoot()); if (name !== null) return name; } catch { /* an unnamed root holds no label */ }
  try { return (await (await import("./vessel-faces.js")).liveFaces()).find((face) => face.handleIndex === handleIndex)?.petname ?? null; } catch { return null; }
}
