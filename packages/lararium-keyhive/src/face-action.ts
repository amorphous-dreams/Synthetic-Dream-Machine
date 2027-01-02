import { isFaceOwnedLayer, makeActionReactorFor, type VerbReactor } from "@lararium/tw5";
import type { ActionVerb } from "@lararium/mesh/residency-actions";
import type { IslandMsg_Manifest, JoinedFaceAuth } from "@lararium/mesh/island-protocol";
import type { faceAsks } from "./face-ask.js";

type Face = NonNullable<IslandMsg_Manifest["daemonAuth"]> | JoinedFaceAuth;
type Options = Parameters<typeof makeActionReactorFor>[1];

/** Run a residency action through the asking face's own reach. */
export function faceAction(verb: ActionVerb, asks: ReturnType<typeof faceAsks>, options: (face: Face, args: Readonly<Record<string, unknown>>) => Options): VerbReactor {
  return asks.forAFace(verb, async (args, context) => {
    const face = asks.askerOf(context), bag = args["to-bag"];
    const wave = verb === "INGEST" && args["face"] === undefined && typeof bag === "string" && isFaceOwnedLayer(bag)
      && typeof face.handleIndex === "number" ? { ...args, face: face.handleIndex } : args;
    return makeActionReactorFor(verb, options(face, args))(wave, context);
  });
}
