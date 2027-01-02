import type { IslandMsg_Manifest, JoinedFaceAuth } from "@lararium/mesh/island-protocol";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import type { VerbContext, VerbReactor } from "@lararium/tw5";
import { bareId as bareKey } from "./bare-id.js";
import type { FaceBindings } from "./face-bindings.js";

type DaemonAuth = NonNullable<IslandMsg_Manifest["daemonAuth"]>;

/** Resolve every face-scoped ask against the same lit-face table. */
export function faceAsks(auth: DaemonAuth, callingFace: FaceBindings["callingFace"], atFloor: (verb: string) => VerbReactor) {
  const shut = (ctx: VerbContext): VerbRefusal => new VerbRefusal("face-not-open", `face-not-open: ${ctx.invocation.action}: the face that asks stands shut here; nothing ran.`);
  const askerOf = (ctx: VerbContext): DaemonAuth | JoinedFaceAuth => {
    const face = callingFace(ctx), key = bareKey(ctx.presenter ?? "");
    if (face === null && /^[0-9a-f]{64}$/.test(key) && key !== bareKey(auth.placeVerifyingKey)) throw shut(ctx);
    return face ?? auth;
  };
  const forAFace = (verb: string, run: VerbReactor, otherwise: VerbReactor = atFloor(verb)): VerbReactor =>
    async (args, ctx) => (askerOf(ctx).atom?.key?.trim() ? run : otherwise)(args, ctx);
  return { askerOf, forAFace, shut };
}
