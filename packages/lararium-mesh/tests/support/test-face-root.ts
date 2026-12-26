/**
 * test-face-root — a suite's held persona root over any vault: a fixed card's face, saved through the vault's own root slot.
 */
import { faceFromCard } from "../../src/face-card.js";
import type { PersonaVault } from "../../src/persona-vault.js";

const CARD = new Uint8Array(32).fill(7);

/** Hold the card's face at `handleIndex` in `vault`; a root already held stays. */
export async function holdTestRoot(vault: PersonaVault, handleIndex = 0): Promise<void> {
  const slot = vault.rootSlot(handleIndex);
  if (await slot.load()) return;
  const { root } = await faceFromCard(CARD, handleIndex);
  await slot.save({ verifyingKey: root.verifyingKey, signingKey: Buffer.from(root.seed).toString("hex") });
}
