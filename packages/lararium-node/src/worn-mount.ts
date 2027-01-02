/**
 * worn-mount (node adapter) — WHICH face's own mount entry a boot lights.
 *
 * The reading itself stays PLATFORM-BLIND and lives in mesh (`persona-vault#readFaceMount`), over the `PersonaVault`
 * every vessel class implements. This file holds the node shore — the fs vault — and nothing else.
 */

import { readFaceMount as readFaceMountFromVault, type FaceMount } from "@lararium/mesh/persona-vault";
import { makeNodeFsPersonaVault, nobodyMounts } from "./node-vessel-identity.js";

export type { FaceMount };

/** The face this vessel lights, read from its own mount entry, or `null` on a faceless place. */
export async function readFaceMount(_dataDir: string, opts: { readonly refuse?: "null" | "throw" } = {}): Promise<FaceMount | null> {
  // A refused entry reaches the operator: the vessel lights no face, and nothing else in the boot would say why.
  if (await nobodyMounts()) return null;
  return readFaceMountFromVault(await makeNodeFsPersonaVault(), (why) => console.warn(`[persona] ${why}`), opts);
}
