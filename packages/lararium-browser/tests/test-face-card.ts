/** testFaceCard — the keys one fixed test card grows: a test's stand-in for the paper a person keeps. */
import { faceFromCard, type FaceCardAsk, type FaceFromCard } from "@lararium/mesh/face-card";

export const testFaceCard = (n: number, face = 0): Promise<FaceFromCard> => faceFromCard(new Uint8Array(32).fill(n), face);

/** The ceremony a suite's founding asks: one fixed card grows every face it founds. */
export const testCardAsk: FaceCardAsk = ({ index }) => testFaceCard(1, index);
