/**
 * test-face-root — a suite's held persona root: the house card's face, landed through `landPersonaRoot`.
 */
import { assertHandleIndex } from "@lararium/mesh/persona-vault";
import type { WardCredential } from "../../src/ward-credential.js";
import { landPersonaRoot, loadPersonaGroupRootSeed, loadPersonaGroupRootVerifyingKey } from "../../src/node-vessel-identity.js";
import { houseFaceCard } from "./test-face-card.js";

/** Hold the root of the house card's face at `handleIndex`. A held root answers as it stands, once `ward` opens it. */
export async function landTestRoot(handleIndex = 0, ward?: WardCredential): Promise<{ verifyingKey: string; created: boolean }> {
  assertHandleIndex(handleIndex);
  const held = await loadPersonaGroupRootVerifyingKey(handleIndex);
  if (held !== undefined) {
    (await loadPersonaGroupRootSeed(handleIndex, ward)).fill(0);
    return { verifyingKey: held, created: false };
  }
  const { root } = await houseFaceCard({ index: handleIndex, stands: false });
  await landPersonaRoot(handleIndex, { signingKey: Buffer.from(root.seed).toString("hex"), verifyingKey: root.verifyingKey }, ward);
  return { verifyingKey: root.verifyingKey, created: true };
}
