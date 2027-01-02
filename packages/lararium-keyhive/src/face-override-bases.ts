import { makeOverrideBasesReactor, type VerbReactor } from "@lararium/tw5";
import type { IslandMsg_Manifest, JoinedFaceAuth } from "@lararium/mesh/island-protocol";
import type { faceAsks } from "./face-ask.js";

type Face = NonNullable<IslandMsg_Manifest["daemonAuth"]> | JoinedFaceAuth;
type Options = Parameters<typeof makeOverrideBasesReactor>[0];

/** Read override bases through the asking face's layer access. */
export function faceOverrideBases(asks: ReturnType<typeof faceAsks>, options: (face: Face) => Options): VerbReactor {
  return asks.forAFace("override-bases", async (args, context) => makeOverrideBasesReactor(options(asks.askerOf(context)))(args, context));
}
