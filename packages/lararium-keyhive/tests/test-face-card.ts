/** testFaceCard — the keys one fixed test card grows: a test's stand-in for the paper a person keeps. */
import { faceFromCard, type FaceFromCard } from "@lararium/mesh/face-card";

export const testFaceCard = (n: number, face = 0): Promise<FaceFromCard> => faceFromCard(new Uint8Array(32).fill(n), face);
