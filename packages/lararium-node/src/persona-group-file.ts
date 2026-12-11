/** Name a PersonaGroup's local sealed records without exposing its group id in a filename. */
import { createHash } from "node:crypto";

export function personaGroupDigest(group: string): string {
  if (!group) throw new Error("record names no PersonaGroup");
  return createHash("sha256").update(group).digest("hex");
}
