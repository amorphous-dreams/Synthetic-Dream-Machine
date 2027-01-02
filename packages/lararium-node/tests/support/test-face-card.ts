/**
 * test-face-card — the paper card a suite's person keeps (`@lararium/mesh/face-card`).
 *
 * `testFaceCard(n)` grows a fixed card's keys. Each scratch house keeps ONE card of its own, grown from its path, so two houses in
 * one process hold two people's roots and a founding run again reads the same card. A setup file seats it for every suite.
 */
import { createHash } from "node:crypto";
import { faceForFounding, faceFromCard, type FaceCardAsk, type FaceFromCard } from "@lararium/mesh/face-card";
import { coldKeyCode } from "@lararium/mesh/cold-key-card";
import { larIdentityDir } from "../../src/vessel-paths.js";

export const testFaceCard = (n: number, face = 0): Promise<FaceFromCard> => faceFromCard(new Uint8Array(32).fill(n), face);

let printed = 0;
/** The next founding prints a card nobody held before, as a person's own founding does. */
export const printNewCards = (): void => { printed += 1; };
const houseSeed = (): Uint8Array => new Uint8Array(createHash("sha256").update(`test-face-card:${larIdentityDir()}${printed === 0 ? "" : `:${printed}`}`).digest());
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
export const houseFaceCard: FaceCardAsk = ({ index }) => dealt(faceFromCard(houseSeed(), index));
/** The same card dealt as a person's paper deals it: the first face takes the first place, and each later one its first name's place. */
export const houseCardByName: FaceCardAsk = ({ index, name, root }) => dealt(faceForFounding(houseSeed(), { index, ...(name === undefined ? {} : { name }), ...(root === undefined ? {} : { root }) }, []));
const dealt = async (from: Promise<FaceFromCard>): ReturnType<FaceCardAsk> => {
  const face = await from;
  grown.set(face.root.verifyingKey, face);
  return { root: { ...face.root, seed: new Uint8Array(face.root.seed) }, recovery: face.recovery, circle: { seed: new Uint8Array(face.circle.seed) }, name: face.name };
};
