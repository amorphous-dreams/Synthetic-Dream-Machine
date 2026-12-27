/**
 * test-face-card — the paper card a suite's person keeps (`@lararium/mesh/face-card`).
 *
 * `testFaceCard(n)` grows a fixed card's keys. Each scratch house keeps ONE card of its own, grown from its path, so two houses in
 * one process hold two people's roots and a founding run again reads the same card. A setup file seats it for every suite.
 */
import { createHash } from "node:crypto";
import { faceFromCard, type FaceCardAsk, type FaceFromCard } from "@lararium/mesh/face-card";
import { coldKeyCode } from "@lararium/mesh/cold-key-card";
import { larIdentityDir } from "../../src/vessel-paths.js";

export const testFaceCard = (n: number, face = 0): Promise<FaceFromCard> => faceFromCard(new Uint8Array(32).fill(n), face);

const houseSeed = (): Uint8Array => new Uint8Array(createHash("sha256").update(`test-face-card:${larIdentityDir()}`).digest());
/** The code of the card the house at `LAR_ROOT` keeps, as a person types it. */
export const houseCardCode = (): string => coldKeyCode(houseSeed());

const grown = new Map<string, FaceFromCard>();
/** The keys a house's card grew for the face of `rootKey`, after that house left the disk. */
export function grownFace(rootKey: string): FaceFromCard {
  const face = grown.get(rootKey);
  if (!face) throw new Error("no test card grew that root");
  return face;
}

/** The ceremony the setup file seats: the house's own card, for whichever face asks. */
export const houseFaceCard: FaceCardAsk = async ({ index }) => {
  const face = await faceFromCard(houseSeed(), index);
  grown.set(face.root.verifyingKey, face);
  return { root: { ...face.root, seed: new Uint8Array(face.root.seed) }, recovery: face.recovery, circle: { seed: new Uint8Array(face.circle.seed) }, name: face.name };
};
