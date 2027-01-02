import { makeOfferMakeReactor, type CanonOfferVerbOptions, type VerbReactor } from "@lararium/tw5";
import type { IslandMsg_Manifest, JoinedFaceAuth } from "@lararium/mesh/island-protocol";
import type { faceAsks } from "./face-ask.js";

type Face = NonNullable<IslandMsg_Manifest["daemonAuth"]> | JoinedFaceAuth;

/** Resolve the offer's source and signer for the face that asks. */
export function faceOffer(asks: ReturnType<typeof faceAsks>, options: (face: Face) => CanonOfferVerbOptions): VerbReactor {
  return asks.forAFace("offer-make", async (args, context) => makeOfferMakeReactor(options(asks.askerOf(context)))(args, context));
}
