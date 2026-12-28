/**
 * browser-face-keeper: a browser vessel's two ports under the shared `face-keeping`: the keeper worker, and this thread's own custody.
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/browser-face-keeper
 */
import { faceKeeping, type FaceKeeping } from "@lararium/keyhive/face-keeping";
import { requireBrowserFaceAtomSeed } from "./browser-face-atom.js";
import { keeperSeatOf } from "./keeper-seat.js";

export const browserFaceKeeping = (idbName: string): FaceKeeping => faceKeeping({
  keeper: (group) => keeperSeatOf(idbName)?.faceActs(group) ?? null,
  seed: (group) => requireBrowserFaceAtomSeed(idbName, group),
});
