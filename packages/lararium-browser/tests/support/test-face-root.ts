/**
 * test-face-root — a suite's held persona root: a fixed card's face, landed through `landBrowserPersonaRoot`.
 * Each face of each vessel store keeps a card of its own, so two faces hold two roots.
 */
import { faceFromCard } from "@lararium/mesh/face-card";
import { assertHandleIndex } from "@lararium/mesh/persona-vault";
import { faceOfVessel, landBrowserPersonaRoot, readBrowserPersonaRootKey } from "../../src/browser-vessel-identity.js";
import { BrowserWardRefused } from "../../src/browser-custody.js";
import type { WardRoute } from "../../src/ward-core.js";

/** Hold the root of this store's card at `handleIndex`. A held root answers off the roster and opens nothing. */
export async function landTestBrowserRoot(idbName = "lares:vessel", handleIndex = 0, ward?: WardRoute, face?: string): Promise<{ verifyingKey: string; created: boolean }> {
  assertHandleIndex(handleIndex);
  const held = await readBrowserPersonaRootKey(idbName, handleIndex, face);
  if (held !== null) return { verifyingKey: held, created: false };
  if (ward === undefined) throw new BrowserWardRefused("ward-needs-fresh-unlock", "a root mints only under a ward bound over the route given for it");
  const seed = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`test-face-card:${idbName}:${face ?? faceOfVessel(idbName)}`)));
  const { root } = await faceFromCard(seed, handleIndex);
  await landBrowserPersonaRoot(idbName, handleIndex, root, ward, face);
  return { verifyingKey: root.verifyingKey, created: true };
}
